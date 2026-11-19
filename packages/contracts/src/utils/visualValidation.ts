import {
  ArrayVisualizerPayloadSchema,
  ChartVisualPayloadSchema,
  ComparisonTablePayloadSchema,
  CompositePresentationPayloadSchema,
  ExecutionPipelinePayloadSchema,
  GanttChartPayloadSchema,
  MermaidPayloadSchema,
  ProcessLifecyclePayloadSchema,
} from "../schemas/intelligentUi.js";
import { parseCompositePresentationInput } from "./compositePresentation.js";

export type VisualIntentKind =
  | "none"
  | "diagram"
  | "chart"
  | "presentation"
  | "visual";

export interface ExtractedFence {
  rawFence: string;
  language: string;
  body: string;
  isClosed: boolean;
  startIndex: number;
  endIndex: number;
}

export interface MermaidValidationResult {
  valid: boolean;
  diagramType?: string;
  issues: string[];
}

export interface VisualResponseValidation {
  status: "not_visual" | "valid" | "needs_repair";
  intent: VisualIntentKind;
  validVisualTypes: string[];
  issues: string[];
  hasTruncatedFence: boolean;
  hasOnlyTextPresentation: boolean;
  normalizedContent: string;
}

export const SUPPORTED_MERMAID_HEADER_RE =
  /^\s*(?:flowchart|graph|sequenceDiagram|classDiagram(?:-v2)?|stateDiagram(?:-v2)?|erDiagram|journey|gantt|pie|mindmap|timeline|gitGraph|quadrantChart)\b/i;

const MERMAID_DANGEROUS_RE =
  /<\s*script\b|javascript\s*:|vbscript\s*:|on(?:click|load|error|mouseover|focus)\s*=|data\s*:\s*text\/html/i;

/**
 * Validates Mermaid diagram syntax and structural semantics beyond non-empty text:
 * checks for a supported diagram header, at least one body statement, balanced
 * quotes/brackets/subgraphs (catching truncated output), and disallowed script vectors.
 */
export function validateMermaidSource(source: string): MermaidValidationResult {
  const issues: string[] = [];
  const trimmed = source.replace(/\r\n?/g, "\n").trim();
  if (!trimmed) {
    return { valid: false, issues: ["Mermaid diagram source is empty."] };
  }

  if (MERMAID_DANGEROUS_RE.test(trimmed)) {
    issues.push("Mermaid diagram contains disallowed script or unsafe URL content.");
  }

  // Strip optional %%{init:...}%% directive and %% comments when finding header
  const meaningfulLines = trimmed
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("%%"));

  if (meaningfulLines.length === 0) {
    return { valid: false, issues: ["Mermaid diagram contains only comments."] };
  }

  const headerLine = meaningfulLines[0] ?? "";
  const headerMatch = SUPPORTED_MERMAID_HEADER_RE.exec(headerLine);
  if (!headerMatch) {
    issues.push(
      `Unsupported or missing Mermaid diagram declaration: "${headerLine.slice(0, 60)}".`
    );
  }
  const diagramType = headerMatch?.[0]?.trim().toLowerCase();

  if (meaningfulLines.length < 2) {
    issues.push("Mermaid diagram has a header but no nodes, relationships, or entries.");
  }

  // Check balanced subgraph/end blocks for flowcharts
  if (diagramType === "flowchart" || diagramType === "graph") {
    let subgraphDepth = 0;
    for (const line of meaningfulLines.slice(1)) {
      if (/^subgraph\b/i.test(line)) subgraphDepth += 1;
      else if (/^end\s*$/i.test(line)) subgraphDepth -= 1;
    }
    if (subgraphDepth !== 0) {
      issues.push("Mermaid flowchart has unbalanced subgraph/end blocks (possibly truncated).");
    }
  }

  // Check balanced double quotes on each line (catches truncated labels)
  for (const line of meaningfulLines) {
    const unescapedQuotes = (line.match(/(?<!\\)"/g) ?? []).length;
    if (unescapedQuotes % 2 !== 0) {
      issues.push("Mermaid diagram has an unclosed quoted label (possibly truncated).");
      break;
    }
  }

  // Check trailing dangling connector at end of diagram (common truncation artifact)
  const lastLine = meaningfulLines[meaningfulLines.length - 1] ?? "";
  if (/(?:-->|---|==>|-\.->|<-->|--\|[^|]*)\s*$/.test(lastLine)) {
    issues.push("Mermaid diagram ends with an incomplete edge (possibly truncated).");
  }

  return {
    valid: issues.length === 0,
    ...(diagramType ? { diagramType } : {}),
    issues,
  };
}

/**
 * Splits a compact single-line Mermaid statement safely without breaking
 * HTML entities (like &amp;) or semicolons inside quoted labels.
 */
function splitCompactMermaidStatements(source: string): string {
  const out: string[] = [];
  let current = "";
  let inDouble = false;
  let inSingle = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i]!;
    if (ch === '"' && !inSingle && source[i - 1] !== "\\") {
      inDouble = !inDouble;
      current += ch;
    } else if (ch === "'" && !inDouble && source[i - 1] !== "\\") {
      inSingle = !inSingle;
      current += ch;
    } else if (ch === ";" && !inDouble && !inSingle) {
      // Preserve HTML entity semicolons like &amp; or &#10;
      const before = current.slice(-10);
      if (/&(?:#\d+|#x[0-9a-fA-F]+|[a-zA-Z]+)$/.test(before)) {
        current += ch;
      } else {
        if (current.trim()) out.push(current.trim());
        current = "";
      }
    } else {
      current += ch;
    }
  }
  if (current.trim()) out.push(current.trim());
  return out.join("\n");
}

const MERMAID_LANG_ALIAS_RE = /^(?:mermaid(?::[\w-]+)?|mmd)$/i;
const VISUAL_JSON_LANG_RE =
  /^(?:sara-ui(?::[\w-]+)?|json:[\w-]+|presentation|slides?|infographic|gantt|chart|pie|doughnut|donut|barchart|linechart|areachart)$/i;

function longestBacktickRun(value: string): number {
  let max = 0;
  for (const match of value.matchAll(/`+/g)) {
    if (match[0].length > max) max = match[0].length;
  }
  return max;
}

/**
 * Normalizes provider fence formatting variations once at a shared boundary:
 * - 4+ backtick fences wrapping visual blocks (preserving safe outer length when body contains backticks)
 * - indented fences (up to 3 leading spaces; leaves 4+-space indented Markdown code untouched)
 * - info-string metadata after the language (e.g. ```mermaid title="Auth Flow")
 * - compact single-line Mermaid fences (```mermaid flowchart LR; A-->B ```)
 * - multi-line Mermaid with header on the fence line (```mermaid flowchart TD\nA-->B\n```)
 * - compact single-line sara-ui / visual JSON fences (```sara-ui:chart {...} ```)
 * - Mermaid language aliases (mmd, mermaid:flowchart -> mermaid)
 * - CommonMark closing fence rule (closing fence >= opener ticks, nothing else on line)
 */
export function normalizeVisualFences(content: string): string {
  const text = content.replace(/\r\n?/g, "\n");
  const lines = text.split("\n");
  const output: string[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";

    // Never touch 4+-space indented Markdown code blocks
    if (/^ {4}/.test(line)) {
      output.push(line);
      i += 1;
      continue;
    }

    // 1. Compact single-line Mermaid fence: ```mermaid flowchart LR; A-->B```
    const compactMermaid =
      /^ {0,3}(`{3,})\s*(?:mermaid(?::[\w-]+)?|mmd)[ \t]+([^\n]+?)\1\s*$/i.exec(line);
    if (compactMermaid) {
      const body = splitCompactMermaidStatements((compactMermaid[2] ?? "").trim());
      const outTicks = "`".repeat(Math.max(3, longestBacktickRun(body) + 1));
      output.push(`${outTicks}mermaid`);
      output.push(body);
      output.push(outTicks);
      i += 1;
      continue;
    }

    // 2. Compact single-line visual JSON fence: ```sara-ui:chart {...}```
    const compactJson =
      /^ {0,3}(`{3,})\s*(sara-ui(?::[\w-]+)?|json:[\w-]+|presentation|slides?|infographic|chart|gantt)[ \t]+(\{[^\n]*\}|\[[^\n]*\])\s*\1\s*$/i.exec(
        line
      );
    if (compactJson) {
      const lang = (compactJson[2] ?? "").trim();
      const body = (compactJson[3] ?? "").trim();
      const outTicks = "`".repeat(Math.max(3, longestBacktickRun(body) + 1));
      output.push(`${outTicks}${lang}`);
      output.push(body);
      output.push(outTicks);
      i += 1;
      continue;
    }

    // 3. Multi-line visual fence (supports info-string metadata & header-on-fence-line Mermaid)
    const openMatch = /^ {0,3}(`{3,})\s*([^\s`]+)(?:[ \t]+([^\n`]*))?$/.exec(line);
    if (openMatch) {
      const ticks = openMatch[1] ?? "```";
      const rawLang = (openMatch[2] ?? "").trim();
      const trailingInfo = (openMatch[3] ?? "").trim();
      const isMermaidAlias = MERMAID_LANG_ALIAS_RE.test(rawLang);
      const isVisualJson = VISUAL_JSON_LANG_RE.test(rawLang) || /^json$/i.test(rawLang);

      if (isMermaidAlias || isVisualJson) {
        const normalizedLang = isMermaidAlias ? "mermaid" : rawLang;
        const closeRe = new RegExp(`^ {0,3}\`{${ticks.length},}\\s*$`);
        const inlineCloseRe = new RegExp(`^(.*\\S)\\s*\`{${ticks.length},}\\s*$`);
        const bodyLines: string[] = [];
        let closed = false;

        // If Mermaid diagram header was placed on the fence line (e.g. ```mermaid flowchart TD),
        // move it onto the first line of the body. Ignore non-header metadata like title="Auth Flow".
        if (isMermaidAlias && trailingInfo && SUPPORTED_MERMAID_HEADER_RE.test(trailingInfo)) {
          bodyLines.push(trailingInfo);
        }

        i += 1;
        while (i < lines.length) {
          const cur = lines[i] ?? "";
          if (closeRe.test(cur)) {
            closed = true;
            i += 1;
            break;
          }
          // Only allow inline closing backticks on Mermaid lines (never inside JSON strings)
          if (isMermaidAlias && inlineCloseRe.test(cur)) {
            const m = inlineCloseRe.exec(cur);
            if (m?.[1]) bodyLines.push(m[1]);
            closed = true;
            i += 1;
            break;
          }
          bodyLines.push(cur);
          i += 1;
        }

        const bodyText = bodyLines.join("\n");
        const neededTicks = Math.max(3, longestBacktickRun(bodyText) + 1);
        const outTicks = "`".repeat(neededTicks);
        output.push(`${outTicks}${normalizedLang}`);
        if (bodyLines.length > 0) output.push(...bodyLines);
        if (closed) output.push(outTicks);
        continue;
      }
    }

    output.push(line);
    i += 1;
  }

  return output.join("\n");
}

/**
 * Deterministically extracts all fenced code blocks (closed and unclosed).
 */
export function extractFencedBlocks(content: string): ExtractedFence[] {
  const normalized = content.replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  const blocks: ExtractedFence[] = [];

  let offset = 0;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    const openMatch = /^ {0,3}(`{3,})\s*([^\n`]*)$/.exec(line);
    if (!openMatch) {
      offset += line.length + 1;
      i += 1;
      continue;
    }

    const startIndex = offset;
    const ticks = openMatch[1] ?? "```";
    const language = (openMatch[2] ?? "").trim();
    const closeRe = new RegExp(`^\\s*\`{${ticks.length},}\\s*$`);
    offset += line.length + 1;
    i += 1;

    const bodyLines: string[] = [];
    let isClosed = false;
    while (i < lines.length) {
      const cur = lines[i] ?? "";
      offset += cur.length + 1;
      i += 1;
      if (closeRe.test(cur)) {
        isClosed = true;
        break;
      }
      bodyLines.push(cur);
    }

    const endIndex = Math.min(normalized.length, offset);
    blocks.push({
      rawFence: normalized.slice(startIndex, endIndex),
      language,
      body: bodyLines.join("\n"),
      isClosed,
      startIndex,
      endIndex,
    });
  }

  return blocks;
}

/**
 * Classifies whether the user explicitly requested a visual deliverable and which kind.
 */
export function classifyVisualRequest(request: string): VisualIntentKind {
  const trimmed = request.trim();
  if (!trimmed) return "none";

  const asksForDiagram =
    /\b(?:flowchart|flow\s*chart|diagram|sequence\s*diagram|state\s*diagram|class\s*diagram|er\s*diagram|architecture\s*diagram|mind\s*map|gantt(?:\s*chart)?|lifecycle\s*diagram|pipeline\s*diagram)\b/i.test(
      trimmed
    );
  const asksForChart =
    /\b(?:bar\s*chart|line\s*chart|pie\s*chart|doughnut\s*chart|donut\s*chart|area\s*chart|scatter\s*(?:plot|chart)|radar\s*chart|plot\s+(?:a|the|this)|chart|graph)\b/i.test(
      trimmed
    );
  const asksForPresentation =
    /\b(?:presentation|presentations|slides?|slide\s*deck|infographic|storyboard)\b|\bpresent(?:\s+(?:me|this|it|the|a|an|my|your))?\b/i.test(
      trimmed
    );
  const asksForVisual = /\bvisual(?:ly|ization|isation)?\b/i.test(trimmed);

  if (asksForPresentation) return "presentation";
  if (asksForDiagram) return "diagram";
  if (asksForChart) return "chart";
  if (asksForVisual) return "visual";
  return "none";
}

function tryParseJsonLoose(raw: string): unknown | null {
  try {
    return JSON.parse(raw);
  } catch {
    try {
      const cleaned = raw.replace(/,\s*([\]}])/g, "$1").trim();
      return JSON.parse(cleaned);
    } catch {
      return null;
    }
  }
}

function validateStructuredVisualObject(
  parsed: unknown,
  fenceLanguage: string
): { valid: boolean; type?: string; issues: string[]; isTextOnlyPresentation?: boolean } {
  const hint = fenceLanguage.trim().toLowerCase();

  // Check composite presentation first
  const composite = parseCompositePresentationInput(parsed, hint);
  if (composite) {
    const res = CompositePresentationPayloadSchema.safeParse(composite);
    if (res.success) {
      const hasVisualBlock = res.data.blocks.some(
        (b) => b.kind === "diagram" || b.kind === "chart"
      );
      return {
        valid: true,
        type: "composite",
        issues: [],
        isTextOnlyPresentation: !hasVisualBlock,
      };
    }
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { valid: false, issues: ["Visual JSON payload must be an object."] };
  }

  const obj = parsed as Record<string, unknown>;
  const declared = typeof obj.type === "string" ? obj.type.toLowerCase().trim() : "";
  const subHint = hint.replace(/^(?:sara-ui:|json:|ui:)/, "").trim();

  if (declared === "chart" || ["chart", "pie", "doughnut", "donut", "barchart", "linechart", "areachart"].includes(subHint) || Array.isArray(obj.series)) {
    const res = ChartVisualPayloadSchema.safeParse({ type: "chart", ...obj });
    return res.success
      ? { valid: true, type: "chart", issues: [] }
      : { valid: false, type: "chart", issues: res.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
  }

  if (declared === "gantt" || subHint === "gantt" || Array.isArray(obj.processes)) {
    const res = GanttChartPayloadSchema.safeParse({ type: "gantt", ...obj });
    return res.success
      ? { valid: true, type: "gantt", issues: [] }
      : { valid: false, type: "gantt", issues: res.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
  }

  if (declared === "array_visualization" || declared === "array" || subHint === "array" || Array.isArray(obj.array)) {
    const candidate = { ...obj, type: "array_visualization" };
    const res = ArrayVisualizerPayloadSchema.safeParse(candidate);
    return res.success
      ? { valid: true, type: "array_visualization", issues: [] }
      : { valid: false, type: "array_visualization", issues: res.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
  }

  if (declared === "process_lifecycle" || declared === "lifecycle" || subHint === "lifecycle" || Array.isArray(obj.states)) {
    const res = ProcessLifecyclePayloadSchema.safeParse({ ...obj, type: "process_lifecycle" });
    return res.success
      ? { valid: true, type: "process_lifecycle", issues: [] }
      : { valid: false, type: "process_lifecycle", issues: res.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
  }

  if (declared === "execution_pipeline" || declared === "pipeline" || subHint === "pipeline" || Array.isArray(obj.stages)) {
    const res = ExecutionPipelinePayloadSchema.safeParse({ ...obj, type: "execution_pipeline" });
    return res.success
      ? { valid: true, type: "execution_pipeline", issues: [] }
      : { valid: false, type: "execution_pipeline", issues: res.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
  }

  if (declared === "comparison_table" || declared === "table" || subHint === "table" || (Array.isArray(obj.columns) && Array.isArray(obj.rows))) {
    const res = ComparisonTablePayloadSchema.safeParse({ ...obj, type: "comparison_table" });
    return res.success
      ? { valid: true, type: "comparison_table", issues: [] }
      : { valid: false, type: "comparison_table", issues: res.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
  }

  if (declared === "mermaid" || subHint === "mermaid" || typeof obj.chart === "string") {
    const res = MermaidPayloadSchema.safeParse({ ...obj, type: "mermaid" });
    if (!res.success) {
      return { valid: false, type: "mermaid", issues: res.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
    }
    const mermaidCheck = validateMermaidSource(res.data.chart);
    return mermaidCheck.valid
      ? { valid: true, type: "mermaid", issues: [] }
      : { valid: false, type: "mermaid", issues: mermaidCheck.issues };
  }

  return {
    valid: false,
    issues: [`Unsupported visual block type "${declared || subHint || "unknown"}".`],
  };
}

/**
 * Validates an entire assistant response against the requested visual intent.
 * Separates syntax/schema validation from semantic validation and catches
 * truncated fences, invalid Mermaid, malformed JSON, and text-only cards
 * masquerading as requested diagrams.
 */
export function validateVisualResponse(
  request: string,
  draft: string,
  options?: { finishReason?: string }
): VisualResponseValidation {
  const intent = classifyVisualRequest(request);
  const normalizedContent = normalizeVisualFences(draft);
  const fences = extractFencedBlocks(normalizedContent);

  const validVisualTypes: string[] = [];
  const issues: string[] = [];
  let hasTruncatedFence = false;
  let sawAnyVisualFence = false;
  let hasOnlyTextPresentation = false;
  let compositeWithDiagramOrChart = false;
  let compositeTextOnly = false;

  const isTruncatedByProvider = Boolean(
    options?.finishReason && /^(?:MAX_TOKENS|LENGTH)$/i.test(options.finishReason)
  );

  for (const fence of fences) {
    const lang = fence.language.trim().toLowerCase();
    const isMermaid = lang === "mermaid" || (lang === "gantt" && /^\s*gantt\b/i.test(fence.body));
    const isVisualJson = VISUAL_JSON_LANG_RE.test(lang);
    const isJsonWithVisual =
      lang === "json" &&
      /"(?:type|chartType|series|blocks|processes|states|stages|nodes)"\s*:/.test(fence.body);

    if (!isMermaid && !isVisualJson && !isJsonWithVisual) {
      continue;
    }

    sawAnyVisualFence = true;

    if (!fence.isClosed) {
      hasTruncatedFence = true;
      issues.push(
        `The ${lang || "visual"} block was not closed (truncated response).`
      );
      continue;
    }

    if (isMermaid) {
      const check = validateMermaidSource(fence.body);
      if (check.valid) {
        validVisualTypes.push("mermaid");
      } else {
        issues.push(...check.issues);
      }
      continue;
    }

    const parsed = tryParseJsonLoose(fence.body);
    if (parsed === null) {
      issues.push(`Malformed JSON in \`\`\`${fence.language} visual block.`);
      continue;
    }

    const result = validateStructuredVisualObject(parsed, fence.language);
    if (result.valid && result.type) {
      validVisualTypes.push(result.type);
      if (result.type === "composite") {
        if (result.isTextOnlyPresentation) compositeTextOnly = true;
        else compositeWithDiagramOrChart = true;
      }
    } else {
      issues.push(...result.issues);
    }
  }

  if (intent === "none" && !sawAnyVisualFence) {
    return {
      status: "not_visual",
      intent,
      validVisualTypes,
      issues,
      hasTruncatedFence,
      hasOnlyTextPresentation: false,
      normalizedContent,
    };
  }

  if (isTruncatedByProvider && (hasTruncatedFence || validVisualTypes.length === 0)) {
    issues.push("The model response hit its output token limit before finishing the visual.");
  }

  // If the user explicitly asked for a diagram, a text-only composite card does NOT satisfy it.
  if (
    intent === "diagram" &&
    validVisualTypes.length > 0 &&
    validVisualTypes.every((t) => t === "composite") &&
    compositeTextOnly &&
    !compositeWithDiagramOrChart
  ) {
    hasOnlyTextPresentation = true;
    issues.push(
      "A diagram was requested, but the response only contained a text-only presentation card without a diagram."
    );
  }

  if (intent !== "none" && validVisualTypes.length === 0 && issues.length === 0) {
    issues.push(`No valid supported visual block was found for this ${intent} request.`);
  }

  const isValid =
    validVisualTypes.length > 0 &&
    issues.length === 0 &&
    !hasTruncatedFence &&
    !hasOnlyTextPresentation;

  return {
    status: isValid ? "valid" : "needs_repair",
    intent,
    validVisualTypes,
    issues,
    hasTruncatedFence,
    hasOnlyTextPresentation,
    normalizedContent,
  };
}

// ============================================================================
// HTML & SVG SECURITY SANITIZATION
// ============================================================================

const DANGEROUS_TAG_BLOCKS_RE =
  /<\s*(script|iframe|object|embed|applet|base|meta|link|form|noscript)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const DANGEROUS_VOID_TAGS_RE =
  /<\s*(script|iframe|object|embed|applet|base|meta|link|form)\b[^>]*\/?>/gi;
const FOREIGN_OBJECT_BLOCK_RE =
  /<\s*foreignObject\b[^>]*>[\s\S]*?<\s*\/\s*foreignObject\s*>/gi;
const EVENT_HANDLER_ATTR_RE =
  /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const UNSAFE_URL_ATTR_RE =
  /\s+(href|xlink:href|src|action|formaction)\s*=\s*(?:"\s*(?:javascript|vbscript|data\s*:\s*text\/html|data\s*:\s*image\/svg\+xml)[^"]*"|'\s*(?:javascript|vbscript|data\s*:\s*text\/html|data\s*:\s*image\/svg\+xml)[^']*'|(?:\s*(?:javascript|vbscript):[^\s>]*))/gi;
const CSS_EXPRESSION_RE = /expression\s*\(|url\s*\(\s*['"]?\s*(?:javascript|vbscript|data\s*:\s*text\/html)/gi;

/**
 * Sanitizes HTML markup for static, non-scripted sandboxed preview.
 * Removes scripts, frames, embedded objects, event handlers, and unsafe URLs.
 */
export function sanitizeHtmlForPreview(rawHtml: string): string {
  let clean = rawHtml;
  clean = clean.replace(DANGEROUS_TAG_BLOCKS_RE, "");
  clean = clean.replace(DANGEROUS_VOID_TAGS_RE, "");
  clean = clean.replace(EVENT_HANDLER_ATTR_RE, "");
  clean = clean.replace(UNSAFE_URL_ATTR_RE, "");
  clean = clean.replace(CSS_EXPRESSION_RE, "/* blocked */(");
  return clean;
}

/**
 * Sanitizes SVG markup for safe inline or preview rendering.
 * Strips scripts, foreignObject (unless explicitly preserved for trusted Mermaid),
 * event handlers, external/unsafe href/xlink:href links, and unsafe CSS expressions.
 */
export function sanitizeSvgMarkup(
  rawSvg: string,
  options?: { allowForeignObject?: boolean }
): string {
  let clean = rawSvg;
  clean = clean.replace(DANGEROUS_TAG_BLOCKS_RE, "");
  clean = clean.replace(DANGEROUS_VOID_TAGS_RE, "");
  if (!options?.allowForeignObject) {
    clean = clean.replace(FOREIGN_OBJECT_BLOCK_RE, "");
  }
  clean = clean.replace(EVENT_HANDLER_ATTR_RE, "");
  clean = clean.replace(UNSAFE_URL_ATTR_RE, "");
  clean = clean.replace(CSS_EXPRESSION_RE, "/* blocked */(");
  // Block external remote href/xlink:href inside untrusted SVG (allow internal #fragment refs)
  clean = clean.replace(
    /\s+(xlink:href|href)\s*=\s*(?:"\s*(https?:|\/\/)[^"]*"|'\s*(https?:|\/\/)[^']*')/gi,
    ""
  );
  return clean;
}
