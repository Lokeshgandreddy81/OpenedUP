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

test("conversation checkpoints are owner-scoped and only advance without changing transcript", async () => {
  const repo = new ConversationRepository();
  const owner = `checkpoint-owner-${Math.random()}`;
  const conversation = await repo.create(owner, "Checkpoint", "gemini-3.8-flash");
  await repo.appendMessage(owner, conversation.id, {
    role: "user", content: "Keep this transcript", status: "complete", metadata: {},
  });
  assert.equal(await repo.saveCheckpoint(owner, conversation.id, "Current goal: preserve context", 0), true);
  assert.equal(await repo.saveCheckpoint(owner, conversation.id, "Older checkpoint", -1), false);
  assert.equal(await repo.getCheckpoint("another-user", conversation.id), null);
  assert.equal((await repo.get(owner, conversation.id))?.messages[0]?.content, "Keep this transcript");
  assert.deepEqual(await repo.getCheckpoint(owner, conversation.id), {
    summary: "Current goal: preserve context",
    coveredThroughSequence: 0,
    createdAt: (await repo.getCheckpoint(owner, conversation.id))?.createdAt,
  });
});

test("deleteMessagesFrom invalidates a checkpoint that covers deleted turns", async () => {
  const repo = new ConversationRepository();
  const owner = `checkpoint-delete-${Math.random()}`;
  const conversation = await repo.create(owner, "Checkpoint rewind", "gemini-3.8-flash");
  const messages = [];
  for (let index = 0; index < 4; index += 1) {
    messages.push(await repo.appendMessage(owner, conversation.id, {
      role: index % 2 ? "assistant" as const : "user" as const,
      content: `turn-${index}`,
      status: "complete",
      metadata: {},
    }));
  }
  await repo.saveCheckpoint(owner, conversation.id, "summarized through turn 2", 2);
  assert.equal(await repo.deleteMessagesFrom(owner, conversation.id, messages[2]!.id), true);
  assert.equal(await repo.getCheckpoint(owner, conversation.id), null);
});

test("ConversationRepository: project skill inheritance runs inside conversation creation transaction", async () => {
  let inheritedInput:
    | {
        conversationId: string;
        projectId: string;
        userId: string;
        orgId?: string | null | undefined;
      }
    | undefined;
  const repo = new ConversationRepository(undefined, {
    async inheritProjectSkills(transaction, input) {
      const inserted = await transaction.get<{ id: string }>(
        "SELECT id FROM conversations WHERE id = ? AND user_id = ?",
        [input.conversationId, input.userId]
      );
      assert.ok(inserted, "conversation row is visible before project skills are inherited");
      inheritedInput = input;
    },
  });

  const conversation = await repo.create(
    "project-owner",
    "Project chat",
    "model-a",
    "project-a",
    "org-a"
  );

  assert.deepEqual(inheritedInput, {
    conversationId: conversation.id,
    projectId: "project-a",
    userId: "project-owner",
    orgId: "org-a",
  });
  assert.ok(await repo.get("project-owner", conversation.id));
});

test("ConversationRepository: rolls back creation when project skill inheritance fails", async () => {
  const userId = "project-owner-rollback";
  const repo = new ConversationRepository(undefined, {
    async inheritProjectSkills(transaction, input) {
      const inserted = await transaction.get<{ id: string }>(
        "SELECT id FROM conversations WHERE id = ? AND user_id = ?",
        [input.conversationId, input.userId]
      );
      assert.ok(inserted, "conversation insert and skill inheritance share the transaction");
      throw new Error("skill inheritance failed");
    },
  });

  await assert.rejects(
    repo.create(userId, "Project chat", "model-a", "project-a"),
    /skill inheritance failed/
  );
  assert.deepEqual(await new ConversationRepository().list(userId), []);
});

test("ConversationRepository: refuses project creation when the skill contract is not wired", async () => {
  const userId = "project-owner-unwired";
  const repo = new ConversationRepository();

  await assert.rejects(
    repo.create(userId, "Project chat", "model-a", "project-a"),
    /Project skill inheritance is not configured/
  );
  assert.deepEqual(await repo.list(userId), []);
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

test("ConversationRepository: same-user concurrent message appends stay conversation-scoped", async () => {
  const repo = new ConversationRepository();
  const userId = "test-user-concurrent-conversations";
  const [conversationA, conversationB] = await Promise.all([
    repo.create(userId, "Chat A", "gemini-3.8-flash"),
    repo.create(userId, "Chat B", "gemini-3.8-flash"),
  ]);
  const messagesA = ["A: first", "A: second", "A: third"];
  const messagesB = ["B: first", "B: second", "B: third"];

  await Promise.all(
    [
      { conversationId: conversationA.id, contents: messagesA },
      { conversationId: conversationB.id, contents: messagesB },
    ].map(async ({ conversationId, contents }) => {
      for (const content of contents) {
        const saved = await repo.appendMessage(userId, conversationId, {
          role: "user",
          content,
          status: "complete",
          metadata: {},
        });
        assert.ok(saved);
      }
    })
  );

  const [savedA, savedB] = await Promise.all([
    repo.get(userId, conversationA.id),
    repo.get(userId, conversationB.id),
  ]);
  assert.deepEqual(savedA?.messages.map((message) => message.content), messagesA);
  assert.deepEqual(savedB?.messages.map((message) => message.content), messagesB);
  assert.ok(savedA?.messages.every((message) => message.role === "user"));
  assert.ok(savedB?.messages.every((message) => message.role === "user"));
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
