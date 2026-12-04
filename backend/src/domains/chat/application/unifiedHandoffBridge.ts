import type {
  SubagentAssessment,
  SubagentDecisionAxis,
  SubagentRecord,
} from "./subagentPrimitives.js";

const MAX_HANDOFF_UPSTREAMS = 8;
const MAX_HANDOFF_CHARS = 8_000;
const MAX_BRIEF_CHARS = 5_600;

function escapeAngleBrackets(value: string): string {
  return value.replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function normalizeHandoffIds(raw: unknown, maxSources = MAX_HANDOFF_UPSTREAMS): string[] {
  if (!Array.isArray(raw)) return [];
  return [
    ...new Set(
      raw
        .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
        .map((id) => id.trim())
    ),
  ].slice(0, maxSources);
}

/**
 * Builds an untrusted, bounded handoff block from upstream subagent records so downstream
 * specialists inherit settled findings and explicit partial-coverage gap notes.
 */
export function buildStructuredHandoffBlock(params: {
  handoffIds: readonly string[];
  getRecord: (id: string) => SubagentRecord | undefined;
  allowPartial?: boolean | undefined;
}):
  | { ok: true; context: string; resolvedIds: string[]; missingIds: string[] }
  | { ok: false; error: string } {
  const { handoffIds, getRecord, allowPartial = true } = params;
  if (handoffIds.length === 0) {
    return { ok: true, context: "", resolvedIds: [], missingIds: [] };
  }

  const sections: string[] = [];
  const resolvedIds: string[] = [];
  const missing: string[] = [];

  for (const id of handoffIds) {
    const rec = getRecord(id);
    if (!rec) {
      missing.push(`${id} (not found)`);
      continue;
    }
    if (rec.status === "completed" && rec.summary?.trim()) {
      resolvedIds.push(id);
      sections.push(
        `### ${escapeAngleBrackets(rec.role)} (${rec.typeName}, id=${rec.conversationId})\n${escapeAngleBrackets(rec.summary.trim().slice(0, 1_400))}`
      );
    } else if (allowPartial) {
      missing.push(`${rec.role} (${rec.status}${rec.error ? `: ${rec.error.slice(0, 120)}` : ""})`);
    } else {
      return {
        ok: false,
        error: `Upstream subagent '${id}' is not completed (status=${rec.status}).`,
      };
    }
  }

  if (resolvedIds.length === 0 && !allowPartial) {
    return {
      ok: false,
      error: "None of the requested HandoffFrom subagents have completed findings.",
    };
  }

  if (missing.length > 0) {
    sections.push(
      `[Partial Handoff Coverage Gap]\nUnavailable upstream specialists: ${escapeAngleBrackets(missing.join(", "))}. Treat these areas as unverified gaps.`
    );
  }

  const body = sections.join("\n\n").slice(0, MAX_HANDOFF_CHARS);
  return {
    ok: true,
    context: body ? `\n\n<handoff_context>\n${body}\n</handoff_context>` : "",
    resolvedIds,
    missingIds: missing,
  };
}

const CONFLICT_SIGNAL_RE =
  /\b(conflict|contradict|disagree|however|caveat|blocker|blocking gap|risk|cannot verify|unverified|do not recommend|avoid)\b/i;
const EXPLICIT_AXIS_POSITION_RE = /(?:^|\n)\s*(?:axis[_\s]?position|position)\s*:\s*([^\n]+)/i;
const EXPLICIT_CONFIDENCE_RE = /(?:^|\n)\s*confidence\s*:\s*(high|medium|low)\b/i;
const EXPLICIT_BLOCKING_GAP_RE =
  /(?:^|\n)\s*(?:blocking[_\s]?gap|has[_\s]?blocking[_\s]?gap)\s*:\s*([^\n]+)/i;
const IMPLICIT_BLOCKING_GAP_RE =
  /\b(blocking gap|blocked by|cannot proceed without|missing required|unverified blocker)\b/i;

function matchAllowedPosition(
  candidateText: string,
  allowedPositions: readonly string[]
): string | undefined {
  const normalized = candidateText.trim().toLowerCase();
  if (!normalized) return undefined;
  const sorted = [...allowedPositions].sort((a, b) => b.length - a.length);
  for (const pos of sorted) {
    const posLower = pos.trim().toLowerCase();
    if (!posLower) continue;
    if (normalized === posLower || normalized.includes(posLower)) {
      return pos.trim();
    }
  }
  return undefined;
}

/**
 * Deterministically extracts structured assessment signals (`axisPosition`, `confidence`,
 * `hasBlockingGap`) from a specialist's final text.
 */
export function extractSubagentAssessment(
  summary: string,
  decisionAxis?: SubagentDecisionAxis
): SubagentAssessment {
  const text = summary.trim();
  let axisPosition: string | undefined;

  if (decisionAxis && decisionAxis.allowedPositions.length > 0) {
    const explicitPos = EXPLICIT_AXIS_POSITION_RE.exec(text)?.[1];
    if (explicitPos) {
      axisPosition = matchAllowedPosition(explicitPos, decisionAxis.allowedPositions);
    }
    if (!axisPosition) {
      const lower = text.toLowerCase();
      const matched = decisionAxis.allowedPositions.filter((pos) => {
        const token = pos.trim().toLowerCase();
        return token.length > 0 && lower.includes(token);
      });
      if (matched.length === 1) {
        axisPosition = matched[0]!.trim();
      }
    }
  }

  const rawConfidence = EXPLICIT_CONFIDENCE_RE.exec(text)?.[1]?.toLowerCase();
  const confidence: "high" | "medium" | "low" | undefined =
    rawConfidence === "high" || rawConfidence === "medium" || rawConfidence === "low"
      ? rawConfidence
      : undefined;

  let hasBlockingGap = false;
  let blockingGapReason: string | undefined;
  const explicitGap = EXPLICIT_BLOCKING_GAP_RE.exec(text)?.[1]?.trim();
  if (explicitGap) {
    const lowerGap = explicitGap.toLowerCase();
    if (!/^(none|no|false|n\/a|nil|null)\b/.test(lowerGap)) {
      hasBlockingGap = true;
      blockingGapReason = explicitGap.slice(0, 220);
    }
  } else if (IMPLICIT_BLOCKING_GAP_RE.test(text)) {
    hasBlockingGap = true;
    blockingGapReason = text.replace(/\s+/g, " ").slice(0, 180);
  }

  return {
    ...(decisionAxis?.axisId ? { axisId: decisionAxis.axisId } : {}),
    ...(axisPosition ? { axisPosition } : {}),
    ...(confidence ? { confidence } : {}),
    hasBlockingGap,
    ...(blockingGapReason ? { blockingGapReason } : {}),
  };
}

export interface AxisConflictReport {
  axisId: string;
  question: string;
  positions: Array<{
    position: string;
    roles: string[];
    confidences: Array<"high" | "medium" | "low" | "unspecified">;
  }>;
  isContested: boolean;
}

export interface BatchDecisionDiagnostics {
  axisConflicts: AxisConflictReport[];
  blockingGaps: Array<{
    conversationId: string;
    role: string;
    reason: string;
  }>;
  stalled: boolean;
  stallReason?: string;
}

/**
 * Deterministically detects cross-specialist DecisionAxis conflicts, blocking gaps,
 * and convergence stalls across settled subagent records.
 */
export function analyzeBatchDecisionAxes(
  records: readonly SubagentRecord[]
): BatchDecisionDiagnostics {
  const byAxis = new Map<
    string,
    {
      question: string;
      positionBuckets: Map<
        string,
        { roles: string[]; confidences: Array<"high" | "medium" | "low" | "unspecified"> }
      >;
      totalAssigned: number;
      parsedCount: number;
    }
  >();

  const blockingGaps: BatchDecisionDiagnostics["blockingGaps"] = [];
  let failedOrKilledCount = 0;

  for (const rec of records) {
    if (rec.status === "failed" || rec.status === "killed") {
      failedOrKilledCount += 1;
      continue;
    }
    if (rec.status !== "completed") continue;

    const assessment =
      rec.assessment ??
      (rec.summary ? extractSubagentAssessment(rec.summary, rec.decisionAxis) : undefined);

    if (assessment?.hasBlockingGap) {
      blockingGaps.push({
        conversationId: rec.conversationId,
        role: rec.role,
        reason: assessment.blockingGapReason ?? "Blocking gap reported.",
      });
    }

    if (rec.decisionAxis) {
      let bucket = byAxis.get(rec.decisionAxis.axisId);
      if (!bucket) {
        bucket = {
          question: rec.decisionAxis.question,
          positionBuckets: new Map(),
          totalAssigned: 0,
          parsedCount: 0,
        };
        byAxis.set(rec.decisionAxis.axisId, bucket);
      }
      bucket.totalAssigned += 1;
      const pos = assessment?.axisPosition;
      if (pos) {
        bucket.parsedCount += 1;
        let entry = bucket.positionBuckets.get(pos);
        if (!entry) {
          entry = { roles: [], confidences: [] };
          bucket.positionBuckets.set(pos, entry);
        }
        entry.roles.push(rec.role);
        entry.confidences.push(assessment?.confidence ?? "unspecified");
      }
    }
  }

  const axisConflicts: AxisConflictReport[] = [];
  let unparsedAxisStall = false;
  let highConfidenceDeadlock = false;

  for (const [axisId, info] of byAxis.entries()) {
    const positions = [...info.positionBuckets.entries()].map(([position, data]) => ({
      position,
      roles: data.roles,
      confidences: data.confidences,
    }));
    const isContested = positions.length >= 2;
    if (isContested) {
      axisConflicts.push({
        axisId,
        question: info.question,
        positions,
        isContested,
      });
      const highConfSides = positions.filter((p) => p.confidences.includes("high")).length;
      if (highConfSides >= 2) {
        highConfidenceDeadlock = true;
      }
    } else if (info.totalAssigned >= 2 && info.parsedCount === 0) {
      unparsedAxisStall = true;
    }
  }

  let stalled = false;
  let stallReason: string | undefined;
  if (highConfidenceDeadlock) {
    stalled = true;
    stallReason =
      "High-confidence deadlock detected across opposing DecisionAxis positions; reconcile explicitly or surface the trade-off to the user.";
  } else if (unparsedAxisStall) {
    stalled = true;
    stallReason =
      "Specialists assigned to a DecisionAxis did not commit to an allowed position; issue one targeted clarification or synthesize caveats directly.";
  } else if (
    records.length >= 2 &&
    failedOrKilledCount + blockingGaps.length > records.length / 2
  ) {
    stalled = true;
    stallReason = `Majority of specialists (${failedOrKilledCount + blockingGaps.length}/${records.length}) failed or reported blocking gaps; avoid blind retries and synthesize with explicit coverage gaps.`;
  }

  return {
    axisConflicts,
    blockingGaps,
    stalled,
    ...(stallReason ? { stallReason } : {}),
  };
}

/**
 * Surfaces explicit dissent, caveat, or blocker signals across completed subagent summaries so
 * the coordinator reconciles or preserves disagreements in synthesis.
 */
export function detectBatchConflicts(records: readonly SubagentRecord[]): string[] {
  const signals: string[] = [];
  for (const rec of records) {
    if (rec.status !== "completed" || !rec.summary?.trim()) continue;
    const text = rec.summary.replace(/\s+/g, " ").trim();
    if (CONFLICT_SIGNAL_RE.test(text)) {
      signals.push(`- ${rec.role} (${rec.typeName}): ${text.slice(0, 180)}`);
    }
  }
  return signals.slice(0, 8);
}

/**
 * Generates a unified convergence & coverage-gap brief once all direct subagents in a batch
 * have settled, giving the coordinator the same synthesis discipline across all engines.
 */
export function buildBatchConvergenceBrief(records: readonly SubagentRecord[]): string {
  if (records.length < 2) return "";
  const settled = records.filter((rec) => rec.status === "completed");
  const failed = records.filter((rec) => rec.status === "failed" || rec.status === "killed");
  const conflicts = detectBatchConflicts(records);
  const diagnostics = analyzeBatchDecisionAxes(records);

  const settledLines = settled.slice(0, 16).map((rec) => {
    const headline = (rec.summary ?? "Completed.").replace(/\s+/g, " ").trim().slice(0, 220);
    return `- ${rec.role} (${rec.typeName}, id=${rec.conversationId}): ${headline}`;
  });

  const axisConflictLines = diagnostics.axisConflicts.map((conflict) => {
    const breakdown = conflict.positions
      .map((p) => `${p.position} [${p.roles.join(", ")}]`)
      .join(" vs ");
    return `- Axis '${conflict.axisId}' (${conflict.question}): ${breakdown}`;
  });

  const blockingGapLines = diagnostics.blockingGaps.map(
    (gap) => `- ${gap.role} (${gap.conversationId}): ${gap.reason}`
  );

  const gapLines = failed.slice(0, 12).map((rec) => {
    const reason = rec.error ? rec.error.replace(/\s+/g, " ").trim().slice(0, 160) : rec.status;
    return `- ${rec.role} (${rec.status}): ${reason}`;
  });

  return [
    "\n\n[Unified Convergence Brief — All Active Subagents Settled]",
    `Completed (${settled.length}/${records.length}):`,
    settledLines.length > 0 ? settledLines.join("\n") : "- None.",
    ...(axisConflictLines.length > 0
      ? ["", "Deterministic Axis Conflicts:", axisConflictLines.join("\n")]
      : []),
    ...(blockingGapLines.length > 0 ? ["", "Blocking Gaps:", blockingGapLines.join("\n")] : []),
    ...(conflicts.length > 0 ? ["", "Conflict & Dissent Signals:", conflicts.join("\n")] : []),
    ...(gapLines.length > 0
      ? ["", `Coverage Gaps / Failed (${failed.length}):`, gapLines.join("\n")]
      : []),
    ...(diagnostics.stalled && diagnostics.stallReason
      ? ["", `[Convergence Stall Alert]: ${diagnostics.stallReason}`]
      : []),
    "",
    "Synthesis rule: Preserve attribution for every completed specialist above; reconcile or explicitly preserve any Conflict & Dissent Signals; explicitly note any failed or cancelled coverage gaps; never invent findings for specialists that did not complete.",
  ]
    .join("\n")
    .slice(0, MAX_BRIEF_CHARS);
}
