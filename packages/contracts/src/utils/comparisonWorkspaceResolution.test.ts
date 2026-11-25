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
