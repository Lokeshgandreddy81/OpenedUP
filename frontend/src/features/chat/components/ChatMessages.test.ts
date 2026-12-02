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

test("Branch action renders for completed non-error assistant responses when onForkFromMessage is provided", async () => {
  registerHooks({
    load(url, context, nextLoad) {
      if (url.endsWith("katex/dist/katex.min.css")) {
        return { format: "module", source: "export default {};", shortCircuit: true };
      }
      return nextLoad(url, context);
    },
  });
  const { ChatMessages } = await import("./ChatMessages.js");

  const withForkMarkup = renderToStaticMarkup(
    createElement(ChatMessages, {
      messages: [
        {
          id: "assistant-ok",
          role: "assistant",
          content: "Here is a completed response.",
        },
      ],
      isThinking: false,
      isResponding: false,
      thinkingElapsedSeconds: 0,
      onForkFromMessage: () => {},
    })
  );
  assert.match(withForkMarkup, /aria-label="Branch conversation from here"/);
  assert.match(withForkMarkup, />Branch</);

  const forkingMarkup = renderToStaticMarkup(
    createElement(ChatMessages, {
      messages: [
        {
          id: "assistant-forking",
          role: "assistant",
          content: "Here is a completed response.",
        },
      ],
      isThinking: false,
      isResponding: false,
      thinkingElapsedSeconds: 0,
      onForkFromMessage: () => {},
      forkingMessageId: "assistant-forking",
    })
  );
  assert.match(forkingMarkup, /aria-label="Branch conversation from here"/);
  assert.match(forkingMarkup, />Branching…</);
  assert.match(
    forkingMarkup,
    /<button[^>]*disabled=""[^>]*aria-label="Branch conversation from here"/
  );

  const errorMarkup = renderToStaticMarkup(
    createElement(ChatMessages, {
      messages: [
        {
          id: "assistant-err",
          role: "assistant",
          content: "Partial failed response.",
          generationStatus: "error",
        },
      ],
      isThinking: false,
      isResponding: false,
      thinkingElapsedSeconds: 0,
      onForkFromMessage: () => {},
    })
  );
  assert.doesNotMatch(errorMarkup, /Branch conversation from here/);

  const withoutHandlerMarkup = renderToStaticMarkup(
    createElement(ChatMessages, {
      messages: [
        {
          id: "assistant-no-handler",
          role: "assistant",
          content: "Completed response without fork callback.",
        },
      ],
      isThinking: false,
      isResponding: false,
      thinkingElapsedSeconds: 0,
    })
  );
  assert.doesNotMatch(withoutHandlerMarkup, /Branch conversation from here/);
});

test("in-thread find props mark matched and active user and assistant rows", async () => {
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
        { id: "user-1", role: "user", content: "First needle question" },
        { id: "assistant-1", role: "assistant", content: "Unrelated answer" },
        { id: "assistant-2", role: "assistant", content: "Second needle answer" },
      ],
      isThinking: false,
      isResponding: false,
      thinkingElapsedSeconds: 0,
      findMatchedMessageIds: new Set(["user-1", "assistant-2"]),
      activeFindMessageId: "assistant-2",
    })
  );

  assert.match(
    markup,
    /<div data-message-id="user-1" data-message-role="user" data-find-match="true" class="[^"]*ring-1 ring-neutral-200[^"]*"/
  );
  assert.doesNotMatch(
    markup,
    /<div data-message-id="user-1"[^>]*data-find-active="true"/
  );
  assert.doesNotMatch(
    markup,
    /<div data-message-id="assistant-1"[^>]*data-find-match="true"/
  );
  assert.match(
    markup,
    /<div data-message-id="assistant-2" data-message-role="assistant" data-find-match="true" data-find-active="true" class="[^"]*ring-2 ring-neutral-400\/80[^"]*"/
  );
});
