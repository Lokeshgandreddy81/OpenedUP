import test from "node:test";
import assert from "node:assert/strict";
import { addCalendarDays, projectRiskScenario } from "./riskScenarioProjection";
import type { PresentationRiskScenarioBlock } from "@charan-interiors/contracts";

const block: PresentationRiskScenarioBlock = {
  kind: "risk_scenario",
  title: "Supplier delay scenarios",
  risk: { title: "Supplier delay", basis: "Shipment date is unconfirmed.", likelihood: "medium" },
  baseline: { budget: { amount: 20_000, currency: "USD" }, finishDate: "2026-06-30" },
  scenarios: [
    { id: "delay", title: "Two-week delay", budgetDelta: 3_000, delayCalendarDays: 14 },
    { id: "unknown", title: "Impact not priced", delayCalendarDays: 0 },
  ],
};

test("risk scenarios project only declared deltas using calendar days", () => {
  assert.deepEqual(projectRiskScenario(block, "delay"), {
    scenario: block.scenarios[0],
    budgetTotal: 23_000,
    currency: "USD",
    finishDate: "2026-07-14",
  });
  assert.equal(addCalendarDays("2024-02-28", 1), "2024-02-29");
  assert.equal(projectRiskScenario(block, "absent"), null);
});

test("risk scenarios leave totals unprojected when baselines are missing", () => {
  const noBaseline = { ...block, baseline: undefined };
  const projection = projectRiskScenario(noBaseline, "delay");
  assert.equal(projection?.budgetTotal, undefined);
  assert.equal(projection?.finishDate, undefined);
  assert.equal(projection?.currency, undefined);
});
