import assert from "node:assert/strict";
import test from "node:test";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ContextCompactionControls } from "./ContextCompactionControls";
import { shouldAutoCompactContext } from "../state/contextCompaction";

const props = {
  temporary: false,
  status: "",
  nearLimit: false,
  canCompact: true,
  compacting: false,
  onCompact: () => undefined,
  onCancel: () => undefined,
};

test("ordinary chats hide context controls even when a checkpoint exists", () => {
  const markup = renderToStaticMarkup(
    createElement(ContextCompactionControls, {
      ...props,
      status: "Conversation checkpoint active",
    })
  );
  assert.equal(markup, "");
});

test("near-limit saved chats show a compact action without exposing the estimate", () => {
  const markup = renderToStaticMarkup(
    createElement(ContextCompactionControls, { ...props, nearLimit: true })
  );
  assert.match(markup, /Context is getting close to its limit/);
  assert.match(markup, /Compact context/);
  assert.match(markup, /context-compaction-controls/);
  assert.doesNotMatch(markup, /80,000|100,000|context estimate|Context compacted/i);
  assert.doesNotMatch(markup, /rounded-full/);
});

test("active compaction shows inline compacting status and a cancel button", () => {
  const markup = renderToStaticMarkup(
    createElement(ContextCompactionControls, {
      ...props,
      nearLimit: true,
      status: "Compacting conversation…",
      compacting: true,
    })
  );
  assert.match(markup, /Compacting context…/);
  assert.match(markup, /Cancel/);
});

test("transient compaction errors return empty markup without nearLimit because failures render inline in ChatMessages", () => {
  const markup = renderToStaticMarkup(
    createElement(ContextCompactionControls, {
      ...props,
      status: "Compaction cancelled",
    })
  );
  assert.equal(markup, "");
});

test("temporary conversations do not render compaction controls", () => {
  const markup = renderToStaticMarkup(
    createElement(ContextCompactionControls, { ...props, temporary: true })
  );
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
  assert.equal(
    shouldAutoCompactContext({
      ...base,
      lastAttempt: { conversationId: "chat-1", messageCount: 12 },
    }),
    false
  );
  assert.equal(shouldAutoCompactContext(base), true);
  assert.equal(shouldAutoCompactContext({ ...base, messageCount: 13 }), true);
});
