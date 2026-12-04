import test from "node:test";
import assert from "node:assert/strict";
import type { RippleCalculatorPayload } from "@charan-interiors/contracts";
import {
  compareBudgetScenario,
  calculateCalculatorResult,
  duplicateSavedCalculatorScenario,
  MAX_SAVED_CALCULATOR_SCENARIOS,
  MAX_SCENARIO_NAME_LENGTH,
  nextScenarioName,
  nextDuplicateScenarioName,
  normalizeScenarioName,
  renameSavedCalculatorScenario,
  readCalculatorValues,
  readSavedCalculatorScenarios,
  snapshotCalculatorValues,
  type SavedCalculatorScenario,
} from "./RippleCalculatorSurface";
import { writeInteractiveUiState } from "./interactiveUiState";

const data: RippleCalculatorPayload = {
  type: "ripple_calculator",
  title: "Project estimate",
  expression: "state.effort / state.capacity",
  resultLabel: "Weeks",
  inputs: [
    { id: "effort", label: "Effort", initialValue: 40, min: 0, max: 100 },
    { id: "capacity", label: "Capacity", initialValue: 10, min: 1, max: 20 },
  ],
};

function memoryStorage(): Pick<Storage, "getItem" | "setItem"> {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test("scenario names are trimmed, bounded, and generated without collisions", () => {
  assert.equal(normalizeScenarioName("  Baseline  "), "Baseline");
  assert.equal(normalizeScenarioName("  "), null);
  assert.equal(normalizeScenarioName("x".repeat(MAX_SCENARIO_NAME_LENGTH + 1)), null);
  assert.equal(MAX_SAVED_CALCULATOR_SCENARIOS, 5);
  assert.equal(
    nextScenarioName([
      { name: "Scenario 1", values: {} },
      { name: "Scenario 3", values: {} },
    ]),
    "Scenario 2"
  );
});

test("rename and duplicate keep saved inputs, enforce unique bounded names, and honor capacity", () => {
  const scenarios: SavedCalculatorScenario[] = [
    { name: "Baseline", values: { effort: "50", capacity: "10" } },
    { name: "Baseline copy", values: { effort: "60", capacity: "12" } },
  ];
  assert.equal(nextDuplicateScenarioName(scenarios, "Baseline"), "Baseline copy 2");
  const renamed = renameSavedCalculatorScenario(scenarios, "Baseline", "  Current plan  ");
  assert.deepEqual(renamed?.[0], {
    name: "Current plan",
    values: { effort: "50", capacity: "10" },
  });
  assert.equal(renameSavedCalculatorScenario(scenarios, "Baseline", "baseline copy"), null);
  assert.equal(
    renameSavedCalculatorScenario(scenarios, "Baseline", "x".repeat(MAX_SCENARIO_NAME_LENGTH + 1)),
    null
  );

  const duplicated = duplicateSavedCalculatorScenario(scenarios, "Baseline", "Alternative");
  assert.deepEqual(duplicated?.[2], {
    name: "Alternative",
    values: { effort: "50", capacity: "10" },
  });
  assert.notEqual(duplicated?.[2]?.values, scenarios[0]?.values);
  assert.equal(duplicateSavedCalculatorScenario(scenarios, "Baseline", "BASELINE COPY"), null);
  assert.equal(
    duplicateSavedCalculatorScenario(
      scenarios,
      "Baseline",
      "x".repeat(MAX_SCENARIO_NAME_LENGTH + 1)
    ),
    null
  );
  assert.equal(
    duplicateSavedCalculatorScenario(
      Array.from({ length: MAX_SAVED_CALCULATOR_SCENARIOS }, (_, index) => ({
        name: `Plan ${index + 1}`,
        values: { effort: "40", capacity: "10" },
      })),
      "Plan 1",
      "One more"
    ),
    null
  );
});

test("scenario actions persist under the existing chat-local state key", () => {
  const storage = memoryStorage();
  const stateKey = "message-a-calculator";
  const otherMessageKey = "message-b-calculator";
  writeInteractiveUiState(
    stateKey,
    {
      values: { effort: "40", capacity: "10" },
      savedScenarios: [{ name: "Before", values: { effort: "70", capacity: "7" } }],
    },
    storage
  );
  const saved = readSavedCalculatorScenarios(data, stateKey, storage);
  const renamed = renameSavedCalculatorScenario(saved, "Before", "After");
  const duplicated = duplicateSavedCalculatorScenario(renamed ?? [], "After", "After copy");
  writeInteractiveUiState(
    stateKey,
    { values: { effort: "40", capacity: "10" }, savedScenarios: duplicated },
    storage
  );

  assert.deepEqual(readSavedCalculatorScenarios(data, stateKey, storage), [
    { name: "After", values: { effort: "70", capacity: "7" } },
    { name: "After copy", values: { effort: "70", capacity: "7" } },
  ]);
  assert.deepEqual(readSavedCalculatorScenarios(data, otherMessageKey, storage), []);
  assert.deepEqual(readCalculatorValues(data, stateKey, storage), { effort: "40", capacity: "10" });
});

test("snapshots include only bounded current inputs and results use the calculator expression", () => {
  const snapshot = snapshotCalculatorValues(data, { effort: "60", capacity: "10", extra: "900" });
  assert.deepEqual(snapshot, { effort: "60", capacity: "10" });
  assert.equal(calculateCalculatorResult(data, snapshot!), 6);
  assert.equal(calculateCalculatorResult(data, { effort: "40", capacity: "20" }), 2);
  assert.equal(snapshotCalculatorValues(data, { effort: "101", capacity: "10" }), null);
  assert.equal(snapshotCalculatorValues(data, { effort: "40", capacity: "0" }), null);
  assert.equal(snapshotCalculatorValues(data, { effort: "40", capacity: "" }), null);
});

test("budget comparison reports changed assumptions and the total delta from current inputs", () => {
  const budgetData: RippleCalculatorPayload = {
    ...data,
    scenarioComparison: "budget",
    resultLabel: "USD per month",
  };
  assert.deepEqual(
    compareBudgetScenario(
      budgetData,
      { effort: "50", capacity: "10" },
      { effort: "40", capacity: "10" }
    ),
    {
      changedInputs: [{ id: "effort", label: "Effort", currentValue: "40", scenarioValue: "50" }],
      totalDelta: 1,
    }
  );
  assert.deepEqual(
    compareBudgetScenario(
      budgetData,
      { effort: "40", capacity: "10" },
      { effort: "40", capacity: "10" }
    ),
    { changedInputs: [], totalDelta: 0 }
  );
  assert.equal(
    compareBudgetScenario(data, { effort: "50", capacity: "10" }, { effort: "40", capacity: "10" }),
    null
  );
});

test("scenario reads reject malformed and duplicate entries and retain only five valid snapshots", () => {
  const stateKey = "calculator-state";
  const storage = memoryStorage();
  const scenarios: unknown[] = [
    { name: "Plan A", values: { effort: "40", capacity: "10" } },
    { name: "plan a", values: { effort: "50", capacity: "10" } },
    { name: "Invalid", values: { effort: "101", capacity: "10" } },
    ...Array.from({ length: 6 }, (_, index) => ({
      name: `Plan ${index + 1}`,
      values: { effort: String(index + 20), capacity: "10" },
    })),
  ];
  writeInteractiveUiState(
    stateKey,
    { values: { effort: "70", capacity: "10" }, savedScenarios: scenarios },
    storage
  );

  const saved = readSavedCalculatorScenarios(data, stateKey, storage);

  assert.deepEqual(
    saved.map(({ name }) => name),
    ["Plan A", "Plan 1", "Plan 2", "Plan 3", "Plan 4"]
  );
  assert.equal(saved.length, MAX_SAVED_CALCULATOR_SCENARIOS);
});

test("existing calculator values remain readable before and after saved scenarios are added", () => {
  const stateKey = "calculator-state";
  const storage = memoryStorage();
  writeInteractiveUiState(stateKey, { values: { effort: "70", capacity: "5" } }, storage);

  assert.deepEqual(readCalculatorValues(data, stateKey, storage), { effort: "70", capacity: "5" });
  const existingState = {
    values: { effort: "70", capacity: "5" },
    savedScenarios: [
      { name: "Slow", values: { effort: "70", capacity: "5" } } satisfies SavedCalculatorScenario,
    ],
  };
  writeInteractiveUiState(stateKey, existingState, storage);

  assert.deepEqual(readCalculatorValues(data, stateKey, storage), { effort: "70", capacity: "5" });
  assert.deepEqual(
    readSavedCalculatorScenarios(data, stateKey, storage),
    existingState.savedScenarios
  );
});

test("unreadable local storage falls back to calculator defaults and no saved scenarios", () => {
  const unreadableStorage: Pick<Storage, "getItem" | "setItem"> = {
    getItem: () => {
      throw new Error("Storage is unavailable");
    },
    setItem: () => {
      throw new Error("Storage is unavailable");
    },
  };

  assert.deepEqual(readCalculatorValues(data, "calculator-state", unreadableStorage), {
    effort: "40",
    capacity: "10",
  });
  assert.deepEqual(readSavedCalculatorScenarios(data, "calculator-state", unreadableStorage), []);
});
