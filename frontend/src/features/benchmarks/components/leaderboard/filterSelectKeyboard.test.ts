import assert from "node:assert/strict";
import test from "node:test";
import { getNextFilterOptionIndex } from "./filterSelectKeyboard.js";

test("filter menus move between options without wrapping past either end", () => {
  assert.equal(getNextFilterOptionIndex(0, "ArrowUp", 3), 0);
  assert.equal(getNextFilterOptionIndex(0, "ArrowDown", 3), 1);
  assert.equal(getNextFilterOptionIndex(2, "ArrowDown", 3), 2);
  assert.equal(getNextFilterOptionIndex(2, "ArrowUp", 3), 1);
});

test("filter menus jump directly to the first or last option", () => {
  assert.equal(getNextFilterOptionIndex(1, "Home", 4), 0);
  assert.equal(getNextFilterOptionIndex(1, "End", 4), 3);
});

test("filter menus handle empty options without returning an invalid focus index", () => {
  assert.equal(getNextFilterOptionIndex(0, "ArrowDown", 0), -1);
});
