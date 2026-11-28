import { getModelMeta, resolveLiveModelId, type ProviderId } from "@charan-interiors/contracts";
import { isValidApiKey } from "../../../platform/config/index.js";
import { redactSecretsString } from "../../../platform/observability/logger.js";
import {
  fetchProvider,
  resolveProviderCredentials,
  type LlmGenerateParams,
} from "./llm.service.js";
import type {
  SwarmToolTurnAdapter,
  SwarmToolTurnMessage,
  SwarmToolTurnResult,
} from "../application/swarmToolTurnAdapter.js";

const OPENAI_COMPATIBLE_PROVIDERS = new Set<ProviderId>([
  "openai",
  "deepseek",
  "kimi",
  "qwen",
  "xai",
  "custom",
]);

export function createOpenAiCompatibleSwarmToolTurnAdapter(
  llmParams: Pick<
    LlmGenerateParams,
    | "modelId"
    | "customModel"
    | "customProvider"
    | "injectedApiKey"
    | "injectedBaseUrl"
    | "allowLocalHttpForTests"
  >
): SwarmToolTurnAdapter | null {
  const model = getModelMeta(resolveLiveModelId(llmParams.modelId));
  const provider =
    llmParams.modelId === "custom-model" ? (llmParams.customProvider ?? "custom") : model.provider;
  if (!OPENAI_COMPATIBLE_PROVIDERS.has(provider) || !isValidApiKey(llmParams.injectedApiKey))
    return null;
  if (llmParams.modelId !== "custom-model" && model.supportsTools !== true) return null;

  const credentials = resolveProviderCredentials(
    llmParams.modelId,
    llmParams.injectedApiKey,
    llmParams.injectedBaseUrl,
    llmParams.customModel,
    llmParams.customProvider,
    llmParams.allowLocalHttpForTests
  );
  if (credentials.provider !== provider) return null;
  return {
    providerId: provider,
    modelUsed: credentials.upstreamModelId,
    async runToolTurn(params): Promise<SwarmToolTurnResult> {
      if (params.signal.aborted)
        return { text: "", toolCalls: [], stopReason: "aborted", usage: null };
      const response = await fetchProvider(
        `${credentials.baseUrl.replace(/\/+$/, "")}/chat/completions`,
        {
          method: "POST",
          signal: params.signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${credentials.apiKey.replace(/[^\x21-\x7E]/g, "")}`,
          },
          body: JSON.stringify({
            model: credentials.upstreamModelId,
            [provider === "openai" ? "max_completion_tokens" : "max_tokens"]: Math.min(
              model.maxOutputTokens ?? 8192,
              params.maxOutputTokens ?? 8192
            ),
            messages: toOpenAiMessages(params.messages, params.systemPrompt),
            ...(params.tools.length
              ? {
                  tools: params.tools.map((tool) => ({
                    type: "function",
                    function: {
                      name: tool.name,
                      description: tool.description,
                      parameters: tool.inputSchema,
                    },
                  })),
                  tool_choice: "auto",
                }
              : {}),
          }),
        },
        llmParams.allowLocalHttpForTests === true
      );
      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new Error(
          `Provider API error (${response.status}): ${redactSecretsString(body || response.statusText)}`
        );
      }
      const data = (await response.json()) as {
        choices?: Array<{
          message?: {
            content?: unknown;
            tool_calls?: Array<{
              id?: unknown;
              function?: { name?: unknown; arguments?: unknown };
            }>;
          };
          finish_reason?: unknown;
        }>;
        usage?: { prompt_tokens?: unknown; completion_tokens?: unknown };
      };
      const choice = data.choices?.[0];
      const message = choice?.message;
      const toolCalls = (message?.tool_calls ?? []).flatMap((call, index) => {
        if (typeof call.function?.name !== "string") return [];
        const id =
          typeof call.id === "string" && call.id.length > 0
            ? call.id
            : `openai_call_${params.messages.length}_${index}`;
        let malformedArguments = false;
        let input: Record<string, unknown> = {};
        try {
          const rawArguments =
            typeof call.function.arguments === "string" ? call.function.arguments.trim() : "";
          const parsed: unknown = rawArguments ? JSON.parse(rawArguments) : {};
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            input = parsed as Record<string, unknown>;
          } else {
            malformedArguments = true;
          }
        } catch {
          malformedArguments = true;
        }
        return [
          {
            id,
            name: call.function.name,
            input,
            ...(malformedArguments ? { inputError: "invalid_arguments" as const } : {}),
          },
        ];
      });
      const inputTokens = data.usage?.prompt_tokens;
      const outputTokens = data.usage?.completion_tokens;
      const usage =
        typeof inputTokens === "number" &&
        Number.isFinite(inputTokens) &&
        typeof outputTokens === "number" &&
        Number.isFinite(outputTokens)
          ? { inputTokens, outputTokens, totalTokens: inputTokens + outputTokens }
          : null;
      const finish = choice?.finish_reason;
      return {
        text: typeof message?.content === "string" ? message.content : "",
        toolCalls,
        stopReason:
          toolCalls.length > 0 ? "tool_use" : finish === "length" ? "max_tokens" : "end_turn",
        usage,
      };
    },
  };
}

export function isOpenAiCompatibleSwarmProvider(provider: ProviderId): boolean {
  return OPENAI_COMPATIBLE_PROVIDERS.has(provider);
}

function toOpenAiMessages(messages: SwarmToolTurnMessage[], systemPrompt: string) {
  const result: Array<Record<string, unknown>> = [{ role: "system", content: systemPrompt }];
  for (const message of messages) {
    if (typeof message.content === "string") {
      result.push({ role: message.role, content: message.content });
      continue;
    }
    const blocks = message.content;
    if (message.role === "assistant") {
      const text = blocks.flatMap((block) =>
        block.type === "text" && typeof block.text === "string" ? [block.text] : []
      );
      const toolCalls = blocks.flatMap((block) =>
        block.type === "tool_use" && typeof block.id === "string" && typeof block.name === "string"
          ? [
              {
                id: block.id,
                type: "function",
                function: { name: block.name, arguments: JSON.stringify(block.input ?? {}) },
              },
            ]
          : []
      );
      result.push({
        role: "assistant",
        ...(text.length ? { content: text.join("\n") } : { content: null }),
        ...(toolCalls.length ? { tool_calls: toolCalls } : {}),
      });
    } else {
      for (const block of blocks) {
        if (block.type === "tool_result" && typeof block.tool_use_id === "string") {
          result.push({
            role: "tool",
            tool_call_id: block.tool_use_id,
            content:
              typeof block.content === "string"
                ? block.content
                : JSON.stringify(block.content ?? ""),
          });
        } else if (block.type === "text" && typeof block.text === "string") {
          result.push({ role: "user", content: block.text });
        }
      }
    }
  }
  return result;
}
