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
