import test from "node:test";
import assert from "node:assert/strict";
import {
  canNavigateHistoryOnKey,
  MAX_PROMPT_HISTORY,
  navigatePromptHistory,
  prependPromptHistory,
} from "./promptHistory";

test("prependPromptHistory skips blanks, deduplicates consecutive repeats, and caps at MAX_PROMPT_HISTORY", () => {
  assert.deepEqual(prependPromptHistory(["first"], "   "), ["first"]);
  assert.deepEqual(prependPromptHistory(["first"], " first "), ["first"]);
  assert.deepEqual(prependPromptHistory(["first"], "second"), ["second", "first"]);

  const full = Array.from({ length: MAX_PROMPT_HISTORY }, (_, i) => `item-${i}`);
  const capped = prependPromptHistory(full, "newest");
  assert.equal(capped.length, MAX_PROMPT_HISTORY);
  assert.equal(capped[0], "newest");
});

test("navigatePromptHistory walks older prompts on Up and restores unsent draft on Down", () => {
  const entries = ["latest sent", "older sent"];

  const step1 = navigatePromptHistory({ entries, index: -1, draft: "" }, "up", "unsent draft");
  assert.deepEqual(step1, { index: 0, draft: "unsent draft", text: "latest sent" });

  const step2 = navigatePromptHistory(
    { entries, index: step1!.index, draft: step1!.draft },
    "up",
    step1!.text
  );
  assert.deepEqual(step2, { index: 1, draft: "unsent draft", text: "older sent" });

  // At oldest entry -> null (no-op)
  assert.equal(
    navigatePromptHistory({ entries, index: 1, draft: "unsent draft" }, "up", "older sent"),
    null
  );

  const back1 = navigatePromptHistory(
    { entries, index: 1, draft: "unsent draft" },
    "down",
    "older sent"
  );
  assert.deepEqual(back1, { index: 0, draft: "unsent draft", text: "latest sent" });

  const backToDraft = navigatePromptHistory(
    { entries, index: 0, draft: "unsent draft" },
    "down",
    "latest sent"
  );
  assert.deepEqual(backToDraft, { index: -1, draft: "", text: "unsent draft" });
});

test("canNavigateHistoryOnKey triggers on empty composer ArrowUp and first/last line while browsing", () => {
  assert.equal(canNavigateHistoryOnKey("ArrowUp", "", 0, 0, false), true);
  assert.equal(canNavigateHistoryOnKey("ArrowDown", "", 0, 0, false), false);
  assert.equal(canNavigateHistoryOnKey("ArrowUp", "typing something", 5, 5, false), false);

  // Single-line recalled prompt can navigate Up/Down from anywhere on the line
  assert.equal(canNavigateHistoryOnKey("ArrowUp", "recalled prompt", 15, 15, true), true);
  assert.equal(canNavigateHistoryOnKey("ArrowDown", "recalled prompt", 0, 0, true), true);

  // Multi-line recalled prompt only triggers history on first line (Up) or last line (Down)
  assert.equal(canNavigateHistoryOnKey("ArrowUp", "line 1\nline 2", 2, 2, true), true);
  assert.equal(canNavigateHistoryOnKey("ArrowUp", "line 1\nline 2", 9, 9, true), false);
  assert.equal(canNavigateHistoryOnKey("ArrowDown", "line 1\nline 2", 9, 9, true), true);
  assert.equal(canNavigateHistoryOnKey("ArrowDown", "line 1\nline 2", 2, 2, true), false);
});
