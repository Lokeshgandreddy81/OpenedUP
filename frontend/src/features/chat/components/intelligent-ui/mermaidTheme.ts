export const MERMAID_THEME_CSS = `
    .background { fill: transparent !important; }
    .node rect, .node circle, .node ellipse, .node polygon {
      rx: 8px !important;
      ry: 8px !important;
      fill-opacity: 1 !important;
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.10)) !important;
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1) !important;
    }
    .node path {
      fill-opacity: 1 !important;
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.10)) !important;
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1) !important;
    }
    .node .label, .node .label text, .node .label tspan, .node text, .node tspan, .node .nodeLabel {
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif !important;
      font-weight: 600 !important;
      font-size: 12.5px !important;
      line-height: 1.35 !important;
      text-align: center !important;
      opacity: 1 !important;
      visibility: visible !important;
      text-shadow: none !important;
      stroke: none !important;
      -webkit-text-stroke: 0 !important;
    }
    .sara-dark-node .label,
    .sara-dark-node .label text,
    .sara-dark-node .label tspan,
    .sara-dark-node text,
    .sara-dark-node tspan,
    .sara-dark-node .nodeLabel {
      fill: #ffffff !important;
      color: #ffffff !important;
    }
    .cluster rect {
      rx: 12px !important;
      ry: 12px !important;
      stroke: #cbd5e1 !important;
      stroke-width: 1px !important;
      stroke-dasharray: 4 4 !important;
      fill: rgba(248, 250, 252, 0.5) !important;
    }
    .cluster text {
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif !important;
      font-weight: 600 !important;
      font-size: 11px !important;
      fill: #475569 !important;
      text-transform: uppercase !important;
      letter-spacing: 0.06em !important;
    }
    .cluster .nodeLabel {
      color: #475569 !important;
      fill: #475569 !important;
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif !important;
      font-size: 11px !important;
      font-weight: 600 !important;
      opacity: 1 !important;
      text-transform: uppercase !important;
      letter-spacing: 0.06em !important;
    }
    .edgePath path.path,
    .messageLine0,
    .messageLine1,
    .loopLine,
    .actor-line {
      fill: none !important;
      stroke: #64748b !important;
      stroke-width: 1.75px !important;
      stroke-linecap: round !important;
      stroke-linejoin: round !important;
    }
    .marker {
      fill: #64748b !important;
      stroke: #64748b !important;
    }
    .edgeLabel {
      background-color: transparent !important;
      overflow: visible !important;
    }
    .edgeLabel rect,
    .edgeLabel .labelBkg,
    rect.labelBkg {
      fill: #ffffff !important;
      fill-opacity: 1 !important;
      stroke: #e2e8f0 !important;
      stroke-width: 1px !important;
      rx: 6px !important;
      ry: 6px !important;
      filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.05)) !important;
    }
    .edgeLabel text,
    .edgeLabel tspan,
    .messageText,
    .labelText {
      fill: #0f172a !important;
      color: #0f172a !important;
      font-size: 11px !important;
      font-weight: 600 !important;
      stroke: none !important;
      stroke-width: 0 !important;
      text-shadow: none !important;
    }
    .actor text,
    text.actor {
      font-size: 14.5px !important;
      font-weight: 600 !important;
    }
  `;

export function classifyNode(id: string, label: string): { fill: string; stroke: string; text: string } {
  const combined = `${id} ${label}`.toLowerCase();
  if (/objective|outcome|competenc/i.test(combined)) {
    return { fill: "#B45309", stroke: "transparent", text: "#FFFFFF" };
  }
  if (/lesson|lecture|topic/i.test(combined)) {
    return { fill: "#047857", stroke: "transparent", text: "#FFFFFF" };
  }
  if (/module|unit|chapter/i.test(combined)) {
    return { fill: "#6D28D9", stroke: "transparent", text: "#FFFFFF" };
  }
  if (/course|program|curriculum/i.test(combined)) {
    return { fill: "#1D4ED8", stroke: "transparent", text: "#FFFFFF" };
  }
  if (
    /client|web|mobile|frontend|browser|user|ui|app\b|device|viewer/i.test(combined) &&
    !/service|backend|api|server|cluster/i.test(combined)
  ) {
    return { fill: "#1D4ED8", stroke: "transparent", text: "#FFFFFF" };
  }
  if (/gateway|proxy|ingress|router|edge|nginx|loadbalancer|envoy|traefik/i.test(combined)) {
    return { fill: "#1E293B", stroke: "transparent", text: "#FFFFFF" };
  }
  if (/auth|identity|jwt|oauth|security|login|session|permission|iam|rbac/i.test(combined)) {
    return { fill: "#6D28D9", stroke: "transparent", text: "#FFFFFF" };
  }
  if (/cache|redis|memcache|in-memory|hazelcast/i.test(combined)) {
    return { fill: "#047857", stroke: "transparent", text: "#FFFFFF" };
  }
  if (
    /db|database|postgres|mysql|mongo|sql|primary|replica|storage|sqlite|s3|blob/i.test(combined)
  ) {
    return { fill: "#B45309", stroke: "transparent", text: "#FFFFFF" };
  }
  if (/queue|kafka|rabbit|sqs|event|pubsub|stream|broker|topic/i.test(combined)) {
    return { fill: "#C2410C", stroke: "transparent", text: "#FFFFFF" };
  }
  if (/service|backend|core|worker|engine|api|server|microservice|appservice/i.test(combined)) {
    return { fill: "#1E3A8A", stroke: "transparent", text: "#FFFFFF" };
  }
  return { fill: "#1E293B", stroke: "transparent", text: "#FFFFFF" };
}

const RESERVED_FLOWCHART_IDS = new Set([
  "subgraph",
  "end",
  "graph",
  "flowchart",
  "classdef",
  "class",
  "style",
  "linkstyle",
  "click",
  "direction",
  "tb",
  "td",
  "bt",
  "lr",
  "rl",
]);

/**
 * Extracts flowchart node IDs and labels accurately across quoted shapes with
 * nested brackets/parentheses (e.g. Check{"Is [v2] (valid)?"}), decision diamonds,
 * cylinders, and subgraph bodies, while excluding subgraph IDs and directives.
 */
export function extractFlowchartNodes(source: string): Map<string, string> {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const subgraphIds = new Set<string>();
  const bodyLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("%%")) continue;
    const sgMatch = /^subgraph\s+([A-Za-z][A-Za-z0-9_.-]*)/i.exec(trimmed);
    if (sgMatch?.[1]) {
      subgraphIds.add(sgMatch[1]);
      continue;
    }
    if (/^(?:flowchart|graph|direction|end|style|classDef|class|linkStyle|click)\b/i.test(trimmed)) {
      continue;
    }
    bodyLines.push(trimmed);
  }

  const nodes = new Map<string, string>();
  const add = (id: string, label: string) => {
    const cleanId = id.trim();
    if (
      !cleanId ||
      RESERVED_FLOWCHART_IDS.has(cleanId.toLowerCase()) ||
      subgraphIds.has(cleanId)
    ) {
      return;
    }
    const cleanLabel = label.trim() || cleanId;
    const existing = nodes.get(cleanId);
    if (!existing || (existing === cleanId && cleanLabel !== cleanId)) {
      nodes.set(cleanId, cleanLabel);
    }
  };

  // Match quoted labels with nested brackets/parentheses/braces and escaped quotes first
  const quotedShapeRe =
    /(?:^|[\s;>\-&|])([A-Za-z][A-Za-z0-9_.-]*)\s*(?:\[\[|\[\(|\(\[|\[\/|\[\\|\(\(|\{\{|\[|\(|\{|>)\s*"((?:\\.|[^"\\])*)"\s*(?:\/\]|\\\]|\]\]|\)\]|\]\)|\)\)|\}\}|\]|\)|\})/g;
  // Match unquoted shapes (no nested closing bracket)
  const unquotedShapeRe =
    /(?:^|[\s;>\-&|])([A-Za-z][A-Za-z0-9_.-]*)\s*(?:\[\[|\[\(|\(\[|\[\/|\[\\|\(\(|\{\{|\[|\(|\{|>)\s*([^"'\]})>\n]+?)\s*(?:\/\]|\\\]|\]\]|\)\]|\]\)|\)\)|\}\}|\]|\)|\})/g;
  // Match bare node IDs on either side of an arrow
  const bareArrowRe =
    /(?:^|[\s;])([A-Za-z][A-Za-z0-9_.-]*)(?:\s*(?:\[\[|\[\(|\(\[|\[\/|\[\\|\(\(|\{\{|\[|\(|\{|>)\s*(?:"[^"]*"|[^\]})>\n]+?)\s*(?:\/\]|\\\]|\]\]|\)\]|\]\)|\)\)|\}\}|\]|\)|\}))?\s*(?:-->|---|==>|-\.->|<-->|--[ox]|[ox]--|<--|<==)\s*(?:\|[^|\n]*\|\s*|["'][^"'\n]*["']\s*)?([A-Za-z][A-Za-z0-9_.-]*)/g;

  for (const line of bodyLines) {
    let match: RegExpExecArray | null;
    quotedShapeRe.lastIndex = 0;
    while ((match = quotedShapeRe.exec(line)) !== null) {
      add(match[1]!, match[2]!);
    }
    unquotedShapeRe.lastIndex = 0;
    while ((match = unquotedShapeRe.exec(line)) !== null) {
      add(match[1]!, match[2]!);
    }
    bareArrowRe.lastIndex = 0;
    while ((match = bareArrowRe.exec(line)) !== null) {
      add(match[1]!, match[1]!);
      add(match[2]!, match[2]!);
    }
  }

  return nodes;
}

export function beautifyMermaidChart(rawChart: string): string {
  const chart = rawChart.trim();

  // Only inject Sara dark node styles on flowcharts/graphs; leave classDiagram,
  // stateDiagram-v2, erDiagram, sequenceDiagram, mindmap, gitGraph with native readable colors.
  if (!/(?:^|\n)\s*(?:graph|flowchart)\b/i.test(chart)) {
    return chart;
  }

  const lines = chart.split("\n");
  const filteredLines = lines.filter(
    (line) => !/^\s*(?:style|classDef|class|linkStyle)\s+/i.test(line)
  );
  const cleanBody = filteredLines.join("\n");
  const nodes = extractFlowchartNodes(cleanBody);
  if (nodes.size === 0) return chart;

  const generatedStyles: string[] = [];
  const styledIds: string[] = [];
  for (const [id, label] of nodes.entries()) {
    const style = classifyNode(id, label);
    generatedStyles.push(
      `  style ${id} fill:${style.fill},stroke:${style.stroke},stroke-width:1.5px,color:${style.text}`
    );
    styledIds.push(id);
  }
  generatedStyles.push(`  class ${styledIds.join(",")} sara-dark-node`);

  return [...filteredLines, ...generatedStyles].join("\n");
}

const MERMAID_ERROR_SVG_RE =
  /aria-roledescription\s*=\s*["']error["']|class\s*=\s*["'][^"']*\berror-(?:icon|text)\b|Syntax\s+error\s+in\s+text|mermaid\s+version\s+\d/i;

function normalizeForLabelMatch(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\\"/g, '"')
    .replace(/#quot;|&quot;/gi, '"')
    .replace(/#amp;|&amp;/gi, "&")
    .replace(/#lt;|&lt;/gi, "<")
    .replace(/#gt;|&gt;/gi, ">")
    .replace(/#apos;|&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => {
      const cp = Number.parseInt(hex, 16);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : " ";
    })
    .replace(/(?:&#|#)(\d+);/g, (_m, dec: string) => {
      const cp = Number.parseInt(dec, 10);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : " ";
    })
    .replace(/\*\*|__|~~|`/g, "")
    .replace(/(^|\s)\*([^*]+)\*(?=\s|$)/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Checks whether a mounted SVG element collapsed to an unusable bounding box (e.g. 0x0 in Safari).
 */
export function isRenderedSvgCollapsed(rect: { width: number; height: number }): boolean {
  return (
    !Number.isFinite(rect.width) ||
    !Number.isFinite(rect.height) ||
    rect.width < 8 ||
    rect.height < 8
  );
}

/**
 * Validates the actual rendered Mermaid SVG output:
 * 1. Confirms a valid <svg> element with positive viewBox dimensions.
 * 2. Rejects Mermaid's built-in syntax-error / bomb SVG ("Syntax error in text", error-icon/error-text).
 * 3. Confirms visible text labels exist and, for flowcharts with >= 2 declared nodes,
 *    verifies that at least `minLabelCoverage` (default 50%) of expected node labels appear in the SVG.
 */
export function validateRenderedMermaidSvg(
  svg: string,
  source: string,
  options?: { minLabelCoverage?: number }
): { valid: boolean; reason?: string } {
  if (!svg || !/<svg\b/i.test(svg)) {
    return { valid: false, reason: "Renderer did not produce an SVG element." };
  }
  if (MERMAID_ERROR_SVG_RE.test(svg)) {
    return { valid: false, reason: "Mermaid rendered a syntax error SVG instead of a valid diagram." };
  }
  const viewBox = /\bviewBox="[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)"/i.exec(svg);
  const width = Number(viewBox?.[1]);
  const height = Number(viewBox?.[2]);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { valid: false, reason: "Rendered SVG has an invalid or zero-size viewBox." };
  }

  // Extract visible text from SVG text/tspan/HTML label nodes
  const textMatches = [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/gi)]
    .map((m) => normalizeForLabelMatch(m[1] ?? ""))
    .filter((value) => value.length > 0);
  if (textMatches.length === 0 && source.trim().length > 0) {
    return { valid: false, reason: "Rendered diagram SVG contains no visible text labels." };
  }

  // For flowcharts/graphs, compare rendered text against expected node labels
  if (/(?:^|\n)\s*(?:graph|flowchart)\b/i.test(source)) {
    const expectedNodes = extractFlowchartNodes(source);
    if (expectedNodes.size >= 2) {
      const expectedLabels = [...expectedNodes.values()]
        .map(normalizeForLabelMatch)
        .filter(Boolean);
      // A label only matches when all of its meaningful words appear together in
      // one rendered SVG text element. Match labels to distinct elements so a
      // shared prefix (for example, "Service") cannot validate several nodes.
      const candidates = expectedLabels.map((label) => {
        const tokens = label.split(/\s+/).filter((token) => token.length >= 3);
        return textMatches.flatMap((rendered, index) => {
          const matches = tokens.length > 0
            ? tokens.every((token) => rendered.includes(token))
            : rendered.includes(label);
          return matches ? [index] : [];
        });
      });
      const matchedRenderedLabel = new Map<number, number>();
      const assign = (expectedIndex: number, visited: Set<number>): boolean => {
        for (const renderedIndex of candidates[expectedIndex] ?? []) {
          if (visited.has(renderedIndex)) continue;
          visited.add(renderedIndex);
          const existingExpected = matchedRenderedLabel.get(renderedIndex);
          if (existingExpected === undefined || assign(existingExpected, visited)) {
            matchedRenderedLabel.set(renderedIndex, expectedIndex);
            return true;
          }
        }
        return false;
      };
      let matched = 0;
      expectedLabels.forEach((_label, index) => {
        if (assign(index, new Set())) matched += 1;
      });
      const coverage = matched / expectedNodes.size;
      const minCoverage = options?.minLabelCoverage ?? 0.8;
      if (coverage < minCoverage) {
        return {
          valid: false,
          reason: `Rendered flowchart is missing node labels (${matched}/${expectedNodes.size} expected labels visible).`,
        };
      }
    }
  }

  return { valid: true };
}
