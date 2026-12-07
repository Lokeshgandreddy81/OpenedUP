import assert from "node:assert/strict";
import test from "node:test";
import { hydrateEditedMessageAttachments } from "./chatAttachmentsHydration";
import { chatImageAttachments } from "../../../app/files/chatAttachments";

test("hydrateEditedMessageAttachments fetches persisted image bytes before delete and strips stale storagePath", async () => {
  const pngBytes = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const calls: string[] = [];

  const result = await hydrateEditedMessageAttachments({
    conversationId: "conv-123",
    messageId: "msg-456",
    userId: "user-1",
    attachments: [
      {
        id: "att-1",
        name: "diagram.png",
        size: pngBytes.byteLength,
        mimeType: "image/png",
        storagePath: "uploads/user-1/conv-123/diagram.png",
        previewUrl: "/api/conversations/conv-123/messages/msg-456/attachments/0",
      },
      {
        id: "att-2",
        name: "notes.md",
        size: 12,
        type: "text/markdown",
        content: "# Notes\n",
      },
    ],
    fetcher: async (url) => {
      calls.push(url);
      return new Response(pngBytes, {
        status: 200,
        headers: { "content-type": "image/png" },
      });
    },
  });

  assert.deepEqual(calls, ["/api/conversations/conv-123/messages/msg-456/attachments/0"]);
  assert.ok(result);
  assert.equal(result.length, 2);
  assert.equal("storagePath" in result[0], false);
  const expectedBase64 = Buffer.from(pngBytes).toString("base64");
  assert.equal(result[0].base64Data, expectedBase64);
  assert.equal(result[0].previewUrl, `data:image/png;base64,${expectedBase64}`);
  assert.equal(chatImageAttachments(result).length, 1);
  assert.equal(chatImageAttachments(result)[0].base64Data, expectedBase64);
  assert.equal(result[1].content, "# Notes\n");
});

test("hydrateEditedMessageAttachments recovers base64 from data URLs without fetching and degrades cleanly on HTTP failure", async () => {
  let fetched = false;
  const result = await hydrateEditedMessageAttachments({
    conversationId: "conv-123",
    messageId: "msg-789",
    userId: "user-1",
    attachments: [
      {
        id: "att-data",
        name: "inline.webp",
        size: 4,
        previewUrl: "data:image/webp;base64,UklGRg==",
        storagePath: "stale/path",
      },
      {
        id: "att-missing",
        name: "missing.jpg",
        size: 4,
        mimeType: "image/jpeg",
        storagePath: "stale/missing",
      },
    ],
    fetcher: async () => {
      fetched = true;
      return new Response(null, { status: 404 });
    },
  });

  assert.equal(fetched, true);
  assert.ok(result);
  assert.equal(result[0].base64Data, "UklGRg==");
  assert.equal(result[0].mimeType, "image/webp");
  assert.equal("storagePath" in result[0], false);
  assert.equal("storagePath" in result[1], false);
  assert.equal(result[1].base64Data, undefined);
});
