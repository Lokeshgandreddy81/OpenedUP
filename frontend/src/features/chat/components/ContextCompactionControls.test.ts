import assert from "node:assert/strict";
import test from "node:test";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ContextCompactionControls } from "./ContextCompactionControls";
import { shouldAutoCompactContext } from "../state/contextCompaction";

const props = {
  temporary: false,
  status: "Conversation checkpoint active",
  canCompact: true,
  compacting: false,
  onCompact: () => undefined,
  onCancel: () => undefined,
};

test("saved conversations show a compacted status without exposing a context meter", () => {
  const markup = renderToStaticMarkup(createElement(ContextCompactionControls, props));
  assert.match(markup, /Context compacted/);
  assert.match(markup, /Compact context/);
  assert.match(markup, /context-compaction-controls/);
  assert.doesNotMatch(markup, /80,000|100,000|context estimate/i);
  assert.doesNotMatch(markup, /rounded-full/);
});

test("compaction shows the Codex-style inline status and a cancel action", () => {
  const markup = renderToStaticMarkup(createElement(ContextCompactionControls, {
    ...props,
    status: "Compacting conversation…",
    compacting: true,
  }));
  assert.match(markup, /Compacting context · This can take a few minutes/);
  assert.match(markup, /Cancel/);
  assert.doesNotMatch(markup, /context estimate/i);
});

test("temporary conversations do not render compaction controls", () => {
  const markup = renderToStaticMarkup(createElement(ContextCompactionControls, { ...props, temporary: true }));
  assert.equal(markup, "");
});

test("automatic compaction waits while streaming, requires ten messages, and suppresses same-count retries", () => {
  const base = {
    temporary: false,
    conversationId: "chat-1",
    streaming: false,
    compacting: false,
    messageCount: 12,
    estimate: 81,
    limit: 100,
    lastAttempt: null,
  };
  assert.equal(shouldAutoCompactContext({ ...base, streaming: true }), false);
  assert.equal(shouldAutoCompactContext({ ...base, messageCount: 9 }), false);
  assert.equal(shouldAutoCompactContext({ ...base, lastAttempt: { conversationId: "chat-1", messageCount: 12 } }), false);
  assert.equal(shouldAutoCompactContext(base), true);
  assert.equal(shouldAutoCompactContext({ ...base, messageCount: 13 }), true);
});
