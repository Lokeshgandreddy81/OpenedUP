import assert from "node:assert/strict";
import test from "node:test";
import {
  getModelMeta,
  getChatModels,
  getChatModelsForProvider,
  modelSupportsInput,
  getUnsupportedInputMessage,
  PROVIDER_CATALOG,
  PROVIDER_IDS,
  MODEL_REGISTRY,
  DEFAULT_MODEL_ID,
  resolveLiveModelId,
} from "./models.js";
import { CreateConversationRequestSchema } from "../schemas/index.js";

test("PROVIDER_CATALOG: validates completeness and consistency across all provider IDs", () => {
  for (const id of PROVIDER_IDS) {
    const provider = PROVIDER_CATALOG[id];
    assert.ok(provider, `Provider metadata must exist for ID: ${id}`);
    assert.equal(provider.id, id);
    assert.ok(provider.name.trim().length > 0, `Provider ${id} must have a non-empty name`);
    assert.ok(provider.tagline.trim().length > 0, `Provider ${id} must have a non-empty tagline`);
    assert.ok(
      provider.envKeyName.trim().length > 0,
      `Provider ${id} must have a non-empty envKeyName`
    );
    assert.ok(provider.docsUrl.startsWith("https://"), `Provider ${id} must have a secure docsUrl`);
    assert.ok(
      provider.defaultBaseUrl.startsWith("https://"),
      `Provider ${id} must have a secure defaultBaseUrl`
    );
  }
});

test("model catalog IDs are unique and verified entries have complete model facts", () => {
  const ids = Object.values(MODEL_REGISTRY).map((model) => model.id);
  assert.equal(new Set(ids).size, ids.length, "Catalog IDs must be unique");

  for (const model of Object.values(MODEL_REGISTRY)) {
    assert.ok(model.id.trim(), "Every model needs an internal ID");
    assert.ok(model.name.trim(), `${model.id} needs a display name`);
    assert.ok(model.upstreamModelId.trim(), `${model.id} needs an upstream ID`);
    assert.ok(model.sourceUrl?.startsWith("https://"), `${model.id} needs source provenance`);
    if (model.catalogStatus === "verified" && model.isChatModel) {
      assert.ok(model.contextWindowTokens, `${model.id} needs a context limit`);
      assert.ok("maxOutputTokens" in model, `${model.id} needs an output-limit value`);
      assert.equal(typeof model.supportsVision, "boolean", `${model.id} needs a vision flag`);
      assert.equal(typeof model.supportsReasoning, "boolean", `${model.id} needs a reasoning flag`);
    }
    if (model.pricing) {
      assert.ok(model.pricing.inputUsdPerMillion >= 0, `${model.id} input price must be valid`);
      assert.ok(model.pricing.outputUsdPerMillion >= 0, `${model.id} output price must be valid`);
    }
  }
});

test("default conversation model exists and legacy IDs resolve to selectable successors", () => {
  const schemaDefault = CreateConversationRequestSchema.parse({}).model;
  assert.equal(schemaDefault, DEFAULT_MODEL_ID);
  assert.ok(MODEL_REGISTRY[DEFAULT_MODEL_ID]?.isChatModel);

  for (const model of Object.values(MODEL_REGISTRY)) {
    if (model.catalogStatus !== "legacy") continue;
    assert.ok(model.legacySuccessorId, `${model.id} needs a successor`);
    const successor = MODEL_REGISTRY[model.legacySuccessorId!];
    assert.ok(successor, `${model.id} successor must exist`);
    assert.equal(successor.catalogStatus, "verified");
    assert.equal(successor.isChatModel, true);
    assert.equal(resolveLiveModelId(model.id), successor.id);
  }
});

test("getModelMeta: accurately retrieves known catalog models and provides safe fallback for unknown models", () => {
  // Known Anthropic model
  const claude = getModelMeta("claude-opus-5.5");
  assert.equal(claude.id, "claude-opus-5.5");
  assert.equal(claude.provider, "anthropic");
  assert.equal(claude.apiProtocol, "anthropic-messages");
  assert.equal(claude.isChatModel, true);

  // Known Google model
  const gemini = getModelMeta("gemini-3.8-flash");
  assert.equal(gemini.id, "gemini-3.8-flash");
  assert.equal(gemini.provider, "google");
  assert.equal(gemini.apiProtocol, "gemini-generate-content");

  // Known OpenAI model
  const gpt = getModelMeta("gpt-6-astra");
  assert.equal(gpt.id, "gpt-6-astra");
  assert.equal(gpt.provider, "openai");
  assert.equal(gpt.apiProtocol, "openai-chat-completions");

  // Unknown model fallback: defaults safely to Gemini flash with text and image modalities
  const fallback = getModelMeta("unrecognized-custom-ai-v99");
  assert.equal(fallback.id, "unrecognized-custom-ai-v99");
  assert.equal(fallback.name, "unrecognized-custom-ai-v99");
  assert.equal(fallback.provider, "google");
  assert.equal(fallback.upstreamModelId, "gemini-3.8-flash");
  assert.equal(fallback.envKeyName, "GEMINI_API_KEY");
  assert.equal(fallback.isChatModel, true);
  assert.deepEqual(fallback.inputModalities, ["text", "image"]);
});

test("getChatModels & getChatModelsForProvider: correctly filters chat-capable models", () => {
  const allChatModels = getChatModels();
  assert.ok(allChatModels.length > 5, "Expected multiple chat models in catalog");
  assert.ok(allChatModels.every((m) => m.isChatModel === true));

  const anthropicChat = getChatModelsForProvider("anthropic");
  assert.ok(anthropicChat.length > 0);
  assert.ok(anthropicChat.every((m) => m.provider === "anthropic" && m.isChatModel === true));

  const googleChat = getChatModelsForProvider("google");
  assert.ok(googleChat.length > 0);
  assert.ok(googleChat.every((m) => m.provider === "google" && m.isChatModel === true));
});

test("modelSupportsInput & getUnsupportedInputMessage: validates input modalities and user feedback", () => {
  assert.equal(modelSupportsInput("gemini-3.8-flash", "text"), true);
  assert.equal(modelSupportsInput("gemini-3.8-flash", "image"), true);

  // DeepSeek reasoning models accept text
  assert.equal(modelSupportsInput("deepseek-v4-pro", "text"), true);

  // Unsupported video feedback
  const videoError = getUnsupportedInputMessage("claude-opus-5.5", "video");
  assert.ok(videoError.includes("does not support video input"));
});
