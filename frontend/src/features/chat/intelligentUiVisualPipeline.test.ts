import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  normalizeVisualFences,
  sanitizeHtmlForPreview,
  sanitizeSvgMarkup,
} from "@charan-interiors/contracts";
import { resolveIntelligentUi } from "./components/intelligent-ui/intelligentUiResolution";
import {
  getArtifactExtension,
  isRenderableMarkup,
} from "../artifacts/utils/artifactFormats";
import { parseFlowchart } from "./components/intelligent-ui/diagramGraph";
import {
  beautifyMermaidChart,
  extractFlowchartNodes,
  MERMAID_THEME_CSS,
} from "./components/intelligent-ui/mermaidTheme";

test("resolves multi-block composite presentation with text, diagram, and chart", () => {
  const payload = {
    type: "composite",
    title: "Caching Architecture Overview",
    subtitle: "How read-through caching lowers database latency",
    blocks: [
      { kind: "text", title: "Summary", body: "Requests check Redis before querying Postgres." },
      {
        kind: "diagram",
        title: "Read Path",
        direction: "LR",
        nodes: [
          { id: "app", title: "App Server" },
          { id: "cache", title: "Redis Cache" },
          { id: "db", title: "Postgres DB" },
        ],
        edges: [
          { from: "app", to: "cache", label: "lookup" },
          { from: "cache", to: "db", label: "miss" },
        ],
      },
      {
        kind: "chart",
        chart: {
          type: "chart",
          chartType: "bar",
          title: "Median Latency (ms)",
          xAxisLabels: ["Cache Hit", "Cache Miss"],
          series: [{ label: "Latency (ms)", values: [2, 48] }],
        },
      },
    ],
  };

  const resolution = resolveIntelligentUi(payload, "sara-ui:composite");
  assert.equal(resolution.status, "ready");
  assert.equal(resolution.type, "composite");
});

test("rejects composite presentation diagram when an edge references an undeclared node", () => {
  const payload = {
    type: "composite",
    title: "Invalid Graph",
    blocks: [
      {
        kind: "diagram",
        direction: "TB",
        nodes: [
          { id: "a", title: "Start" },
          { id: "b", title: "End" },
        ],
        edges: [{ from: "a", to: "ghost" }],
      },
    ],
  };

  const resolution = resolveIntelligentUi(payload, "sara-ui:composite");
  assert.equal(resolution.status, "invalid");
});

test("invalid visual shows an error while AssistantResponse preserves surrounding text", async () => {
  registerHooks({
    load(url, context, nextLoad) {
      if (url.endsWith("katex/dist/katex.min.css")) {
        return { format: "module", source: "export default {};", shortCircuit: true };
      }
      return nextLoad(url, context);
    },
  });
  const { AssistantResponse } = await import("./components/AssistantResponse.js");
  const markup = renderToStaticMarkup(
    createElement(AssistantResponse, {
      isStreaming: false,
      content: "This explanation stays visible.\n\n```sara-ui:table\n{}\n```\n\nAnd this closing note stays too.",
    })
  );
  assert.match(markup, /Visualization error/);
  assert.match(markup, /This explanation stays visible\./);
  assert.match(markup, /And this closing note stays too\./);
});

test("AssistantResponse renders every validated composite block through the host-owned json-render registry", async () => {
  registerHooks({
    load(url, context, nextLoad) {
      if (url.endsWith("katex/dist/katex.min.css")) {
        return { format: "module", source: "export default {};", shortCircuit: true };
      }
      return nextLoad(url, context);
    },
  });
  const { AssistantResponse } = await import("./components/AssistantResponse.js");
  const markup = renderToStaticMarkup(
    createElement(AssistantResponse, {
      isStreaming: false,
      content: [
        "Intro text remains beside the visual.",
        "```sara-ui:composite",
        JSON.stringify({
          type: "composite",
          title: "A clear explanation",
          subtitle: "Built from Sara-approved blocks",
          blocks: [
            { kind: "text", title: "First idea", body: "A concise explanation." },
            { kind: "callout", tone: "insight", body: "One useful takeaway." },
            {
              kind: "steps",
              title: "Follow the flow",
              steps: [{ title: "Start", body: "Begin with the input." }, { title: "Finish", body: "Check the result." }],
            },
            {
              kind: "plan",
              title: "Next actions",
              steps: [{ title: "Review the result", body: "Confirm it meets the goal." }],
            },
            {
              kind: "comparison",
              title: "Two choices",
              items: [
                { title: "Option A", summary: "A concise summary." },
                { title: "Option B", summary: "Another summary." },
              ],
            },
            {
              kind: "diagram",
              title: "Simple flow",
              direction: "LR",
              nodes: [{ id: "start", title: "Start" }, { id: "end", title: "End" }],
              edges: [{ from: "start", to: "end" }],
            },
            {
              kind: "chart",
              chart: {
                type: "chart",
                chartType: "bar",
                title: "Measured values",
                xAxisLabels: ["A", "B"],
                series: [{ label: "Count", values: [2, 4] }],
              },
            },
          ],
        }),
        "```",
        "Closing text remains visible.",
      ].join("\n\n"),
    })
  );

  assert.match(markup, /Intro text remains beside the visual\./);
  assert.match(markup, /A clear explanation/);
  assert.match(markup, /font-serif/);
  assert.match(markup, /text-neutral-950/);
  assert.match(markup, /bg-blue-50/);
  assert.match(markup, /border-0/);
  assert.match(markup, /A concise explanation\./);
  assert.match(markup, /One useful takeaway\./);
  assert.match(markup, /data-presentation-block="steps"/);
  assert.match(markup, /data-presentation-block="plan"/);
  assert.match(markup, /aria-label="Complete: Review the result"/);
  assert.match(markup, /0 of 1 complete/);
  assert.match(markup, /Option A/);
  assert.match(markup, /data-presentation-block="diagram"/);
  assert.match(markup, /Measured values/);
  assert.match(markup, /Closing text remains visible\./);
});

test("artifact format helpers recognize mermaid, svg, html, and sara-ui visual artifacts", () => {
  assert.equal(isRenderableMarkup("Code", "mermaid", "flowchart TD\nA-->B"), true);
  assert.equal(isRenderableMarkup("Code", "sara-ui:composite", "{}"), true);
  assert.equal(isRenderableMarkup("Code", "svg", "<svg></svg>"), true);
  assert.equal(isRenderableMarkup("Code", "html", "<div>Hi</div>"), true);
  assert.equal(isRenderableMarkup("Code", "typescript", "const x = 1;"), false);
  assert.equal(getArtifactExtension("Code", "mermaid"), "mmd");
  assert.equal(getArtifactExtension("Code", "svg"), "svg");
  assert.equal(getArtifactExtension("Code", "html"), "html");
});

test("security sanitizers strip executable content from HTML and SVG artifacts", () => {
  const maliciousHtml = `<section><h1>Chart</h1><script>window.pwned=true</script><img src="x" onerror="alert(1)" /></section>`;
  const cleanHtml = sanitizeHtmlForPreview(maliciousHtml);
  assert.doesNotMatch(cleanHtml, /<script/i);
  assert.doesNotMatch(cleanHtml, /onerror=/i);
  assert.match(cleanHtml, /<h1>Chart<\/h1>/);

  const maliciousSvg = `<svg viewBox="0 0 200 100"><script>alert(1)</script><rect width="100" height="50" onclick="evil()" /><text x="10" y="30">Safe Node</text></svg>`;
  const cleanSvg = sanitizeSvgMarkup(maliciousSvg);
  assert.doesNotMatch(cleanSvg, /<script/i);
  assert.doesNotMatch(cleanSvg, /onclick=/i);
  assert.match(cleanSvg, /Safe Node/);
});

test("normalizes provider-wrapped compact Mermaid fences with decision branches and long labels", () => {
  const compact =
    '```mermaid flowchart TD; Start["User submits visual request"] --> Valid{"Schema &amp; semantic valid?"}; Valid -->|Yes| Show["Display interactive diagram"]; Valid -->|No| Fix["Bounded repair"]```';
  const normalized = normalizeVisualFences(compact);
  assert.ok(normalized.startsWith("```mermaid\nflowchart TD\n"));
  assert.ok(normalized.includes("Schema &amp; semantic valid?"));
  assert.ok(normalized.endsWith("\n```"));
});

test("[audit #1] parseFlowchart accepts flowcharts with style/classDef lines and still rejects unsupported syntax", () => {
  const plainFlow = `flowchart LR
  Client["Client"] -->|HTTPS| Gateway["API Gateway"]
  Gateway -->|Query| DB["Database"]`;
  const styledFlow = `${plainFlow}
  style Client fill:#1D4ED8,stroke:transparent,color:#FFFFFF
  classDef primary fill:#1E293B,color:#FFFFFF
  class Gateway primary`;

  const plainResult = parseFlowchart(plainFlow);
  assert.ok(plainResult.graph, "plain flowchart must parse");
  assert.equal(plainResult.graph.nodes.length, 3);
  assert.equal(plainResult.graph.edges.length, 2);

  const styledResult = parseFlowchart(styledFlow);
  assert.ok(styledResult.graph, "flowchart with style/classDef lines must still parse for preview tools");
  assert.equal(styledResult.graph.nodes.length, 3);
  assert.equal(styledResult.graph.edges.length, 2);

  const subgraphFlow = `flowchart TD
  subgraph Backend
    A[API] --> B[DB]
  end`;
  const subgraphResult = parseFlowchart(subgraphFlow);
  assert.ok(subgraphResult.graph, "valid node-to-node subgraph flowchart must parse");
  assert.equal(subgraphResult.graph.nodes.length, 2);
  assert.equal(subgraphResult.graph.edges.length, 1);

  const clickFlow = `flowchart LR
  A[API] --> B[DB]
  click A "https://example.com"`;
  assert.equal(parseFlowchart(clickFlow).graph, null, "click directive must still be rejected");
});

test("[audit #1] parseFlowchart flattens single and nested subgraphs without inventing edges and rejects cluster-targeted edges", () => {
  const nestedSubgraph = `flowchart LR
  Client["Web Client"] --> GW["API Gateway"]
  subgraph Cloud ["Cloud Platform"]
    direction TB
    GW --> Auth["Auth Service"]
    subgraph Data ["Data Tier"]
      Auth --> Cache["Redis"]
      Auth --> DB["Postgres"]
    end
  end`;

  const parsed = parseFlowchart(nestedSubgraph);
  assert.ok(parsed.graph, `Expected nested subgraph to parse, got reason: ${parsed.reason}`);
  assert.deepEqual(
    parsed.graph.nodes.map((n) => n.id).sort(),
    ["Auth", "Cache", "Client", "DB", "GW"],
    "Subgraph IDs (Cloud, Data) must never appear as nodes"
  );
  assert.equal(parsed.graph.edges.length, 4, "Must preserve exact 4 edges without inventing any");

  // Cluster-targeted edge (Client --> Backend where Backend is a subgraph ID) must be rejected safely
  const clusterEdge = `flowchart LR
  Client["Client"] --> Backend
  subgraph Backend
    API["API"] --> DB["DB"]
  end`;
  assert.equal(
    parseFlowchart(clusterEdge).graph,
    null,
    "Edges targeting a subgraph container ID must be rejected rather than misbinding SVG nodes"
  );

  // Unbalanced subgraph/end must be rejected
  const unbalanced = `flowchart TD
  subgraph OnlyOpen
    A["One"] --> B["Two"]`;
  assert.equal(parseFlowchart(unbalanced).graph, null, "Unbalanced subgraph must be rejected");
});

test("[audit #5] Mermaid white-text CSS is scoped to sara-dark-node and node extraction handles diamonds, quotes, and subgraphs", () => {
  // Global .node rule must NOT force white fill on non-flowchart diagrams
  const globalNodeRule = /\.node\s+text[^{]*\{[^}]*fill:\s*#ffffff/i;
  assert.doesNotMatch(MERMAID_THEME_CSS, globalNodeRule);
  assert.match(MERMAID_THEME_CSS, /\.sara-dark-node\s+text/);

  const flowchartWithDiamondAndSubgraph = `flowchart TD
  subgraph Backend
    Check{"Is payload [v2] (valid)?"} -->|Yes| Store[("Postgres DB")]
    Check -->|No| Reject["Return 400 (Invalid)"]
  end`;
  const nodes = extractFlowchartNodes(flowchartWithDiamondAndSubgraph);
  assert.equal(nodes.has("Check"), true);
  assert.equal(nodes.get("Check"), "Is payload [v2] (valid)?");
  assert.equal(nodes.has("Store"), true);
  assert.equal(nodes.has("Reject"), true);
  assert.equal(nodes.has("Backend"), false, "subgraph ID must not be treated as a node");

  const styled = beautifyMermaidChart(flowchartWithDiamondAndSubgraph);
  assert.match(styled, /class .*Check.* sara-dark-node/);

  // Non-flowchart diagrams must NOT be rewritten with dark flowchart styles
  const classDiagram = `classDiagram
  class Service {
    +run()
  }`;
  assert.equal(beautifyMermaidChart(classDiagram), classDiagram);
});

test("[audit #8] validateRenderedMermaidSvg rejects Mermaid error SVGs, low label coverage, and collapsed SVGs", async () => {
  const mod = (await import("./components/intelligent-ui/mermaidTheme")) as Record<string, unknown>;
  assert.equal(typeof mod.validateRenderedMermaidSvg, "function", "validateRenderedMermaidSvg must be exported from mermaidTheme");
  assert.equal(typeof mod.isRenderedSvgCollapsed, "function", "isRenderedSvgCollapsed must be exported from mermaidTheme");

  const validateSvg = mod.validateRenderedMermaidSvg as (
    svg: string,
    source: string,
    options?: { minLabelCoverage?: number }
  ) => { valid: boolean; reason?: string };
  const isCollapsed = mod.isRenderedSvgCollapsed as (rect: { width: number; height: number }) => boolean;

  const source5Nodes = `flowchart LR
  A["Client App"] --> B["API Gateway"]
  B --> C["Auth Service"]
  C --> D["Redis Cache"]
  D --> E["Postgres DB"]`;

  // 1. Mermaid syntax-error / bomb SVG must be rejected even though it has a valid viewBox and text
  const errorSvg = `<svg viewBox="0 0 512 512" aria-roledescription="error"><g class="error-icon"></g><text class="error-text" x="10" y="20">Syntax error in text</text><text x="10" y="40">mermaid version 11.4.0</text></svg>`;
  const errRes = validateSvg(errorSvg, source5Nodes);
  assert.equal(errRes.valid, false, "Mermaid error SVG must be rejected");
  assert.match(errRes.reason ?? "", /error/i);

  // 2. Partial label loss (only 1 of 5 expected labels rendered) must be rejected
  const partialSvg = `<svg viewBox="0 0 800 300"><g class="node"><rect width="100" height="40"/><text>Client App</text></g><g class="node"><rect width="100" height="40"/></g></svg>`;
  const partialRes = validateSvg(partialSvg, source5Nodes);
  assert.equal(partialRes.valid, false, "SVG missing most node labels must be rejected");
  assert.match(partialRes.reason ?? "", /label/i);

  // 3. Valid SVG with all labels passes
  const validSvg = `<svg viewBox="0 0 800 300"><text>Client App</text><text>API Gateway</text><text>Auth Service</text><text>Redis Cache</text><text>Postgres DB</text></svg>`;
  assert.equal(validateSvg(validSvg, source5Nodes).valid, true);

  // 4. Collapsed post-mount bounding box check
  assert.equal(isCollapsed({ width: 0, height: 0 }), true);
  assert.equal(isCollapsed({ width: 400, height: 0 }), true);
  assert.equal(isCollapsed({ width: 400, height: 220 }), false);
});

test("[audit #10] shared classifyVisualFence and artifactFormats achieve chat/artifact parity", async () => {
  const contracts = (await import("@charan-interiors/contracts")) as Record<string, unknown>;
  assert.equal(
    typeof contracts.classifyVisualFence,
    "function",
    "classifyVisualFence must be exported from @charan-interiors/contracts"
  );
  const classify = contracts.classifyVisualFence as (
    rawLanguage: string,
    code: string,
    isClosed?: boolean
  ) => { kind: string; fenceType?: string; payload?: unknown; isTruncated?: boolean };

  // Trailing comma JSON inside chart / pie / plain json fences
  const trailingCommaPie = '{"chartType":"pie","title":"Share","data":[{"name":"A","value":70,},{"name":"B","value":30,},]}';
  const pieRes = classify("pie", trailingCommaPie, true);
  assert.equal(pieRes.kind, "intelligent-ui");
  assert.equal(pieRes.fenceType, "pie");
  assert.ok(pieRes.payload !== null, "Trailing-comma JSON must parse cleanly");

  const jsonChart = '{"type":"chart","chartType":"bar","xAxisLabels":["Q1"],"series":[{"label":"Rev","values":[10]}],}';
  const jsonRes = classify("json", jsonChart, true);
  assert.equal(jsonRes.kind, "intelligent-ui");
  assert.ok(jsonRes.payload !== null);

  // Plain non-visual JSON stays code
  const plainJsonRes = classify("json", '{"user":"alice","active":true}', true);
  assert.equal(plainJsonRes.kind, "code");

  // Unclosed visual fence flags truncation
  const truncatedRes = classify("chart", '{"type":"chart","chartType":"bar"', false);
  assert.equal(truncatedRes.kind, "intelligent-ui");
  assert.equal(truncatedRes.isTruncated, true);

  // Mermaid gantt vs JSON gantt
  assert.equal(classify("gantt", "gantt\n  title Plan\n  section A\n  Task :a1, 2026-01-01, 5d", true).kind, "mermaid");
  assert.equal(classify("gantt", '{"title":"FCFS","processes":[{"id":"P1","burst":4}]}', true).kind, "intelligent-ui");

  // Artifact format parity
  assert.equal(isRenderableMarkup("Code", "chart", jsonChart), true);
  assert.equal(isRenderableMarkup("Code", "pie", trailingCommaPie), true);
  assert.equal(isRenderableMarkup("Code", "gantt", '{"processes":[{"id":"P1","burst":4}]}'), true);
  assert.equal(isRenderableMarkup("Code", "json", jsonChart), true);
  assert.equal(isRenderableMarkup("Code", "json", '{"hello":"world"}'), false);
});

test("[audit #11] renderer semantic helpers prevent Y-axis clipping, invented OS transitions, and bogus binary search steps", async () => {
  const chartMod = (await import("./components/intelligent-ui/ChartVisualRenderer")) as Record<string, unknown>;
  assert.equal(typeof chartMod.computePlotLeftMargin, "function", "computePlotLeftMargin must be exported");
  const computePlotLeftMargin = chartMod.computePlotLeftMargin as (ticks: number[]) => number;
  assert.ok(
    computePlotLeftMargin([0, 500_000_000, 1_000_000_000]) > 76,
    "Large Y-axis tick values must expand left margin beyond 76px so labels do not clip"
  );

  const lifecycleMod = (await import("./components/intelligent-ui/ProcessLifecycleRenderer")) as Record<string, unknown>;
  assert.equal(typeof lifecycleMod.resolveLifecycleEdges, "function", "resolveLifecycleEdges must be exported");
  const resolveLifecycleEdges = lifecycleMod.resolveLifecycleEdges as (
    states: Array<{ id: string; transitionsTo?: Array<{ targetStateId: string; eventLabel: string }> }>
  ) => Array<{ from: string; to: string; event: string }>;
  const emptyEdges = resolveLifecycleEdges([
    { id: "draft", transitionsTo: [] },
    { id: "published", transitionsTo: [] },
  ]);
  assert.equal(emptyEdges.length, 0, "Must never fabricate hardcoded OS transitions when transitionsTo is empty");

  const arrayMod = (await import("./components/intelligent-ui/ArrayVisualizerRenderer")) as Record<string, unknown>;
  assert.equal(typeof arrayMod.resolveArraySteps, "function", "resolveArraySteps must be exported");
  const resolveArraySteps = arrayMod.resolveArraySteps as (data: {
    algorithm?: string;
    array: (number | string)[];
    target?: number | string;
    steps?: unknown[];
  }) => { effectiveSteps: Array<{ action: string; explanation: string }>; effectiveResult?: unknown };

  // Unsorted array must NOT fabricate binary search steps
  const unsorted = resolveArraySteps({ algorithm: "Binary Search", array: [10, 2, 8, 1], target: 8, steps: [] });
  assert.equal(unsorted.effectiveSteps.length, 1);
  assert.equal(unsorted.effectiveSteps[0]?.action, "examine");
  assert.equal(unsorted.effectiveResult, undefined);

  // String array must NOT fabricate NaN binary search steps
  const strings = resolveArraySteps({ algorithm: "Binary Search", array: ["apple", "banana", "cherry"], target: "banana", steps: [] });
  assert.equal(strings.effectiveSteps.length, 1);
  assert.doesNotMatch(strings.effectiveSteps[0]?.explanation ?? "", /NaN/);

  // Non-binary-search algorithm (e.g. Quick Sort) must NOT run binary search
  const nonBinary = resolveArraySteps({ algorithm: "Quick Sort", array: [1, 2, 3, 4], target: 3, steps: [] });
  assert.equal(nonBinary.effectiveSteps.length, 1);
  assert.equal(nonBinary.effectiveSteps[0]?.action, "examine");

  // Sorted numeric array with Binary Search SHOULD compute real binary search steps
  const sortedBinary = resolveArraySteps({ algorithm: "Binary Search", array: [1, 3, 5, 7, 9], target: 7, steps: [] });
  assert.ok(sortedBinary.effectiveSteps.length >= 2);
  assert.equal(sortedBinary.effectiveSteps.at(-1)?.action, "found");
});

test("[audit #14] extractArtifactDraftFromAssistantMessage normalizes 4-backtick, info-string, and compact Mermaid fences before saving", async () => {
  const mod = (await import("../artifacts/utils/artifactFormats")) as Record<string, unknown>;
  assert.equal(
    typeof mod.extractArtifactDraftFromAssistantMessage,
    "function",
    "extractArtifactDraftFromAssistantMessage must be exported from artifactFormats"
  );
  const extract = mod.extractArtifactDraftFromAssistantMessage as (
    rawContent: string,
    previousUserMessage?: string
  ) => { category: "Code" | "Documents"; language: string; content: string; title: string };

  const fourTickMermaid = '````mermaid title="Auth"\nflowchart TD\n  A[Client] --> B[API]\n````';
  const res1 = extract(fourTickMermaid, "Draw auth flow");
  assert.equal(res1.category, "Code");
  assert.equal(res1.language, "mermaid");
  assert.equal(res1.content, "flowchart TD\n  A[Client] --> B[API]");

  const compactMermaid = '```mermaid flowchart LR; A[Start] --> B[End]```';
  const res2 = extract(compactMermaid, "Draw start to end");
  assert.equal(res2.category, "Code");
  assert.equal(res2.language, "mermaid");
  assert.match(res2.content, /flowchart LR\nA\[Start\] --> B\[End\]/);

  // Prose + diagram stays a Documents/markdown artifact with normalized fences
  const mixed = `Here is the flow:\n\n${compactMermaid}`;
  const res3 = extract(mixed, "Explain and draw");
  assert.equal(res3.category, "Documents");
  assert.equal(res3.language, "markdown");
  assert.match(res3.content, /```mermaid\nflowchart LR\n/);
});

test("[audit #4] frontend stream consumer surfaces SSE visual repair status and preserves prose on repair timeout", async () => {
  const { consumeChatStream } = await import("../../app/api/chatApi");
  const progressMod = (await import("./components/thinkingProgress")) as Record<string, unknown>;
  assert.equal(
    typeof progressMod.extractVisualRepairStatus,
    "function",
    "extractVisualRepairStatus must be exported from thinkingProgress"
  );
  const extractVisualRepairStatus = progressMod.extractVisualRepairStatus as (event: {
    type: string;
    data: Record<string, unknown>;
  }) => string | null;

  const fallbackContent =
    "Here is the TCP handshake explanation.\n\n> **Visual could not be rendered:** The generated diagram failed validation. Retry or narrow the request to regenerate the diagram.";
  const ssePayload = [
    `event: token\ndata: ${JSON.stringify({ delta: "Here is the TCP handshake explanation.\n\n```mermaid\nflowchart TD\n  A -->" })}\n\n`,
    `event: progress\ndata: ${JSON.stringify({ type: "status", summary: "Repairing visual formatting…", kind: "step" })}\n\n`,
    `event: progress\ndata: ${JSON.stringify({ type: "status", summary: "Retrying visual repair (attempt 2)…", kind: "step" })}\n\n`,
    `event: done\ndata: ${JSON.stringify({ content: fallbackContent })}\n\n`,
  ].join("");

  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(ssePayload));
      controller.close();
    },
  });
  const response = new Response(stream, {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  });

  const deltas: string[] = [];
  const repairStatuses: string[] = [];
  const finalContent = await consumeChatStream(
    response,
    (delta) => deltas.push(delta),
    (event) => {
      const repair = extractVisualRepairStatus(event);
      if (repair) repairStatuses.push(repair);
    }
  );

  assert.deepEqual(repairStatuses, [
    "Repairing visual formatting…",
    "Retrying visual repair (attempt 2)…",
  ]);
  assert.equal(deltas.length, 1);
  assert.equal(finalContent, fallbackContent);
  assert.match(finalContent, /Here is the TCP handshake explanation\./);
  assert.match(finalContent, /Visual could not be rendered/i);
});

test("[audit #8] validateRenderedMermaidSvg accepts valid diagrams with <br/>, markdown, HTML entities, quotes, and unicode labels", async () => {
  const { validateRenderedMermaidSvg } = await import("./components/intelligent-ui/mermaidTheme");

  const richSource = `flowchart TD
  A["Line 1<br/>Line 2"] --> B["\`**Bold** and *italic* \`code\`\`"]
  B --> C["Read &amp; Parse &lt;XML&gt;"]
  C --> D["Say #quot;Hello#quot;"]
  D --> E["日本語 &amp; Café → 🚀"]`;

  // Realistic Mermaid SVG output (htmlLabels: false -> native <text><tspan>...)
  const renderedSvg = `<svg viewBox="0 0 900 400">
    <g class="node"><text><tspan>Line 1</tspan><tspan>Line 2</tspan></text></g>
    <g class="node"><text><tspan>Bold and italic code</tspan></text></g>
    <g class="node"><text><tspan>Read &amp; Parse &lt;XML&gt;</tspan></text></g>
    <g class="node"><text><tspan>Say &quot;Hello&quot;</tspan></text></g>
    <g class="node"><text><tspan>日本語 &amp; Café → 🚀</tspan></text></g>
  </svg>`;

  const res = validateRenderedMermaidSvg(renderedSvg, richSource, { minLabelCoverage: 1.0 });
  assert.equal(res.valid, true, `Valid rich-label SVG must pass 100% coverage, got: ${res.reason}`);

  // Also test short 1-2 char labels (e.g. "UI", "DB", "OK") and unicode-only labels
  const shortUnicodeSource = `flowchart LR
  UI["UI"] --> DB["DB"]
  DB --> JP["設定"]`;
  const shortUnicodeSvg = `<svg viewBox="0 0 400 120"><text>UI</text><text>DB</text><text>設定</text></svg>`;
  const shortRes = validateRenderedMermaidSvg(shortUnicodeSvg, shortUnicodeSource, { minLabelCoverage: 1.0 });
  assert.equal(shortRes.valid, true, `Short/unicode labels must pass 100% coverage, got: ${shortRes.reason}`);

  // Missing 2 of 5 labels (3/5 = 60% < 80% default threshold) MUST be rejected
  const fiveNodeSource = `flowchart LR
  A["Client App"] --> B["API Gateway"]
  B --> C["Auth Service"]
  C --> D["Redis Cache"]
  D --> E["Postgres DB"]`;
  const missingTwoSvg = `<svg viewBox="0 0 800 300">
    <g class="node"><text>Client App</text></g>
    <g class="node"><text>API Gateway</text></g>
    <g class="node"><text>Auth Service</text></g>
    <g class="node"></g>
    <g class="node"></g>
  </svg>`;
  const missingTwoRes = validateRenderedMermaidSvg(missingTwoSvg, fiveNodeSource);
  assert.equal(missingTwoRes.valid, false, "Diagram missing 2 of 5 labels (60%) must be rejected under 0.8 threshold");
  assert.match(missingTwoRes.reason ?? "", /3\/5/);
});
