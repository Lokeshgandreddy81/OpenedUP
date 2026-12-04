import test from "node:test";
import assert from "node:assert/strict";
import { CompositePresentationPayloadSchema } from "./intelligentUi.js";

const base = {
  type: "composite",
  title: "Constraint review",
  blocks: [
    {
      kind: "constraint_tracker",
      title: "Plan limits",
      constraints: [
        {
          id: "budget",
          title: "Budget",
          type: "budget",
          plannedAmount: 9_000,
          maximumAmount: 10_000,
          currency: "USD",
        },
        {
          id: "date",
          title: "Deadline",
          type: "deadline",
          plannedFinish: "2026-06-30",
          deadline: "2026-06-30",
        },
        {
          id: "quality",
          title: "Quality",
          type: "qualitative",
          status: "unknown",
          basis: "No status was supplied.",
        },
      ],
    },
  ],
};

test("constraint tracker accepts typed explicit budget, deadline, and qualitative values", () => {
  assert.equal(CompositePresentationPayloadSchema.safeParse(base).success, true);
});

test("constraint tracker rejects duplicate IDs, invalid dates, and missing qualitative basis", () => {
  const block = base.blocks[0]!;
  assert.equal(
    CompositePresentationPayloadSchema.safeParse({
      ...base,
      blocks: [{ ...block, constraints: [block.constraints[0], block.constraints[0]] }],
    }).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse({
      ...base,
      blocks: [{ ...block, constraints: [{ ...block.constraints[1], deadline: "2026-02-30" }] }],
    }).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse({
      ...base,
      blocks: [
        {
          ...block,
          constraints: [{ id: "qual", title: "Qualitative", type: "qualitative", status: "met" }],
        },
      ],
    }).success,
    false
  );
});
