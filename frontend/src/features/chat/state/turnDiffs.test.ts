import test from "node:test";
import assert from "node:assert/strict";
import type { ChatMessage } from "../components/chatTypes";
import { collectConversationTurnDiffs, extractTurnDiffs, TURN_DIFF_ROW_LIMIT } from "./turnDiffs";

test("extractTurnDiffs extracts fenced code/visual blocks with line counts and skips streaming messages", () => {
  const streamingMsg: ChatMessage = {
    id: "a-stream",
    role: "assistant",
    content: "```ts\nconst x = 1;\n```",
    isStreaming: true,
  };
  assert.deepEqual(extractTurnDiffs(streamingMsg), []);

  const doneMsg: ChatMessage = {
    id: "a-done",
    role: "assistant",
    content: [
      "Here are two blocks:",
      "```ts",
      "export const a = 1;",
      "export const b = 2;",
      "```",
      "```mermaid",
      "graph TD",
      "A-->B",
      "```",
    ].join("\n"),
  };

  const items = extractTurnDiffs(doneMsg);
  assert.equal(items.length, 2);
  assert.equal(items[0]?.kind, "code");
  assert.equal(items[0]?.linesAdded, 2);
  assert.equal(items[1]?.kind, "visual");
  assert.equal(items[1]?.linesAdded, 2);
});

test("collectConversationTurnDiffs aggregates across turns and exposes TURN_DIFF_ROW_LIMIT = 5", () => {
  assert.equal(TURN_DIFF_ROW_LIMIT, 5);
  const blocks = Array.from({ length: 7 }, (_, i) => `\`\`\`js\nconsole.log(${i});\n\`\`\``).join(
    "\n"
  );
  const all = collectConversationTurnDiffs([
    { id: "u-1", role: "user", content: "Generate 7 snippets" },
    { id: "a-1", role: "assistant", content: blocks },
  ]);
  assert.equal(all.length, 7);
});

test("extractTurnDiffs parses diff fences for added/removed line counts and includes scratch file previews", () => {
  const diffMsg: ChatMessage = {
    id: "a-diff",
    role: "assistant",
    content: [
      "```diff",
      "--- a/foo.ts",
      "+++ b/foo.ts",
      "-const a = 1;",
      "-const b = 2;",
      "+const a = 10;",
      "```",
    ].join("\n"),
    swarmState: {
      swarmId: "s-1",
      goal: "Patch foo",
      phase: "completed",
      messages: [],
      toolEvents: [],
      agents: [
        {
          id: "patcher",
          name: "Patcher",
          role: "Editor",
          objective: "Edit foo",
          status: "completed",
          scratchFiles: ["notes.md"],
        },
      ],
    },
  };
  const items = extractTurnDiffs(diffMsg);
  assert.equal(items.length, 2);
  assert.equal(items[0]?.linesAdded, 1);
  assert.equal(items[0]?.linesRemoved, 2);
  assert.equal(items[1]?.kind, "file");
  assert.match(items[1]?.preview ?? "", /Patcher/);
});
