import fs from "node:fs";
import path from "node:path";
import { redactSecretsString } from "../../../platform/observability/logger.js";
import type { SwarmSessionExtraTool } from "./swarmToolSession.js";

export type SharedArtifactKind = "markdown" | "json" | "table" | "diff" | "finding";

export interface SharedArtifact {
  key: string;
  title: string;
  kind: SharedArtifactKind;
  version: number;
  author: string;
  content: string;
  updatedAt: number;
}

export interface SharedArtifactStoreOptions {
  /** Optional conversation-scoped JSON path for durable persistence across reloads and turns. */
  persistPath?: string | undefined;
}

export type PublishArtifactResult =
  | { status: "published"; key: string; version: number; kind: SharedArtifactKind }
  | {
      status: "version_conflict";
      key: string;
      expectedVersion: number;
      currentVersion: number;
      currentAuthor: string;
    }
  | { status: "rejected"; reason: string };

const MAX_ARTIFACTS_PER_RUN = 32;
const MAX_ARTIFACT_CONTENT_CHARS = 16_000;
const SAFE_ARTIFACT_KEY_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,79}$/;
const VALID_ARTIFACT_KINDS = new Set<SharedArtifactKind>([
  "markdown",
  "json",
  "table",
  "diff",
  "finding",
]);

/**
 * Typed, versioned shared artifact store enabling lossless specialist-to-specialist
 * handoffs with optimistic version conflict detection and optional disk persistence.
 */
export class SharedArtifactStore {
  private readonly artifacts = new Map<string, SharedArtifact>();
  private readonly persistPath: string | undefined;

  constructor(options?: SharedArtifactStoreOptions) {
    this.persistPath = options?.persistPath?.trim() || undefined;
    if (this.persistPath) {
      this.hydrateFromDisk();
    }
  }

  private hydrateFromDisk(): void {
    if (!this.persistPath) return;
    try {
      if (!fs.existsSync(this.persistPath)) return;
      const raw = fs.readFileSync(this.persistPath, "utf8");
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return;
      for (const item of parsed) {
        if (this.artifacts.size >= MAX_ARTIFACTS_PER_RUN) break;
        if (!item || typeof item !== "object" || Array.isArray(item)) continue;
        const rec = item as Record<string, unknown>;
        const key = typeof rec["key"] === "string" ? rec["key"].trim() : "";
        const kind = rec["kind"] as SharedArtifactKind;
        const content = typeof rec["content"] === "string" ? rec["content"] : "";
        const version =
          typeof rec["version"] === "number" &&
          Number.isInteger(rec["version"]) &&
          rec["version"] > 0
            ? rec["version"]
            : 0;
        if (
          !SAFE_ARTIFACT_KEY_RE.test(key) ||
          !VALID_ARTIFACT_KINDS.has(kind) ||
          !content ||
          !version
        ) {
          continue;
        }
        this.artifacts.set(key, {
          key,
          title:
            typeof rec["title"] === "string" && rec["title"].trim()
              ? rec["title"].slice(0, 120)
              : key,
          kind,
          version,
          author:
            typeof rec["author"] === "string" && rec["author"].trim()
              ? rec["author"].slice(0, 80)
              : "specialist",
          content: redactSecretsString(content).slice(0, MAX_ARTIFACT_CONTENT_CHARS),
          updatedAt:
            typeof rec["updatedAt"] === "number" && Number.isFinite(rec["updatedAt"])
              ? rec["updatedAt"]
              : Date.now(),
        });
      }
    } catch {
      // Best-effort hydration: ignore corrupt or unreadable artifact cache files.
    }
  }

  private flushToDisk(): void {
    if (!this.persistPath) return;
    try {
      fs.mkdirSync(path.dirname(this.persistPath), { recursive: true });
      const tmpPath = `${this.persistPath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify([...this.artifacts.values()], null, 2), "utf8");
      fs.renameSync(tmpPath, this.persistPath);
    } catch {
      // Best-effort persistence: never fail tool execution if disk is read-only.
    }
  }

  publish(params: {
    key: string;
    title: string;
    kind: SharedArtifactKind;
    content: string;
    author: string;
    expectedVersion?: number | undefined;
  }): PublishArtifactResult {
    const key = params.key.trim();
    if (!SAFE_ARTIFACT_KEY_RE.test(key)) {
      return { status: "rejected", reason: "invalid_key" };
    }
    const content = redactSecretsString(params.content).trim().slice(0, MAX_ARTIFACT_CONTENT_CHARS);
    if (!content) {
      return { status: "rejected", reason: "empty_content" };
    }
    const existing = this.artifacts.get(key);
    if (!existing && this.artifacts.size >= MAX_ARTIFACTS_PER_RUN) {
      return { status: "rejected", reason: "artifact_limit" };
    }
    const currentVersion = existing?.version ?? 0;
    if (params.expectedVersion !== undefined && params.expectedVersion !== currentVersion) {
      return {
        status: "version_conflict",
        key,
        expectedVersion: params.expectedVersion,
        currentVersion,
        currentAuthor: existing?.author ?? "none",
      };
    }
    const nextVersion = currentVersion + 1;
    const artifact: SharedArtifact = {
      key,
      title: params.title.trim().slice(0, 120) || key,
      kind: params.kind,
      version: nextVersion,
      author: params.author.trim().slice(0, 80) || "specialist",
      content,
      updatedAt: Date.now(),
    };
    this.artifacts.set(key, artifact);
    this.flushToDisk();
    return { status: "published", key, version: nextVersion, kind: artifact.kind };
  }

  read(key: string): SharedArtifact | null {
    return this.artifacts.get(key.trim()) ?? null;
  }

  list(): Array<Omit<SharedArtifact, "content"> & { contentLength: number }> {
    return [...this.artifacts.values()].map(({ content, ...meta }) => ({
      ...meta,
      contentLength: content.length,
    }));
  }
}

export function createSharedArtifactTools(params: {
  store: SharedArtifactStore;
  author: string;
}): SwarmSessionExtraTool[] {
  const { store, author } = params;
  return [
    {
      name: "publish_artifact",
      description:
        "Publish or update a typed, versioned shared artifact (markdown, json, table, diff, or finding) for peer specialists and Sara. Pass expectedVersion for optimistic conflict detection.",
      inputSchema: {
        type: "object",
        properties: {
          key: {
            type: "string",
            description: "Stable artifact identifier, e.g. 'audit/api-streaming'.",
          },
          title: { type: "string", description: "Short human-readable title." },
          kind: { type: "string", enum: ["markdown", "json", "table", "diff", "finding"] },
          content: { type: "string", description: "Artifact body (up to 16,000 chars)." },
          expectedVersion: {
            type: "number",
            description: "Optional version expected before updating (0 for new artifacts).",
          },
        },
        required: ["key", "kind", "content"],
      },
      execute: (input) => {
        const key = typeof input["key"] === "string" ? input["key"] : "";
        const title = typeof input["title"] === "string" ? input["title"] : key;
        const rawKind = input["kind"];
        const kind: SharedArtifactKind =
          rawKind === "json" || rawKind === "table" || rawKind === "diff" || rawKind === "finding"
            ? rawKind
            : "markdown";
        const content = typeof input["content"] === "string" ? input["content"] : "";
        const expectedVersion =
          typeof input["expectedVersion"] === "number" && Number.isInteger(input["expectedVersion"])
            ? input["expectedVersion"]
            : undefined;
        return store.publish({ key, title, kind, content, author, expectedVersion });
      },
    },
    {
      name: "read_artifact",
      description:
        "Read a typed shared artifact by key, or omit key to list all published artifacts.",
      inputSchema: {
        type: "object",
        properties: {
          key: { type: "string" },
        },
      },
      execute: (input) => {
        const key = typeof input["key"] === "string" ? input["key"].trim() : "";
        if (!key) {
          return { artifacts: store.list() };
        }
        const artifact = store.read(key);
        if (!artifact) return { status: "not_found", key };
        return { status: "ok", artifact };
      },
    },
  ];
}
