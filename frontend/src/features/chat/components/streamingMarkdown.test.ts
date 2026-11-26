import assert from "node:assert/strict";
import test from "node:test";
import { completeStreamingInlineMarkdown } from "./streamingMarkdown";

test("completes only supported open inline markers during streaming", () => {
  assert.equal(completeStreamingInlineMarkdown("Answer **bold"), "Answer **bold**");
  assert.equal(completeStreamingInlineMarkdown("Answer *italic"), "Answer *italic*");
  assert.equal(completeStreamingInlineMarkdown("Answer ~~removed"), "Answer ~~removed~~");
  assert.equal(completeStreamingInlineMarkdown("Answer `code"), "Answer `code`");
  assert.equal(completeStreamingInlineMarkdown("foo**bar"), "foo**bar**");
  assert.equal(completeStreamingInlineMarkdown("**bold *italic"), "**bold *italic");
  assert.equal(completeStreamingInlineMarkdown("Already **bold**"), "Already **bold**");
});

test("does not rewrite multiplication, word separators, escaped markers, or incomplete links", () => {
  const markdown = String.raw`Use 2 * 3, snake_case, \*literal*, and [a link](https://example.com`;
  assert.equal(completeStreamingInlineMarkdown(markdown), markdown);
});

test("does not interpret emphasis markers inside an incomplete inline code span", () => {
  assert.equal(
    completeStreamingInlineMarkdown("Code `**literal**"),
    "Code `**literal**`"
  );
  assert.equal(completeStreamingInlineMarkdown("Code `literal\\`"), "Code `literal\\`");
});

test("leaves unsupported or mismatched delimiter runs untouched", () => {
  assert.equal(completeStreamingInlineMarkdown("***bold"), "***bold");
  assert.equal(completeStreamingInlineMarkdown("**bold *italic**"), "**bold *italic**");
  assert.equal(completeStreamingInlineMarkdown("Answer **bold "), "Answer **bold ");
});

test("does not complete asterisks that belong to an unfinished link destination", () => {
  const markdown = "[link](https://example.com/**path";
  assert.equal(completeStreamingInlineMarkdown(markdown), markdown);
});
