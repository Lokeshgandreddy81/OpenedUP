import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ChatMessages } from "./ChatMessages.js";

test("a saved plain-table fallback reopens as text and keeps its Retry action", () => {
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
