import test from "node:test";
import assert from "node:assert/strict";
import {
  comparisonPayloadToWorkspace,
  comparisonWorkspaceReducer,
  createComparisonWorkspaceState,
  type ComparisonWorkspaceData,
} from "./comparisonWorkspaceState.js";
import { comparisonWorkspaceFixtures } from "../../../../../packages/contracts/src/schemas/fixtures/comparisonWorkspace.fixtures.js";

const initialData: ComparisonWorkspaceData = {
  title: "Course choice",
  options: [
    { id: "course-a", name: "Course A", values: { price: 100, duration: 8 } },
    { id: "course-b", name: "Course B", values: { price: 150, duration: 4 } },
  ],
  criteria: [
    { id: "price", name: "Price", weight: 5, direction: "lower" },
    { id: "duration", name: "Duration", weight: 2, direction: "lower" },
  ],
  cells: [
    { optionId: "course-a", criterionId: "price", value: 100, score: 8 },
    { optionId: "course-a", criterionId: "duration", value: 8, score: 6 },
    { optionId: "course-b", criterionId: "price", value: 150, score: 5 },
    { optionId: "course-b", criterionId: "duration", value: 4, score: 9 },
  ],
  evidence: [],
};

test("payload adapter maps rows to options and columns to criteria", () => {
  const workspace = comparisonPayloadToWorkspace({
    type: "comparison_table",
    columns: [
      { key: "price", header: "Price" },
      { key: "duration", header: "Duration" },
    ],
    rows: [
      { criterion: "course-a", price: 100, duration: 8 },
      { criterion: "course-b", price: 150, duration: 4 },
    ],
    criteria: [
      { id: "price", name: "Cost", weight: 5, direction: "lower" },
      { id: "duration", name: "Time", weight: 2, direction: "lower" },
    ],
    cells: [
      {
        optionId: "course-a",
        criterionId: "price",
        value: 100,
        score: 8,
        evidenceIds: ["source-a"],
      },
    ],
    evidence: [
      {
        id: "source-a",
        claim: "Course A costs 100.",
        source: "Supplied course sheet",
        confidence: "high",
      },
    ],
  });

  assert.ok(workspace);
  assert.deepEqual(
    workspace.options.map(({ id }) => id),
    ["course-a", "course-b"]
  );
  assert.deepEqual(
    workspace.criteria.map(({ id }) => id),
    ["price", "duration"]
  );
  assert.equal(
    workspace.cells.find((cell) => cell.optionId === "course-a" && cell.criterionId === "price")
      ?.score,
    8
  );
  assert.deepEqual(
    workspace.evidence.map(({ id }) => id),
    ["source-a"]
  );
});

test("legacy comparison payloads stay outside the workspace adapter", () => {
  const workspace = comparisonPayloadToWorkspace({
    type: "comparison_table",
    columns: [{ key: "course-a", header: "Course A" }],
    rows: [{ criterion: "Price", "course-a": 100 }],
  });
  assert.equal(workspace, null);
});

test("workspace adapter rejects columns that do not map to declared criterion metadata", () => {
  const workspace = comparisonPayloadToWorkspace({
    type: "comparison_table",
    columns: [
      { key: "alpha", header: "Alpha" },
      { key: "beta", header: "Beta" },
    ],
    rows: [{ criterion: "Price", alpha: 10, beta: 20 }],
    criteria: [{ id: "price", name: "Price", weight: 5, direction: "lower" }],
    cells: [],
    evidence: [],
  });

  assert.equal(workspace, null);
});

test("workspace adapter rejects multiple columns mapping to the same criterion", () => {
  const workspace = comparisonPayloadToWorkspace({
    type: "comparison_table",
    columns: [
      { key: "first", header: "Shared name" },
      { key: "second", header: "Shared name" },
    ],
    rows: [{ criterion: "option-a", first: 1, second: 2 }],
    criteria: [
      { id: "criterion-a", name: "Shared name" },
      { id: "criterion-b", name: "Shared name" },
    ],
  });

  assert.equal(workspace, null);
});

test("all six shared fixtures adapt to the workspace mapping", () => {
  for (const [name, payload] of Object.entries(comparisonWorkspaceFixtures)) {
    assert.ok(
      comparisonPayloadToWorkspace(payload),
      `${name} should map to rows=options, columns=criteria`
    );
  }
});

test("weight and score edits track provenance and support undo/redo", () => {
  let state = createComparisonWorkspaceState(initialData);
  state = comparisonWorkspaceReducer(state, {
    type: "setWeight",
    criterionId: "price",
    weight: 8,
    source: "sara",
  });
  state = comparisonWorkspaceReducer(state, {
    type: "setScore",
    optionId: "course-a",
    criterionId: "price",
    score: 9,
  });

  assert.equal(state.data.criteria[0]?.weight, 8);
  assert.equal(state.data.cells[0]?.score, 9);
  assert.equal(state.provenance["criteria.price.weight"], "sara");
  assert.equal(state.provenance["cells.course-a.price.score"], "user");

  state = comparisonWorkspaceReducer(state, { type: "undo" });
  assert.equal(state.data.cells[0]?.score, 8);
  state = comparisonWorkspaceReducer(state, { type: "redo" });
  assert.equal(state.data.cells[0]?.score, 9);
});

test("undo and redo preserve the full 50-step workspace history", () => {
  let state = createComparisonWorkspaceState(initialData);
  for (let step = 0; step < 50; step += 1) {
    state = comparisonWorkspaceReducer(state, {
      type: "setWeight",
      criterionId: "price",
      weight: (step + 1) % 11,
    });
  }
  assert.equal(state.data.criteria[0]?.weight, 6);
  for (let step = 0; step < 50; step += 1) {
    state = comparisonWorkspaceReducer(state, { type: "undo" });
  }
  assert.equal(state.data.criteria[0]?.weight, 5);
  for (let step = 0; step < 50; step += 1) {
    state = comparisonWorkspaceReducer(state, { type: "redo" });
  }
  assert.equal(state.data.criteria[0]?.weight, 6);
});

test("add/remove option and criterion update the matrix and are reversible", () => {
  let state = createComparisonWorkspaceState(initialData);
  state = comparisonWorkspaceReducer(state, {
    type: "addOption",
    option: { id: "course-c", name: "Course C" },
  });
  assert.equal(
    state.data.cells.some((cell) => cell.optionId === "course-c"),
    true
  );
  state = comparisonWorkspaceReducer(state, { type: "removeOption", optionId: "course-c" });
  assert.equal(
    state.data.options.some((option) => option.id === "course-c"),
    false
  );
  state = comparisonWorkspaceReducer(state, { type: "undo" });
  assert.equal(
    state.data.options.some((option) => option.id === "course-c"),
    true
  );

  state = comparisonWorkspaceReducer(state, {
    type: "addCriterion",
    criterion: { id: "support", name: "Support", weight: 1 },
  });
  assert.equal(state.data.cells.filter((cell) => cell.criterionId === "support").length, 3);
  state = comparisonWorkspaceReducer(state, { type: "removeCriterion", criterionId: "support" });
  assert.equal(
    state.data.criteria.some((criterion) => criterion.id === "support"),
    false
  );
});

test("sort orders options by criterion value and the 50-step history remains bounded", () => {
  let state = createComparisonWorkspaceState(initialData);
  state = comparisonWorkspaceReducer(state, {
    type: "sort",
    criterionId: "price",
    direction: "asc",
  });
  assert.deepEqual(
    state.data.options.map(({ id }) => id),
    ["course-a", "course-b"]
  );
  for (let weight = 0; weight < 55; weight += 1) {
    state = comparisonWorkspaceReducer(state, {
      type: "setWeight",
      criterionId: "price",
      weight: weight % 11,
    });
  }
  assert.equal(state.past.length, 50);
});

test("the 51st edit evicts the oldest snapshot while the latest 50 edits remain undoable", () => {
  let state = createComparisonWorkspaceState(initialData);
  for (let step = 0; step < 51; step += 1) {
    state = comparisonWorkspaceReducer(state, {
      type: "setWeight",
      criterionId: "price",
      weight: (step + 6) % 11,
    });
  }

  for (let undo = 0; undo < 50; undo += 1) {
    state = comparisonWorkspaceReducer(state, { type: "undo" });
  }
  assert.equal(state.data.criteria.find(({ id }) => id === "price")?.weight, 6);
  assert.equal(state.past.length, 0);

  for (let redo = 0; redo < 50; redo += 1) {
    state = comparisonWorkspaceReducer(state, { type: "redo" });
  }
  assert.equal(state.data.criteria.find(({ id }) => id === "price")?.weight, 1);
});

test("clearing a custom sort restores Best match mode and can be undone", () => {
  let state = comparisonWorkspaceReducer(createComparisonWorkspaceState(initialData), {
    type: "sort",
    criterionId: "price",
    direction: "asc",
  });
  assert.deepEqual(state.sort, { criterionId: "price", direction: "asc" });

  state = comparisonWorkspaceReducer(state, { type: "clearSort" });
  assert.equal(state.sort, null);
  assert.equal(state.provenance["options.order"], "user");

  state = comparisonWorkspaceReducer(state, { type: "undo" });
  assert.deepEqual(state.sort, { criterionId: "price", direction: "asc" });
});
