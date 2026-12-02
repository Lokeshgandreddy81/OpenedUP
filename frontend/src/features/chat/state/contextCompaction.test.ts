import test from "node:test";
import assert from "node:assert/strict";
import {
  estimateConversationContextTokens,
  parseTokenUsage,
  shouldAutoCompactContext,
} from "./contextCompaction.js";

test("parseTokenUsage accepts non-negative integer counts and rejects invalid inputs", () => {
  assert.deepEqual(
    parseTokenUsage({ inputTokens: 1200, outputTokens: 250, totalTokens: 1450 }),
    { inputTokens: 1200, outputTokens: 250, totalTokens: 1450 }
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
