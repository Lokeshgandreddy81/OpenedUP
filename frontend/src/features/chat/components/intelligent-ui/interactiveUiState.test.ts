import test from "node:test";
import assert from "node:assert/strict";
import {
  createInteractiveUiStateKey,
  readInteractiveUiState,
  writeInteractiveUiState,
} from "./interactiveUiState";

function createMemoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => values.delete(key),
    setItem: (key, value) => values.set(key, value),
  };
}

test("interactive state is stored under a user, conversation, message, and block scoped key", () => {
  const storage = createMemoryStorage();
  const scope = {
    userId: "user-a",
    conversationId: "conversation-a",
    messageId: "message-a",
    blockId: "plan-0",
  };
  const key = createInteractiveUiStateKey(scope);

  writeInteractiveUiState(key, { completedSteps: [1] }, storage);

  assert.deepEqual(readInteractiveUiState(key, storage), { completedSteps: [1] });
  assert.notEqual(
    key,
    createInteractiveUiStateKey({ ...scope, userId: "user-b" })
  );
  assert.notEqual(
    key,
    createInteractiveUiStateKey({ ...scope, conversationId: "conversation-b" })
  );
  assert.notEqual(
    key,
    createInteractiveUiStateKey({ ...scope, messageId: "message-b" })
  );
});

test("invalid or unavailable browser storage safely returns no saved state", () => {
  const key = createInteractiveUiStateKey({
    userId: "user-a",
    conversationId: "conversation-a",
    messageId: "message-a",
    blockId: "calculator-0",
  });
  assert.ok(key);
  const malformedStorage = createMemoryStorage();
  malformedStorage.setItem(key, "not-json");
  const unavailableStorage: Storage = {
    ...createMemoryStorage(),
    getItem: () => {
      throw new Error("storage disabled");
    },
  };

  assert.equal(readInteractiveUiState(key, malformedStorage), undefined);
  assert.equal(readInteractiveUiState(key, unavailableStorage), undefined);
  assert.doesNotThrow(() => writeInteractiveUiState(key, { values: { amount: "25" } }, unavailableStorage));
});
