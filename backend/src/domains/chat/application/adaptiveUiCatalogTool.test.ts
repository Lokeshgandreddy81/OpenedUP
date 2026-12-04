import test from "node:test";
import assert from "node:assert/strict";
import {
  COMPACT_ADAPTIVE_UI_INDEX,
  LOAD_UI_SCHEMA_TOOL_DEFINITION,
  UI_FORMAT_CATALOG,
  UI_FORMAT_CATEGORIES,
  UI_FORMAT_KEYS,
  executeLoadUiSchema,
} from "./adaptiveUiCatalogTool.js";

const REQUIRED_FORMAT_KEYS = [
  "comparison_table",
  "composite",
  "a2ui",
  "openui",
  "ripple",
  "decision_guide",
  "assumption_test",
  "decision_brief",
  "plan_consistency",
  "stakeholder_impact",
  "constraint_tracker",
  "risk_scenario",
  "project_health",
  "intelligence_activity",
  "dependency_explorer",
  "diagrams",
  "charts",
] as const;

test("COMPACT_ADAPTIVE_UI_INDEX is under 350 words and guides prose vs progressive schema loading", () => {
  assert.ok(COMPACT_ADAPTIVE_UI_INDEX.startsWith("<adaptive_intelligent_ui>"));
  assert.ok(COMPACT_ADAPTIVE_UI_INDEX.endsWith("</adaptive_intelligent_ui>"));

  const words = COMPACT_ADAPTIVE_UI_INDEX.trim().split(/\s+/);
  assert.ok(words.length < 350, `Expected < 350 words, got ${words.length}`);
  assert.match(COMPACT_ADAPTIVE_UI_INDEX, /load_ui_schema/);
  assert.match(COMPACT_ADAPTIVE_UI_INDEX, /prose/i);

  for (const key of REQUIRED_FORMAT_KEYS) {
    assert.ok(
      COMPACT_ADAPTIVE_UI_INDEX.includes(key),
      `COMPACT_ADAPTIVE_UI_INDEX missing format key '${key}'`
    );
  }
});

test("LOAD_UI_SCHEMA_TOOL_DEFINITION exposes Anthropic/provider-compatible tool definition", () => {
  assert.equal(LOAD_UI_SCHEMA_TOOL_DEFINITION.name, "load_ui_schema");
  assert.ok(LOAD_UI_SCHEMA_TOOL_DEFINITION.description.length > 20);
  assert.equal(LOAD_UI_SCHEMA_TOOL_DEFINITION.input_schema.type, "object");
  assert.deepEqual(LOAD_UI_SCHEMA_TOOL_DEFINITION.input_schema.required, ["formats"]);

  const serialized = JSON.parse(JSON.stringify(LOAD_UI_SCHEMA_TOOL_DEFINITION)) as Record<
    string,
    unknown
  >;
  assert.equal(serialized["name"], "load_ui_schema");
  assert.equal("execute" in serialized, false);
});

test("returns exact schema contract for every required visual format key", () => {
  const expectedAssertions: Record<(typeof REQUIRED_FORMAT_KEYS)[number], RegExp[]> = {
    comparison_table: [/sara-ui:table/, /comparison_table/, /criterion/, /optionId/],
    composite: [/sara-ui:composite/, /questionnaire/, /plan/, /1–12/],
    a2ui: [
      /a2ui/,
      /v0\.9\.1/,
      /tosara\.in:intelligent-ui:v0\.9\.1/,
      /createSurface/,
      /updateComponents/,
    ],
    openui: [/openui/, /Presentation/, /Text/, /Callout/],
    ripple: [/SaraCalculator/, /version":"1\.0/, /state\./, /scenarioComparison/],
    decision_guide: [/decision_guide/, /supports/, /tradeoff/, /No scores\/rankings/i],
    assumption_test: [/assumption_test/, /successCriteria/, /contraryEvidence/, /guardrails/],
    decision_brief: [/decision_brief/, /evidenceStatus/, /none_supplied/, /questionsStatus/],
    plan_consistency: [/plan_consistency/, /aligned/, /conflict/, /not_assessed/],
    stakeholder_impact: [/stakeholder_impact/, /stakeholderId/, /stakeholders/, /impacts/],
    constraint_tracker: [/constraint_tracker/, /plannedAmount/, /plannedFinish/, /qualitative/],
    risk_scenario: [/risk_scenario/, /delayCalendarDays/, /budgetDelta/, /baseline/],
    project_health: [
      /project_health/,
      /overallSignal/,
      /no_reported_concern/,
      /insufficient_information/,
    ],
    intelligence_activity: [/intelligence_activity/, /plan_change/, /assumption_change/],
    dependency_explorer: [/dependency_explorer/, /prerequisiteId/, /dependentId/, /acyclic/i],
    diagrams: [/mermaid/, /svg/, /sequenceDiagram/, /foreignObject/],
    charts: [/sara-ui:chart/, /xAxisLabels/, /xValues/, /doughnut/],
  };

  for (const key of REQUIRED_FORMAT_KEYS) {
    const result = LOAD_UI_SCHEMA_TOOL_DEFINITION.execute({ formats: [key] });
    assert.equal(result.isError, undefined, `Expected no error for '${key}'`);
    for (const pattern of expectedAssertions[key]) {
      assert.match(result.content, pattern, `Schema output for '${key}' failed ${pattern}`);
    }
  }
});

test("covers all catalog categories and avoids duplicated category preamble when batching keys", () => {
  assert.ok(UI_FORMAT_CATEGORIES.includes("comparison"));
  assert.ok(UI_FORMAT_CATEGORIES.includes("composed_surface"));
  assert.ok(UI_FORMAT_CATEGORIES.includes("interactive_calculator"));
  assert.ok(UI_FORMAT_CATEGORIES.includes("visuals_and_diagrams"));
  assert.ok(UI_FORMAT_CATEGORIES.includes("decision_and_project_intelligence"));
  assert.ok(UI_FORMAT_KEYS.length >= REQUIRED_FORMAT_KEYS.length);
  assert.equal(Object.keys(UI_FORMAT_CATALOG).length, UI_FORMAT_KEYS.length);

  const batched = LOAD_UI_SCHEMA_TOOL_DEFINITION.execute({
    formats: ["decision_brief", "plan_consistency", "risk_scenario", "decision_brief"],
  });
  assert.equal(batched.isError, undefined);

  const headerOccurrences =
    batched.content.match(/## Decision & Project Intelligence Composite Blocks/g) ?? [];
  assert.equal(headerOccurrences.length, 1);

  const briefOccurrences = batched.content.match(/### decision_brief/g) ?? [];
  assert.equal(briefOccurrences.length, 1);
  assert.match(batched.content, /### plan_consistency/);
  assert.match(batched.content, /### risk_scenario/);
});

test("resolves aliases and handles invalid or mixed inputs cleanly", () => {
  const aliased = executeLoadUiSchema({ formats: ["table", "mermaid", "sara-ui:chart"] });
  assert.equal(aliased.isError, undefined);
  assert.match(aliased.content, /### comparison_table/);
  assert.match(aliased.content, /### diagrams/);
  assert.match(aliased.content, /### charts/);

  const singular = executeLoadUiSchema({ format: "gantt" });
  assert.equal(singular.isError, undefined);
  assert.match(singular.content, /### gantt/);

  const empty = executeLoadUiSchema({});
  assert.equal(empty.isError, true);
  assert.match(empty.content, /Available keys/);

  const unknownOnly = executeLoadUiSchema({ formats: ["nonexistent_block"] });
  assert.equal(unknownOnly.isError, true);
  assert.match(unknownOnly.content, /Unknown UI format key/);

  const mixed = executeLoadUiSchema({ formats: ["ripple", "nonexistent_block"] });
  assert.equal(mixed.isError, undefined);
  assert.match(mixed.content, /### ripple/);
  assert.match(mixed.content, /Ignored unknown format key/);
});
