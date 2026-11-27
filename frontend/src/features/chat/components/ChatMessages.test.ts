import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

test("a saved plain-table fallback reopens as text and keeps its Retry action", async () => {
  registerHooks({
    load(url, context, nextLoad) {
      if (url.endsWith("katex/dist/katex.min.css")) {
        return { format: "module", source: "export default {};", shortCircuit: true };
      }
      return nextLoad(url, context);
    },
  });
  const { ChatMessages } = await import("./ChatMessages.js");
  const fallback = "| Option | Detail |\n|---|---|\n| A | Plain fallback |";
  const markup = renderToStaticMarkup(
    createElement(ChatMessages, {
      messages: [
        {
          id: "fallback-message",
          role: "assistant",
          content: fallback,
          retryPayload: {
            prompt: "Compare A and B",
            model: "gemini-3.8-flash",
            effort: "Medium",
            attachments: [],
          },
        },
      ],
      isThinking: false,
      isResponding: false,
      thinkingElapsedSeconds: 0,
    })
  );
  assert.match(markup, /Plain fallback/);
  assert.match(markup, /aria-label="Retry response"/);
});

test("an archived swarm shows the saved thought duration once", async () => {
  registerHooks({
    load(url, context, nextLoad) {
      if (url.endsWith("katex/dist/katex.min.css")) {
        return { format: "module", source: "export default {};", shortCircuit: true };
      }
      return nextLoad(url, context);
    },
  });
  const { ChatMessages } = await import("./ChatMessages.js");
  const markup = renderToStaticMarkup(
    createElement(ChatMessages, {
      messages: [
        {
          id: "swarm-answer",
          role: "assistant",
          content: "Assessment complete.",
          thinkingTime: "15s",
          swarmState: {
            swarmId: "completed-run",
            goal: "Review the system",
            phase: "completed",
            agents: [
              {
                id: "architecture",
                name: "Architecture specialist",
                role: "Architecture",
                objective: "Review the architecture.",
                status: "completed",
              },
            ],
            messages: [],
            toolEvents: [],
          },
        },
      ],
      isThinking: false,
      isResponding: false,
      thinkingElapsedSeconds: 0,
    })
  );

  assert.equal(markup.match(/Thought for 15s/g)?.length, 1);
  assert.doesNotMatch(markup, /Thought for 0s/);
});
