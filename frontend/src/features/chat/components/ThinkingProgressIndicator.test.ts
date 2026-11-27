import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith("katex/dist/katex.min.css")) {
      return { format: "module", source: "export default {};", shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const { ThinkingProgressIndicator } = await import("./ThinkingProgressIndicator.js");

test("task plan uses the surrounding chat surface without a card border or shadow", () => {
  const markup = renderToStaticMarkup(
    createElement(ThinkingProgressIndicator, {
      progress: {
        mode: "tasks",
        tasks: [{ id: "research", title: "Research the options", status: "completed" }],
      },
      elapsedSeconds: 12,
      isArchived: true,
    })
  );
  const taskPlan = markup.match(/<section[^>]*aria-label="Task plan"[^>]*>/)?.[0];

  assert.ok(taskPlan, "the archived task plan should render");
  assert.match(taskPlan, /data-testid="chat-task-progress"/);
  assert.doesNotMatch(taskPlan, /\bborder(?:-[^\s]*)?|\bshadow(?:-[^\s]*)?/);
  assert.match(markup, /Research the options/);
});
