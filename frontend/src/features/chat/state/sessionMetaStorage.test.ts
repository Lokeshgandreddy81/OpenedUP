import test from "node:test";
import assert from "node:assert/strict";
import {
  createEmptySessionMeta,
  loadPersistedSessionMeta,
  savePersistedSessionMeta,
} from "./sessionMetaStorage";

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test("loadPersistedSessionMeta returns empty defaults when storage is unavailable or corrupt", () => {
  assert.deepEqual(loadPersistedSessionMeta("user-1"), createEmptySessionMeta());

  const originalWindow = (globalThis as { window?: unknown }).window;
  const storage = createMemoryStorage();
  storage.setItem("sara.chat.sessionMeta.v1:user-1", "{bad-json");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage: storage },
  });
  try {
    assert.deepEqual(loadPersistedSessionMeta("user-1"), createEmptySessionMeta());
  } finally {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: originalWindow,
    });
  }
});

test("savePersistedSessionMeta and loadPersistedSessionMeta isolate accounts and roundtrip", () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const storage = createMemoryStorage();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage: storage },
  });
  try {
    const user1Meta = {
      forkLineageById: {
        "conv-child": { parentId: "conv-parent", parentTitle: "Parent session" },
      },
      sharedConversationIds: { "conv-parent": true },
      revertStackBySession: {
        "conv-parent": {
          undo: [{ messages: [], prompt: "hello", revertedMessageId: "msg-1" }],
          redo: [],
        },
      },
    };
    savePersistedSessionMeta("user-1", user1Meta);

    assert.deepEqual(loadPersistedSessionMeta("user-1"), user1Meta);
    assert.deepEqual(loadPersistedSessionMeta("user-2"), createEmptySessionMeta());
  } finally {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: originalWindow,
    });
  }
});
