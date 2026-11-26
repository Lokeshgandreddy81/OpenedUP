import assert from "node:assert/strict";
import test from "node:test";
import { adaptA2uiSaraSurface, SARA_A2UI_CATALOG_ID } from "./a2uiSaraSurface.js";
import { resolveIntelligentUi } from "./intelligentUiResolution.js";
import { classifyVisualFence } from "./visualValidation.js";

function surface(components: unknown[], createOverrides: Record<string, unknown> = {}) {
  const surfaceId =
    typeof createOverrides.surfaceId === "string" ? createOverrides.surfaceId : "sara_explanation";
  return [
    JSON.stringify({
      version: "v0.9.1",
      createSurface: {
        surfaceId,
        catalogId: SARA_A2UI_CATALOG_ID,
        ...createOverrides,
      },
    }),
    JSON.stringify({
      version: "v0.9.1",
      updateComponents: { surfaceId, components },
    }),
  ].join("\n");
}

const validComponents = [
  {
    id: "root",
    component: "Presentation",
    title: "A clearer explanation",
    children: ["idea", "warning"],
  },
  { id: "idea", component: "Text", title: "The idea", text: "A concise explanation." },
  { id: "warning", component: "Callout", tone: "insight", body: "One useful takeaway." },
];

test("A2UI v0.9.1 Sara catalog surface adapts to the validated native composite", () => {
  const source = surface(validComponents);
  const adapted = adaptA2uiSaraSurface(source);
  assert.equal(adapted.success, true);
  if (!adapted.success) return;
  assert.deepEqual(adapted.payload, {
    type: "composite",
    title: "A clearer explanation",
    blocks: [
      { kind: "text", title: "The idea", body: "A concise explanation." },
      { kind: "callout", tone: "insight", body: "One useful takeaway." },
    ],
  });

  const resolved = resolveIntelligentUi(source, "a2ui");
  assert.equal(resolved.status, "ready");
  assert.equal(resolved.type, "composite");
  const classified = classifyVisualFence("a2ui", source);
  assert.equal(classified.kind, "intelligent-ui");
});

test("A2UI surface rejects remote catalogs and model supplied actions", () => {
  assert.equal(
    adaptA2uiSaraSurface(surface(validComponents, { catalogId: "https://evil.example/catalog" }))
      .success,
    false
  );
  const withAction = validComponents.map((component) =>
    component.id === "idea" ? { ...component, action: { event: { name: "submit" } } } : component
  );
  const result = adaptA2uiSaraSurface(surface(withAction));
  assert.equal(result.success, false);
  if (!result.success)
    assert.match(result.issues[0]?.message ?? "", /Actions, bindings|not in Sara's A2UI catalog/);
  const nestedAction = validComponents.map((component) =>
    component.id === "idea"
      ? { ...component, text: { "@path": "/answer", action: "submit" } }
      : component
  );
  const nestedResult = adaptA2uiSaraSurface(surface(nestedAction));
  assert.equal(nestedResult.success, false);
  if (!nestedResult.success)
    assert.match(nestedResult.issues[0]?.message ?? "", /Actions, bindings/);
});

test("A2UI surface rejects unsupported messages, unreferenced nodes, and malformed JSONL", () => {
  const unsupported = `${surface(validComponents)}\n${JSON.stringify({ version: "v0.9.1", deleteSurface: { surfaceId: "sara_explanation" } })}`;
  assert.equal(adaptA2uiSaraSurface(unsupported).success, false);
  assert.equal(
    adaptA2uiSaraSurface(
      surface([...validComponents, { id: "orphan", component: "Text", text: "ignored" }])
    ).success,
    false
  );
  assert.equal(adaptA2uiSaraSurface("{not json}\n{}").success, false);
});

test("A2UI Sara catalog maps every supported content component through the existing contract", () => {
  const components = [
    {
      id: "root",
      component: "Presentation",
      title: "A complete lesson",
      children: ["steps", "plan", "choices", "diagram", "chart"],
    },
    {
      id: "steps",
      component: "Steps",
      steps: [
        { title: "Start", body: "Begin." },
        { title: "Finish", body: "Check." },
      ],
    },
    { id: "plan", component: "TaskPlan", steps: [{ title: "Review", body: "Check the result." }] },
    {
      id: "choices",
      component: "Comparison",
      items: [
        { title: "A", summary: "First." },
        { title: "B", summary: "Second." },
      ],
    },
    {
      id: "diagram",
      component: "Diagram",
      direction: "LR",
      nodes: [
        { id: "start", title: "Start" },
        { id: "end", title: "End" },
      ],
      edges: [{ from: "start", to: "end" }],
    },
    {
      id: "chart",
      component: "Chart",
      chart: {
        type: "chart",
        chartType: "bar",
        xAxisLabels: ["A"],
        series: [{ label: "Count", values: [2] }],
      },
    },
  ];
  const result = adaptA2uiSaraSurface(surface(components));
  assert.equal(result.success, true);
  if (result.success) {
    assert.deepEqual(
      result.payload.blocks.map((block) => block.kind),
      ["steps", "plan", "comparison", "diagram", "chart"]
    );
  }
  assert.equal(
    adaptA2uiSaraSurface(surface(validComponents, { surfaceId: "invalid-id" })).success,
    false
  );
});

test("A2UI content still passes the existing composite payload validator", () => {
  const badBlock = [
    validComponents[0],
    { id: "idea", component: "Steps", steps: [{ title: "Empty body", body: "" }] },
    validComponents[2],
  ];
  const result = adaptA2uiSaraSurface(surface(badBlock));
  assert.equal(result.success, false);
  if (!result.success) assert.ok(result.issues.some((issue) => issue.path.includes("body")));
});
