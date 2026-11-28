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

export function createGeminiSwarmToolTurnAdapter(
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
  const provider: ProviderId =
    llmParams.modelId === "custom-model" ? (llmParams.customProvider ?? "custom") : model.provider;
  if (
    provider !== "google" ||
    (llmParams.modelId !== "custom-model" && model.supportsTools !== true) ||
    !isValidApiKey(llmParams.injectedApiKey)
  )
    return null;
  const credentials = resolveProviderCredentials(
    llmParams.modelId,
    llmParams.injectedApiKey,
    llmParams.injectedBaseUrl,
    llmParams.customModel,
    llmParams.customProvider,
    llmParams.allowLocalHttpForTests
  );
  if (credentials.provider !== "google") return null;

  return {
    providerId: "google",
    modelUsed: credentials.upstreamModelId,
    async runToolTurn(params): Promise<SwarmToolTurnResult> {
      if (params.signal.aborted)
        return { text: "", toolCalls: [], stopReason: "aborted", usage: null };
      const body: Record<string, unknown> = {
        systemInstruction: { parts: [{ text: params.systemPrompt }] },
        contents: toGeminiContents(params.messages),
        generationConfig: {
          maxOutputTokens: Math.min(model.maxOutputTokens ?? 8192, params.maxOutputTokens ?? 8192),
        },
        ...(params.tools.length
          ? {
              tools: [
                {
                  functionDeclarations: params.tools.map((tool) => ({
                    name: tool.name,
                    description: tool.description,
                    parameters: sanitizeGeminiSchema(tool.inputSchema),
                  })),
                },
              ],
              toolConfig: { functionCallingConfig: { mode: "AUTO" } },
            }
          : {}),
      };
      const response = await fetchProvider(
        `${credentials.baseUrl.replace(/\/+$/, "")}/models/${encodeURIComponent(credentials.upstreamModelId)}:generateContent`,
        {
          method: "POST",
          signal: params.signal,
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": credentials.apiKey.replace(/[^\x21-\x7E]/g, ""),
          },
          body: JSON.stringify(body),
        },
        llmParams.allowLocalHttpForTests === true
      );
      if (!response.ok) {
        const errorBody = await response.text().catch(() => "");
        throw new Error(
          `Provider API error (${response.status}): ${redactSecretsString(errorBody || response.statusText)}`
        );
      }
      const data = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{
              text?: unknown;
              functionCall?: { name?: unknown; args?: unknown; id?: unknown };
            }>;
          };
          finishReason?: unknown;
        }>;
        usageMetadata?: { promptTokenCount?: unknown; candidatesTokenCount?: unknown };
      };
      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const toolCalls = parts.flatMap((part, index) => {
        const call = part.functionCall;
        if (!call || typeof call.name !== "string") return [];
        return [
          {
            id:
              typeof call.id === "string" && call.id.length > 0
                ? call.id
                : `gemini_synth_${params.messages.length}_${index}`,
            name: call.name,
            input:
              call.args && typeof call.args === "object" && !Array.isArray(call.args)
                ? (call.args as Record<string, unknown>)
                : {},
          },
        ];
      });
      const inputTokens = data.usageMetadata?.promptTokenCount;
      const outputTokens = data.usageMetadata?.candidatesTokenCount;
      const usage =
        typeof inputTokens === "number" &&
        Number.isFinite(inputTokens) &&
        typeof outputTokens === "number" &&
        Number.isFinite(outputTokens)
          ? { inputTokens, outputTokens, totalTokens: inputTokens + outputTokens }
          : null;
      const finish = data.candidates?.[0]?.finishReason;
      return {
        text: parts
          .flatMap((part) => (typeof part.text === "string" ? [part.text] : []))
          .join("\n"),
        toolCalls,
        stopReason: toolCalls.length
          ? "tool_use"
          : finish === "MAX_TOKENS"
            ? "max_tokens"
            : "end_turn",
        usage,
      };
    },
  };
}

function sanitizeGeminiSchema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeGeminiSchema);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !["additionalProperties", "$schema", "default"].includes(key))
      .map(([key, nested]) => [key, sanitizeGeminiSchema(nested)])
  );
}

function toGeminiContents(messages: SwarmToolTurnMessage[]) {
  const callsById = new Map<string, { name: string; providerCallId?: string }>();
  return messages.map((message) => {
    if (typeof message.content === "string") {
      return {
        role: message.role === "assistant" ? "model" : "user",
        parts: [{ text: message.content }],
      };
    }
    const parts: Array<Record<string, unknown>> = [];
    for (const block of message.content) {
      if (block.type === "text" && typeof block.text === "string") {
        parts.push({ text: block.text });
      } else if (
        block.type === "tool_use" &&
        typeof block.id === "string" &&
        typeof block.name === "string"
      ) {
        callsById.set(block.id, {
          name: block.name,
          ...(!block.id.startsWith("gemini_synth_") ? { providerCallId: block.id } : {}),
        });
        parts.push({ functionCall: { name: block.name, args: block.input ?? {} } });
      } else if (block.type === "tool_result" && typeof block.tool_use_id === "string") {
        const call = callsById.get(block.tool_use_id);
        if (call) {
          parts.push({
            functionResponse: {
              name: call.name,
              ...(call.providerCallId ? { id: call.providerCallId } : {}),
              response: toGeminiToolResult(block),
            },
          });
        }
      }
    }
    return { role: message.role === "assistant" ? "model" : "user", parts };
  });
}

function toGeminiToolResult(block: Record<string, unknown>): {
  result: string;
  status: "ok" | "empty" | "failed" | "aborted";
  evidenceId: string;
} {
  const rawContent =
    typeof block.content === "string" ? block.content : JSON.stringify(block.content ?? "");
  let payload: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = JSON.parse(rawContent);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      payload = parsed as Record<string, unknown>;
    }
  } catch {
    payload = null;
  }
  const status = payload?.status;
  return {
    result:
      typeof payload?.excerpt === "string"
        ? payload.excerpt
        : typeof payload?.result === "string"
          ? payload.result
          : rawContent,
    status:
      status === "ok" || status === "empty" || status === "failed" || status === "aborted"
        ? status
        : block.is_error === true
          ? "failed"
          : "ok",
    evidenceId: typeof payload?.evidenceId === "string" ? payload.evidenceId : "",
  };
}
