export type ChatRunUiAction =
  | { sequence: number; ownerUserId: string | null; type: "restore_composer"; prompt: string }
  | { sequence: number; ownerUserId: string | null; type: "dismiss_diagram" }
  | { sequence: number; ownerUserId: string | null; type: "clear_retry_error" };

export type ChatRunUiActionInput =
  | { type: "restore_composer"; prompt: string }
  | { type: "dismiss_diagram" }
  | { type: "clear_retry_error" };

class ChatRunUiStore {
  private sequence = 0;
  private snapshot: ChatRunUiAction | null = null;
  private ownerUserId: string | null = null;
  private readonly listeners = new Set<() => void>();

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): ChatRunUiAction | null => this.snapshot;

  setIdentity(ownerUserId: string | null): void {
    this.ownerUserId = ownerUserId;
    this.reset();
  }

  reset(): void {
    if (this.snapshot === null) return;
    this.snapshot = null;
    for (const listener of this.listeners) listener();
  }

  dispatch(action: ChatRunUiActionInput): void {
    this.snapshot = {
      ...action,
      sequence: ++this.sequence,
      ownerUserId: this.ownerUserId,
    } as ChatRunUiAction;
    for (const listener of this.listeners) listener();
  }
}

export const chatRunUiStore = new ChatRunUiStore();
