import test from "node:test";
import assert from "node:assert/strict";
import { Writable } from "node:stream";
import { createApplicationLogger } from "../../../platform/observability/logger.js";
import {
  counterfactualCriticalPathSavedMs,
  estimateShadowCounterfactual,
  resolveSupervisionMode,
  type SpecialistTelemetry,
  type SwarmRunTelemetry,
} from "./swarmTelemetry.js";
import { createSwarmTelemetrySink } from "./swarmTelemetrySink.js";

function worstCaseTelemetry(): SwarmRunTelemetry {
  const shadowCounterfactual = {
    decisionOffsetMs: 12_345,
    triggerSlotIndex: 3,
    postDecisionElapsedMs: 54_321,
    charsObservedAtDecision: 6_000,
    estimatedOutputTokensSaved: 1_200,
    estimateBasis: "stream_chars_ratio" as const,
  };
  const specialists: SpecialistTelemetry[] = Array.from({ length: 4 }, (_, slotIndex) => ({
    slotIndex,
    outcome: "completed",
    startedAtOffsetMs: slotIndex * 100,
    firstTokenOffsetMs: 1_200,
    endedAtOffsetMs: 42_000,
    charsObservedTotal: 6_000,
    usageReported: true,
    inputTokens: 10_000,
    outputTokens: 1_200,
    shadowCounterfactual,
    parseStatus: "repaired_json",
    ungroundedEvidenceClaimsDowngraded: 0,
  }));

  return {
    schemaVersion: 1,
    runId: "swarm-b20be83f",
    recordedAtIso: "2026-11-28T00:00:00.000Z",
    provider: "google",
    model: "gemini-3.5-flash-lite",
    toolsEnabled: false,
    supervisionMode: "shadow",
    totalElapsedMs: 90_000,
    hitRequestTimeout: false,
    fallbackPlanUsed: false,
    plannedSpecialistCount: 4,
    totalModelCalls: 20,
    usage: {
      inputTokens: 100_000,
      outputTokens: 12_000,
      totalTokens: 112_000,
      callsWithUsage: 20,
      callsMissingUsage: 0,
    },
    phases: {
      planningMs: 10_000,
      specialistsWallClockMs: 42_000,
      supervisionCumulativeMs: 8_000,
      supervisionBlockingTailMs: 0,
      peerReviewMs: 0,
      handoffRepliesMs: 0,
      synthesisMs: 25_000,
    },
    specialists,
    supervision: {
      checksQueued: 4,
      checksStarted: 4,
      checksCompleted: 4,
      checksAbortedOnPhaseClose: 1,
      checksSkippedStale: 1,
      inputTokens: 2_000,
      outputTokens: 500,
      callsMissingUsage: 0,
      releasesAttempted: 4,
      releasesEffective: 3,
      releaseTriggerLagMs: [100, 250, 500, 750],
      activeSavedCriticalPath: true,
      counterfactualCriticalPathSavedMs: 12_000,
      counterfactualOutputTokensSaved: 3_600,
    },
    verification: {
      triggered: true,
      triggerReasons: [
        "axis_conflict",
        "blocking_gap",
        "low_confidence",
        "partial_coverage",
        "high_assumption_load",
      ],
      skippedReason: null,
      ran: true,
      outcome: "issues_found",
      issuesCount: 4,
      parseStatus: "repaired_json",
      elapsedMs: 8_000,
      inputTokens: 2_000,
      outputTokens: 500,
    },
  };
}

test("worst-case four-specialist telemetry serializes below the 3.5KB Vercel line budget", () => {
  const serialized = JSON.stringify(worstCaseTelemetry());
  const serializedBytes = Buffer.byteLength(serialized, "utf8");
  assert.ok(serializedBytes < 3_500, `serialized telemetry was ${serializedBytes} bytes`);
});

test("application Pino logger preserves worst-case telemetry under the 3.5KB line budget", async (t) => {
  const output: string[] = [];
  const destination = new Writable({
    write(chunk: Buffer | string, _encoding, callback) {
      output.push(chunk.toString());
      callback();
    },
  });
  const applicationLogger = createApplicationLogger(destination);
  const sink = createSwarmTelemetrySink((fields) => applicationLogger.info(fields));
  const telemetry = worstCaseTelemetry();

  sink.record(telemetry);
  await new Promise<void>((resolve) => applicationLogger.flush(() => resolve()));

  assert.equal(output.length, 1, "expected one complete structured log line");
  const [line] = output;
  assert.ok(line);
  const serializedBytes = Buffer.byteLength(line, "utf8");
  t.diagnostic(`Complete Pino telemetry line: ${serializedBytes} bytes`);
  assert.ok(serializedBytes < 3_500);
  const parsed = JSON.parse(line) as {
    level: number;
    event: string;
    telemetry: SwarmRunTelemetry;
  };
  assert.equal(parsed.level, 30, "the production info-level record must not be filtered");
  assert.equal(parsed.event, "swarm_run_telemetry");
  assert.deepEqual(parsed.telemetry.specialists, telemetry.specialists);
  assert.deepEqual(
    parsed.telemetry.verification.triggerReasons,
    telemetry.verification.triggerReasons
  );
  assert.deepEqual(
    parsed.telemetry.specialists[3]?.shadowCounterfactual,
    telemetry.specialists[3]?.shadowCounterfactual
  );
  assert.equal(parsed.telemetry.phases.supervisionBlockingTailMs, 0);
  assert.equal(parsed.telemetry.verification.skippedReason, null);
});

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
    ungroundedEvidenceClaimsDowngraded: 0,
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
