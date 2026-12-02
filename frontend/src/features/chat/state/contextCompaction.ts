import type { TokenUsage } from "@charan-interiors/contracts";

function isNonNegativeSafeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

/** Validates an incoming token usage object from SSE or persisted message metadata. */
export function parseTokenUsage(raw: unknown): TokenUsage | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const record = raw as Record<string, unknown>;
  const inputTokens = isNonNegativeSafeInt(record.inputTokens) ? record.inputTokens : undefined;
  const outputTokens = isNonNegativeSafeInt(record.outputTokens) ? record.outputTokens : undefined;
  const totalTokens = isNonNegativeSafeInt(record.totalTokens) ? record.totalTokens : undefined;
  if (inputTokens === undefined && outputTokens === undefined && totalTokens === undefined) {
    return undefined;
  }
  return {
    ...(inputTokens !== undefined ? { inputTokens } : {}),
    ...(outputTokens !== undefined ? { outputTokens } : {}),
    ...(totalTokens !== undefined ? { totalTokens } : {}),
  };
}

/**
 * Estimates context occupancy using the most recent provider-reported total tokens
 * plus a ~4 chars/token estimate only for turns appended after that measurement.
 */
export function estimateConversationContextTokens(
  checkpointSummary: string | undefined,
  messages: ReadonlyArray<{ role: string; content: string; usage?: TokenUsage }>
): number {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message?.role !== "assistant" || !message.usage) continue;
    const baseTokens =
      message.usage.totalTokens ??
      (message.usage.inputTokens !== undefined || message.usage.outputTokens !== undefined
        ? (message.usage.inputTokens ?? 0) + (message.usage.outputTokens ?? 0)
        : undefined);
    if (baseTokens === undefined) continue;
    const tailText = messages
      .slice(i + 1)
      .map((item) => item.content)
      .join("\n");
    return baseTokens + (tailText ? Math.ceil(tailText.length / 4) : 0);
  }
  return Math.ceil(([checkpointSummary ?? "", ...messages.map((m) => m.content)].join("\n").length) / 4);
}

export function shouldAutoCompactContext(input: {
  temporary: boolean;
  conversationId: string;
  streaming: boolean;
  compacting: boolean;
  messageCount: number;
  estimate: number;
  limit: number;
  lastAttempt: { conversationId: string; messageCount: number } | null;
}): boolean {
  if (input.temporary || !input.conversationId || input.streaming || input.compacting) return false;
  if (input.messageCount < 10 || input.estimate < input.limit * 0.8) return false;
  return !(input.lastAttempt?.conversationId === input.conversationId && input.lastAttempt.messageCount === input.messageCount);
}
