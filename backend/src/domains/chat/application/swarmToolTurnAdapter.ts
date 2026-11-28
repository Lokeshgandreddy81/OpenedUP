import type { ProviderId } from "@charan-interiors/contracts";

export interface SwarmToolTurnDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface SwarmToolTurnMessage {
  role: "user" | "assistant";
  content: string | Array<Record<string, unknown>>;
}

export interface SwarmToolTurnResult {
  text: string;
  toolCalls: Array<{
    id: string;
    name: string;
    input: Record<string, unknown>;
    inputError?: "invalid_arguments";
  }>;
  stopReason: "end_turn" | "tool_use" | "max_tokens" | "aborted";
  usage: { inputTokens: number; outputTokens: number; totalTokens: number } | null;
}

export interface SwarmToolTurnAdapter {
  readonly providerId: ProviderId;
  readonly modelUsed: string;
  runToolTurn(params: {
    messages: SwarmToolTurnMessage[];
    systemPrompt: string;
    tools: SwarmToolTurnDefinition[];
    signal: AbortSignal;
    maxOutputTokens?: number;
  }): Promise<SwarmToolTurnResult>;
}
