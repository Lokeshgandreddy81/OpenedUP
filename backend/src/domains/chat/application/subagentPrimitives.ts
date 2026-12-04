import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { MODEL_REGISTRY, type ProviderId } from "@charan-interiors/contracts";
import { BUILTIN_SUBAGENT_SPECS } from "./subagentBuiltinTypes.js";

const execFileAsync = promisify(execFile);

export const SUBAGENT_MODEL_TIERS = ["inherit", "flash_lite", "flash", "pro"] as const;
export type SubagentModelTier = (typeof SUBAGENT_MODEL_TIERS)[number];

export const SUBAGENT_WORKSPACE_MODES = ["inherit", "branch", "share"] as const;
export type SubagentWorkspaceMode = (typeof SUBAGENT_WORKSPACE_MODES)[number];

export type SubagentStatus = "running" | "idle" | "completed" | "failed" | "killed";

export interface SubagentDefinition {
  name: string;
  description: string;
  systemPrompt: string;
  enableWriteTools: boolean;
  enableMcpTools: boolean;
  enableSubagentTools: boolean;
  defaultModelTier?: SubagentModelTier;
  builtinToolNames?: readonly string[];
  isBuiltin?: boolean;
  skillName?: string | undefined;
  isSkillAgent?: boolean | undefined;
}

export interface SkillSubagentSpecInput {
  name: string;
  description: string;
  tools: readonly string[];
  systemPrompt: string;
  skillName?: string | undefined;
}

export interface RegisterSkillAgentsOptions {
  allowSkillWriteAgents?: boolean | undefined;
}

export interface SubagentWorkspaceHandle {
  mode: SubagentWorkspaceMode;
  workspaceDir: string;
  isolatedRootDir?: string;
  isGitWorktree?: boolean;
}

export interface SubagentLogEntry {
  timestamp: number;
  event: "invoked" | "messaged" | "completed" | "failed" | "killed";
  detail: string;
}

export interface SubagentRecord {
  conversationId: string;
  parentConversationId: string;
  parentAgentId: string | null;
  typeName: string;
  role: string;
  modelTier: SubagentModelTier;
  resolvedModel: string;
  workspaceMode: SubagentWorkspaceMode;
  workspaceDir: string;
  isolatedRootDir?: string;
  isGitWorktree?: boolean;
  status: SubagentStatus;
  depth: number;
  startedAt: number;
  updatedAt: number;
  finishedAt?: number;
  summary?: string;
  error?: string;
  subtreeStillRunning?: boolean | undefined;
  descendantIds: string[];
  logs: SubagentLogEntry[];
}

export const DEFINE_SUBAGENT_TOOL_DEFINITION = {
  name: "define_subagent",
  description:
    "Define a custom subagent type for this conversation that can then be invoked with invoke_subagent.",
  input_schema: {
    type: "object",
    properties: {
      Name: {
        type: "string",
        description:
          "Unique name used to invoke the subagent (lowercase letters, digits, '-' or '_').",
      },
      Description: {
        type: "string",
        description: "What this subagent does and when it should be used.",
      },
      SystemPrompt: {
        type: "string",
        description: "System prompt for the subagent.",
      },
      EnableWriteTools: {
        type: "boolean",
        description: "Grant tools to create and edit files, and run commands.",
      },
      EnableMCPTools: {
        type: "boolean",
        description: "Grant access to MCP tools.",
      },
      EnableSubagentTools: {
        type: "boolean",
        description: "Grant tools to define and invoke its own subagents.",
      },
    },
    required: ["Name", "Description", "SystemPrompt"],
  },
} as const;

export const INVOKE_SUBAGENT_TOOL_DEFINITION = {
  name: "invoke_subagent",
  description:
    "Launch a background subagent with its own conversationId. Runs asynchronously and notifies the parent when complete (no polling needed).",
  input_schema: {
    type: "object",
    properties: {
      TypeName: {
        type: "string",
        description:
          "Type name of the subagent to invoke. Built-in types: self, research, browser, image-generator, ai-architect, deployment-expert, performance-optimizer (or any custom name from define_subagent).",
      },
      Role: {
        type: "string",
        description: "A 2-5 word job title describing the subagent's role.",
      },
      Prompt: {
        type: "string",
        description: "Clear, actionable task description and expected output.",
      },
      Model: {
        type: "string",
        enum: [...SUBAGENT_MODEL_TIERS],
        description:
          "Model tier for the subagent: inherit, flash_lite, flash, or pro (defaults to the type's default, e.g. flash for browser).",
      },
      Workspace: {
        type: "string",
        enum: [...SUBAGENT_WORKSPACE_MODES],
        description:
          "Workspace mode: inherit (default), branch (isolated clone), or share (shared working copy).",
      },
    },
    required: ["TypeName", "Role", "Prompt"],
  },
} as const;

export const SEND_MESSAGE_TOOL_DEFINITION = {
  name: "send_message",
  description:
    "Send a follow-up message to an existing subagent by conversationId to continue its work in the same conversation context (steers active turns, or optionally switches TypeName/Model when idle).",
  input_schema: {
    type: "object",
    properties: {
      Recipient: {
        type: "string",
        description: "Conversation ID of the target subagent.",
      },
      Message: {
        type: "string",
        description: "Content of the message to deliver.",
      },
      TypeName: {
        type: "string",
        description:
          "Optional subagent type name to switch the recipient to before delivering this follow-up (when idle/completed).",
      },
      Model: {
        type: "string",
        enum: [...SUBAGENT_MODEL_TIERS],
        description:
          "Optional model tier override (inherit, flash_lite, flash, or pro) for this follow-up (when idle/completed).",
      },
    },
    required: ["Recipient", "Message"],
  },
} as const;

export const MANAGE_SUBAGENTS_TOOL_DEFINITION = {
  name: "manage_subagents",
  description:
    "Manage direct subagents of this conversation: 'list' active subagents, 'kill' specific ones, or 'kill_all'. Killing deletes branched/shared workspaces while preserving logs.",
  input_schema: {
    type: "object",
    properties: {
      Action: {
        type: "string",
        enum: ["list", "kill", "kill_all"],
        description: "Management action to perform.",
      },
      ConversationIds: {
        type: "array",
        items: { type: "string" },
        description: "Subagent conversation IDs to kill (required for Action='kill').",
      },
    },
    required: ["Action"],
  },
} as const;

export const CORE_SUBAGENT_TOOLS = [
  DEFINE_SUBAGENT_TOOL_DEFINITION,
  INVOKE_SUBAGENT_TOOL_DEFINITION,
  SEND_MESSAGE_TOOL_DEFINITION,
  MANAGE_SUBAGENTS_TOOL_DEFINITION,
] as const;

const SAFE_TYPE_NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const SAFE_SEGMENT_RE = /^[a-zA-Z0-9._-]+$/;
const IGNORED_COPY_NAMES = new Set([".git", "node_modules", ".next", "dist"]);
const MAX_BRANCH_COPY_FILES = 250;
const MAX_BRANCH_COPY_BYTES = 10 * 1024 * 1024;
const SKILL_WRITE_TOOL_NAMES = new Set([
  "Write",
  "Edit",
  "Bash",
  "SendUserFile",
  "write",
  "edit",
  "bash",
  "MultiEdit",
  "write_scratch",
]);
const SAFE_SKILL_READONLY_TOOL_MAP: Record<string, string> = {
  Read: "read_file",
  read: "read_file",
  read_file: "read_file",
  Glob: "list_files",
  glob: "list_files",
  list_files: "list_files",
  Grep: "search_files",
  grep: "search_files",
  search_files: "search_files",
  WebSearch: "web_search",
  web_search: "web_search",
};
const DEFAULT_SKILL_READONLY_BUILTIN_TOOLS = ["list_files", "read_file", "search_files"] as const;

function normalizeSkillAgentName(raw: string): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (SAFE_TYPE_NAME_RE.test(trimmed)) {
    return trimmed;
  }
  const slug = trimmed
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return SAFE_TYPE_NAME_RE.test(slug) ? slug : null;
}

export function normalizeSubagentTypeName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return SAFE_TYPE_NAME_RE.test(trimmed) ? trimmed : null;
}

export function normalizeSubagentModelTier(raw: unknown): SubagentModelTier {
  if (raw === "flash_lite" || raw === "flash" || raw === "pro" || raw === "inherit") {
    return raw;
  }
  return "inherit";
}

export function normalizeSubagentWorkspaceMode(raw: unknown): SubagentWorkspaceMode {
  if (raw === "branch" || raw === "share" || raw === "inherit") {
    return raw;
  }
  return "inherit";
}

export function inferProviderFromModel(upstreamOrId: string): ProviderId {
  const direct = MODEL_REGISTRY[upstreamOrId];
  if (direct) return direct.provider;
  const byUpstream = Object.values(MODEL_REGISTRY).find(
    (model) => model.upstreamModelId === upstreamOrId
  );
  if (byUpstream) return byUpstream.provider;
  if (/claude/i.test(upstreamOrId)) return "anthropic";
  if (/gemini/i.test(upstreamOrId)) return "google";
  if (/gpt/i.test(upstreamOrId)) return "openai";
  if (/grok/i.test(upstreamOrId)) return "xai";
  if (/deepseek/i.test(upstreamOrId)) return "deepseek";
  if (/kimi/i.test(upstreamOrId)) return "kimi";
  if (/qwen/i.test(upstreamOrId)) return "qwen";
  return "anthropic";
}

/**
 * Resolves Antigravity model tier ("inherit" | "flash_lite" | "flash" | "pro")
 * to an upstream model ID compatible with the parent's provider.
 */
export function resolveSubagentModel(params: {
  tier: SubagentModelTier;
  parentUpstreamModelId: string;
  provider?: ProviderId;
  env?: Record<string, string | undefined>;
}): string {
  if (params.tier === "inherit") {
    return params.parentUpstreamModelId;
  }

  const env = params.env ?? process.env;
  const envKey =
    params.tier === "flash_lite"
      ? "SUBAGENT_MODEL_FLASH_LITE"
      : params.tier === "flash"
        ? "SUBAGENT_MODEL_FLASH"
        : "SUBAGENT_MODEL_PRO";
  const override = env[envKey]?.trim();
  if (override) {
    const registered = MODEL_REGISTRY[override];
    return registered ? registered.upstreamModelId : override;
  }

  const provider = params.provider ?? inferProviderFromModel(params.parentUpstreamModelId);
  const candidates = Object.values(MODEL_REGISTRY)
    .filter(
      (model) =>
        model.provider === provider &&
        model.isChatModel === true &&
        model.catalogStatus === "verified" &&
        model.supportsTools !== false
    )
    .sort(
      (a, b) => (a.pricing?.inputUsdPerMillion ?? 999) - (b.pricing?.inputUsdPerMillion ?? 999)
    );

  if (candidates.length === 0) {
    return params.parentUpstreamModelId;
  }

  if (params.tier === "flash_lite") {
    const lite = candidates.find((m) => /lite|mini|nano|haiku/i.test(m.id));
    return (lite ?? candidates[0]!).upstreamModelId;
  }
  if (params.tier === "flash") {
    const fast = candidates.find((m) => /flash|haiku|fast/i.test(m.id) || m.tag === "Fast");
    return (fast ?? candidates[0]!).upstreamModelId;
  }
  const pro =
    [...candidates]
      .reverse()
      .find((m) => /pro|opus|fable|astra|top|frontier/i.test(`${m.id} ${m.tag ?? ""}`)) ??
    candidates[candidates.length - 1]!;
  return pro.upstreamModelId;
}

export function createDefaultSubagentDefinitions(): SubagentDefinition[] {
  return BUILTIN_SUBAGENT_SPECS.map((spec) => ({
    name: spec.name,
    description: spec.description,
    systemPrompt: spec.systemPrompt,
    enableWriteTools: spec.enableWriteTools,
    enableMcpTools: spec.enableMcpTools,
    enableSubagentTools: spec.enableSubagentTools,
    defaultModelTier: spec.defaultModelTier,
    builtinToolNames: spec.builtinToolNames,
    isBuiltin: true,
  }));
}

export class SubagentTypeRegistry {
  private readonly definitions = new Map<string, SubagentDefinition>();

  constructor(initial: readonly SubagentDefinition[] = createDefaultSubagentDefinitions()) {
    for (const def of initial) {
      this.definitions.set(def.name, { ...def });
    }
  }

  define(input: {
    Name: unknown;
    Description: unknown;
    SystemPrompt: unknown;
    EnableWriteTools?: unknown;
    EnableMCPTools?: unknown;
    EnableSubagentTools?: unknown;
  }): { ok: true; definition: SubagentDefinition } | { ok: false; error: string } {
    const name = normalizeSubagentTypeName(input.Name);
    if (!name) {
      return {
        ok: false,
        error:
          "Invalid Name: must start with alphanumeric and contain only a-z, A-Z, 0-9, '-', '_'.",
      };
    }
    const description =
      typeof input.Description === "string" ? input.Description.trim().slice(0, 2_000) : "";
    const systemPrompt =
      typeof input.SystemPrompt === "string" ? input.SystemPrompt.trim().slice(0, 12_000) : "";
    if (!description || !systemPrompt) {
      return { ok: false, error: "Description and SystemPrompt must be non-empty strings." };
    }
    const existing = this.definitions.get(name);
    if (existing?.isBuiltin) {
      return { ok: false, error: `Cannot overwrite built-in subagent type '${name}'.` };
    }
    const definition: SubagentDefinition = {
      name,
      description,
      systemPrompt,
      enableWriteTools: input.EnableWriteTools === true,
      enableMcpTools: input.EnableMCPTools === true,
      enableSubagentTools: input.EnableSubagentTools === true,
      isBuiltin: false,
    };
    this.definitions.set(name, definition);
    return { ok: true, definition };
  }

  registerSkillAgents(
    agents: ReadonlyArray<SkillSubagentSpecInput>,
    options?: RegisterSkillAgentsOptions
  ): SubagentDefinition[] {
    const allowWrite = options?.allowSkillWriteAgents === true;
    const builtinLowerNames = new Set(
      [...this.definitions.values()]
        .filter((def) => def.isBuiltin)
        .map((def) => def.name.toLowerCase())
    );
    const registered: SubagentDefinition[] = [];

    for (const agent of agents) {
      const name = normalizeSkillAgentName(agent.name);
      if (!name) continue;
      if (builtinLowerNames.has(name.toLowerCase())) continue;
      const existing = this.definitions.get(name);
      if (existing?.isBuiltin) continue;

      const rawTools = Array.isArray(agent.tools)
        ? agent.tools
            .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
            .map((t) => t.trim())
        : [];
      const requestsWrite = rawTools.some((tool) => SKILL_WRITE_TOOL_NAMES.has(tool));
      const enableWriteTools = allowWrite && requestsWrite;

      const mappedReadonly = new Set<string>();
      for (const tool of rawTools) {
        const mapped = SAFE_SKILL_READONLY_TOOL_MAP[tool];
        if (mapped) {
          mappedReadonly.add(mapped);
        }
      }
      const builtinToolNames =
        mappedReadonly.size > 0 ? [...mappedReadonly] : [...DEFAULT_SKILL_READONLY_BUILTIN_TOOLS];

      const skillName =
        typeof agent.skillName === "string" && agent.skillName.trim()
          ? agent.skillName.trim().slice(0, 120)
          : undefined;
      const description =
        (typeof agent.description === "string" ? agent.description.trim().slice(0, 2_000) : "") ||
        (skillName
          ? `Specialist subagent provided by skill '${skillName}'.`
          : "Skill-defined specialist subagent.");
      const systemPrompt =
        (typeof agent.systemPrompt === "string"
          ? agent.systemPrompt.trim().slice(0, 12_000)
          : "") || description;

      const definition: SubagentDefinition = {
        name,
        description,
        systemPrompt,
        enableWriteTools,
        enableMcpTools: false,
        enableSubagentTools: false,
        builtinToolNames,
        isBuiltin: false,
        isSkillAgent: true,
        ...(skillName ? { skillName } : {}),
      };
      this.definitions.set(name, definition);
      registered.push(definition);
    }

    return registered;
  }

  formatAvailableTypesSummary(options?: { includeBuiltins?: boolean }): string {
    const includeBuiltins = options?.includeBuiltins === true;
    return [...this.definitions.values()]
      .filter((def) => includeBuiltins || !def.isBuiltin)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((def) => {
        const summary = def.description.replace(/\s+/g, " ").trim().slice(0, 240);
        return `- ${def.name}: ${summary}`;
      })
      .join("\n");
  }

  get(typeName: string): SubagentDefinition | undefined {
    return this.definitions.get(typeName.trim());
  }

  list(): SubagentDefinition[] {
    return [...this.definitions.values()];
  }
}

function assertSafeSegment(raw: string, label: string): string {
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed === "." ||
    trimmed === ".." ||
    trimmed.includes("..") ||
    !SAFE_SEGMENT_RE.test(trimmed)
  ) {
    throw new Error(`Invalid ${label} for subagent workspace.`);
  }
  return trimmed;
}

function isInsideRoot(root: string, target: string): boolean {
  const rel = path.relative(path.resolve(root), path.resolve(target));
  return rel === "" || (!rel.startsWith(`..${path.sep}`) && rel !== ".." && !path.isAbsolute(rel));
}

async function copyWorkspaceSnapshot(srcDir: string, destDir: string): Promise<void> {
  let fileCount = 0;
  let totalBytes = 0;

  const walk = async (src: string, dest: string): Promise<void> => {
    let entries;
    try {
      entries = await fs.readdir(src, { withFileTypes: true });
    } catch {
      return;
    }
    await fs.mkdir(dest, { recursive: true });
    for (const entry of entries) {
      if (entry.isSymbolicLink() || IGNORED_COPY_NAMES.has(entry.name)) continue;
      if (entry.name.toLowerCase().startsWith(".env")) continue;
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);
      if (entry.isDirectory()) {
        await walk(srcPath, destPath);
      } else if (entry.isFile()) {
        const stat = await fs.stat(srcPath);
        if (fileCount >= MAX_BRANCH_COPY_FILES || totalBytes + stat.size > MAX_BRANCH_COPY_BYTES) {
          continue;
        }
        fileCount += 1;
        totalBytes += stat.size;
        await fs.copyFile(srcPath, destPath);
      }
    }
  };

  await walk(srcDir, destDir);
}

async function hasGitRepo(dir: string): Promise<boolean> {
  try {
    const stat = await fs.stat(path.join(dir, ".git"));
    return stat.isDirectory() || stat.isFile();
  } catch {
    return false;
  }
}

/**
 * Provisions a workspace directory for a subagent according to Workspace mode:
 * - "inherit": shares parentWorkspaceDir directly (not deleted on kill).
 * - "branch": isolated workspace copy seeded from parentWorkspaceDir (deleted on kill).
 * - "share": isolated working copy via git worktree when parent is a git repo,
 *   or seeded working copy when not (deleted on kill).
 */
export async function prepareSubagentWorkspace(params: {
  mode: SubagentWorkspaceMode;
  parentBaseDir: string;
  parentWorkspaceDir: string;
  subagentConversationId: string;
}): Promise<SubagentWorkspaceHandle> {
  if (params.mode === "inherit") {
    await fs.mkdir(params.parentWorkspaceDir, { recursive: true });
    return {
      mode: "inherit",
      workspaceDir: params.parentWorkspaceDir,
    };
  }

  const safeId = assertSafeSegment(params.subagentConversationId, "subagentConversationId");
  const subagentsRoot = path.resolve(params.parentBaseDir, "subagents");
  const isolatedRootDir = path.resolve(subagentsRoot, safeId);
  if (!isInsideRoot(subagentsRoot, isolatedRootDir)) {
    throw new Error("Subagent workspace escapes sandbox root.");
  }

  const workspaceDir = path.join(isolatedRootDir, "workspace");
  await fs.mkdir(isolatedRootDir, { recursive: true });

  if (params.mode === "share" && (await hasGitRepo(params.parentWorkspaceDir))) {
    try {
      await execFileAsync(
        "git",
        ["-C", params.parentWorkspaceDir, "worktree", "add", "--detach", workspaceDir],
        { timeout: 10_000 }
      );
      return {
        mode: "share",
        workspaceDir,
        isolatedRootDir,
        isGitWorktree: true,
      };
    } catch {
      // Fall back to snapshot copy when repo has no commits or worktree fails
    }
  }

  await fs.mkdir(workspaceDir, { recursive: true });
  await copyWorkspaceSnapshot(params.parentWorkspaceDir, workspaceDir);
  return {
    mode: params.mode,
    workspaceDir,
    isolatedRootDir,
    isGitWorktree: false,
  };
}

/**
 * Cleans up an isolated ("branch" or "share") subagent workspace on kill.
 * Never deletes a shared "inherit" workspace.
 */
export async function cleanupSubagentWorkspace(
  handle: Pick<
    SubagentWorkspaceHandle,
    "mode" | "workspaceDir" | "isolatedRootDir" | "isGitWorktree"
  >,
  parentWorkspaceDir?: string
): Promise<void> {
  if (handle.mode === "inherit" || !handle.isolatedRootDir) {
    return;
  }
  if (handle.isGitWorktree && parentWorkspaceDir) {
    try {
      await execFileAsync(
        "git",
        ["-C", parentWorkspaceDir, "worktree", "remove", "--force", handle.workspaceDir],
        { timeout: 10_000 }
      );
    } catch {
      // Proceed to filesystem cleanup
    }
  }
  await fs.rm(handle.isolatedRootDir, { recursive: true, force: true });
}
