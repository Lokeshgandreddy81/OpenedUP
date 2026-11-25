import assert from "node:assert/strict";
import test from "node:test";
import { PROVIDER_IDS } from "@charan-interiors/contracts";
import {
  COMPARISON_PROVIDER_OUTPUT_MODE,
  isIntelligentUiV1EnabledForRequest,
} from "./intelligentUiV1Gate.js";

const base = {
  flag: "true",
  userIds: "account-a",
  providers: "google",
  models: "google:gemini-3.8-flash",
  userId: "account-a",
  modelId: "gemini-3.8-flash",
  request: "Compare option A and option B",
};

test("comparison workspace is off unless flag, user, and provider are all allowlisted", () => {
  assert.equal(isIntelligentUiV1EnabledForRequest({ ...base, flag: undefined }), false);
  assert.equal(isIntelligentUiV1EnabledForRequest({ ...base, userIds: undefined }), false);
  assert.equal(isIntelligentUiV1EnabledForRequest({ ...base, userIds: "Account-A" }), false);
  assert.equal(isIntelligentUiV1EnabledForRequest({ ...base, providers: undefined }), false);
  assert.equal(isIntelligentUiV1EnabledForRequest({ ...base, models: undefined }), false);
  assert.equal(
    isIntelligentUiV1EnabledForRequest({ ...base, models: "google:gemini-3.7-flash" }),
    false
  );
  assert.equal(isIntelligentUiV1EnabledForRequest({ ...base, userId: "another-account" }), false);
  assert.equal(isIntelligentUiV1EnabledForRequest({ ...base, providers: "openai" }), false);
  assert.equal(
    isIntelligentUiV1EnabledForRequest({ ...base, request: "Explain the history of TCP vs UDP" }),
    false
  );
});

test("verified user and provider enable the workspace path", () => {
  assert.equal(isIntelligentUiV1EnabledForRequest(base), true);
  assert.equal(
    isIntelligentUiV1EnabledForRequest({
      ...base,
      modelId: "custom-model",
      customProvider: "openai",
      providers: "openai",
      models: "openai:custom-model",
    }),
    true
  );
});

test("explicit wildcard user allowlist enables the workspace for any authenticated user", () => {
  assert.equal(
    isIntelligentUiV1EnabledForRequest({ ...base, userIds: "*", userId: "any-account" }),
    true
  );
  assert.equal(isIntelligentUiV1EnabledForRequest({ ...base, userIds: "*", userId: null }), false);
  assert.equal(isIntelligentUiV1EnabledForRequest({ ...base, userIds: "*", flag: "false" }), false);
});

test("custom and free models stay off unless their exact provider:model is allowlisted", () => {
  assert.equal(
    isIntelligentUiV1EnabledForRequest({
      ...base,
      modelId: "openrouter-nemotron-3.5-lightning-free",
      providers: "custom",
      customProvider: "custom",
    }),
    false
  );
  assert.equal(
    isIntelligentUiV1EnabledForRequest({
      ...base,
      modelId: "openrouter-nemotron-3.5-lightning-free",
      providers: "custom",
      customProvider: "custom",
      models: "custom:openrouter-nemotron-3.5-lightning-free",
    }),
    true
  );
  assert.equal(
    isIntelligentUiV1EnabledForRequest({
      ...base,
      modelId: "custom-model",
      customProvider: "openai",
      providers: "openai",
    }),
    false
  );
  assert.equal(
    isIntelligentUiV1EnabledForRequest({
      ...base,
      modelId: "custom-model",
      customProvider: "openai",
      providers: "openai",
      models: "google:gemini-3.8-flash, openai:custom-model",
    }),
    true
  );
});

test("unknown providers and models safely remain on the plain table path", () => {
  assert.doesNotThrow(() =>
    assert.equal(
      isIntelligentUiV1EnabledForRequest({
        ...base,
        modelId: "custom-model",
        customProvider: "unknown-provider",
        providers: "unknown-provider",
      }),
      false
    )
  );
  assert.equal(
    isIntelligentUiV1EnabledForRequest({ ...base, modelId: "unknown-model", providers: "google" }),
    false
  );
});

test("structured output capability table covers every catalog provider", () => {
  assert.deepEqual(Object.keys(COMPARISON_PROVIDER_OUTPUT_MODE).sort(), [...PROVIDER_IDS].sort());
});
