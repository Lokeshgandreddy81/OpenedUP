import type { ProviderId } from "@charan-interiors/contracts";
import type { LlmGenerateParams } from "./llm.service.js";
import type { SwarmToolTurnAdapter } from "../application/swarmToolTurnAdapter.js";
import { createAnthropicSwarmToolTurnAdapter } from "./anthropicSwarmToolAdapter.js";
import { createGeminiSwarmToolTurnAdapter } from "./geminiSwarmToolAdapter.js";
import {
  createOpenAiCompatibleSwarmToolTurnAdapter,
  isOpenAiCompatibleSwarmProvider,
} from "./openAiCompatibleSwarmToolAdapter.js";

type AdapterParams = Pick<
  LlmGenerateParams,
  | "modelId"
  | "customModel"
  | "customProvider"
  | "injectedApiKey"
  | "injectedBaseUrl"
  | "allowLocalHttpForTests"
>;

export function supportsSwarmTools(provider: ProviderId): boolean {
  return (
    provider === "anthropic" || provider === "google" || isOpenAiCompatibleSwarmProvider(provider)
  );
}

export function createSwarmToolTurnAdapter(params: AdapterParams): SwarmToolTurnAdapter | null {
  return (
    createAnthropicSwarmToolTurnAdapter(params) ??
    createGeminiSwarmToolTurnAdapter(params) ??
    createOpenAiCompatibleSwarmToolTurnAdapter(params)
  );
}
