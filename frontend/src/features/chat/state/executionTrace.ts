import type { ChatMessage } from "../components/chatTypes";
import { formatCompactTokenCount } from "./contextCompaction";
import { extractTurnDiffs, type TurnDiffItem } from "./turnDiffs";

export interface ExecutionTraceTokenBreakdown {
  inputLabel: string;
  cachedLabel?: string;
  outputLabel: string;
  totalLabel?: string;
  cacheHitPercent?: number;
}

export interface ExecutionTraceView {
  headline: string;
  toolCallsCount: number;
  stepsCount: number;
  durationLabel?: string;
  tokens?: ExecutionTraceTokenBreakdown;
  deltas: TurnDiffItem[];
  totalLinesAdded: number;
  toolSummaries: Array<{ name: string; summary: string; status: string; durationLabel?: string }>;
}

function formatTraceDuration(
  durationMs?: number,
  fallbackThinkingTime?: string
): string | undefined {
  if (typeof durationMs === "number" && Number.isFinite(durationMs) && durationMs >= 0) {
    const seconds = durationMs / 1000;
    if (seconds < 1 && durationMs > 0) return "<1s";
    const rounded = Math.max(1, Math.round(seconds));
    if (rounded >= 60) {
      const mins = Math.floor(rounded / 60);
      const rem = rounded % 60;
      return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
    }
    return `${rounded}s`;
  }
  const trimmed = fallbackThinkingTime?.trim();
  return trimmed || undefined;
}

/**
 * Derives a compact Codex-style execution trace summary (timing, tool count,
 * input/cached/output token breakdown, and exact output deltas) from a message.
 */
export function deriveExecutionTraceView(message: ChatMessage): ExecutionTraceView | null {
  const durationLabel = formatTraceDuration(
    message.executionTrace?.durationMs,
    message.thinkingTime
  );
  const swarmToolEvents = message.swarmState?.toolEvents ?? [];
  const toolCallsCount =
    typeof message.executionTrace?.toolCallsCount === "number"
      ? message.executionTrace.toolCallsCount
      : swarmToolEvents.length;
  const stepsCount =
    typeof message.executionTrace?.stepsCount === "number"
      ? message.executionTrace.stepsCount
      : (message.taskPlan?.length ??
        (message.swarmState?.agents.length ? message.swarmState.agents.length + 1 : 0));

  const usage = message.usage;
  let tokens: ExecutionTraceTokenBreakdown | undefined;
  if (
    usage &&
    (typeof usage.inputTokens === "number" ||
      typeof usage.outputTokens === "number" ||
      typeof usage.cachedTokens === "number")
  ) {
    const input = usage.inputTokens ?? 0;
    const cached = usage.cachedTokens ?? 0;
    const output = usage.outputTokens ?? 0;
    const cacheHitPercent =
      cached > 0 && input > 0 ? Math.min(100, Math.round((cached / input) * 100)) : undefined;
    tokens = {
      inputLabel: formatCompactTokenCount(input),
      ...(cached > 0 ? { cachedLabel: formatCompactTokenCount(cached) } : {}),
      outputLabel: formatCompactTokenCount(output),
      ...(typeof usage.totalTokens === "number"
        ? { totalLabel: formatCompactTokenCount(usage.totalTokens) }
        : {}),
      ...(cacheHitPercent !== undefined ? { cacheHitPercent } : {}),
    };
  }

  const deltas = extractTurnDiffs(message);
  const totalLinesAdded = deltas.reduce((sum, item) => sum + item.linesAdded, 0);

  if (!durationLabel && toolCallsCount === 0 && !tokens && deltas.length === 0) {
    return null;
  }

  let headline: string;
  if (toolCallsCount > 0) {
    const parts = [
      "Thought",
      `${toolCallsCount} ${toolCallsCount === 1 ? "tool call" : "tool calls"}`,
      ...(durationLabel ? [durationLabel] : []),
    ];
    headline = parts.join(" · ");
  } else if (durationLabel) {
    headline = `Thought for ${durationLabel}`;
  } else {
    headline = stepsCount > 1 ? `Thought · ${stepsCount} steps` : "Thought summary";
  }

  const toolSummaries = swarmToolEvents.slice(0, 6).map((event) => ({
    name: event.toolName,
    summary: event.summary,
    status: event.status,
    ...(typeof event.durationMs === "number"
      ? {
          durationLabel:
            event.durationMs < 1000
              ? `${event.durationMs}ms`
              : `${(event.durationMs / 1000).toFixed(1)}s`,
        }
      : {}),
  }));

  return {
    headline,
    toolCallsCount,
    stepsCount,
    ...(durationLabel ? { durationLabel } : {}),
    ...(tokens ? { tokens } : {}),
    deltas,
    totalLinesAdded,
    toolSummaries,
  };
}
