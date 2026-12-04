import assert from "node:assert/strict";
import test from "node:test";
import {
  activeChapterChatThread,
  addChapterChatThread,
  chapterChatThreadsForStorage,
  clearChapterChatThread,
  createChapterChatThreadCollection,
  deleteChapterChatThread,
  renameChapterChatThread,
  restoreChapterChatThreadCollection,
  selectChapterChatThread,
  updateChapterChatThreadMessages,
  type ChapterChatMessage,
} from "./chapterChatThreads";

const question: ChapterChatMessage = {
  id: "question-1",
  role: "user",
  content: "Explain gradient descent",
};

test("restores legacy chapter history as a named thread without losing messages", () => {
  const restored = restoreChapterChatThreadCollection([question], [], { now: 10 });

  assert.equal(restored.threads.length, 1);
  assert.equal(restored.activeThreadId, restored.threads[0]?.id);
  assert.equal(restored.threads[0]?.title, "Explain gradient descent");
  assert.deepEqual(restored.threads[0]?.messages, [question]);
});

test("uses the mounted panel history when a stored legacy slot is empty", () => {
  const restored = restoreChapterChatThreadCollection([], [question], { now: 10 });

  assert.deepEqual(restored.threads[0]?.messages, [question]);
  assert.equal(restored.threads[0]?.title, "Explain gradient descent");
});

test("thread actions preserve separate histories and keep one thread active", () => {
  const first = createChapterChatThreadCollection([question], { id: "first", now: 1 });
  const withSecond = addChapterChatThread(first, 2);
  const second = activeChapterChatThread(withSecond)!;
  const secondWithQuestion = updateChapterChatThreadMessages(
    withSecond,
    second.id,
    [{ ...question, id: "question-2", content: "Give an example" }],
    3
  );
  const renamed = renameChapterChatThread(secondWithQuestion, second.id, "Example discussion", 4);
  const selectedFirst = selectChapterChatThread(renamed, "first");

  assert.equal(activeChapterChatThread(selectedFirst)?.id, "first");
  assert.equal(
    selectedFirst.threads.find((thread) => thread.id === "first")?.messages[0]?.content,
    "Explain gradient descent"
  );
  assert.equal(
    selectedFirst.threads.find((thread) => thread.id === second.id)?.title,
    "Example discussion"
  );
  assert.equal(
    selectedFirst.threads.find((thread) => thread.id === second.id)?.messages[0]?.content,
    "Give an example"
  );

  const cleared = clearChapterChatThread(selectedFirst, "first", 5);
  assert.deepEqual(cleared.threads.find((thread) => thread.id === "first")?.messages, []);
  assert.equal(cleared.activeThreadId, "first");
});

test("a delayed response updates its originating thread without selecting it", () => {
  const first = createChapterChatThreadCollection([question], { id: "first", now: 1 });
  const withSecond = addChapterChatThread(first, 2);
  const requestThreadId = withSecond.activeThreadId;
  const selectedFirst = selectChapterChatThread(withSecond, "first");
  const updatedRequestThread = updateChapterChatThreadMessages(
    selectedFirst,
    requestThreadId,
    [{ ...question, id: "answer-2", role: "assistant", content: "The delayed answer." }],
    3
  );

  assert.equal(updatedRequestThread.activeThreadId, "first");
  assert.equal(
    updatedRequestThread.threads.find((thread) => thread.id === "first")?.messages[0]?.id,
    "question-1"
  );
  assert.equal(
    updatedRequestThread.threads.find((thread) => thread.id === requestThreadId)?.messages[0]
      ?.content,
    "The delayed answer."
  );
});

test("deleting a thread selects another and recreates an empty thread when deleting the last one", () => {
  const first = createChapterChatThreadCollection([question], { id: "first", now: 1 });
  const second = addChapterChatThread(first, 2);
  const deletedActive = deleteChapterChatThread(second, second.activeThreadId, 3);

  assert.equal(deletedActive.threads.length, 1);
  assert.equal(deletedActive.activeThreadId, "first");

  const deletedLast = deleteChapterChatThread(deletedActive, "first", 4);
  assert.equal(deletedLast.threads.length, 1);
  assert.notEqual(deletedLast.activeThreadId, "first");
  assert.deepEqual(deletedLast.threads[0]?.messages, []);
});

test("thread persistence removes attachment contents while retaining attachment labels", () => {
  const message: ChapterChatMessage = {
    ...question,
    attachments: [
      {
        id: "file-1",
        name: "notes.txt",
        size: 12,
        content: "private attachment contents",
      },
    ],
  };
  const collection = createChapterChatThreadCollection([message], { id: "thread-1" });
  const saved = chapterChatThreadsForStorage(collection);
  const savedMessage = saved.threads[0]?.messages[0];

  assert.equal(savedMessage?.attachments?.[0]?.name, "notes.txt");
  assert.equal("content" in (savedMessage?.attachments?.[0] ?? {}), false);
  assert.equal(savedMessage?.attachmentsUnavailable, true);
});

test("thread persistence keeps bounded cited excerpts without saving full attachment text", () => {
  const message: ChapterChatMessage = {
    id: "answer-1",
    role: "assistant",
    content: "The source supports this answer.",
    citations: [
      {
        id: "passage-1",
        pageNumber: 3,
        excerpt: "The cited passage is retained for later inspection.",
      },
    ],
  };
  const saved = chapterChatThreadsForStorage(
    createChapterChatThreadCollection([message], { id: "thread-1" })
  );

  assert.deepEqual(saved.threads[0]?.messages[0], message);
});

test("thread persistence keeps validated comparison findings linked to saved citations", () => {
  const message: ChapterChatMessage = {
    id: "comparison-1",
    role: "assistant",
    content: "The documents differ on the release date.",
    citations: [
      { id: "passage-1", pageNumber: 3, excerpt: "The release date is May 1." },
      { id: "attachment-1", sourceName: "plan.txt", excerpt: "The release date is May 7." },
    ],
    findings: [
      {
        kind: "disagreement",
        statement: "The documents list different release dates.",
        sourceIds: ["passage-1", "attachment-1"],
      },
    ],
  };
  const saved = chapterChatThreadsForStorage(
    createChapterChatThreadCollection([message], { id: "thread-1" })
  );

  assert.deepEqual(saved.threads[0]?.messages[0], message);
});

test("thread persistence settles an in-flight response for the next panel mount", () => {
  const streaming: ChapterChatMessage = {
    id: "answer-1",
    role: "assistant",
    content: "",
    isStreaming: true,
  };
  const collection = createChapterChatThreadCollection([question, streaming], { id: "thread-1" });
  const saved = chapterChatThreadsForStorage(collection);
  const savedMessage = saved.threads[0]?.messages[1];

  assert.equal(savedMessage?.content, "Response stopped. You can try again.");
  assert.equal(savedMessage?.isStreaming, false);
  assert.equal(savedMessage?.generationStatus, "stopped");
});
