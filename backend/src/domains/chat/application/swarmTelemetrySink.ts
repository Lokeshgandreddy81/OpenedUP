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
    ...(telemetry.orchestrationMode !== undefined
      ? { orchestrationMode: telemetry.orchestrationMode }
      : {}),
    ...(telemetry.leadTurns !== undefined ? { leadTurns: telemetry.leadTurns } : {}),
    ...(telemetry.dynamicSpawns !== undefined ? { dynamicSpawns: telemetry.dynamicSpawns } : {}),
    ...(telemetry.waitCalls !== undefined ? { waitCalls: telemetry.waitCalls } : {}),
    ...(telemetry.interleavedLeadToolCalls !== undefined
      ? { interleavedLeadToolCalls: telemetry.interleavedLeadToolCalls }
      : {}),
    ...(telemetry.conflictHintsSurfaced
      ? { conflictHintsSurfaced: telemetry.conflictHintsSurfaced }
      : {}),
    ...(telemetry.fastTierCalls ? { fastTierCalls: telemetry.fastTierCalls } : {}),
    ...(telemetry.tierFallbacks ? { tierFallbacks: telemetry.tierFallbacks } : {}),
    ...(telemetry.followupCalls ? { followups: telemetry.followupCalls } : {}),
    ...(telemetry.handoffSpawns ? { handoffs: telemetry.handoffSpawns } : {}),
    ...(telemetry.closedAgents ? { closed: telemetry.closedAgents } : {}),
    ...(telemetry.blackboardNotes ? { notes: telemetry.blackboardNotes } : {}),
    ...(telemetry.waitAnyResolutions ? { waitAny: telemetry.waitAnyResolutions } : {}),
    plannedSpecialistCount: telemetry.plannedSpecialistCount,
    totalModelCalls: telemetry.totalModelCalls,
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

  const omitNulls = (value: unknown): unknown => {
    if (Array.isArray(value))
      return value.map((nested) => (nested === null ? null : omitNulls(nested)));
    if (value === null) return undefined;
    if (typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value).flatMap(([key, nested]) => {
        const compactValue = omitNulls(nested);
        return compactValue === undefined ? [] : [[key, compactValue]];
      })
    );
  };

  return omitNulls(compact) as Record<string, unknown>;
}

export function createSwarmTelemetrySink(
  writeInfo: (fields: { event: "swarm_run_telemetry"; telemetry: Record<string, unknown> }) => void
): SwarmTelemetrySink {
  return {
    record: (telemetry) =>
      writeInfo({ event: "swarm_run_telemetry", telemetry: compactSwarmTelemetry(telemetry) }),
  };
}
