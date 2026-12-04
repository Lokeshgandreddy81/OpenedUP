import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ActiveRunsTray } from "./ChatSidebar.js";

test("active runs tray is absent when there are no active or unread runs", () => {
  const markup = renderToStaticMarkup(createElement(ActiveRunsTray, { runs: [] }));
  assert.equal(markup, "");
});

test("active runs tray exposes run phase and a run-scoped stop control without prompt content", () => {
  const markup = renderToStaticMarkup(
    createElement(ActiveRunsTray, {
      runs: [
        {
          runKey: "conversation-a",
          title: "Research plan",
          status: "streaming",
          phase: "Delegating",
          subagentCount: 2,
        },
      ],
      activeRunKey: "conversation-a",
      onStopRun: () => undefined,
    })
  );

  assert.match(markup, /aria-label="Active runs"/);
  assert.match(markup, /Research plan/);
  assert.match(markup, /Delegating/);
  assert.match(markup, /aria-label="Stop Research plan"/);
  assert.match(markup, /aria-current="true"/);
  assert.doesNotMatch(markup, /delegatedInstruction|prompt|private/);
});

test("completed unread runs show done state and do not expose stop", () => {
  const markup = renderToStaticMarkup(
    createElement(ActiveRunsTray, {
      runs: [
        { runKey: "conversation-b", title: "API latency", status: "completed", isUnread: true },
      ],
    })
  );

  assert.match(markup, />Done</);
  assert.match(markup, /Unread completion/);
  assert.doesNotMatch(markup, /aria-label="Stop API latency"/);
});

test("active run status uses singular wording for one subagent", () => {
  const markup = renderToStaticMarkup(
    createElement(ActiveRunsTray, {
      runs: [{ runKey: "conversation-c", title: "Review", status: "streaming", subagentCount: 1 }],
    })
  );

  assert.match(markup, />1 subagent</);
  assert.doesNotMatch(markup, />1 subagents</);
});
