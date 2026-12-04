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

test("comparison workspace remains renderable when a prose recommendation discusses multiple options", () => {
  const modelPayload = {
    ...comparisonWorkspaceFixtures.normal,
    recommendation: "Choose Alpha for value, or choose Beta for quality.",
  };
  const resolution = resolveIntelligentUi(modelPayload);

  assert.equal(resolution.status, "ready");
  if (resolution.status !== "ready" || resolution.payload.type !== "comparison_table") return;
  assert.equal(resolution.payload.recommendation, undefined);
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

test("comparison workspace maps model option IDs to row labels in cells and recommendation", () => {
  const modelPayload = {
    type: "comparison_table",
    title: "16 GB vs. 32 GB RAM for CS Students",
    criteria: [
      { id: "cost", name: "Cost / Value", weight: 7, direction: "lower" },
      { id: "battery", name: "Battery Life", weight: 6, direction: "higher" },
    ],
    rows: [
      { id: "16gb", name: "16 GB RAM" },
      { id: "32gb", name: "32 GB RAM" },
    ],
    cells: [
      { optionId: "16gb", criterionId: "cost", value: "Lower upfront cost", score: 8 },
      { optionId: "32gb", criterionId: "cost", value: "Higher upfront cost", score: 6 },
      { optionId: "16gb", criterionId: "battery", value: "Good", score: 7 },
      { optionId: "32gb", criterionId: "battery", value: "Good", score: 7 },
    ],
    recommendation: { optionId: "32gb", rationale: "More headroom for demanding coursework." },
  };
  const resolution = resolveIntelligentUi(modelPayload);

  assert.equal(resolution.status, "ready");
  if (resolution.status !== "ready" || resolution.payload.type !== "comparison_table") return;
  assert.deepEqual(
    resolution.payload.cells?.map(({ optionId }) => optionId),
    ["16 GB RAM", "32 GB RAM", "16 GB RAM", "32 GB RAM"]
  );
  assert.equal(resolution.payload.recommendation?.optionId, "32 GB RAM");
});

test("comparison workspace maps row display labels and identifier aliases to canonical option labels", () => {
  const resolution = resolveIntelligentUi({
    type: "comparison_table",
    columns: [{ key: "price", header: "Price" }],
    criteria: [{ id: "price", name: "Price" }],
    rows: [
      { id: "option-a", label: "Option A", price: "$10" },
      { optionId: "option-b", option_name: "Option B", price: "$12" },
    ],
    cells: [
      { optionId: "option-a", criterionId: "price", value: "$10" },
      { optionId: "option-b", criterionId: "price", value: "$12" },
    ],
  });

  assert.equal(resolution.status, "ready");
  if (resolution.status !== "ready" || resolution.payload.type !== "comparison_table") return;
  assert.deepEqual(
    resolution.payload.rows.map(({ criterion }) => criterion),
    ["Option A", "Option B"]
  );
  assert.deepEqual(
    resolution.payload.cells?.map(({ optionId }) => optionId),
    ["Option A", "Option B"]
  );
});

test("comparison workspace prefers a declared row alias over a stale cell option ID", () => {
  const resolution = resolveIntelligentUi({
    type: "comparison_table",
    columns: [{ key: "price", header: "Price" }],
    criteria: [{ id: "price", name: "Price" }],
    rows: [
      { id: "postgres-id", name: "PostgreSQL", price: "$0" },
      { id: "mongo-id", name: "MongoDB", price: "$0" },
    ],
    cells: [
      {
        optionId: "stale-postgres-id",
        option: "PostgreSQL",
        criterionId: "price",
        value: "$0",
      },
      {
        optionId: "stale-mongo-id",
        option_name: "MongoDB",
        criterionId: "price",
        value: "$0",
      },
    ],
    recommendation: {
      optionId: "stale-postgres-id",
      option: "PostgreSQL",
      rationale: "The data model is relational.",
    },
  });

  assert.equal(resolution.status, "ready");
  if (resolution.status !== "ready" || resolution.payload.type !== "comparison_table") return;
  assert.deepEqual(
    resolution.payload.cells?.map(({ optionId }) => optionId),
    ["PostgreSQL", "MongoDB"]
  );
  assert.equal(resolution.payload.recommendation?.optionId, "PostgreSQL");
});

test("comparison table infers display columns from row keys when columns and criteria are empty", () => {
  const resolution = resolveIntelligentUi({
    type: "comparison_table",
    title: "Architecture Comparison",
    columns: [],
    rows: [
      { criterion: "Latency", eventDriven: "Low", polling: "Medium" },
      { criterion: "Complexity", eventDriven: "High", polling: "Low" },
    ],
  });

  assert.equal(resolution.status, "ready");
  if (resolution.status !== "ready" || resolution.payload.type !== "comparison_table") return;
  assert.deepEqual(
    resolution.payload.columns.map(({ key, header }) => ({ key, header })),
    [
      { key: "eventDriven", header: "Event Driven" },
      { key: "polling", header: "Polling" },
    ]
  );
});
