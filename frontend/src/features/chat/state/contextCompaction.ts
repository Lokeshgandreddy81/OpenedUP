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
