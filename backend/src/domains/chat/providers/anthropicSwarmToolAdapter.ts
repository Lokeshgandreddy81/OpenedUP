import {
  getModelMeta,
  PROVIDER_CATALOG,
  resolveLiveModelId,
  type ProviderId,
} from "@charan-interiors/contracts";
import { isValidApiKey } from "../../../platform/config/index.js";
import { redactSecretsString } from "../../../platform/observability/logger.js";
import {
  fetchProvider,
  resolveProviderCredentials,
  type LlmGenerateParams,
} from "./llm.service.js";
import type {
  SwarmToolTurnAdapter,
  SwarmToolTurnResult,
} from "../application/swarmToolTurnAdapter.js";

export function supportsSwarmTools(provider: ProviderId): boolean {
  return PROVIDER_CATALOG[provider]?.supportsSwarmTools === true;
}

export function createAnthropicSwarmToolTurnAdapter(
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
  const modelMeta = getModelMeta(resolveLiveModelId(llmParams.modelId));
  const provider =
    llmParams.modelId === "custom-model"
      ? (llmParams.customProvider ?? "custom")
      : modelMeta.provider;
  if (!supportsSwarmTools(provider) || !isValidApiKey(llmParams.injectedApiKey)) return null;

  const credentials = resolveProviderCredentials(
    llmParams.modelId,
    llmParams.injectedApiKey,
    llmParams.injectedBaseUrl,
    llmParams.customModel,
    llmParams.customProvider,
    llmParams.allowLocalHttpForTests
  );
  if (credentials.provider !== "anthropic") return null;
  const modelMaxTokens =
    getModelMeta(resolveLiveModelId(llmParams.modelId)).maxOutputTokens ?? 8192;

  return {
    providerId: "anthropic",
    modelUsed: credentials.upstreamModelId,
    async runToolTurn(params) {
      if (params.signal.aborted) {
        return {
          text: "",
          toolCalls: [],
          stopReason: "aborted",
          usage: null,
        };
      }
      const tools = params.tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        input_schema: tool.inputSchema,
      }));
      const response = await fetchProvider(
        `${credentials.baseUrl.replace(/\/+$/, "")}/messages`,
        {
          method: "POST",
          signal: params.signal,
          headers: {
            "Content-Type": "application/json",
            "x-api-key": credentials.apiKey.replace(/[^\x21-\x7E]/g, ""),
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: credentials.upstreamModelId,
            max_tokens: Math.min(modelMaxTokens, params.maxOutputTokens ?? modelMaxTokens),
            system: params.systemPrompt,
            messages: params.messages,
            tools,
          }),
        },
        llmParams.allowLocalHttpForTests === true
      );
      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new Error(
          `Anthropic API error (${response.status}): ${redactSecretsString(body || response.statusText)}`
        );
      }

      const data = (await response.json()) as {
        content?: Array<{
          type?: string;
          id?: string;
          name?: string;
          text?: string;
          input?: unknown;
        }>;
        stop_reason?: unknown;
        usage?: { input_tokens?: unknown; output_tokens?: unknown };
      };
      const blocks = Array.isArray(data.content) ? data.content : [];
      const toolCalls = blocks.flatMap((block) => {
        if (
          block.type !== "tool_use" ||
          typeof block.id !== "string" ||
          typeof block.name !== "string"
        )
          return [];
        const input =
          block.input && typeof block.input === "object" && !Array.isArray(block.input)
            ? (block.input as Record<string, unknown>)
            : {};
        return [{ id: block.id, name: block.name, input }];
      });
      const inputTokens = data.usage?.input_tokens;
      const outputTokens = data.usage?.output_tokens;
      const usage =
        typeof inputTokens === "number" &&
        Number.isFinite(inputTokens) &&
        typeof outputTokens === "number" &&
        Number.isFinite(outputTokens)
          ? { inputTokens, outputTokens, totalTokens: inputTokens + outputTokens }
          : null;
      const stopReason =
        data.stop_reason === "tool_use" || data.stop_reason === "max_tokens"
          ? data.stop_reason
          : "end_turn";

      return {
        text: blocks
          .filter((block) => block.type === "text" && typeof block.text === "string")
          .map((block) => block.text!)
          .join("\n"),
        toolCalls,
        stopReason,
        usage,
      };
    },
  };
}
