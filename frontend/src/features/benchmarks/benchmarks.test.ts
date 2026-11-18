import assert from "node:assert/strict";
import test from "node:test";
import {
  CAPABILITY_INDEXES,
  type CapabilityIndexConfig,
} from "./components/data/capabilityIndexes.js";
import {
  ALL_CODING_AGENT_MODELS,
  DEFAULT_CODING_AGENT_MODEL_IDS,
  ZERO_SAFETY_REFUSALS,
} from "./components/data/codingAgentBenchmarks.js";
import {
  BENCHMARK_MODELS,
  CREATOR_METADATA,
} from "./components/data/benchmarkModels.js";
import { estimateWorkloadCost } from "./components/comparator/WorkloadCostEstimator.js";

test("CAPABILITY_INDEXES: structural integrity and descending metric ordering", () => {
  assert.ok(Array.isArray(CAPABILITY_INDEXES));
  assert.ok(CAPABILITY_INDEXES.length >= 5, "Expected at least 5 capability indexes");

  const requiredIndexIds = [
    "financeAndAccounting",
    "strategyAndOps",
    "legal",
    "healthcareAndMedical",
    "engineering",
    "economics",
  ];
  const indexIds = CAPABILITY_INDEXES.map((idx) => idx.id);

  for (const reqId of requiredIndexIds) {
    assert.ok(indexIds.includes(reqId), `Missing expected index ID: ${reqId}`);
  }

  for (const config of CAPABILITY_INDEXES) {
    assert.ok(config.id, "Index config must have an id");
    assert.ok(config.tabLabel, "Index config must have a tabLabel");
    assert.ok(config.title, "Index config must have a title");
    assert.ok(Array.isArray(config.models), "Models must be an array");
    assert.ok(config.models.length > 0, "Index must contain at least one model");

    // Verify models are ordered by descending index value
    for (let i = 0; i < config.models.length - 1; i++) {
      const current = config.models[i]!;
      const next = config.models[i + 1]!;
      assert.ok(
        current.value >= next.value,
        `Index ${config.id}: Model "${current.name}" (${current.value}) should be >= "${next.name}" (${next.value})`
      );
      assert.ok(current.color.startsWith("#"), `Model ${current.name} must have a valid hex color`);
      assert.ok(current.creator.length > 0, `Model ${current.name} must specify a creator`);
    }
  }
});

test("ALL_CODING_AGENT_MODELS: data validation, unique IDs, and percentile ordering", () => {
  assert.ok(Array.isArray(ALL_CODING_AGENT_MODELS));
  assert.ok(ALL_CODING_AGENT_MODELS.length >= 10, "Expected at least 10 coding agent models");

  const seenIds = new Set<string>();

  for (const model of ALL_CODING_AGENT_MODELS) {
    assert.ok(model.id, "Model must have an ID");
    assert.ok(!seenIds.has(model.id), `Duplicate model ID detected: ${model.id}`);
    seenIds.add(model.id);

    assert.ok(model.name, "Model must have a name");
    assert.ok(model.agentName, "Model must specify an agent");
    assert.ok(model.indexScore >= 0 && model.indexScore <= 100, "Index score must be 0-100");
    assert.ok(model.turnsPerTask > 0, "Turns per task must be positive");
    assert.ok(model.modelColor.startsWith("#"), "Model color must be valid hex");

    // Token percentiles validation if provided
    if (model.tokenPercentiles) {
      const { p5, p25, p50, p75, p95 } = model.tokenPercentiles;
      assert.ok(p5 <= p25, `Model ${model.id}: p5 (${p5}) must be <= p25 (${p25})`);
      assert.ok(p25 <= p50, `Model ${model.id}: p25 (${p25}) must be <= p50 (${p50})`);
      assert.ok(p50 <= p75, `Model ${model.id}: p50 (${p50}) must be <= p75 (${p75})`);
      assert.ok(p75 <= p95, `Model ${model.id}: p75 (${p75}) must be <= p95 (${p95})`);
    }
  }

  // DEFAULT_CODING_AGENT_MODEL_IDS validation
  assert.ok(DEFAULT_CODING_AGENT_MODEL_IDS.length > 0);
  for (const defaultId of DEFAULT_CODING_AGENT_MODEL_IDS) {
    assert.ok(
      seenIds.has(defaultId),
      `Default model ID "${defaultId}" does not exist in ALL_CODING_AGENT_MODELS`
    );
  }

  // ZERO_SAFETY_REFUSALS constant structure
  assert.equal(ZERO_SAFETY_REFUSALS.index.blocked, 0);
  assert.equal(ZERO_SAFETY_REFUSALS.deepSwe.fallbackOpus5, 0);
});

test("BENCHMARK_MODELS & CREATOR_METADATA: calibration, pricing, and metadata consistency", () => {
  assert.ok(Array.isArray(BENCHMARK_MODELS));
  assert.ok(BENCHMARK_MODELS.length >= 20, "Expected at least 20 benchmark models");

  const modelIds = new Set<string>();

  for (const model of BENCHMARK_MODELS) {
    assert.ok(model.id, "Benchmark model must have an id");
    assert.ok(!modelIds.has(model.id), `Duplicate benchmark model id: ${model.id}`);
    modelIds.add(model.id);

    // Creator lookup
    assert.ok(
      CREATOR_METADATA[model.creator],
      `Model "${model.name}" has unknown creator "${model.creator}"`
    );

    // Pricing bounds
    assert.ok(
      model.pricing.inputPricePer1M >= 0,
      `Model ${model.id} input cost must be non-negative`
    );
    assert.ok(
      model.pricing.outputPricePer1M >= 0,
      `Model ${model.id} output cost must be non-negative`
    );

    // Speed and context length
    assert.ok(model.contextWindowTokens > 0, `Model ${model.id} context window must be positive`);
    assert.ok(
      model.performance.outputSpeedTokensPerSec === null ||
        model.performance.outputSpeedTokensPerSec.median >= 0,
      `Model ${model.id} output speed must be non-negative when reported`
    );

    // Quality check
    if (model.quality.intelligenceIndex !== null) {
      assert.ok(
        model.quality.intelligenceIndex >= 0 && model.quality.intelligenceIndex <= 100,
        `Model ${model.id} intelligence index out of range: ${model.quality.intelligenceIndex}`
      );
    }
  }

  // Creator metadata checks
  const majorCreators = ["anthropic", "google", "openai", "meta", "deepseek"];
  for (const creatorKey of majorCreators) {
    const meta = CREATOR_METADATA[creatorKey];
    assert.ok(meta, `Missing creator metadata for ${creatorKey}`);
    assert.ok(meta.name.length > 0);
    assert.ok(meta.accentColor.startsWith("#"));
  }
});

test("Muse Wonder Full does not report unpublished token pricing as free", () => {
  const model = BENCHMARK_MODELS.find((candidate) => candidate.id === "muse-wonder-full-max");

  assert.ok(model, "Muse Wonder Full benchmark data must exist");
  assert.equal(model.pricingAvailable, false);
  assert.equal(estimateWorkloadCost(model, 100_000, 25_000), null);
});
