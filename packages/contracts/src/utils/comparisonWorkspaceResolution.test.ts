import test from "node:test";
import assert from "node:assert/strict";
import { resolveIntelligentUi } from "./intelligentUiResolution.js";
import { comparisonWorkspaceFixtures } from "../schemas/fixtures/comparisonWorkspace.fixtures.js";

test("comparison workspace metadata survives the canonical visual resolver", () => {
  const resolution = resolveIntelligentUi(comparisonWorkspaceFixtures.normal);

  assert.equal(resolution.status, "ready");
  if (resolution.status !== "ready" || resolution.payload.type !== "comparison_table") return;

  assert.deepEqual(resolution.payload.criteria, comparisonWorkspaceFixtures.normal.criteria);
  assert.deepEqual(resolution.payload.cells, comparisonWorkspaceFixtures.normal.cells);
  assert.deepEqual(resolution.payload.evidence, comparisonWorkspaceFixtures.normal.evidence);
  assert.deepEqual(
    resolution.payload.recommendation,
    comparisonWorkspaceFixtures.normal.recommendation
  );
});

test("comparison workspace derives display columns from criteria when omitted", () => {
  const { columns: _columns, ...modelPayload } = comparisonWorkspaceFixtures.normal;
  const resolution = resolveIntelligentUi(modelPayload);

  assert.equal(resolution.status, "ready");
  if (resolution.status !== "ready" || resolution.payload.type !== "comparison_table") return;
  assert.deepEqual(
    resolution.payload.columns.map(({ key, header }) => ({ key, header })),
    comparisonWorkspaceFixtures.normal.criteria?.map(({ id, name }) => ({ key: id, header: name }))
  );
});

test("comparison workspace repairs missing criterion IDs and name-based cell references", () => {
  const source = comparisonWorkspaceFixtures.normal;
  const modelPayload = {
    ...source,
    columns: undefined,
    criteria: source.criteria?.map(({ name, weight, direction }) => ({ name, weight, direction })),
    cells: source.cells?.map(({ optionId, criterionId, score }) => ({
      option: optionId,
      criterion: source.criteria?.find(({ id }) => id === criterionId)?.name,
      score,
    })),
  };
  const resolution = resolveIntelligentUi(modelPayload);

  assert.equal(resolution.status, "ready");
  if (resolution.status !== "ready" || resolution.payload.type !== "comparison_table") return;

  assert.deepEqual(
    resolution.payload.criteria?.map(({ id, name }) => ({ id, name })),
    source.criteria?.map(({ id, name }) => ({ id, name }))
  );
  assert.deepEqual(
    resolution.payload.cells?.map(({ optionId, criterionId }) => ({ optionId, criterionId })),
    source.cells?.map(({ optionId, criterionId }) => ({ optionId, criterionId }))
  );
});
