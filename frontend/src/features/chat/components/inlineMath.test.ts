import test from "node:test";
import assert from "node:assert/strict";
import { splitUnclosedInlineMath } from "./inlineMath";

test("streaming inline math separates an unfinished equation from readable prose", () => {
  assert.deepEqual(splitUnclosedInlineMath("Use this result: \\(x^2 +"), {
    prefix: "Use this result: ",
    expression: "x^2 +",
  });
});

test("complete equations and inline code are not treated as unfinished math", () => {
  assert.equal(splitUnclosedInlineMath("Result: \\(x^2\\)"), null);
  assert.equal(splitUnclosedInlineMath("Example: `\\(x^2`"), null);
});
