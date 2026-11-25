import test from "node:test";
import assert from "node:assert/strict";
import type { ComparisonTablePayload } from "@charan-interiors/contracts";
import { resolveComparisonTableSurface } from "./ComparisonTableSurface.js";

const legacyPayload: ComparisonTablePayload = {
  type: "comparison_table",
  columns: [{ key: "course-a", header: "Course A" }],
  rows: [{ criterion: "Price", "course-a": 100 }],
};

const workspacePayload: ComparisonTablePayload = {
  type: "comparison_table",
  columns: [{ key: "price", header: "Price" }],
  rows: [{ criterion: "course-a", price: 100 }],
  criteria: [{ id: "price", name: "Price", weight: 5, direction: "lower" }],
  cells: [{ optionId: "course-a", criterionId: "price", value: 100, score: 8 }],
};

test("flag-off comparisons keep the existing table renderer path", () => {
  assert.equal(resolveComparisonTableSurface(legacyPayload, false), "legacy");
  assert.equal(resolveComparisonTableSurface(workspacePayload, false), "legacy");
});

test("flag-on workspace payloads select the workspace surface", () => {
  assert.equal(resolveComparisonTableSurface(workspacePayload, true), "workspace");
  assert.equal(resolveComparisonTableSurface(legacyPayload, true), "legacy");
});
