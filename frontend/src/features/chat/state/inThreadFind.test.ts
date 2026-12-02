import assert from "node:assert/strict";
import test from "node:test";
import type { ChatMessage } from "../components/chatTypes";
import {
  countCaseInsensitiveOccurrences,
  findMatchesInMessages,
  stepFindMatchIndex,
} from "./inThreadFind";

function makeMessage(
  overrides: Partial<ChatMessage> & Pick<ChatMessage, "id" | "role" | "content">
): ChatMessage {
  return {
    ...overrides,
  };
}

test("countCaseInsensitiveOccurrences handles non-overlapping matches, case folding, and empty needles", () => {
  assert.equal(countCaseInsensitiveOccurrences("aaa", "aa"), 1);
  assert.equal(countCaseInsensitiveOccurrences("aaaa", "aa"), 2);
  assert.equal(countCaseInsensitiveOccurrences("Marble and MARBLE slabs (marble)", "MaRbLe"), 3);
  assert.equal(countCaseInsensitiveOccurrences("anything", ""), 0);
  assert.equal(countCaseInsensitiveOccurrences("", "needle"), 0);
  assert.equal(countCaseInsensitiveOccurrences("Use [C++] safely", "[c++]"), 1);
});

test("findMatchesInMessages handles empty/whitespace queries, multi-occurrence messages, attachments, and transcript order", () => {
  const messages: ChatMessage[] = [
    makeMessage({
      id: "m1",
      role: "user",
      content: "Compare Calacatta marble with Carrara marble.",
    }),
    makeMessage({
      id: "m2",
      role: "assistant",
      content: "Here is the comparison.",
    }),
    makeMessage({
      id: "m3",
      role: "user",
      content: "See attached spec sheet.",
      attachments: [{ name: "Calacatta_Marble_Quote.pdf", size: 1024 }],
    }),
    makeMessage({
      id: "m4",
      role: "assistant",
      content: "MARBLE finishes include honed and polished marble.",
      attachments: [{ name: "marble-finish-guide.png", size: 2048 }],
    }),
  ];

  const emptyResult = findMatchesInMessages(messages, "");
  assert.equal(emptyResult.matchedMessageIds.size, 0);
  assert.deepEqual(emptyResult.matches, []);
  assert.equal(emptyResult.totalOccurrences, 0);

  const whitespaceResult = findMatchesInMessages(messages, "   \t\n ");
  assert.equal(whitespaceResult.matchedMessageIds.size, 0);
  assert.deepEqual(whitespaceResult.matches, []);
  assert.equal(whitespaceResult.totalOccurrences, 0);

  const result = findMatchesInMessages(messages, "  marble  ");
  assert.deepEqual([...result.matchedMessageIds], ["m1", "m3", "m4"]);
  assert.deepEqual(result.matches, [
    { messageId: "m1", role: "user", occurrenceCount: 2 },
    { messageId: "m3", role: "user", occurrenceCount: 1 },
    { messageId: "m4", role: "assistant", occurrenceCount: 2 },
  ]);
  assert.equal(result.totalOccurrences, 5);
});

test("stepFindMatchIndex handles empty counts, single-item counts, and wrapping in both directions", () => {
  assert.equal(stepFindMatchIndex(0, 0, "next"), -1);
  assert.equal(stepFindMatchIndex(-1, 0, "prev"), -1);
  assert.equal(stepFindMatchIndex(0, -3, "next"), -1);

  assert.equal(stepFindMatchIndex(0, 1, "next"), 0);
  assert.equal(stepFindMatchIndex(0, 1, "prev"), 0);
  assert.equal(stepFindMatchIndex(-1, 1, "next"), 0);
  assert.equal(stepFindMatchIndex(-1, 1, "prev"), 0);

  assert.equal(stepFindMatchIndex(0, 3, "next"), 1);
  assert.equal(stepFindMatchIndex(1, 3, "next"), 2);
  assert.equal(stepFindMatchIndex(2, 3, "next"), 0);

  assert.equal(stepFindMatchIndex(2, 3, "prev"), 1);
  assert.equal(stepFindMatchIndex(1, 3, "prev"), 0);
  assert.equal(stepFindMatchIndex(0, 3, "prev"), 2);

  assert.equal(stepFindMatchIndex(-1, 3, "next"), 0);
  assert.equal(stepFindMatchIndex(-1, 3, "prev"), 2);
});
