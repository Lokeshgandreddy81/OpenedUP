import assert from "node:assert/strict";
import test from "node:test";
import { projectConversationContext, selectMessagesForCompaction } from "./contextProjection.js";

test("checkpoint projection prepends summary and retains the latest turns", () => {
  const messages = Array.from({ length: 12 }, (_, index) => ({
    role: index % 2 ? "assistant" as const : "user" as const,
    content: `turn-${index}`,
    sequence: index,
  }));
  const projected = projectConversationContext(messages, {
    summary: "Goal: preserve the active task.",
    coveredThroughSequence: 3,
    createdAt: 1,
  });
  assert.equal(projected.length, 9);
  assert.match(projected[0]!.content, /Goal: preserve the active task/);
  assert.deepEqual(projected.slice(1).map((message) => message.content), [
    "turn-4", "turn-5", "turn-6", "turn-7", "turn-8", "turn-9", "turn-10", "turn-11",
  ]);
});

test("without a checkpoint the original model context is unchanged", () => {
  const messages = [{ role: "user" as const, content: "hello" }];
  assert.equal(projectConversationContext(messages, null), messages);
});

test("checkpoint projection preserves every post-boundary message, even beyond eight turns", () => {
  const messages = Array.from({ length: 20 }, (_, sequence) => ({
    role: sequence % 2 ? "assistant" as const : "user" as const,
    content: `turn-${sequence}`,
    sequence,
  }));
  const projected = projectConversationContext(messages, {
    summary: "Earlier goal and decisions",
    coveredThroughSequence: 2,
    createdAt: 1,
  });
  assert.deepEqual(projected.slice(1).map((message) => message.content),
    Array.from({ length: 17 }, (_, index) => `turn-${index + 3}`));
});

test("recompaction summarizes only post-checkpoint messages and retains the latest eight", () => {
  const messages = Array.from({ length: 16 }, (_, sequence) => ({
    id: `m-${sequence}`,
    role: sequence % 2 ? "assistant" as const : "user" as const,
    content: `turn-${sequence}`,
    status: "complete" as const,
    metadata: {},
    createdAt: sequence,
    sequence,
  }));
  const toCompact = selectMessagesForCompaction(messages, {
    summary: "old summary",
    coveredThroughSequence: 5,
    createdAt: 1,
  });
  assert.deepEqual(toCompact.map((message) => message.sequence), [6, 7]);
});
