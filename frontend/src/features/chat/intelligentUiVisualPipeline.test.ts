import assert from "node:assert/strict";
import test from "node:test";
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
  assert.equal(parseFlowchart(subgraphFlow).graph, null, "subgraph must still be rejected");

  const clickFlow = `flowchart LR
  A[API] --> B[DB]
  click A "https://example.com"`;
  assert.equal(parseFlowchart(clickFlow).graph, null, "click directive must still be rejected");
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
