import assert from "node:assert/strict";
import test from "node:test";
import type { ChatMessage } from "./chatTypes";
import { fromAssistantUiMessage, toAssistantUiMessage } from "./assistantUiMessageAdapter";

test("round-trips Sara message identity, timestamp, and visual markdown as text", () => {
  const saraMessage: ChatMessage = {
    id: "assistant-7",
    role: "assistant",
    timestamp: "2026-11-26T00:00:00.000Z",
    content: 'Intro\n\n```sara-ui:composite\n{"type":"composite"}\n```\n\nClose.',
  };

  const externalMessage = toAssistantUiMessage(saraMessage);
  assert.deepEqual(externalMessage, {
    id: "assistant-7",
    role: "assistant",
    createdAt: new Date("2026-11-26T00:00:00.000Z"),
    content: [{ type: "text", text: saraMessage.content }],
  });
  assert.deepEqual(fromAssistantUiMessage(externalMessage), saraMessage);
});

test("imports adjacent assistant-ui text parts without changing their content", () => {
  assert.deepEqual(
    fromAssistantUiMessage({
      id: "user-1",
      role: "user",
      content: [
        { type: "text", text: "Compare " },
        { type: "text", text: "Earth and Mars." },
      ],
    }),
    { id: "user-1", role: "user", content: "Compare Earth and Mars." }
  );
});

test("rejects unsupported roles, tool or image parts, attachments, and invalid timestamps", () => {
  assert.equal(fromAssistantUiMessage({ id: "system-1", role: "system", content: "hidden" }), null);
  assert.equal(
    fromAssistantUiMessage({
      id: "assistant-1",
      role: "assistant",
      content: [{ type: "tool-call", toolName: "execute" }],
    }),
    null
  );
  assert.equal(
    fromAssistantUiMessage({
      id: "user-1",
      role: "user",
      content: "See image",
      attachments: [{ type: "image", name: "photo.png" }],
    }),
    null
  );
  assert.equal(
    toAssistantUiMessage({
      id: "user-2",
      role: "user",
      content: "Attached file",
      attachments: [{ name: "private.pdf", size: 10, storagePath: "private/file" }],
    }),
    null
  );
  assert.equal(
    fromAssistantUiMessage({
      id: "assistant-2",
      role: "assistant",
      content: "Answer",
      createdAt: new Date(Number.NaN),
    }),
    null
  );
});
