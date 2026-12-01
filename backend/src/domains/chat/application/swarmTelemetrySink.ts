import type { SwarmRunTelemetry, SwarmTelemetrySink } from "./swarmTelemetry.js";

export function compactSwarmTelemetry(telemetry: SwarmRunTelemetry): Record<string, unknown> {
  const compact = {
    logFormat: "compact-v1",
    schemaVersion: telemetry.schemaVersion,
    runId: telemetry.runId,
    provider: telemetry.provider,
    model: telemetry.model,
    totalElapsedMs: telemetry.totalElapsedMs,
    hitRequestTimeout: telemetry.hitRequestTimeout,
    fallbackPlanUsed: telemetry.fallbackPlanUsed,
    ...(telemetry.orchestrationMode !== undefined ? { mode: telemetry.orchestrationMode } : {}),
    ...(telemetry.leadTurns !== undefined ? { turns: telemetry.leadTurns } : {}),
    ...(telemetry.dynamicSpawns !== undefined ? { spawns: telemetry.dynamicSpawns } : {}),
    ...(telemetry.waitCalls !== undefined ? { waits: telemetry.waitCalls } : {}),
    ...(telemetry.interleavedLeadToolCalls !== undefined
      ? { leadTools: telemetry.interleavedLeadToolCalls }
      : {}),
    ...(telemetry.conflictHintsSurfaced ? { conflicts: telemetry.conflictHintsSurfaced } : {}),
    ...(telemetry.fastTierCalls ? { fastTierCalls: telemetry.fastTierCalls } : {}),
    ...(telemetry.tierFallbacks ? { tierFallbacks: telemetry.tierFallbacks } : {}),
    ...(telemetry.followupCalls ? { followups: telemetry.followupCalls } : {}),
    ...(telemetry.handoffSpawns ? { handoffs: telemetry.handoffSpawns } : {}),
    ...(telemetry.queuedHandoffs ? { queued: telemetry.queuedHandoffs } : {}),
    ...(telemetry.resumedThreads ? { resumed: telemetry.resumedThreads } : {}),
    ...(telemetry.peerBoardNotes ? { peerNotes: telemetry.peerBoardNotes } : {}),
    ...(telemetry.scratchWrites ? { scratch: telemetry.scratchWrites } : {}),
    ...(telemetry.closedAgents ? { closed: telemetry.closedAgents } : {}),
    ...(telemetry.blackboardNotes ? { notes: telemetry.blackboardNotes } : {}),
    ...(telemetry.waitAnyResolutions ? { waitAny: telemetry.waitAnyResolutions } : {}),
    ...(telemetry.duplicateSpawnsBlocked ? { dupBlocked: telemetry.duplicateSpawnsBlocked } : {}),
    ...(telemetry.stalledFollowupsDetected ? { stalled: telemetry.stalledFollowupsDetected } : {}),
    ...(telemetry.priorDigestReused ? { prior: true } : {}),
    ...(telemetry.subagentRetries ? { retries: telemetry.subagentRetries } : {}),
    ...(telemetry.circuitBreakerTripped ? { circuit: true } : {}),
    ...(telemetry.directBypass ? { directBypass: true } : {}),
    planned: telemetry.plannedSpecialistCount,
    modelCalls: telemetry.totalModelCalls,
    usage: {
      input: telemetry.usage.inputTokens,
      output: telemetry.usage.outputTokens,
      withUsage: telemetry.usage.callsWithUsage,
      missingUsage: telemetry.usage.callsMissingUsage,
    },
    phases: {
      planning: telemetry.phases.planningMs,
      specialists: telemetry.phases.specialistsWallClockMs,
      supervision: telemetry.phases.supervisionCumulativeMs,
      blockingTail: telemetry.phases.supervisionBlockingTailMs,
      synthesis: telemetry.phases.synthesisMs,
    },
    specialists: telemetry.specialists.map((specialist) => ({
      i: specialist.slotIndex,
      o: specialist.outcome,
      s: specialist.startedAtOffsetMs,
      f: specialist.firstTokenOffsetMs,
      e: specialist.endedAtOffsetMs,
      c: specialist.charsObservedTotal,
      u: specialist.usageReported,
      in: specialist.inputTokens,
      out: specialist.outputTokens,
      sh: specialist.shadowCounterfactual
        ? {
            d: specialist.shadowCounterfactual.decisionOffsetMs,
            t: specialist.shadowCounterfactual.triggerSlotIndex,
            e: specialist.shadowCounterfactual.postDecisionElapsedMs,
            c: specialist.shadowCounterfactual.charsObservedAtDecision,
            o: specialist.shadowCounterfactual.estimatedOutputTokensSaved,
            b: specialist.shadowCounterfactual.estimateBasis,
          }
        : null,
      p: specialist.parseStatus,
      d: specialist.ungroundedEvidenceClaimsDowngraded,
    })),
    tools: telemetry.tools.available
      ? {
          available: true,
          workspaceFileCountBucket: telemetry.tools.workspaceFileCountBucket,
          attempted: telemetry.tools.callsAttempted,
          succeeded: telemetry.tools.callsSucceeded,
          empty: telemetry.tools.callsEmpty,
          failed: telemetry.tools.callsFailed,
          aborted: telemetry.tools.callsAborted,
          coalesced: telemetry.tools.coalescedHits,
          forcedWrapUp: telemetry.tools.forcedWrapUpSlots,
          ungroundedClaims: telemetry.tools.ungroundedClaimsDowngraded,
          supervisionAbortedMidLoop: telemetry.tools.supervisionAbortedMidToolLoop,
          elapsedMs: telemetry.tools.toolElapsedTotalMs,
        }
      : { available: false, workspaceFileCountBucket: "0" as const },
    supervision: {
      queued: telemetry.supervision.checksQueued,
      started: telemetry.supervision.checksStarted,
      completed: telemetry.supervision.checksCompleted,
      abortedOnClose: telemetry.supervision.checksAbortedOnPhaseClose,
      skippedStale: telemetry.supervision.checksSkippedStale,
      input: telemetry.supervision.inputTokens,
      output: telemetry.supervision.outputTokens,
      missingUsage: telemetry.supervision.callsMissingUsage,
      releasesAttempted: telemetry.supervision.releasesAttempted,
      releasesEffective: telemetry.supervision.releasesEffective,
      triggerLagMs: telemetry.supervision.releaseTriggerLagMs,
      savedCriticalPath: telemetry.supervision.activeSavedCriticalPath,
      criticalPathSavedMs: telemetry.supervision.counterfactualCriticalPathSavedMs,
      outputTokensSaved: telemetry.supervision.counterfactualOutputTokensSaved,
    },
    verification: {
      triggered: telemetry.verification.triggered,
      triggers: telemetry.verification.triggerReasons,
      skipped: telemetry.verification.skippedReason,
      ran: telemetry.verification.ran,
      outcome: telemetry.verification.outcome,
      issues: telemetry.verification.issuesCount,
      parse: telemetry.verification.parseStatus,
      elapsedMs: telemetry.verification.elapsedMs,
      input: telemetry.verification.inputTokens,
      output: telemetry.verification.outputTokens,
    },
  };

  const omitEmpty = (value: unknown): unknown => {
    if (Array.isArray(value))
      return value.map((nested) =>
        nested === null || typeof nested === "number" || typeof nested === "boolean"
          ? nested
          : omitEmpty(nested)
      );
    if (typeof value === "number") {
      const normalized =
        Number.isFinite(value) && !Number.isInteger(value) ? Math.round(value * 100) / 100 : value;
      return normalized === 0 ? undefined : normalized;
    }
    if (value === null) return undefined;
    if (typeof value !== "object") return value;
    const entries = Object.entries(value).flatMap(([key, nested]) => {
      if (nested === null || (nested === 0 && key !== "i" && key !== "t")) return [];
      if (Array.isArray(nested) && nested.length === 0) return [];
      const compactValue = nested === 0 && (key === "i" || key === "t") ? 0 : omitEmpty(nested);
      if (
        compactValue === undefined ||
        (typeof compactValue === "object" &&
          compactValue !== null &&
          !Array.isArray(compactValue) &&
          Object.keys(compactValue).length === 0)
      )
        return [];
      return [[key, compactValue]];
    });
    return Object.fromEntries(entries);
  };

  return omitEmpty(compact) as Record<string, unknown>;
}

export function createSwarmTelemetrySink(
  writeInfo: (fields: { event: "swarm_run_telemetry"; telemetry: Record<string, unknown> }) => void
): SwarmTelemetrySink {
  return {
    record: (telemetry) =>
      writeInfo({ event: "swarm_run_telemetry", telemetry: compactSwarmTelemetry(telemetry) }),
  };
}
