import { MODEL_REGISTRY, type ProviderId } from "@charan-interiors/contracts";
import { isComparisonIntent } from "./comparisonGeneration.js";

/** JSON output modes in the non-streaming adapters used for comparison generation. */
export const COMPARISON_PROVIDER_OUTPUT_MODE = {
  anthropic: "tool_call",
  openai: "json_object",
  google: "response_mime_type",
  deepseek: "json_object",
  kimi: "json_object",
  qwen: "json_object",
  xai: "json_object",
  custom: "json_object",
} as const satisfies Record<ProviderId, "tool_call" | "json_object" | "response_mime_type">;

function parseAllowlist(value: string | undefined, normalizeCase = true): Set<string> {
  return new Set(
    (value ?? "")
      .split(",")
      .map((item) => {
        const trimmed = item.trim();
        return normalizeCase ? trimmed.toLowerCase() : trimmed;
      })
      .filter(Boolean)
  );
}

export function isIntelligentUiV1EnabledForRequest(input: {
  flag: string | undefined;
  userIds: string | undefined;
  providers: string | undefined;
  models?: string | undefined;
  userId: string | null | undefined;
  modelId: string;
  customProvider?: string | undefined;
  request: string;
}): boolean {
  if (!/^(?:true|1)$/i.test(input.flag?.trim() ?? "")) return false;

  const userId = input.userId?.trim();
  const userAllowlist = parseAllowlist(input.userIds, false);
  if (!userId || (!userAllowlist.has(userId) && !userAllowlist.has("*"))) return false;

  const model = MODEL_REGISTRY[input.modelId];
  if (!model) return false;
  const provider =
    input.modelId === "custom-model" ? (input.customProvider ?? model.provider) : model.provider;
  if (!Object.prototype.hasOwnProperty.call(COMPARISON_PROVIDER_OUTPUT_MODE, provider))
    return false;
  if (!parseAllowlist(input.providers).has(provider.toLowerCase())) return false;
  const modelAllowlist = parseAllowlist(input.models ?? process.env.INTELLIGENT_UI_V1_MODELS);
  if (!modelAllowlist.has(`${provider}:${input.modelId}`.toLowerCase())) return false;

  return isComparisonIntent(input.request);
}
