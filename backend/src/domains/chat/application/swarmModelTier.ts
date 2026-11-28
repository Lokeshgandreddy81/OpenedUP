import {
  MODEL_REGISTRY,
  type ChatAgentArchetype,
  type ProviderId,
} from "@charan-interiors/contracts";

export type SwarmModelTierPhase =
  "lead" | "synthesis" | "subagent" | "planning" | "supervision" | "verification";
export type SwarmAgentArchetype = ChatAgentArchetype;

export interface SwarmModelTierResolution {
  modelId: string;
  tier: "selected" | "fast";
  fallbackReason?: "disabled" | "not_fast_phase" | "missing_fast_model" | "invalid_fast_model";
}

const FAST_MODEL_ENV: Partial<Record<ProviderId, string>> = {
  anthropic: "SWARM_FAST_MODEL_ANTHROPIC",
  google: "SWARM_FAST_MODEL_GEMINI",
  openai: "SWARM_FAST_MODEL_OPENAI",
  custom: "SWARM_FAST_MODEL_OPENAI",
  deepseek: "SWARM_FAST_MODEL_OPENAI",
  kimi: "SWARM_FAST_MODEL_OPENAI",
  qwen: "SWARM_FAST_MODEL_OPENAI",
  xai: "SWARM_FAST_MODEL_OPENAI",
};

export function resolveSwarmModelTier(params: {
  phase: SwarmModelTierPhase;
  archetype?: SwarmAgentArchetype;
  selectedProvider: ProviderId;
  selectedModel: string;
  env: Record<string, string | undefined>;
}): SwarmModelTierResolution {
  const isFastPhase =
    params.archetype === "explorer" ||
    params.phase === "planning" ||
    params.phase === "supervision" ||
    params.phase === "verification";
  if (params.env["SWARM_MODEL_TIERING_ENABLED"]?.trim().toLowerCase() !== "true") {
    return { modelId: params.selectedModel, tier: "selected", fallbackReason: "disabled" };
  }
  if (!isFastPhase) {
    return { modelId: params.selectedModel, tier: "selected", fallbackReason: "not_fast_phase" };
  }

  const envKey = FAST_MODEL_ENV[params.selectedProvider];
  const configuredModelId = envKey ? params.env[envKey]?.trim() : undefined;
  if (!configuredModelId) {
    return {
      modelId: params.selectedModel,
      tier: "selected",
      fallbackReason: "missing_fast_model",
    };
  }

  const model = MODEL_REGISTRY[configuredModelId];
  if (
    params.selectedModel === "custom-model" ||
    !model ||
    model.provider !== params.selectedProvider ||
    model.isChatModel !== true ||
    model.catalogStatus !== "verified"
  ) {
    return {
      modelId: params.selectedModel,
      tier: "selected",
      fallbackReason: "invalid_fast_model",
    };
  }
  return { modelId: configuredModelId, tier: "fast" };
}

export function isUnsupportedSwarmTierModelError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /UNKNOWN_MODEL:|MODEL_NOT_FOUND|PROVIDER_UNSUPPORTED|(?:model|provider).{0,100}(?:not found|unsupported|not supported|does not support|does not exist)|(?:not found|unsupported|not supported|does not support|does not exist).{0,100}(?:model|provider)/i.test(
    message
  );
}
