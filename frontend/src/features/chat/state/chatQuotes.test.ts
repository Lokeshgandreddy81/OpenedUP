import test from "node:test";
import assert from "node:assert/strict";
import { addUniqueQuote, buildPromptWithQuotes } from "./chatQuotes";

test("addUniqueQuote deduplicates identical quote text from the same source message", () => {
  const first = addUniqueQuote([], {
    id: "q-1",
    text: "  hello world  ",
    sourceMessageId: "m-1",
  });
  assert.equal(first.length, 1);
  assert.equal(first[0]?.text, "hello world");

  const dup = addUniqueQuote(first, {
    id: "q-2",
    text: "hello world",
    sourceMessageId: "m-1",
  });
  assert.equal(dup.length, 1);

  const differentSource = addUniqueQuote(dup, {
    id: "q-3",
    text: "hello world",
    sourceMessageId: "m-2",
  });
  assert.equal(differentSource.length, 2);
});

test("buildPromptWithQuotes formats quoted context above user text", () => {
  const prompt = buildPromptWithQuotes("Explain this line", [
    { id: "q-1", text: "line 1\nline 2", sourceLabel: "Assistant" },
  ]);
  assert.equal(prompt, "[Quote — Assistant]\n> line 1\n> line 2\n\nExplain this line");
  assert.equal(buildPromptWithQuotes("Plain", []), "Plain");
});
