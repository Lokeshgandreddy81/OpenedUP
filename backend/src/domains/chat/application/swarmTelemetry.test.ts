import test from "node:test";
import assert from "node:assert/strict";
import {
  counterfactualCriticalPathSavedMs,
  estimateShadowCounterfactual,
  resolveSupervisionMode,
  type SpecialistTelemetry,
} from "./swarmTelemetry.js";

test("supervision mode is stable per run and explicit settings override sampling", () => {
  const firstResolution = resolveSupervisionMode("stable-run-id", {
    setting: "auto",
    shadowSampleRate: 0.2,
  });
  assert.equal(
    resolveSupervisionMode("stable-run-id", { setting: "auto", shadowSampleRate: 0.2 }),
    firstResolution
  );

  assert.equal(resolveSupervisionMode("stable-run-id", { setting: "disabled" }), "disabled");
  assert.equal(resolveSupervisionMode("stable-run-id", { setting: "active" }), "active");
  assert.equal(resolveSupervisionMode("stable-run-id", { setting: "shadow" }), "shadow");

  const shadowRuns = Array.from({ length: 10_000 }, (_, index) =>
    resolveSupervisionMode(`synthetic-run-${index}`, {
      setting: "auto",
      shadowSampleRate: 0.2,
    })
  ).filter((mode) => mode === "shadow").length;
  const percentage = (shadowRuns / 10_000) * 100;
  assert.ok(percentage >= 18 && percentage <= 22, `expected 18–22%, received ${percentage}%`);
});

test("shadow savings use generation evidence and preserve missing usage", () => {
  const common = {
    triggerSlotIndex: 0,
    startedAtOffsetMs: 0,
    endedAtOffsetMs: 500,
    decisionOffsetMs: 200,
    charsObservedAtDecision: 100,
    charsObservedTotal: 200,
    outputTokens: 80,
  };

  assert.deepEqual(estimateShadowCounterfactual({ ...common, firstTokenOffsetMs: 250 }), {
    decisionOffsetMs: 200,
    triggerSlotIndex: 0,
    postDecisionElapsedMs: 300,
    charsObservedAtDecision: 100,
    estimatedOutputTokensSaved: 80,
    estimateBasis: "pre_first_token",
  });
  assert.equal(
    estimateShadowCounterfactual({ ...common, firstTokenOffsetMs: 100 }).estimatedOutputTokensSaved,
    40
  );
  assert.equal(
    estimateShadowCounterfactual({ ...common, firstTokenOffsetMs: 100 }).estimateBasis,
    "stream_chars_ratio"
  );
  assert.equal(
    estimateShadowCounterfactual({
      ...common,
      firstTokenOffsetMs: 100,
      charsObservedAtDecision: null,
      charsObservedTotal: null,
    }).estimatedOutputTokensSaved,
    60
  );
  assert.equal(
    estimateShadowCounterfactual({
      ...common,
      firstTokenOffsetMs: null,
      charsObservedAtDecision: null,
      charsObservedTotal: null,
    }).estimateBasis,
    "total_duration_fallback"
  );
  assert.deepEqual(
    estimateShadowCounterfactual({ ...common, firstTokenOffsetMs: null, outputTokens: null }),
    {
      decisionOffsetMs: 200,
      triggerSlotIndex: 0,
      postDecisionElapsedMs: 300,
      charsObservedAtDecision: 100,
      estimatedOutputTokensSaved: null,
      estimateBasis: "unavailable",
    }
  );
});

test("counterfactual critical path accounts for all shadow releases", () => {
  const specialist = (
    slotIndex: number,
    end: number,
    decision: number | null
  ): SpecialistTelemetry => ({
    slotIndex,
    outcome: "completed",
    startedAtOffsetMs: 0,
    firstTokenOffsetMs: null,
    endedAtOffsetMs: end,
    charsObservedTotal: null,
    usageReported: true,
    inputTokens: 100,
    outputTokens: 20,
    parseStatus: null,
    shadowCounterfactual:
      decision === null
        ? null
        : {
            decisionOffsetMs: decision,
            triggerSlotIndex: 0,
            postDecisionElapsedMs: Math.max(0, end - decision),
            charsObservedAtDecision: null,
            estimatedOutputTokensSaved: 0,
            estimateBasis: "total_duration_fallback",
          },
  });

  assert.equal(
    counterfactualCriticalPathSavedMs([
      specialist(0, 100, null),
      specialist(1, 400, 150),
      specialist(2, 500, null),
    ]),
    0
  );
  assert.equal(
    counterfactualCriticalPathSavedMs([
      specialist(0, 100, null),
      specialist(1, 400, 150),
      specialist(2, 500, 200),
    ]),
    300
  );
});
