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

function unwrapEnvelope(value: unknown): RecordValue | undefined {
  let current = record(value);
  for (let depth = 0; current && depth < 3; depth += 1) {
    const nested = record(current.visualization ?? current.data);
    if (!nested || nested === current) break;
    current = { ...current, ...nested };
  }
  return current;
}

const SPECIALIZED_BLOCK_KINDS = new Set([
  "project_health",
  "assumption_test",
  "intelligence_activity",
  "dependency_explorer",
  "constraint_tracker",
  "stakeholder_impact",
  "plan_consistency",
  "decision_brief",
  "risk_scenario",
  "decision_guide",
]);

function snakeKeyToCamel(key: string): string {
  return key.replace(/_([a-z])/g, (_, ch: string) => ch.toUpperCase());
}

function normalizeSpecializedKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeSpecializedKeys);
  const obj = record(value);
  if (!obj) return value;
  const out: RecordValue = {};
  for (const [key, val] of Object.entries(obj)) {
    const camel = snakeKeyToCamel(key);
    const targetKey = key in out || !(camel in obj) ? camel : key;
    if (!(targetKey in out)) {
      out[targetKey] = normalizeSpecializedKeys(val);
    }
  }
  return out;
}

function longestBacktickRun(value: string): number {
  let max = 0;
  for (const match of value.matchAll(/`+/g)) {
    if (match[0].length > max) max = match[0].length;
  }
  return max;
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

const COMPOSITE_BLOCK_KINDS = new Set([
  ...SPECIALIZED_BLOCK_KINDS,
  "diagram",
  "steps",
  "plan",
  "comparison",
  "questionnaire",
]);

function normalizeDiagramDirection(value: unknown): "LR" | "TB" {
  const dir = typeof value === "string" ? value.trim().toUpperCase() : "";
  return dir === "TB" || dir === "TD" ? "TB" : "LR";
}

function normalizeDiagramNodes(rawNodes: unknown): unknown {
  if (!Array.isArray(rawNodes)) return rawNodes;
  return rawNodes.map((entry) => {
    const node = record(entry);
    if (!node) return entry;
    const title = text(node.title) ?? text(node.label) ?? text(node.name);
    const detail =
      text(node.detail) ?? text(node.description) ?? text(node.subtitle) ?? text(node.body);
    return {
      ...node,
      ...(title ? { title } : {}),
      ...(detail ? { detail } : {}),
    };
  });
}

function normalizeDiagramEdges(rawEdges: unknown): unknown {
  if (!Array.isArray(rawEdges)) return rawEdges;
  return rawEdges.map((entry) => {
    const edge = record(entry);
    if (!edge) return entry;
    const from = text(edge.from) ?? text(edge.source);
    const to = text(edge.to) ?? text(edge.target);
    const label = text(edge.label) ?? text(edge.title) ?? text(edge.text);
    return {
      ...edge,
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      ...(label ? { label } : {}),
    };
  });
}

function normalizeBlocks(raw: RecordValue): unknown[] {
  const source = [raw.blocks, raw.slides, raw.sections, raw.panels, raw.cards].find(Array.isArray);
  if (Array.isArray(source)) {
    return source.slice(0, 12).map((value) => {
      const block = record(value);
      if (!block) return value;
      const kind =
        typeof block.kind === "string"
          ? block.kind
          : typeof block.type === "string"
            ? block.type
            : undefined;
      if (kind) {
        if (kind === "text" || kind === "callout") {
          const body = text(
            block.body ?? block.content ?? block.text ?? block.description ?? block.summary
          );
          const title = text(block.title ?? block.heading);
          return body ? { ...block, kind, ...(title ? { title } : {}), body } : { ...block, kind };
        }
        // Normalize common minor variations on explicit kinds
        if (kind === "diagram") {
          return {
            ...block,
            kind,
            direction: normalizeDiagramDirection(block.direction),
            nodes: normalizeDiagramNodes(block.nodes),
            edges: normalizeDiagramEdges(block.edges),
          };
        }
        if (SPECIALIZED_BLOCK_KINDS.has(kind)) {
          const normalized = normalizeSpecializedKeys({ ...block, kind }) as RecordValue;
          if ("type" in normalized && normalized.type === kind) {
            delete normalized.type;
          }
          return normalized;
        }
        return { ...block, kind };
      }
      if (Array.isArray(block.nodes) && Array.isArray(block.edges)) {
        return {
          kind: "diagram",
          title: text(block.title),
          direction: normalizeDiagramDirection(block.direction),
          nodes: normalizeDiagramNodes(block.nodes),
          edges: normalizeDiagramEdges(block.edges),
        };
      }
      if (Array.isArray(block.steps)) {
        return { kind: "steps", title: text(block.title), steps: block.steps };
      }
      if (Array.isArray(block.items)) {
        return { kind: "comparison", title: text(block.title), items: block.items };
      }
      if (block.chart && typeof block.chart === "object") {
        return { kind: "chart", chart: block.chart };
      }
      const body = text(
        block.body ?? block.content ?? block.text ?? block.description ?? block.summary
      );
      if (
        typeof block.tone === "string" &&
        ["insight", "example", "caution"].includes(block.tone) &&
        body
      ) {
        return {
          kind: "callout",
          tone: block.tone,
          title: text(block.title ?? block.heading),
          body,
        };
      }
      return body ? { kind: "text", title: text(block.title ?? block.heading), body } : value;
    });
  }

  if (Array.isArray(raw.nodes) && Array.isArray(raw.edges)) {
    return [
      {
        kind: "diagram",
        title: text(raw.diagramTitle),
        direction: normalizeDiagramDirection(raw.direction),
        nodes: normalizeDiagramNodes(raw.nodes),
        edges: normalizeDiagramEdges(raw.edges),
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
  const raw = unwrapEnvelope(value);
  if (!raw) return undefined;

  const declaredType = typeof raw.type === "string" ? raw.type : undefined;
  const rawKind = typeof raw.kind === "string" ? raw.kind : undefined;
  const hasExplicitBlocks = [raw.blocks, raw.slides, raw.sections, raw.panels, raw.cards].some(
    Array.isArray
  );
  const isTopLevelSpecializedBlock =
    !hasExplicitBlocks && Boolean(rawKind && COMPOSITE_BLOCK_KINDS.has(rawKind));
  const hasNonCompositeVisualShape =
    Array.isArray(raw.series) ||
    Array.isArray(raw.processes) ||
    Array.isArray(raw.timeline) ||
    Array.isArray(raw.states) ||
    Array.isArray(raw.stages) ||
    Array.isArray(raw.columns) ||
    Array.isArray(raw.headers) ||
    Array.isArray(raw.array) ||
    typeof raw.expression === "string" ||
    Boolean(raw.ui && typeof raw.ui === "object");
  const hasPresentationShape =
    hasExplicitBlocks ||
    isTopLevelSpecializedBlock ||
    (Array.isArray(raw.nodes) && Array.isArray(raw.edges));
  if (hasNonCompositeVisualShape && !hasExplicitBlocks) {
    return undefined;
  }
  if (!presentationHint(declaredType) && !presentationHint(hint) && !hasPresentationShape) {
    return undefined;
  }

  const blockSource = isTopLevelSpecializedBlock ? { ...raw, blocks: [raw] } : raw;
  const subtitle = text(raw.subtitle);
  return {
    type: "composite",
    title: text(raw.title ?? raw.name) ?? "Learning presentation",
    ...(subtitle ? { subtitle } : {}),
    blocks: normalizeBlocks(blockSource),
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
  // Handle 3+ backticks with matching closing fence length, optional leading indentation, multi-line and compact single-line JSON fences
  const fencePattern =
    /^ {0,3}(`{3,})([^\r\n`]*)(?:\r?\n([\s\S]*?)\r?\n|[ \t]+(\{[^\r\n]*\}))[ \t]*\1[ \t]*$/gm;
  let presentationCount = 0;
  const normalizedContent = content.replace(
    fencePattern,
    (
      fence: string,
      _ticks: string,
      language: string,
      multilineBody: string | undefined,
      inlineBody: string | undefined
    ) => {
      const hint = language.trim();
      if (
        !/^(?:sara-ui(?::[\w-]+)?|json(?::[\w-]+)?|presentation|slides?|infographic)$/i.test(hint)
      ) {
        return fence;
      }
      const rawBody = (multilineBody ?? inlineBody ?? "").trim();
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawBody);
      } catch {
        try {
          parsed = JSON.parse(rawBody.replace(/,\s*([\]}])/g, "$1"));
        } catch {
          return fence;
        }
      }
      const payload = parseCompositePresentationInput(parsed, hint);
      if (!payload) return fence;
      presentationCount += 1;
      const serialized = JSON.stringify(payload, null, 2);
      const outTicks = "`".repeat(Math.max(3, longestBacktickRun(serialized) + 1));
      return `${outTicks}sara-ui:composite\n${serialized}\n${outTicks}`;
    }
  );

  return { content: normalizedContent, presentationCount };
}
