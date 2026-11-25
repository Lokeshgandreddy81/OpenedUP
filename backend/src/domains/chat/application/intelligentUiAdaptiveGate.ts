import { MODEL_REGISTRY, PROVIDER_IDS, type ProviderId } from "@charan-interiors/contracts";

function parseAllowlist(value: string | undefined, caseSensitive = false): Set<string> {
  return new Set(
    (value ?? "")
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map((entry) => (caseSensitive ? entry : entry.toLowerCase()))
  );
}

/** Adaptive presentation prompting is opt-in for an authenticated user and exact model. */
export function isIntelligentUiAdaptiveEnabled(input: {
  flag: string | undefined;
  userIds: string | undefined;
  providers: string | undefined;
  models: string | undefined;
  userId: string | null | undefined;
  modelId: string;
  customProvider?: string | undefined;
}): boolean {
  if (!/^(?:true|1)$/i.test(input.flag?.trim() ?? "")) return false;

  const userId = input.userId?.trim();
  const userAllowlist = parseAllowlist(input.userIds, true);
  if (!userId || (!userAllowlist.has(userId) && !userAllowlist.has("*"))) return false;

  const model = MODEL_REGISTRY[input.modelId];
  if (!model?.isChatModel) return false;
  const provider = input.modelId === "custom-model" ? input.customProvider ?? model.provider : model.provider;
  if (!PROVIDER_IDS.includes(provider as ProviderId)) return false;

  const providerAllowlist = parseAllowlist(input.providers);
  const modelAllowlist = parseAllowlist(input.models);
  return (
    providerAllowlist.has(provider.toLowerCase()) &&
    modelAllowlist.has(`${provider}:${input.modelId}`.toLowerCase())
  );
}
