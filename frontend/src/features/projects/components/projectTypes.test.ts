import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_PROJECT_TOKENS,
  estimateProjectTokens,
  formatTokens,
} from "./projectTypes.js";

test("estimateProjectTokens: returns 0 when no instructions or files provided", () => {
  assert.equal(estimateProjectTokens(), 0);
  assert.equal(estimateProjectTokens("", []), 0);
  assert.equal(estimateProjectTokens(undefined, []), 0);
});

test("estimateProjectTokens: computes token estimate from instructions length", () => {
  // 4 characters per token heuristic
  assert.equal(estimateProjectTokens("abcd"), 1);
  assert.equal(estimateProjectTokens("abcde"), 2);
  assert.equal(estimateProjectTokens("a".repeat(400)), 100);
});

test("estimateProjectTokens: computes token estimate from file sizes", () => {
  const files = [{ size: 400 }, { size: 800 }];
  assert.equal(estimateProjectTokens("", files), 300);
});

test("estimateProjectTokens: handles missing or undefined file sizes gracefully", () => {
  const files = [{ size: undefined }, { size: 100 }, {}];
  assert.equal(estimateProjectTokens("", files), 25);
});

test("estimateProjectTokens: combines instructions and files", () => {
  const instructions = "a".repeat(200); // 200 chars
  const files = [{ size: 600 }]; // 600 bytes
  // total = 800 -> 800 / 4 = 200
  assert.equal(estimateProjectTokens(instructions, files), 200);
});

test("estimateProjectTokens: clamps output between 0 and MAX_PROJECT_TOKENS", () => {
  const massiveFiles = [{ size: 2_000_000 }];
  assert.equal(estimateProjectTokens("", massiveFiles), MAX_PROJECT_TOKENS);
  assert.equal(MAX_PROJECT_TOKENS, 200_000);
});

test("formatTokens: formats sub-thousand counts directly", () => {
  assert.equal(formatTokens(0), "0");
  assert.equal(formatTokens(50), "50");
  assert.equal(formatTokens(999), "999");
});

test("formatTokens: formats thousands with k suffix and 1 decimal place", () => {
  assert.equal(formatTokens(1000), "1.0k");
  assert.equal(formatTokens(1500), "1.5k");
  assert.equal(formatTokens(42100), "42.1k");
  assert.equal(formatTokens(200000), "200.0k");
});

test("formatTokens: formats millions with M suffix and 1 decimal place", () => {
  assert.equal(formatTokens(1_000_000), "1.0M");
  assert.equal(formatTokens(2_500_000), "2.5M");
});
