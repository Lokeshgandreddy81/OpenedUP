import { CompositePresentationPayloadSchema } from "../schemas/intelligentUi.js";

type RecordValue = Record<string, unknown>;

function record(value: unknown): RecordValue | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as RecordValue)
    : undefined;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function presentationHint(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const normalized = value
    .toLowerCase()
    .replace(/^(sara-ui:|json:|ui:)/, "")
    .replace(/[-_ ]/g, "");
  return [
    "composite",
    "presentation",
    "presentations",
    "slide",
    "slides",
    "slidedeck",
    "deck",
    "infographic",
    "infographics",
    "storyboard",
    "visual",
  ].includes(normalized);
}

function normalizeBlocks(raw: RecordValue): unknown[] {
  const source = [raw.blocks, raw.slides, raw.sections, raw.panels, raw.cards].find(Array.isArray);
  if (Array.isArray(source)) {
    return source.slice(0, 12).map((value) => {
      const block = record(value);
      if (!block || typeof block.kind === "string") return value;
      if (Array.isArray(block.nodes) && Array.isArray(block.edges)) {
        return {
          kind: "diagram",
          title: text(block.title),
          direction: block.direction === "TB" ? "TB" : "LR",
          nodes: block.nodes,
          edges: block.edges,
        };
      }
      if (Array.isArray(block.steps)) {
        return { kind: "steps", title: text(block.title), steps: block.steps };
      }
      if (block.chart && typeof block.chart === "object") {
        return { kind: "chart", chart: block.chart };
      }
      const body = text(
        block.body ?? block.content ?? block.text ?? block.description ?? block.summary
      );
      return body ? { kind: "text", title: text(block.title ?? block.heading), body } : value;
    });
  }

  if (Array.isArray(raw.nodes) && Array.isArray(raw.edges)) {
    return [
      {
        kind: "diagram",
        title: text(raw.diagramTitle),
        direction: raw.direction === "TB" ? "TB" : "LR",
        nodes: raw.nodes,
        edges: raw.edges,
      },
    ];
  }
  return [];
}

/** Normalize common model-produced presentation envelopes into the shared safe payload. */
export function normalizeCompositePresentationInput(
  value: unknown,
  hint?: string
): unknown | undefined {
  const raw = record(value);
  if (!raw) return undefined;

  const declaredType = typeof raw.type === "string" ? raw.type : undefined;
  const hasPresentationShape =
    [raw.blocks, raw.slides, raw.sections, raw.panels, raw.cards].some(Array.isArray) ||
    (Array.isArray(raw.nodes) && Array.isArray(raw.edges));
  if (!presentationHint(declaredType) && !presentationHint(hint) && !hasPresentationShape) {
    return undefined;
  }

  const subtitle = text(raw.subtitle);
  return {
    type: "composite",
    title: text(raw.title ?? raw.name) ?? "Learning presentation",
    ...(subtitle ? { subtitle } : {}),
    blocks: normalizeBlocks(raw),
  };
}

export function parseCompositePresentationInput(
  value: unknown,
  hint?: string
): unknown | undefined {
  const normalized = normalizeCompositePresentationInput(value, hint);
  if (normalized === undefined) return undefined;
  const parsed = CompositePresentationPayloadSchema.safeParse(normalized);
  return parsed.success ? parsed.data : undefined;
}

/** Canonicalize all valid model presentation fences before the response reaches chat rendering. */
export function canonicalizeCompositePresentationFences(content: string): {
  content: string;
  presentationCount: number;
} {
  const fencePattern = /```([^\r\n`]*)\r?\n([\s\S]*?)\r?\n```/g;
  let presentationCount = 0;
  const normalizedContent = content.replace(
    fencePattern,
    (fence: string, language: string, body: string) => {
      const hint = language.trim();
      if (
        !/^(?:sara-ui(?::[\w-]+)?|json(?::[\w-]+)?|presentation|slides?|infographic)$/i.test(hint)
      ) {
        return fence;
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(body);
      } catch {
        return fence;
      }
      const payload = parseCompositePresentationInput(parsed, hint);
      if (!payload) return fence;
      presentationCount += 1;
      return `\`\`\`sara-ui:composite\n${JSON.stringify(payload, null, 2)}\n\`\`\``;
    }
  );

  return { content: normalizedContent, presentationCount };
}
