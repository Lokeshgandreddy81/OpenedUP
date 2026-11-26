import test from "node:test";
import assert from "node:assert/strict";
import { ComparisonTablePayloadSchema } from "./intelligentUi.js";
import { comparisonWorkspaceFixtures } from "./fixtures/comparisonWorkspace.fixtures.js";

test("comparison workspace fixtures validate, including empty evidence and RTL names", () => {
  for (const [name, fixture] of Object.entries(comparisonWorkspaceFixtures)) {
    const result = ComparisonTablePayloadSchema.safeParse(fixture);
    assert.equal(
      result.success,
      true,
      `${name}: ${result.success ? "" : JSON.stringify(result.error.issues)}`
    );
  }
});

test("legacy comparison payloads still validate without workspace metadata", () => {
  const payloads = [
    {
      type: "comparison_table",
      columns: [
        { key: "speed", header: "Speed" },
        { key: "cost", header: "Cost" },
      ],
      rows: [{ criterion: "Plan A", speed: "Fast", cost: 10 }],
    },
    {
      type: "comparison_table",
      title: "Feature matrix",
      columns: [{ key: "available", header: "Available", isPrimary: true }],
      rows: [{ criterion: "Option A", available: true }],
      takeaway: "A legacy takeaway",
    },
  ];

  for (const payload of payloads) {
    assert.equal(ComparisonTablePayloadSchema.safeParse(payload).success, true);
  }
});

test("workspace cells must reference real options, criteria, and evidence", () => {
  const invalidEvidence = structuredClone(comparisonWorkspaceFixtures.normal);
  invalidEvidence.cells[0]!.evidenceIds = ["missing"];
  assert.equal(ComparisonTablePayloadSchema.safeParse(invalidEvidence).success, false);

  const invalidCriterion = structuredClone(comparisonWorkspaceFixtures.normal);
  invalidCriterion.cells[0]!.criterionId = "missing";
  assert.equal(ComparisonTablePayloadSchema.safeParse(invalidCriterion).success, false);
});

test("decision workspaces require a cell for every option and criterion pair", () => {
  for (const missingCells of [undefined, []]) {
    const incomplete = structuredClone(comparisonWorkspaceFixtures.normal);
    if (missingCells === undefined) delete (incomplete as { cells?: unknown }).cells;
    else incomplete.cells = missingCells;
    assert.equal(ComparisonTablePayloadSchema.safeParse(incomplete).success, false);
  }

  const missingPair = structuredClone(comparisonWorkspaceFixtures.normal);
  missingPair.cells.pop();
  assert.equal(ComparisonTablePayloadSchema.safeParse(missingPair).success, false);
});

test("decision workspaces keep the option count between two and six", () => {
  const oneOption = structuredClone(comparisonWorkspaceFixtures.twoOptions);
  oneOption.rows = oneOption.rows.slice(0, 1);
  oneOption.cells = oneOption.cells.slice(0, 1);
  assert.equal(ComparisonTablePayloadSchema.safeParse(oneOption).success, false);

  const sevenOptions = structuredClone(comparisonWorkspaceFixtures.sixOptions);
  sevenOptions.rows.push({ criterion: "option-7" });
  sevenOptions.cells.push({ optionId: "option-7", criterionId: "price", value: "Not provided" });
  assert.equal(ComparisonTablePayloadSchema.safeParse(sevenOptions).success, false);
});
