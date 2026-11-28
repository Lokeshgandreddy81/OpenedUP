import type { SpecialistEnvelope } from "@charan-interiors/contracts";
import type { SpecialistOutcome } from "./swarmTelemetry.js";

export type VerificationTriggerReason =
  | "axis_conflict"
  | "blocking_gap"
  | "low_confidence"
  | "partial_coverage"
  | "high_assumption_load"
  | "ungrounded_evidence_claim"
  | "tool_failure_gap";

export type VerificationSkippedReason =
  "no_trigger" | "insufficient_specialists" | "insufficient_budget";

export interface VerificationDecision {
  shouldRun: boolean;
  triggerReasons: VerificationTriggerReason[];
  skippedReason: VerificationSkippedReason | null;
}

export function evaluateVerificationTrigger(params: {
  specialists: Array<{
    outcome: SpecialistOutcome;
    envelope?: SpecialistEnvelope;
    ungroundedEvidenceClaimsDowngraded?: number;
    toolResults?: Array<{ status: "ok" | "empty" | "failed" | "aborted" }>;
  }>;
  remainingPreSynthesisMs: number;
}): VerificationDecision {
  const { specialists, remainingPreSynthesisMs } = params;
  const completed = specialists.filter(
    (
      specialist
    ): specialist is typeof specialist & {
      outcome: "completed";
      envelope: SpecialistEnvelope;
    } => specialist.outcome === "completed" && specialist.envelope !== undefined
  );
  if (completed.length === 0) {
    return { shouldRun: false, triggerReasons: [], skippedReason: "insufficient_specialists" };
  }

  const reasons: VerificationTriggerReason[] = [];
  const positionsByAxis = new Map<string, Set<string>>();
  for (const { envelope } of completed) {
    const position = envelope.axisPosition;
    if (!position) continue;
    const positions = positionsByAxis.get(position.axisId) ?? new Set<string>();
    positions.add(position.position);
    positionsByAxis.set(position.axisId, positions);
  }
  if ([...positionsByAxis.values()].some((positions) => positions.size > 1)) {
    reasons.push("axis_conflict");
  }
  if (completed.some(({ envelope }) => envelope.hasBlockingGap)) reasons.push("blocking_gap");
  if (
    completed.some(
      ({ envelope }) => envelope.parseStatus !== "prose_fallback" && envelope.confidence === "low"
    )
  ) {
    reasons.push("low_confidence");
  }
  const isToolFailureGap = (specialist: (typeof specialists)[number]) => {
    const results = specialist.toolResults ?? [];
    return (
      results.length > 0 &&
      results.every((result) => result.status === "failed" || result.status === "aborted")
    );
  };
  if (
    specialists.some(
      (specialist) =>
        (specialist.outcome === "failed" || specialist.outcome === "timed_out") &&
        !isToolFailureGap(specialist)
    )
  ) {
    reasons.push("partial_coverage");
  }
  const highAssumptionSlots = completed.filter(({ envelope }) => {
    if (envelope.parseStatus === "prose_fallback") return false;
    const assumptionClaims = envelope.keyPoints.filter(
      (claim) => claim.basis === "assumption"
    ).length;
    return envelope.assumptions.length + assumptionClaims >= 3;
  });
  if (highAssumptionSlots.length >= 2) reasons.push("high_assumption_load");
  if (
    completed.some(
      (specialist) =>
        specialist.envelope.parseStatus !== "prose_fallback" &&
        (specialist.ungroundedEvidenceClaimsDowngraded ??
          specialist.envelope.ungroundedEvidenceClaimsDowngraded ??
          0) >= 1
    )
  ) {
    reasons.push("ungrounded_evidence_claim");
  }
  if (specialists.some(isToolFailureGap)) {
    reasons.push("tool_failure_gap");
  }

  if (reasons.length === 0) {
    return { shouldRun: false, triggerReasons: [], skippedReason: "no_trigger" };
  }
  if (remainingPreSynthesisMs < 10_000) {
    return { shouldRun: false, triggerReasons: reasons, skippedReason: "insufficient_budget" };
  }
  return { shouldRun: true, triggerReasons: reasons, skippedReason: null };
}
