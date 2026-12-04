import test from "node:test";
import assert from "node:assert/strict";
import { addUniqueQuote, buildPromptWithQuotes, formatQuoteLocationLabel } from "./chatQuotes";

test("addUniqueQuote deduplicates identical quote text and line range from the same source message", () => {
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

  const differentRange = addUniqueQuote(dup, {
    id: "q-3",
    text: "hello world",
    sourceMessageId: "m-1",
    startLine: 4,
    endLine: 6,
    language: "ts",
  });
  assert.equal(differentRange.length, 2);
});

test("buildPromptWithQuotes formats quoted context and line-comment annotations with notes", () => {
  const plainQuote = buildPromptWithQuotes("Explain this line", [
    { id: "q-1", text: "line 1\nline 2", sourceLabel: "Assistant" },
  ]);
  assert.equal(plainQuote, "[Quote — Assistant]\n> line 1\n> line 2\n\nExplain this line");

  const annotatedLine = buildPromptWithQuotes("Refactor this", [
    {
      id: "q-2",
      text: "const x = 1;\nconst y = 2;",
      language: "ts",
      startLine: 10,
      endLine: 11,
      note: "Avoid magic numbers",
    },
  ]);
  assert.equal(
    annotatedLine,
    "[Comment — ts · L10–L11]\n> const x = 1;\n> const y = 2;\nNote: Avoid magic numbers\n\nRefactor this"
  );
  assert.equal(
    formatQuoteLocationLabel({ language: "bash", startLine: 3, endLine: 3 }),
    "bash · L3"
  );
  assert.equal(buildPromptWithQuotes("Plain", []), "Plain");
});
