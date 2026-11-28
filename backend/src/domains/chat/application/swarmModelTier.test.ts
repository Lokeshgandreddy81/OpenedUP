import test from "node:test";
import assert from "node:assert/strict";
import { resolveSwarmModelTier, isUnsupportedSwarmTierModelError } from "./swarmModelTier.js";

const base = {
  phase: "subagent" as const,
  archetype: "explorer" as const,
  selectedProvider: "anthropic" as const,
  selectedModel: "claude-sonnet-5.5",
  env: {} as Record<string, string | undefined>,
};

test("model tiering stays on the selected model when the feature flag is off", () => {
  assert.deepEqual(
    resolveSwarmModelTier({ ...base, env: { SWARM_FAST_MODEL_ANTHROPIC: "claude-haiku-5.5" } }),
    {
      modelId: "claude-sonnet-5.5",
      tier: "selected",
      fallbackReason: "disabled",
    }
  );
});

test("enabled fast tier accepts only a verified chat model from the selected provider", () => {
  const resolution = resolveSwarmModelTier({
    ...base,
    env: {
      SWARM_MODEL_TIERING_ENABLED: "true",
      SWARM_FAST_MODEL_ANTHROPIC: "claude-haiku-5.5",
    },
  });
  assert.deepEqual(resolution, { modelId: "claude-haiku-5.5", tier: "fast" });

  const mismatch = resolveSwarmModelTier({
    ...base,
    env: {
      SWARM_MODEL_TIERING_ENABLED: "true",
      SWARM_FAST_MODEL_ANTHROPIC: "gemini-3.8-flash",
    },
  });
  assert.equal(mismatch.modelId, base.selectedModel);
  assert.equal(mismatch.fallbackReason, "invalid_fast_model");
});

test("missing, unavailable, and custom-model overrides safely retain the selected model", () => {
  const enabledEnv = { SWARM_MODEL_TIERING_ENABLED: "true" };
  assert.equal(
    resolveSwarmModelTier({ ...base, env: enabledEnv }).fallbackReason,
    "missing_fast_model"
  );

  const unavailable = resolveSwarmModelTier({
    ...base,
    env: { ...enabledEnv, SWARM_FAST_MODEL_ANTHROPIC: "anthropic-model-does-not-exist" },
  });
  assert.equal(unavailable.modelId, base.selectedModel);
  assert.equal(unavailable.fallbackReason, "invalid_fast_model");

  const custom = resolveSwarmModelTier({
    ...base,
    selectedModel: "custom-model",
    env: { ...enabledEnv, SWARM_FAST_MODEL_ANTHROPIC: "claude-haiku-5.5" },
  });
  assert.equal(custom.modelId, "custom-model");
  assert.equal(custom.fallbackReason, "invalid_fast_model");
});

test("only model or provider unsupported errors qualify for same-provider fallback", () => {
  assert.equal(isUnsupportedSwarmTierModelError(new Error("UNKNOWN_MODEL: not in catalog")), true);
  assert.equal(
    isUnsupportedSwarmTierModelError(new Error("The provider does not support this model")),
    true
  );
  assert.equal(isUnsupportedSwarmTierModelError(new Error("rate limit exceeded")), false);
});
