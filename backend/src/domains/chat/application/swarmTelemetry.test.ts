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
import { compactSwarmTelemetry, createSwarmTelemetrySink } from "./swarmTelemetrySink.js";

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
    outcome: slotIndex === 0 ? "cancelled" : "completed",
    startedAtOffsetMs: slotIndex * 100,
    firstTokenOffsetMs: 1_200,
    endedAtOffsetMs: 42_000,
    charsObservedTotal: 6_000,
    usageReported: true,
    inputTokens: 10_000,
    outputTokens: 1_200,
    // A slot cannot be its own shadow-release target, so at most three of four slots carry this.
    shadowCounterfactual: slotIndex === 0 ? null : shadowCounterfactual,
    parseStatus: "repaired_json",
    ungroundedEvidenceClaimsDowngraded: 0,
  }));

  return {
    schemaVersion: 1,
    runId: "swarm-b20be83f",
    recordedAtIso: "2026-11-28T00:00:00.000Z",
    provider: "google",
    model: "claude-sonnet-4-5-20250929-production-alias",
    toolsEnabled: false,
    supervisionMode: "shadow",
    totalElapsedMs: 90_000,
    hitRequestTimeout: false,
    fallbackPlanUsed: false,
    orchestrationMode: "dynamic_lead",
    leadTurns: 6,
    dynamicSpawns: 4,
    waitCalls: 6,
    interleavedLeadToolCalls: 5,
    conflictHintsSurfaced: 3,
    fastTierCalls: 7,
    tierFallbacks: 2,
    followupCalls: 4,
    handoffSpawns: 3,
    queuedHandoffs: 3,
    resumedThreads: 2,
    peerBoardNotes: 6,
    scratchWrites: 4,
    closedAgents: 2,
    blackboardNotes: 6,
    waitAnyResolutions: 4,
    duplicateSpawnsBlocked: 2,
    stalledFollowupsDetected: 1,
    priorDigestReused: true,
    subagentRetries: 3,
    circuitBreakerTripped: true,
    directBypass: true,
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
    tools: {
      available: true,
      workspaceFileCountBucket: "31+",
      callsAttempted: 20,
      callsSucceeded: 8,
      callsEmpty: 3,
      callsFailed: 4,
      callsAborted: 5,
      coalescedHits: 12,
      forcedWrapUpSlots: 4,
      ungroundedClaimsDowngraded: 20,
      supervisionAbortedMidToolLoop: 3,
      toolElapsedTotalMs: 120_000,
    },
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

test("worst-case dynamic-lead telemetry serializes below the 3.5KB Vercel line budget", () => {
  const serialized = JSON.stringify(compactSwarmTelemetry(worstCaseTelemetry()));
  const serializedBytes = Buffer.byteLength(serialized, "utf8");
  assert.ok(serializedBytes < 3_500, `serialized telemetry was ${serializedBytes} bytes`);
});

test("application Pino logger compacts worst-case telemetry below 2,500 bytes", async (t) => {
  const output: string[] = [];
  const destination = new Writable({
    write(chunk: Buffer | string, _encoding, callback) {
      output.push(chunk.toString());
      callback();
    },
  });
  const applicationLogger = createApplicationLogger(destination).child({
    reqId: "request-7f4ccf5d-4682-44e9-a293-5d2d8bf66c79",
    deploymentId: "dpl_1234567890abcdefghijklmnopqrstuv",
    route: "/api/chat/conversations/:conversationId/messages/stream",
  });
  const sink = createSwarmTelemetrySink((fields) => applicationLogger.info(fields));
  const telemetry = worstCaseTelemetry();
  Object.assign(telemetry, {
    narration: "PRIVACY_CANARY_NARRATION_81d3",
    conflictDetail: "PRIVACY_CANARY_CONFLICT_81d3",
    axisText: "PRIVACY_CANARY_AXIS_81d3",
    agentTitle: "PRIVACY_CANARY_AGENT_TITLE_81d3",
    objective: "PRIVACY_CANARY_OBJECTIVE_81d3",
    followupInstruction: "PRIVACY_CANARY_FOLLOWUP_81d3",
    sendInputMessage: "PRIVACY_CANARY_SEND_INPUT_MESSAGE_81d3",
    shareNoteTopic: "PRIVACY_CANARY_SHARE_NOTE_TOPIC_81d3",
    shareNoteDecision: "PRIVACY_CANARY_SHARE_NOTE_DECISION_81d3",
    swarmDigestTakeaway: "PRIVACY_CANARY_SWARM_DIGEST_TAKEAWAY_81d3",
    swarmDigestCaveat: "PRIVACY_CANARY_SWARM_DIGEST_CAVEAT_81d3",
    duplicateObjective: "PRIVACY_CANARY_DUPLICATE_OBJECTIVE_81d3",
    expectedReturn: "PRIVACY_CANARY_EXPECTED_RETURN_81d3",
    filename: "PRIVACY_CANARY_FILENAME_81d3",
    query: "PRIVACY_CANARY_QUERY_81d3",
  });

  sink.record(telemetry);
  await new Promise<void>((resolve) => applicationLogger.flush(() => resolve()));

  assert.equal(output.length, 1, "expected one complete structured log line");
  const [line] = output;
  assert.ok(line);
  const serializedBytes = Buffer.byteLength(line, "utf8");
  t.diagnostic(`Complete production-like Pino telemetry line: ${serializedBytes} bytes`);
  assert.ok(serializedBytes < 2_500, `serialized Pino line was ${serializedBytes} bytes`);
  for (const privateValue of [
    "PRIVACY_CANARY_NARRATION_81d3",
    "PRIVACY_CANARY_CONFLICT_81d3",
    "PRIVACY_CANARY_AXIS_81d3",
    "PRIVACY_CANARY_AGENT_TITLE_81d3",
    "PRIVACY_CANARY_OBJECTIVE_81d3",
    "PRIVACY_CANARY_FOLLOWUP_81d3",
    "PRIVACY_CANARY_SEND_INPUT_MESSAGE_81d3",
    "PRIVACY_CANARY_SHARE_NOTE_TOPIC_81d3",
    "PRIVACY_CANARY_SHARE_NOTE_DECISION_81d3",
    "PRIVACY_CANARY_SWARM_DIGEST_TAKEAWAY_81d3",
    "PRIVACY_CANARY_SWARM_DIGEST_CAVEAT_81d3",
    "PRIVACY_CANARY_DUPLICATE_OBJECTIVE_81d3",
    "PRIVACY_CANARY_EXPECTED_RETURN_81d3",
    "PRIVACY_CANARY_FILENAME_81d3",
    "PRIVACY_CANARY_QUERY_81d3",
  ]) {
    assert.equal(line.includes(privateValue), false, `Pino line leaked ${privateValue}`);
  }
  const parsed = JSON.parse(line) as {
    level: number;
    event: string;
    telemetry: Record<string, unknown>;
  };
  assert.equal(parsed.level, 30, "the production info-level record must not be filtered");
  assert.equal(parsed.event, "swarm_run_telemetry");
  assert.equal(parsed.telemetry["logFormat"], "compact-v1");
  assert.equal(parsed.telemetry["mode"], "dynamic_lead");
  assert.equal(parsed.telemetry["turns"], 6);
  assert.equal(parsed.telemetry["spawns"], 4);
  assert.equal(parsed.telemetry["waits"], 6);
  assert.equal(parsed.telemetry["leadTools"], 5);
  assert.equal(parsed.telemetry["conflicts"], 3);
  assert.equal(parsed.telemetry["fastTierCalls"], 7);
  assert.equal(parsed.telemetry["tierFallbacks"], 2);
  assert.equal(parsed.telemetry["followups"], 4);
  assert.equal(parsed.telemetry["handoffs"], 3);
  assert.equal(parsed.telemetry["closed"], 2);
  assert.equal(parsed.telemetry["notes"], 6);
  assert.equal(parsed.telemetry["waitAny"], 4);
  assert.equal(parsed.telemetry["dupBlocked"], 2);
  assert.equal(parsed.telemetry["stalled"], 1);
  assert.equal(parsed.telemetry["prior"], true);
  assert.equal(parsed.telemetry["retries"], 3);
  assert.equal(parsed.telemetry["circuit"], true);
  assert.equal(parsed.telemetry["directBypass"], true);
  assert.deepEqual(parsed.telemetry, compactSwarmTelemetry(telemetry));
  assert.equal("totalTokens" in (parsed.telemetry["usage"] as object), false);
  const loggedSpecialists = parsed.telemetry["specialists"] as Array<Record<string, unknown>>;
  const loggedVerification = parsed.telemetry["verification"] as Record<string, unknown>;
  assert.equal(loggedSpecialists.length, 4);
  assert.deepEqual(
    loggedSpecialists.map((specialist) => specialist["i"]),
    [0, 1, 2, 3]
  );
  assert.equal("sh" in (loggedSpecialists[0] ?? {}), false);
  assert.deepEqual(loggedSpecialists[3]?.["sh"], {
    d: 12_345,
    t: 3,
    e: 54_321,
    c: 6_000,
    o: 1_200,
    b: "stream_chars_ratio",
  });
  assert.deepEqual(loggedVerification["triggers"], telemetry.verification.triggerReasons);
  const loggedTools = parsed.telemetry["tools"] as Record<string, unknown>;
  assert.equal(loggedTools["attempted"], telemetry.tools.callsAttempted);
  assert.equal(loggedTools["succeeded"], telemetry.tools.callsSucceeded);
  assert.equal(loggedTools["ungroundedClaims"], telemetry.tools.ungroundedClaimsDowngraded);
  assert.equal("blockingTail" in (parsed.telemetry["phases"] as Record<string, unknown>), false);
  assert.equal("skippedReason" in loggedVerification, false);
});

test("unused dynamic telemetry counters are omitted", () => {
  const telemetry = worstCaseTelemetry();
  telemetry.conflictHintsSurfaced = 0;
  telemetry.fastTierCalls = 0;
  telemetry.tierFallbacks = 0;
  telemetry.followupCalls = 0;
  telemetry.handoffSpawns = 0;
  telemetry.queuedHandoffs = 0;
  telemetry.resumedThreads = 0;
  telemetry.peerBoardNotes = 0;
  telemetry.scratchWrites = 0;
  telemetry.closedAgents = 0;
  telemetry.blackboardNotes = 0;
  telemetry.waitAnyResolutions = 0;
  telemetry.duplicateSpawnsBlocked = 0;
  telemetry.stalledFollowupsDetected = 0;
  telemetry.priorDigestReused = false;
  telemetry.circuitBreakerTripped = false;
  telemetry.directBypass = false;
  const compact = compactSwarmTelemetry(telemetry);
  assert.equal("conflictHintsSurfaced" in compact, false);
  assert.equal("fastTierCalls" in compact, false);
  assert.equal("tierFallbacks" in compact, false);
  assert.equal("followups" in compact, false);
  assert.equal("handoffs" in compact, false);
  assert.equal("queued" in compact, false);
  assert.equal("resumed" in compact, false);
  assert.equal("peerNotes" in compact, false);
  assert.equal("scratch" in compact, false);
  assert.equal("closed" in compact, false);
  assert.equal("notes" in compact, false);
  assert.equal("waitAny" in compact, false);
  assert.equal("duplicateSpawnsBlocked" in compact, false);
  assert.equal("stalledFollowupsDetected" in compact, false);
  assert.equal("priorDigestReused" in compact, false);
  assert.equal("subagentRetries" in compact, false);
  assert.equal("circuitBreakerTripped" in compact, false);
  assert.equal("directBypass" in compact, false);
});

test("unavailable workspace tools serialize with only their availability and size bucket", () => {
  const telemetry = worstCaseTelemetry();
  telemetry.tools = {
    available: false,
    workspaceFileCountBucket: "0",
    callsAttempted: 0,
    callsSucceeded: 0,
    callsEmpty: 0,
    callsFailed: 0,
    callsAborted: 0,
    coalescedHits: 0,
    forcedWrapUpSlots: 0,
    ungroundedClaimsDowngraded: 0,
    supervisionAbortedMidToolLoop: 0,
    toolElapsedTotalMs: 0,
  };
  assert.deepEqual(compactSwarmTelemetry(telemetry)["tools"], {
    available: false,
    workspaceFileCountBucket: "0",
  });
});

test("fixed orchestration omits dynamic lead counters when they do not apply", () => {
  const telemetry = worstCaseTelemetry();
  delete telemetry.orchestrationMode;
  delete telemetry.leadTurns;
  delete telemetry.dynamicSpawns;
  delete telemetry.waitCalls;
  delete telemetry.interleavedLeadToolCalls;

  const compact = compactSwarmTelemetry(telemetry);
  for (const key of [
    "orchestrationMode",
    "leadTurns",
    "dynamicSpawns",
    "waitCalls",
    "interleavedLeadToolCalls",
  ]) {
    assert.equal(key in compact, false, `${key} should be omitted for fixed orchestration`);
  }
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
