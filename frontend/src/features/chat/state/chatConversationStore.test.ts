import assert from "node:assert/strict";
import test from "node:test";
import { ChatConversationStore } from "./chatConversationStore";

test("module-owned transcript updates notify subscribers without a view setter", () => {
  const store = new ChatConversationStore();
  store.setIdentity("user-a");
  let notifications = 0;
  store.subscribe(() => notifications++);

  store.setConversations((current) => [
    ...current,
    { id: "conversation-a", title: "A", messages: [] },
  ]);
  store.setTemporaryMessages([{ id: "draft-msg", role: "assistant", content: "partial" }]);

  assert.equal(notifications, 2);
  assert.equal(store.getSnapshot().conversations[0]?.id, "conversation-a");
  assert.equal(store.getSnapshot().temporaryMessages[0]?.content, "partial");
});

test("identity changes clear persisted and temporary transcripts", () => {
  const store = new ChatConversationStore();
  store.setIdentity("user-a");
  store.setConversations([{ id: "conversation-a", title: "A", messages: [] }]);
  store.setTemporaryMessages([{ id: "draft-msg", role: "assistant", content: "private" }]);
  store.setActiveConversationId("conversation-a");

  store.setIdentity("user-b");

  assert.deepEqual(store.getSnapshot(), {
    conversations: [],
    temporaryMessages: [],
    activeConversationId: "",
    isTemporaryChat: false,
    temporaryRunKey: store.getSnapshot().temporaryRunKey,
    ownerUserId: "user-b",
  });
});

test("functional transcript updates use the latest store snapshot", () => {
  const store = new ChatConversationStore();
  store.setIdentity("user-a");
  store.setTemporaryMessages((messages) => [
    ...messages,
    { id: "one", role: "user", content: "1" },
  ]);
  store.setTemporaryMessages((messages) => [
    ...messages,
    { id: "two", role: "user", content: "2" },
  ]);

  assert.deepEqual(
    store.getSnapshot().temporaryMessages.map((message) => message.id),
    ["one", "two"]
  );
});

test("background transcript changes remain available after subscribers unmount", () => {
  const store = new ChatConversationStore();
  store.setIdentity("user-a");
  const mountedSnapshot = store.getSnapshot();
  const unsubscribe = store.subscribe(() => {});
  unsubscribe();

  store.setTemporaryMessages([
    { id: "assistant-stream", role: "assistant", content: "completed answer" },
  ]);

  assert.equal(mountedSnapshot.temporaryMessages.length, 0);
  const remountedSnapshot = store.getSnapshot();
  assert.equal(remountedSnapshot.temporaryMessages[0]?.content, "completed answer");
});

test("temporary mode, run key, and selection survive a ChatWindow-style unmount", () => {
  const store = new ChatConversationStore();
  store.setIdentity("user-a");
  const runKey = store.getSnapshot().temporaryRunKey;
  store.setTemporaryChatEnabled(true);
  store.setTemporaryMessages([{ id: "temp-answer", role: "assistant", content: "partial" }]);
  store.setActiveConversationId("saved-chat");
  const unsubscribe = store.subscribe(() => {});
  unsubscribe();

  const remountedSnapshot = store.getSnapshot();
  assert.equal(remountedSnapshot.isTemporaryChat, true);
  assert.equal(remountedSnapshot.temporaryRunKey, runKey);
  assert.equal(remountedSnapshot.activeConversationId, "saved-chat");
  assert.equal(remountedSnapshot.temporaryMessages[0]?.content, "partial");
});

test("exposed state setters stay bound when aliased by a component", () => {
  const store = new ChatConversationStore();
  store.setIdentity("user-a");
  const setConversations = store.setConversations;
  const setTemporaryMessages = store.setTemporaryMessages;
  const setActiveConversationId = store.setActiveConversationId;

  setConversations([{ id: "conversation-a", title: "A", messages: [] }]);
  setTemporaryMessages([{ id: "message-a", role: "user", content: "hello" }]);
  setActiveConversationId("conversation-a");

  assert.equal(store.getSnapshot().conversations[0]?.id, "conversation-a");
  assert.equal(store.getSnapshot().temporaryMessages[0]?.id, "message-a");
  assert.equal(store.getSnapshot().activeConversationId, "conversation-a");
});
