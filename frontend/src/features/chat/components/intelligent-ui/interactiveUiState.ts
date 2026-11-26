export interface InteractiveUiMessageScope {
  userId: string;
  conversationId: string;
  messageId: string;
}

export interface InteractiveUiStateScope extends InteractiveUiMessageScope {
  blockId: string;
}

type InteractiveUiStorage = Pick<Storage, "getItem" | "setItem">;

export function createInteractiveUiStateKey(scope: InteractiveUiStateScope): string | undefined {
  const parts = [scope.userId, scope.conversationId, scope.messageId, scope.blockId];
  if (parts.some((part) => !part.trim())) return undefined;
  return `sara:interactive-ui:v1:${parts.map((part) => encodeURIComponent(part)).join(":")}`;
}

export function readInteractiveUiState(
  key: string | undefined,
  storage?: InteractiveUiStorage
): unknown {
  if (!key) return undefined;
  try {
    const value = getStorage(storage)?.getItem(key);
    return value == null ? undefined : JSON.parse(value);
  } catch {
    return undefined;
  }
}

export function writeInteractiveUiState(
  key: string | undefined,
  state: unknown,
  storage?: InteractiveUiStorage
): void {
  if (!key) return;
  try {
    const value = JSON.stringify(state);
    if (value !== undefined) getStorage(storage)?.setItem(key, value);
  } catch {
    // Storage can be disabled or full; the live control remains usable in memory.
  }
}

function getStorage(storage?: InteractiveUiStorage): InteractiveUiStorage | undefined {
  if (storage) return storage;
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
