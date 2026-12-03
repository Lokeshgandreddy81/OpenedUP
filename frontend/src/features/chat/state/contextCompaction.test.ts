import test from "node:test";
import assert from "node:assert/strict";
import {
  estimateConversationContextTokens,
  formatCompactTokenCount,
  formatContextMeterSummary,
  parseTokenUsage,
  shouldAutoCompactContext,
} from "./contextCompaction.js";

test("parseTokenUsage accepts non-negative integer counts and rejects invalid inputs", () => {
  assert.deepEqual(
    parseTokenUsage({ inputTokens: 1200, outputTokens: 250, totalTokens: 1450, cachedTokens: 600 }),
    { inputTokens: 1200, outputTokens: 250, totalTokens: 1450, cachedTokens: 600 }
  );
  assert.equal(parseTokenUsage({ inputTokens: -1 }), undefined);
  assert.equal(parseTokenUsage({ totalTokens: 12.5 }), undefined);
  assert.equal(parseTokenUsage(null), undefined);
});

test("estimateConversationContextTokens anchors on latest reported usage plus newer tail chars", () => {
  const estimate = estimateConversationContextTokens("Old checkpoint summary", [
    { role: "user", content: "ignored earlier turn" },
    {
      role: "assistant",
      content: "earlier reply",
      usage: { inputTokens: 9000, outputTokens: 500, totalTokens: 9500 },
    },
    { role: "user", content: "12345678" },
  ]);

  assert.equal(estimate, 9502);
});

test("estimateConversationContextTokens falls back to input + output sum and char estimate", () => {
  assert.equal(
    estimateConversationContextTokens(undefined, [
      { role: "user", content: "hi" },
      { role: "assistant", content: "hello", usage: { inputTokens: 400, outputTokens: 100 } },
    ]),
    500
  );

  assert.equal(
    estimateConversationContextTokens("1234", [{ role: "user", content: "5678" }]),
    Math.ceil("1234\n5678".length / 4)
  );
});

test("shouldAutoCompactContext enforces threshold, non-temporary, and dedup guards", () => {
  assert.equal(
    shouldAutoCompactContext({
      temporary: false,
      conversationId: "conv-1",
      streaming: false,
      compacting: false,
      messageCount: 10,
      estimate: 80_000,
      limit: 100_000,
      lastAttempt: null,
    }),
    true
  );
  assert.equal(
    shouldAutoCompactContext({
      temporary: true,
      conversationId: "conv-1",
      streaming: false,
      compacting: false,
      messageCount: 10,
      estimate: 90_000,
      limit: 100_000,
      lastAttempt: null,
    }),
    false
  );
});

test("formatCompactTokenCount formats ranges and clamps invalid inputs", () => {
  assert.equal(formatCompactTokenCount(0), "0");
  assert.equal(formatCompactTokenCount(850), "850");
  assert.equal(formatCompactTokenCount(1_500), "1.5K");
  assert.equal(formatCompactTokenCount(2_000), "2K");
  assert.equal(formatCompactTokenCount(14_200), "14K");
  assert.equal(formatCompactTokenCount(128_000), "128K");
  assert.equal(formatCompactTokenCount(1_000_000), "1M");
  assert.equal(formatCompactTokenCount(1_500_000), "1.5M");
  assert.equal(formatCompactTokenCount(-250), "0");
  assert.equal(formatCompactTokenCount(Number.NaN), "0");
  assert.equal(formatCompactTokenCount(Number.POSITIVE_INFINITY), "0");
});

test("formatContextMeterSummary computes tones, percentages, and clamping", () => {
  assert.deepEqual(formatContextMeterSummary({ usedTokens: 25_600, limitTokens: 128_000 }), {
    percent: 20,
    formattedUsed: "26K",
    formattedLimit: "128K",
    formattedPercent: "20%",
    tone: "normal",
  });

  assert.deepEqual(formatContextMeterSummary({ usedTokens: 65_000, limitTokens: 100_000 }), {
    percent: 65,
    formattedUsed: "65K",
    formattedLimit: "100K",
    formattedPercent: "65%",
    tone: "warning",
  });

  assert.deepEqual(formatContextMeterSummary({ usedTokens: 79_000, limitTokens: 100_000 }), {
    percent: 79,
    formattedUsed: "79K",
    formattedLimit: "100K",
    formattedPercent: "79%",
    tone: "warning",
  });

  assert.deepEqual(formatContextMeterSummary({ usedTokens: 80_000, limitTokens: 100_000 }), {
    percent: 80,
    formattedUsed: "80K",
    formattedLimit: "100K",
    formattedPercent: "80%",
    tone: "high",
  });

  assert.deepEqual(formatContextMeterSummary({ usedTokens: 150_000, limitTokens: 128_000 }), {
    percent: 100,
    formattedUsed: "150K",
    formattedLimit: "128K",
    formattedPercent: "100%",
    tone: "high",
  });

  assert.deepEqual(formatContextMeterSummary({ usedTokens: -10, limitTokens: 0 }), {
    percent: 0,
    formattedUsed: "0",
    formattedLimit: "128K",
    formattedPercent: "0%",
    tone: "normal",
  });
});
