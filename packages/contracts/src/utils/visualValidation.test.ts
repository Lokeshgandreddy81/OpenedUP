import assert from "node:assert/strict";
import test from "node:test";
import {
  ChartVisualPayloadSchema,
  CompositePresentationPayloadSchema,
  ExecutionPipelinePayloadSchema,
  GanttChartPayloadSchema,
  ProcessLifecyclePayloadSchema,
} from "../schemas/intelligentUi.js";
import {
  classifyVisualRequest,
  extractFencedBlocks,
  normalizeVisualFences,
  sanitizeHtmlForPreview,
  sanitizeSvgMarkup,
  validateMermaidSource,
  validateVisualResponse,
} from "./visualValidation.js";

test("validates supported Mermaid diagram types and rejects malformed/truncated/unsafe input", () => {
  const validFlowchart = `flowchart TD
  Start["Receive user request with long descriptive label"] --> Check{"Is payload valid?"}
  Check -->|Yes| Render["Render diagram in Sara"]
  Check -->|No| Repair["Run bounded repair"]`;
  assert.equal(validateMermaidSource(validFlowchart).valid, true);

  const validSequence = `sequenceDiagram
  User->>API: Request diagram
  API-->>User: Validated visual`;
  assert.equal(validateMermaidSource(validSequence).valid, true);

  const validState = `stateDiagram-v2
  [*] --> Ready
  Ready --> Running: dispatch
  Running --> [*]`;
  assert.equal(validateMermaidSource(validState).valid, true);

  const validClass = `classDiagram
  class VisualValidator {
    +validate()
  }`;
  assert.equal(validateMermaidSource(validClass).valid, true);

  // Truncated / dangling edge
  const truncated = `flowchart LR
  A["Client"] --> B["Gateway"]
  B -->`;
  const truncatedRes = validateMermaidSource(truncated);
  assert.equal(truncatedRes.valid, false);
  assert.ok(truncatedRes.issues.some((i) => /incomplete edge/i.test(i)));

  // Unbalanced subgraph
  const unbalancedSubgraph = `flowchart TD
  subgraph Backend
    A[API] --> B[DB]`;
  assert.equal(validateMermaidSource(unbalancedSubgraph).valid, false);

  // Unclosed quote
  const unclosedQuote = `flowchart LR
  A["Unclosed label --> B[End]`;
  assert.equal(validateMermaidSource(unclosedQuote).valid, false);

  // Script injection
  const unsafe = `flowchart LR
  A["<script>alert(1)</script>"] --> B[End]`;
  const unsafeRes = validateMermaidSource(unsafe);
  assert.equal(unsafeRes.valid, false);
  assert.ok(unsafeRes.issues.some((i) => /disallowed script/i.test(i)));
});

test("normalizes compact single-line, 4-backtick, indented, and aliased visual fences", () => {
  const compactMermaid = '```mermaid flowchart LR; A["Read &amp; Parse"] --> B["Render"]```';
  const normalized = normalizeVisualFences(compactMermaid);
  assert.match(normalized, /^```mermaid\nflowchart LR\nA\["Read &amp; Parse"\] --> B\["Render"\]\n```$/);

  const fourBackticks = '````mermaid:flowchart\nflowchart TD\n  A[Start] --> B[End]\n````';
  const normFour = normalizeVisualFences(fourBackticks);
  assert.match(normFour, /^```mermaid\nflowchart TD\n  A\[Start\] --> B\[End\]\n```$/);

  const indented = '  ```mmd\n  sequenceDiagram\n    A->>B: ping\n  ```';
  const normIndented = normalizeVisualFences(indented);
  assert.match(normIndented, /^```mermaid\n  sequenceDiagram\n    A->>B: ping\n```$/);

  const compactJson = '```sara-ui:chart {"type":"chart","chartType":"bar","xAxisLabels":["A"],"series":[{"label":"S","values":[1]}]}```';
  const normJson = normalizeVisualFences(compactJson);
  assert.match(normJson, /^```sara-ui:chart\n\{.*"chartType":"bar".*\}\n```$/);
});

test("extractFencedBlocks detects unclosed truncated visual fences", () => {
  const unclosed = "Here is the chart:\n\n```sara-ui:chart\n{\"type\":\"chart\",\"chartType\":\"bar\"";
  const blocks = extractFencedBlocks(unclosed);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0]?.isClosed, false);
  assert.equal(blocks[0]?.language, "sara-ui:chart");
});

test("enforces semantic cross-reference rules in structured schemas", () => {
  // Diagram edge referencing undeclared node
  const badDiagram = CompositePresentationPayloadSchema.safeParse({
    type: "composite",
    title: "Broken graph",
    blocks: [
      {
        kind: "diagram",
        direction: "LR",
        nodes: [
          { id: "a", title: "Node A" },
          { id: "b", title: "Node B" },
        ],
        edges: [{ from: "a", to: "missing_node" }],
      },
    ],
  });
  assert.equal(badDiagram.success, false);

  // Gantt table referencing undeclared process
  const badGantt = GanttChartPayloadSchema.safeParse({
    type: "gantt",
    processes: [{ id: "P1", label: "P1", start: 0, end: 4, duration: 4 }],
    table: [
      { id: "P2", burstTime: 4, completionTime: 4, turnaroundTime: 4, waitingTime: 0 },
    ],
  });
  assert.equal(badGantt.success, false);

  // Lifecycle with invalid initialStateId
  const badLifecycle = ProcessLifecyclePayloadSchema.safeParse({
    type: "process_lifecycle",
    initialStateId: "nonexistent",
    states: [
      {
        id: "ready",
        name: "Ready",
        shortDesc: "Waiting",
        detailedExplanation: "Waiting for CPU",
        transitionsTo: [],
      },
    ],
  });
  assert.equal(badLifecycle.success, false);

  // Pipeline with duplicate stage IDs
  const badPipeline = ExecutionPipelinePayloadSchema.safeParse({
    type: "execution_pipeline",
    title: "Pipeline",
    technology: "Node",
    stages: [
      { id: "parse", title: "Parse", description: "Parse", internalMechanism: "AST" },
      { id: "parse", title: "Parse 2", description: "Dup", internalMechanism: "Dup" },
    ],
  });
  assert.equal(badPipeline.success, false);

  // Chart with blank whitespace label
  const badChart = ChartVisualPayloadSchema.safeParse({
    type: "chart",
    chartType: "bar",
    xAxisLabels: ["  "],
    series: [{ label: "Count", values: [5] }],
  });
  assert.equal(badChart.success, false);
});

test("validateVisualResponse rejects text-only presentation card when a diagram was requested", () => {
  const textOnlyCard = `\`\`\`sara-ui:composite
{"type":"composite","title":"Presentation","blocks":[{"kind":"text","body":"Just prose, no diagram."}]}
\`\`\``;
  const result = validateVisualResponse("Draw a flowchart diagram of OAuth2.", textOnlyCard);
  assert.equal(result.status, "needs_repair");
  assert.equal(result.hasOnlyTextPresentation, true);
  assert.equal(classifyVisualRequest("Draw a flowchart diagram of OAuth2."), "diagram");
});

test("sanitizeHtmlForPreview and sanitizeSvgMarkup strip scripts, event handlers, and unsafe URLs", () => {
  const dirtyHtml = `<div onclick="alert(1)"><script>steal()</script><a href="javascript:evil()">Click</a><iframe src="https://evil.test"></iframe><p>Safe text</p></div>`;
  const cleanHtml = sanitizeHtmlForPreview(dirtyHtml);
  assert.doesNotMatch(cleanHtml, /<script/i);
  assert.doesNotMatch(cleanHtml, /onclick=/i);
  assert.doesNotMatch(cleanHtml, /javascript:/i);
  assert.doesNotMatch(cleanHtml, /<iframe/i);
  assert.match(cleanHtml, /Safe text/);

  const dirtySvg = `<svg viewBox="0 0 100 100" onload="alert(1)"><script>x()</script><foreignObject><div>bad</div></foreignObject><a xlink:href="https://evil.test/x"><rect width="10" height="10"/></a><text x="10" y="20">Label</text></svg>`;
  const cleanSvg = sanitizeSvgMarkup(dirtySvg);
  assert.doesNotMatch(cleanSvg, /<script/i);
  assert.doesNotMatch(cleanSvg, /onload=/i);
  assert.doesNotMatch(cleanSvg, /foreignObject/i);
  assert.doesNotMatch(cleanSvg, /https:\/\/evil\.test/i);
  assert.match(cleanSvg, /Label/);
});

test("[audit #7] normalizeVisualFences handles info-string metadata, header-on-fence-line Mermaid, CommonMark nesting, indented code, and idempotency", () => {
  // 1. Info-string metadata after language (e.g. title="Auth Flow")
  const withInfoMeta = '````mermaid title="Auth Flow"\nflowchart TD\n  A[Start] --> B[End]\n````';
  const normInfo = normalizeVisualFences(withInfoMeta);
  assert.equal(normInfo, '```mermaid\nflowchart TD\n  A[Start] --> B[End]\n```');

  // 2. Compact Mermaid with header on fence line and body on following lines
  const headerOnFenceLine = '```mermaid flowchart TD\n  A["Login"] --> B["Verify"]\n```';
  const normHeader = normalizeVisualFences(headerOnFenceLine);
  assert.equal(normHeader, '```mermaid\nflowchart TD\n  A["Login"] --> B["Verify"]\n```');

  // 3. CommonMark closing fence rule: nested ``` inside 4-backtick composite fence must NOT close outer fence
  const nestedTicksInComposite = [
    "````sara-ui:composite",
    "{",
    '  "type": "composite",',
    '  "title": "Code Example",',
    '  "blocks": [{ "kind": "text", "body": "Example:\\n```\\nconst x = 1;\\n```" }]',
    "}",
    "````",
  ].join("\n");
  const normNested = normalizeVisualFences(nestedTicksInComposite);
  const extracted = extractFencedBlocks(normNested);
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0]?.isClosed, true);
  assert.match(extracted[0]?.body ?? "", /const x = 1;/);

  // 4. Indented Markdown code block (4 spaces) must NOT be corrupted
  const indentedMarkdownCode = "Here is prose.\n\n    ```mermaid\n    not a real fence\n    ```\n\nMore prose.";
  assert.equal(normalizeVisualFences(indentedMarkdownCode), indentedMarkdownCode);

  // 5. Idempotency + prose preservation
  const samples = [withInfoMeta, headerOnFenceLine, nestedTicksInComposite, indentedMarkdownCode];
  for (const sample of samples) {
    const once = normalizeVisualFences(sample);
    const twice = normalizeVisualFences(once);
    assert.equal(twice, once, "normalizeVisualFences must be idempotent");
  }
  const withProse = `Intro with \`inline\` & symbols.\n\n${headerOnFenceLine}\n\nOutro paragraph unchanged.`;
  const normProse = normalizeVisualFences(withProse);
  assert.ok(normProse.startsWith("Intro with `inline` & symbols.\n\n"));
  assert.ok(normProse.endsWith("\n\nOutro paragraph unchanged."));
});

test("[audit #3] validateVisualResponse accepts all valid frontend-normalized aliases without repair", () => {
  const cases: Array<{ name: string; request: string; fence: string }> = [
    {
      name: "chart with data:[{name,value}]",
      request: "Plot a pie chart of market share",
      fence: '```sara-ui:chart\n{"chartType":"pie","title":"Market Share","data":[{"name":"Brand A","value":65},{"name":"Brand B","value":35}]}\n```',
    },
    {
      name: "multi-series single-point pie",
      request: "Chart atmospheric gas composition",
      fence: '```sara-ui:chart\n{"type":"chart","chartType":"pie","title":"Dry Air","xAxisLabels":["N2","O2"],"series":[{"label":"N2","values":[78]},{"label":"O2","values":[22]}]}\n```',
    },
    {
      name: "gantt with burst instead of duration",
      request: "Draw a gantt chart for FCFS scheduling",
      fence: '```sara-ui:gantt\n{"title":"FCFS","processes":[{"id":"P1","burst":5},{"id":"P2","burst":3}]}\n```',
    },
    {
      name: "array with eliminate_left action",
      request: "Visualize binary search array",
      fence: '```sara-ui:array\n{"type":"array","array":[2,5,8,12],"target":8,"steps":[{"step":1,"low":0,"high":3,"mid":1,"action":"eliminate_left","explanation":"discard left"}]}\n```',
    },
    {
      name: "lifecycle with dictionary states",
      request: "Draw a process lifecycle diagram",
      fence: '```sara-ui:lifecycle\n{"title":"OS Lifecycle","states":{"new":{"title":"New","description":"Created"},"ready":{"title":"Ready","description":"Waiting"}}}\n```',
    },
    {
      name: "provider-wrapped visualization envelope on non-composite chart",
      request: "Show a bar chart of scores",
      fence: '```sara-ui:chart\n{"visualization":{"type":"chart","chartType":"bar","title":"Scores","xAxisLabels":["A","B"],"series":[{"label":"Score","values":[10,20]}]}}\n```',
    },
  ];

  for (const tc of cases) {
    const res = validateVisualResponse(tc.request, tc.fence);
    assert.equal(res.status, "valid", `${tc.name} should validate without repair, got issues: ${res.issues.join("; ")}`);
  }
});
