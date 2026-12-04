import test from "node:test";
import assert from "node:assert/strict";
import { CompositePresentationPayloadSchema } from "./intelligentUi.js";

const base = {
  type: "composite",
  title: "Risk review",
  blocks: [
    {
      kind: "risk_scenario",
      title: "Supplier delay scenarios",
      risk: {
        title: "Supplier delay",
        basis: "Shipment date is unconfirmed.",
        likelihood: "medium",
      },
      baseline: { budget: { amount: 20_000, currency: "USD" }, finishDate: "2026-06-30" },
      scenarios: [
        { id: "delay", title: "Two-week delay", budgetDelta: 3_000, delayCalendarDays: 14 },
      ],
    },
  ],
};

test("risk scenario block accepts bounded conditional budget and calendar-day impacts", () => {
  assert.equal(CompositePresentationPayloadSchema.safeParse(base).success, true);
  const noBaseline = { ...base, blocks: [{ ...base.blocks[0]!, baseline: undefined }] };
  assert.equal(CompositePresentationPayloadSchema.safeParse(noBaseline).success, true);
});

test("risk scenario block rejects malformed dates, duplicate IDs, and empty impact declarations", () => {
  const block = base.blocks[0]!;
  assert.equal(
    CompositePresentationPayloadSchema.safeParse({
      ...base,
      blocks: [{ ...block, baseline: { finishDate: "2026-02-30" } }],
    }).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse({
      ...base,
      blocks: [{ ...block, scenarios: [block.scenarios[0], block.scenarios[0]] }],
    }).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse({
      ...base,
      blocks: [{ ...block, scenarios: [{ id: "none", title: "No stated impact" }] }],
    }).success,
    false
  );
});
