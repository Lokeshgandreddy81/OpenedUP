import type { ChatMessage } from "../components/chatTypes";

export interface ForkLineageEntry {
  parentId: string;
  parentTitle: string;
}

export interface RevertSnapshot {
  messages: ChatMessage[];
  prompt: string;
  revertedMessageId?: string;
}

export interface SessionRevertStack {
  undo: RevertSnapshot[];
  redo: RevertSnapshot[];
}

export interface PersistedSessionMeta {
  forkLineageById: Record<string, ForkLineageEntry>;
  sharedConversationIds: Record<string, boolean>;
  revertStackBySession: Record<string, SessionRevertStack>;
}

const STORAGE_PREFIX = "sara.chat.sessionMeta.v1";

function getStorageKey(userId?: string | null): string {
  return `${STORAGE_PREFIX}:${userId?.trim() || "guest"}`;
}

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export function createEmptySessionMeta(): PersistedSessionMeta {
  return {
    forkLineageById: {},
    sharedConversationIds: {},
    revertStackBySession: {},
  };
}

export function loadPersistedSessionMeta(userId?: string | null): PersistedSessionMeta {
  const storage = getSafeLocalStorage();
  if (!storage) return createEmptySessionMeta();
  try {
    const raw = storage.getItem(getStorageKey(userId));
    if (!raw) return createEmptySessionMeta();
    const parsed = JSON.parse(raw) as Partial<PersistedSessionMeta>;
    return {
      forkLineageById:
        parsed && typeof parsed.forkLineageById === "object" && parsed.forkLineageById !== null
          ? parsed.forkLineageById
          : {},
      sharedConversationIds:
        parsed &&
        typeof parsed.sharedConversationIds === "object" &&
        parsed.sharedConversationIds !== null
          ? parsed.sharedConversationIds
          : {},
      revertStackBySession:
        parsed &&
        typeof parsed.revertStackBySession === "object" &&
        parsed.revertStackBySession !== null
          ? parsed.revertStackBySession
          : {},
    };
  } catch {
    return createEmptySessionMeta();
  }
}

export function savePersistedSessionMeta(
  userId: string | null | undefined,
  meta: PersistedSessionMeta
): void {
  const storage = getSafeLocalStorage();
  if (!storage) return;
  try {
    storage.setItem(getStorageKey(userId), JSON.stringify(meta));
  } catch {
    /* ignore storage quota or private-mode errors */
  }
}
