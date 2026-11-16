import assert from "node:assert/strict";
import test, { afterEach, beforeEach } from "node:test";
import { ConversationRepository } from "./conversationRepository.js";
import { openChatDatabase, closeChatDatabase } from "../../../platform/database/chatDatabase.js";
import { resetDatabaseClientForTests } from "../../../platform/database/databaseClient.js";

beforeEach(() => {
  resetDatabaseClientForTests();
  openChatDatabase(":memory:");
});

afterEach(() => {
  closeChatDatabase();
  resetDatabaseClientForTests();
});

test("ConversationRepository: lifecycle, CRUD, message appending, and sequential rollback", async () => {
  const repo = new ConversationRepository();
  const userId = `test-user-${Date.now()}-${Math.random()}`;
  const otherUserId = `other-user-${Date.now()}-${Math.random()}`;

  // 1. Create conversations
  const conv1 = await repo.create(userId, "Chat Session 1", "gemini-3.8-flash");
  assert.ok(conv1.id);
  assert.equal(conv1.title, "Chat Session 1");
  assert.equal(conv1.model, "gemini-3.8-flash");
  assert.equal(conv1.isPinned, false);
  assert.equal(conv1.isArchived, false);
  assert.deepEqual(conv1.messages, []);

  const conv2 = await repo.create(userId, "Chat Session 2", "gemini-3.8-flash");
  assert.ok(conv2.id);

  // 2. User isolation: other user cannot see conversations
  const otherList = await repo.list(otherUserId);
  assert.equal(otherList.length, 0);

  const otherGet = await repo.get(otherUserId, conv1.id);
  assert.equal(otherGet, null);

  // 3. List conversations for owner
  const list = await repo.list(userId);
  assert.equal(list.length, 2);

  // 4. Append messages to conversation
  const msg1 = await repo.appendMessage(userId, conv1.id, {
    role: "user",
    content: "Explain dynamic programming.",
    status: "complete",
    metadata: { source: "web" },
  });
  assert.ok(msg1);
  assert.equal(msg1?.role, "user");
  assert.equal(msg1?.content, "Explain dynamic programming.");

  const msg2 = await repo.appendMessage(userId, conv1.id, {
    role: "assistant",
    content: "Dynamic programming is an optimization technique.",
    status: "complete",
    metadata: { tokens: 42 },
  });
  assert.ok(msg2);

  const msg3 = await repo.appendMessage(userId, conv1.id, {
    role: "user",
    content: "Can you provide an example with Fibonacci?",
    status: "complete",
    metadata: {},
  });
  assert.ok(msg3);

  // 5. Get conversation with all messages in sequence
  const fetched = await repo.get(userId, conv1.id);
  assert.ok(fetched);
  assert.equal(fetched?.messages.length, 3);
  assert.equal(fetched?.messages[0]?.id, msg1?.id);
  assert.equal(fetched?.messages[1]?.id, msg2?.id);
  assert.equal(fetched?.messages[2]?.id, msg3?.id);

  // 6. Update conversation properties (pin and title change)
  const updated = await repo.update(userId, conv1.id, {
    title: "Updated DP Tutorial",
    isPinned: true,
  });
  assert.equal(updated, true);

  const updatedConv = await repo.get(userId, conv1.id);
  assert.equal(updatedConv?.title, "Updated DP Tutorial");
  assert.equal(updatedConv?.isPinned, true);

  // Pinned conversation appears first in list
  const listAfterPin = await repo.list(userId);
  assert.equal(listAfterPin[0]?.id, conv1.id);

  // 7. deleteMessagesFrom: rollback from msg2 removes msg2 and msg3
  const deletedFrom = await repo.deleteMessagesFrom(userId, conv1.id, msg2!.id);
  assert.equal(deletedFrom, true);

  const afterDeleteMessages = await repo.get(userId, conv1.id);
  assert.equal(afterDeleteMessages?.messages.length, 1);
  assert.equal(afterDeleteMessages?.messages[0]?.id, msg1?.id);

  // 8. Delete entire conversation
  await repo.delete(userId, conv1.id);
  const afterDelete = await repo.get(userId, conv1.id);
  assert.equal(afterDelete, null);
});

test("ConversationRepository: edge cases and error handling", async () => {
  const repo = new ConversationRepository();
  const userId = "test-user-789";

  // Non-existent conversation operations
  const nonExistent = await repo.get(userId, "00000000-0000-0000-0000-000000000000");
  assert.equal(nonExistent, null);

  const updateNonExistent = await repo.update(userId, "00000000-0000-0000-0000-000000000000", {
    title: "Ghost",
  });
  assert.equal(updateNonExistent, false);

  const appendToNonExistent = await repo.appendMessage(
    userId,
    "00000000-0000-0000-0000-000000000000",
    {
      role: "user",
      content: "Hello?",
      status: "complete",
      metadata: {},
    }
  );
  assert.equal(appendToNonExistent, null);

  const deleteFromNonExistent = await repo.deleteMessagesFrom(
    userId,
    "00000000-0000-0000-0000-000000000000",
    "non-existent-msg"
  );
  assert.equal(deleteFromNonExistent, false);
});

test("ConversationRepository: appending a retried client message returns the original row", async () => {
  const repo = new ConversationRepository();
  const userId = "test-user-idempotent-append";
  const conversation = await repo.create(userId, "Retry-safe chat", "gemini-3.8-flash");
  const request = {
    id: `client-message-${crypto.randomUUID()}`,
    role: "user" as const,
    content: "Keep this message exactly once.",
    status: "complete" as const,
    metadata: {},
  };

  const first = await repo.appendMessage(userId, conversation.id, request);
  const retry = await repo.appendMessage(userId, conversation.id, request);
  const persisted = await repo.get(userId, conversation.id);

  assert.ok(first);
  assert.deepEqual(retry, first);
  assert.deepEqual(persisted?.messages, [first]);
  assert.equal(persisted?.messages[0]?.content, "Keep this message exactly once.");
});

test("ConversationRepository: message attachment references survive reload and are retained by cleanup", async () => {
  const repo = new ConversationRepository();
  const userId = `attachment-user-${crypto.randomUUID()}`;
  const conversation = await repo.create(userId, "Image history", "gemini-3.8-flash");
  const message = await repo.appendMessage(userId, conversation.id, {
    role: "user",
    content: "What is in this picture?",
    status: "complete",
    metadata: { attachments: [{ name: "photo.png", size: 120, type: "image/png" }] },
  });
  assert.ok(message);

  const updated = await repo.updateMessageAttachments(userId, conversation.id, message.id, [
    {
      id: "image-1",
      name: "photo.png",
      size: 120,
      type: "image/png",
      mimeType: "image/png",
      storagePath: `${userId}/image/00000000-0000-4000-8000-000000000001.png`,
    },
  ]);
  const reloaded = await repo.get(userId, conversation.id);
  const storedAttachments = reloaded?.messages[0]?.metadata["attachments"];

  assert.equal(updated, true);
  assert.deepEqual(storedAttachments, [
    {
      id: "image-1",
      name: "photo.png",
      size: 120,
      type: "image/png",
      mimeType: "image/png",
      storagePath: `${userId}/image/00000000-0000-4000-8000-000000000001.png`,
    },
  ]);
  assert.equal(
    (await repo.getReferencedUploadPaths()).has(
      `${userId}/image/00000000-0000-4000-8000-000000000001.png`
    ),
    true
  );
});
