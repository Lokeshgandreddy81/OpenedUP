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
