import assert from "node:assert/strict";
import test from "node:test";
import {
  clearChapterSession,
  getChapterSessionStorageKey,
  loadChapterSession,
  rehydratePersistedPhotos,
  saveChapterSession,
} from "./chapterSessionStorage";

test("getChapterSessionStorageKey scopes sessions by user id or guest", () => {
  assert.equal(getChapterSessionStorageKey(null), "guest");
  assert.equal(getChapterSessionStorageKey("   "), "guest");
  assert.equal(getChapterSessionStorageKey("user-123"), "user-123");
});

test("rehydratePersistedPhotos restores objectUrl from File/Blob safely", () => {
  const originalCreateObjectUrl = URL.createObjectURL;
  let counter = 0;
  URL.createObjectURL = () => `blob:restored-${++counter}`;
  try {
    const file = new File(["%PDF-1.4"], "notes.pdf", { type: "application/pdf" });
    const restored = rehydratePersistedPhotos([
      {
        id: "doc-1",
        globalIndex: 1,
        docIndex: 1,
        file,
        name: "notes.pdf",
        displayName: "notes",
        status: "done",
        receiptsCount: 3,
      },
    ]);
    assert.equal(restored.length, 1);
    assert.equal(restored[0]?.objectUrl, "blob:restored-1");
    assert.equal(restored[0]?.file, file);
  } finally {
    URL.createObjectURL = originalCreateObjectUrl;
  }
});

test("IndexedDB session helpers fail gracefully when indexedDB is unavailable", async () => {
  const loaded = await loadChapterSession("user-1");
  assert.equal(loaded, null);
  await assert.doesNotReject(() =>
    saveChapterSession("user-1", { photos: [], rows: [], updatedAt: Date.now() })
  );
  await assert.doesNotReject(() => clearChapterSession("user-1"));
});
