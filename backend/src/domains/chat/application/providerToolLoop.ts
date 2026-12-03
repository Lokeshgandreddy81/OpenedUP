import type { ProviderId } from "@charan-interiors/contracts";
import type {
  SwarmToolTurnAdapter,
  SwarmToolTurnDefinition,
  SwarmToolTurnMessage,
} from "./swarmToolTurnAdapter.js";

export interface ProviderToolTrace {
  toolName: string;
  input: Record<string, unknown>;
  output: string;
  isError: boolean;
}

export interface ProviderToolLoopOptions {
  adapter: SwarmToolTurnAdapter;
  messages: Array<{ role: "user" | "assistant"; content: unknown }>;
  systemInstruction: string;
  conversationId: string;
  tools: readonly unknown[];
  maxTokens?: number;
  maxIterations?: number;
  signal?: AbortSignal;
  preloadSkills?: Array<{ name: string; body: string }>;
  onActivity?: (summary: string) => void;
  consumeSteeringNotes?: () => string[];
  consumePendingNotifications?: () => string[];
  waitForPendingWakeup?: (signal?: AbortSignal) => Promise<string[] | null>;
  registerHistoryAccessor?: (
    accessor: () => Array<{ role: "user" | "assistant"; content: unknown }>
  ) => void;
  executeCustomTool: (
    name: string,
    input: Record<string, unknown>
  ) => Promise<{ content: string; isError?: boolean }> | { content: string; isError?: boolean };
}

export interface ProviderToolLoopResult {
  finalText: string;
  iterations: number;
  toolTraces: ProviderToolTrace[];
  stopReason: string;
  modelUsed: string;
  providerUsed: ProviderId;
}

function toTurnDefinitions(tools: readonly unknown[]): SwarmToolTurnDefinition[] {
  const defs: SwarmToolTurnDefinition[] = [];
  for (const raw of tools) {
    if (!raw || typeof raw !== "object") continue;
    const obj = raw as Record<string, unknown>;
    const name = typeof obj["name"] === "string" ? obj["name"] : "";
    if (!name) continue;
    const description = typeof obj["description"] === "string" ? obj["description"] : "";
    const schema = (obj["inputSchema"] as Record<string, unknown> | undefined) ??
      (obj["input_schema"] as Record<string, unknown> | undefined) ?? {
        type: "object",
        properties: {},
      };
    defs.push({ name, description, inputSchema: schema });
  }
  return defs;
}

function normalizeTurnMessages(
  messages: Array<{ role: "user" | "assistant"; content: unknown }>
): SwarmToolTurnMessage[] {
  return messages.map((msg) => ({
    role: msg.role,
    content:
      typeof msg.content === "string" || Array.isArray(msg.content)
        ? (msg.content as SwarmToolTurnMessage["content"])
        : String(msg.content ?? ""),
  }));
}

/**
 * Provider-neutral tool loop powered by SwarmToolTurnAdapter (Anthropic, Gemini, OpenAI-compatible).
 * Supports parallel tool execution, steering notes, live history accessor, and reactive wakeup.
 */
export async function runProviderToolLoop(
  options: ProviderToolLoopOptions
): Promise<ProviderToolLoopResult> {
  const maxIterations = options.maxIterations ?? 20;
  const maxOutputTokens = options.maxTokens ?? 4_096;
  const turnTools = toTurnDefinitions(options.tools);
  const conversationHistory = normalizeTurnMessages(options.messages);
  const toolTraces: ProviderToolTrace[] = [];

  if (options.preloadSkills?.length) {
    for (const [idx, skill] of options.preloadSkills.entries()) {
      const syntheticId = `synthetic-skill-${skill.name}-${Date.now()}-${idx}`;
      conversationHistory.push({
        role: "assistant",
        content: [
          { type: "tool_use", id: syntheticId, name: "Skill", input: { skill: skill.name } },
        ],
      });
      conversationHistory.push({
        role: "user",
        content: [{ type: "tool_result", tool_use_id: syntheticId, content: skill.body }],
      });
      toolTraces.push({
        toolName: "Skill",
        input: { skill: skill.name, explicitlySelected: true },
        output: skill.body,
        isError: false,
      });
    }
  }

  options.registerHistoryAccessor?.(() =>
    conversationHistory.map(({ role, content }) => ({ role, content }))
  );

  let iteration = 0;
  let finalText = "";
  let lastStopReason = "end_turn";

  while (iteration < maxIterations) {
    if (options.signal?.aborted) break;

    const steeringNotes = options.consumeSteeringNotes?.() ?? [];
    if (steeringNotes.length > 0) {
      conversationHistory.push({
        role: "user",
        content: `[Mid-turn steering from user]:\n${steeringNotes.join("\n\n")}`,
      });
      options.onActivity?.(
        `Steered turn: ${steeringNotes[steeringNotes.length - 1]!.slice(0, 90)}`
      );
    }

    const pendingNotifications = options.consumePendingNotifications?.() ?? [];
    if (pendingNotifications.length > 0) {
      conversationHistory.push({
        role: "user",
        content: pendingNotifications.join("\n\n"),
      });
    }

    iteration += 1;
    const turn = await options.adapter.runToolTurn({
      messages: conversationHistory,
      systemPrompt: options.systemInstruction,
      tools: turnTools,
      signal: options.signal ?? new AbortController().signal,
      maxOutputTokens,
    });

    lastStopReason = turn.stopReason;
    if (turn.text) {
      finalText = turn.text;
    }

    if (turn.stopReason !== "tool_use" || turn.toolCalls.length === 0) {
      const wakeupNotifications = options.waitForPendingWakeup
        ? await options.waitForPendingWakeup(options.signal)
        : null;
      if (wakeupNotifications && wakeupNotifications.length > 0 && !options.signal?.aborted) {
        if (turn.text) {
          conversationHistory.push({ role: "assistant", content: turn.text });
        }
        conversationHistory.push({
          role: "user",
          content: wakeupNotifications.join("\n\n"),
        });
        continue;
      }
      break;
    }

    const assistantBlocks: Array<Record<string, unknown>> = [];
    if (turn.text) {
      assistantBlocks.push({ type: "text", text: turn.text });
    }
    for (const call of turn.toolCalls) {
      assistantBlocks.push({
        type: "tool_use",
        id: call.id,
        name: call.name,
        input: call.input,
      });
    }
    conversationHistory.push({ role: "assistant", content: assistantBlocks });

    const settledTools = await Promise.all(
      turn.toolCalls.map(async (call) => {
        if (options.signal?.aborted) {
          return {
            trace: {
              toolName: call.name,
              input: call.input,
              output: "Error: Tool execution was cancelled.",
              isError: true,
            },
            result: {
              type: "tool_result",
              tool_use_id: call.id,
              content: "Error: Tool execution was cancelled.",
              is_error: true,
            },
          };
        }
        if (call.inputError === "invalid_arguments") {
          const errMsg = "Error: Invalid JSON arguments for tool call.";
          return {
            trace: { toolName: call.name, input: call.input, output: errMsg, isError: true },
            result: { type: "tool_result", tool_use_id: call.id, content: errMsg, is_error: true },
          };
        }
        options.onActivity?.(`Executing ${call.name}`);
        let result: { content: string; isError?: boolean };
        try {
          result = await options.executeCustomTool(call.name, call.input);
        } catch (err) {
          result = {
            content: `Error: ${err instanceof Error ? err.message : "Tool execution failed."}`,
            isError: true,
          };
        }
        return {
          trace: {
            toolName: call.name,
            input: call.input,
            output: result.content,
            isError: Boolean(result.isError),
          },
          result: {
            type: "tool_result",
            tool_use_id: call.id,
            content: result.content,
            ...(result.isError ? { is_error: true } : {}),
          },
        };
      })
    );

    const toolResultBlocks: Array<Record<string, unknown>> = [];
    for (const entry of settledTools) {
      toolTraces.push(entry.trace);
      toolResultBlocks.push(entry.result);
    }
    conversationHistory.push({ role: "user", content: toolResultBlocks });
  }

  if (options.signal?.aborted) {
    throw options.signal.reason instanceof Error
      ? options.signal.reason
      : new DOMException("The operation was aborted.", "AbortError");
  }

  return {
    finalText: finalText || "Task completed.",
    iterations: iteration,
    toolTraces,
    stopReason: lastStopReason,
    modelUsed: options.adapter.modelUsed,
    providerUsed: options.adapter.providerId,
  };
}
