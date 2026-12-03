import type { ReceiptRow, UploadedPhoto } from "@charan-interiors/contracts";

const DB_NAME = "sara-chapters-session-db";
const DB_VERSION = 1;
const STORE_NAME = "sessions";

export type PersistedChapterPhoto = Omit<UploadedPhoto, "objectUrl">;

export interface PersistedChapterSession {
  photos: PersistedChapterPhoto[];
  rows: ReceiptRow[];
  updatedAt: number;
}

export function getChapterSessionStorageKey(userId: string | null): string {
  return userId && userId.trim() ? userId.trim() : "guest";
}

export function rehydratePersistedPhotos(
  photos: readonly PersistedChapterPhoto[]
): UploadedPhoto[] {
  return photos.map((photo) => ({
    ...photo,
    objectUrl:
      typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(photo.file)
        : "",
  }));
}

function openSessionDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadChapterSession(
  userId: string | null
): Promise<PersistedChapterSession | null> {
  const db = await openSessionDb();
  if (!db) return null;
  const key = getChapterSessionStorageKey(userId);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(key);
      request.onsuccess = () => {
        const value = request.result as PersistedChapterSession | undefined;
        if (
          !value ||
          !Array.isArray(value.photos) ||
          !Array.isArray(value.rows) ||
          value.photos.some((p) => !(p.file instanceof Blob))
        ) {
          resolve(null);
          return;
        }
        resolve(value);
      };
      request.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function saveChapterSession(
  userId: string | null,
  session: PersistedChapterSession
): Promise<void> {
  const db = await openSessionDb();
  if (!db) return;
  const key = getChapterSessionStorageKey(userId);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(session, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function clearChapterSession(userId: string | null): Promise<void> {
  const db = await openSessionDb();
  if (!db) return;
  const key = getChapterSessionStorageKey(userId);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
