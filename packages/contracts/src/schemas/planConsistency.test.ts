import test from "node:test";
import assert from "node:assert/strict";
import { CompositePresentationPayloadSchema } from "./intelligentUi.js";

const checkBlock = {
  kind: "plan_consistency",
  title: "Cross-checks",
  checks: [
    {
      id: "budget",
      dimension: "budget",
      result: "conflict",
      facts: [
        { label: "Budget cap", value: "$20k" },
        { label: "Plan", value: "$23k" },
      ],
      explanation: "Estimate is above the stated cap.",
    },
    {
      id: "missing",
      dimension: "dependencies",
      result: "not_assessed",
      facts: [],
      explanation: "No dependency facts were supplied.",
    },
  ],
};
const payload = (block: unknown) => ({ type: "composite", title: "Consistency", blocks: [block] });

test("plan consistency accepts bounded explicit comparisons and missing inputs", () => {
  assert.equal(CompositePresentationPayloadSchema.safeParse(payload(checkBlock)).success, true);
});

test("plan consistency requires comparison facts and unique check IDs", () => {
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...checkBlock,
        checks: [{ ...checkBlock.checks[0], facts: [{ label: "Budget", value: "$20k" }] }],
      })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...checkBlock, checks: [checkBlock.checks[1], { ...checkBlock.checks[1] }] })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...checkBlock, checks: [{ ...checkBlock.checks[1], result: "aligned" }] })
    ).success,
    false
  );
});
