import assert from "node:assert/strict";
import test from "node:test";
import type { SpecialistEnvelope } from "@charan-interiors/contracts";
import { evaluateVerificationTrigger } from "./verificationGate.js";

function envelope(overrides: Partial<SpecialistEnvelope> = {}): SpecialistEnvelope {
  return {
    confidence: "high",
    unverifiedAssumptionsCount: 0,
    hasBlockingGap: false,
    axisPosition: null,
    headline: "Finding",
    conclusion: "Conclusion",
    keyPoints: [],
    assumptions: [],
    gaps: [],
    parseStatus: "strict_json",
    ...overrides,
  };
}

test("aligned structured results skip verification without spending a model call", () => {
  const decision = evaluateVerificationTrigger({
    specialists: [
      {
        outcome: "completed",
        envelope: envelope({ axisPosition: { axisId: "choice", position: "a" } }),
      },
      {
        outcome: "completed",
        envelope: envelope({ axisPosition: { axisId: "choice", position: "a" } }),
      },
    ],
    remainingPreSynthesisMs: 20_000,
  });
  assert.deepEqual(decision, {
    shouldRun: false,
    triggerReasons: [],
    skippedReason: "no_trigger",
  });
});

test("same-axis conflict triggers one eligible verification decision", () => {
  const decision = evaluateVerificationTrigger({
    specialists: [
      {
        outcome: "completed",
        envelope: envelope({ axisPosition: { axisId: "choice", position: "now" } }),
      },
      {
        outcome: "completed",
        envelope: envelope({ axisPosition: { axisId: "choice", position: "defer" } }),
      },
    ],
    remainingPreSynthesisMs: 10_000,
  });
  assert.deepEqual(decision, {
    shouldRun: true,
    triggerReasons: ["axis_conflict"],
    skippedReason: null,
  });
});

test("prose fallback low confidence alone does not trigger verification", () => {
  const decision = evaluateVerificationTrigger({
    specialists: [
      {
        outcome: "completed",
        envelope: envelope({
          confidence: "low",
          hasBlockingGap: false,
          parseStatus: "prose_fallback",
        }),
      },
    ],
    remainingPreSynthesisMs: 20_000,
  });
  assert.equal(decision.shouldRun, false);
  assert.equal(decision.skippedReason, "no_trigger");
});

test("triggered verification skips when less than ten seconds remain", () => {
  const decision = evaluateVerificationTrigger({
    specialists: [{ outcome: "completed", envelope: envelope({ hasBlockingGap: true }) }],
    remainingPreSynthesisMs: 9_999,
  });
  assert.equal(decision.shouldRun, false);
  assert.deepEqual(decision.triggerReasons, ["blocking_gap"]);
  assert.equal(decision.skippedReason, "insufficient_budget");
});
