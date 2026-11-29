import type { LiveChatProgress } from "../components/thinkingProgress";
import type { ChatClarificationRequest } from "@charan-interiors/contracts";

export type ChatRunStatus = "streaming" | "completed" | "stopped" | "error";

export interface ActiveConversationRun {
  runKey: string;
  conversationId: string | null;
  ownerUserId: string | null;
  abortController: AbortController;
  status: ChatRunStatus;
  streamSettled: boolean;
  streamingContent: string;
  thinkingProgress: LiveChatProgress | null;
  clarificationRequest: ChatClarificationRequest | null;
  visualRepairStatus: string | null;
  imageUploadProgress: { messageId: string; total: number; completed: number } | null;
  saveMessageWarning: string | null;
  isResponding: boolean;
  elapsedSeconds: number;
  error: string | null;
  startedAt: number;
  hasUnreadCompletion: boolean;
}

export type StartChatRunResult =
  | { ok: true; run: ActiveConversationRun }
  | { ok: false; reason: "capacity" | "already_active" | "identity_mismatch" };

export const MAX_CONCURRENT_CLIENT_STREAMS = 3;

export class ChatRunStore {
  private readonly runs = new Map<string, ActiveConversationRun>();
  private readonly aliases = new Map<string, string>();
  private readonly listeners = new Set<() => void>();
  private snapshot: readonly ActiveConversationRun[] = [];
  private identity: string | null | undefined;
  private identityController = new AbortController();

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): readonly ActiveConversationRun[] => this.snapshot;

  getRun(runKey: string): ActiveConversationRun | undefined {
    return this.runs.get(this.resolveKey(runKey));
  }

  getIdentitySignal(ownerUserId: string | null): AbortSignal | undefined {
    if (this.identity !== undefined && this.identity !== ownerUserId) return AbortSignal.abort();
    return this.identityController.signal;
  }

  setIdentity(userId: string | null): void {
    if (this.identity === userId) return;
    this.identityController.abort();
    this.identityController = new AbortController();
    for (const run of this.runs.values()) run.abortController.abort();
    this.runs.clear();
    this.aliases.clear();
    this.identity = userId;
    this.publish();
  }

  startRun(input: {
    runKey: string;
    conversationId?: string | null;
    ownerUserId: string | null;
    abortController?: AbortController;
    startedAt?: number;
  }): StartChatRunResult {
    if (this.identity !== undefined && this.identity !== input.ownerUserId) {
      return { ok: false, reason: "identity_mismatch" };
    }
    const resolvedRunKey = this.resolveKey(input.runKey);
    const existingRun = this.runs.get(resolvedRunKey);
    if (existingRun && !existingRun.streamSettled) {
      return { ok: false, reason: "already_active" };
    }
    if (this.activeCount() >= MAX_CONCURRENT_CLIENT_STREAMS) {
      return { ok: false, reason: "capacity" };
    }
    const run: ActiveConversationRun = {
      runKey: resolvedRunKey,
      conversationId: input.conversationId ?? null,
      ownerUserId: input.ownerUserId,
      abortController: input.abortController ?? new AbortController(),
      status: "streaming",
      streamSettled: false,
      streamingContent: "",
      thinkingProgress: null,
      clarificationRequest: null,
      visualRepairStatus: null,
      imageUploadProgress: null,
      saveMessageWarning: null,
      isResponding: false,
      elapsedSeconds: 0,
      error: null,
      startedAt: input.startedAt ?? Date.now(),
      hasUnreadCompletion: false,
    };
    this.runs.set(resolvedRunKey, run);
    this.publish();
    return { ok: true, run };
  }

  updateRun(
    runKey: string,
    update: (run: ActiveConversationRun) => ActiveConversationRun
  ): boolean {
    const resolvedRunKey = this.resolveKey(runKey);
    const current = this.runs.get(resolvedRunKey);
    if (!current || current.status !== "streaming") return false;
    const updated = update(current);
    if (updated.runKey !== current.runKey || updated.ownerUserId !== current.ownerUserId) return false;
    this.runs.set(resolvedRunKey, updated);
    this.publish();
    return true;
  }

  appendContent(runKey: string, delta: string): boolean {
    if (!delta) return false;
    return this.updateRun(runKey, (run) => ({
      ...run,
      streamingContent: run.streamingContent + delta,
    }));
  }

  updateElapsed(runKey: string, now = Date.now()): boolean {
    return this.updateRun(runKey, (run) => ({
      ...run,
      elapsedSeconds: Math.max(0, (now - run.startedAt) / 1000),
    }));
  }

  promoteDraft(draftKey: string, conversationId: string): boolean {
    const currentKey = this.resolveKey(draftKey);
    const run = this.runs.get(currentKey);
    const targetKey = this.resolveKey(conversationId);
    if (!run || !conversationId || this.runs.has(targetKey)) return false;
    this.runs.delete(currentKey);
    this.runs.set(targetKey, { ...run, runKey: targetKey, conversationId: targetKey });
    this.aliases.set(currentKey, targetKey);
    this.aliases.set(draftKey, targetKey);
    this.publish();
    return true;
  }

  completeRun(runKey: string, viewedRunKey: string): boolean {
    return this.finishRun(runKey, "completed", viewedRunKey);
  }

  failRun(runKey: string, error: string): boolean {
    const resolvedRunKey = this.resolveKey(runKey);
    const run = this.runs.get(resolvedRunKey);
    if (!run || run.status !== "streaming") return false;
    this.runs.set(resolvedRunKey, {
      ...run,
      status: "error",
      streamSettled: true,
      error,
      hasUnreadCompletion: false,
    });
    this.publish();
    return true;
  }

  stopRun(runKey: string): boolean {
    const resolvedRunKey = this.resolveKey(runKey);
    const run = this.runs.get(resolvedRunKey);
    if (!run || run.status !== "streaming") return false;
    run.abortController.abort();
    this.runs.set(resolvedRunKey, { ...run, status: "stopped" });
    this.publish();
    return true;
  }

  settleRun(runKey: string): boolean {
    const resolvedRunKey = this.resolveKey(runKey);
    const run = this.runs.get(resolvedRunKey);
    if (!run || run.streamSettled) return false;
    this.runs.set(resolvedRunKey, { ...run, streamSettled: true });
    this.publish();
    return true;
  }

  clearUploadProgress(runKey: string): boolean {
    const resolvedRunKey = this.resolveKey(runKey);
    const run = this.runs.get(resolvedRunKey);
    if (!run || run.imageUploadProgress === null) return false;
    this.runs.set(resolvedRunKey, { ...run, imageUploadProgress: null });
    this.publish();
    return true;
  }

  clearUnread(runKey: string): boolean {
    const resolvedRunKey = this.resolveKey(runKey);
    const run = this.runs.get(resolvedRunKey);
    if (!run?.hasUnreadCompletion) return false;
    this.runs.set(resolvedRunKey, { ...run, hasUnreadCompletion: false });
    this.publish();
    return true;
  }

  private finishRun(
    runKey: string,
    status: "completed" | "error",
    viewedRunKey: string | null
  ): boolean {
    const resolvedRunKey = this.resolveKey(runKey);
    const run = this.runs.get(resolvedRunKey);
    if (!run || run.status !== "streaming") return false;
    this.runs.set(resolvedRunKey, {
      ...run,
      status,
      streamSettled: true,
      hasUnreadCompletion:
        status === "completed" &&
        this.resolveKey(runKey) !== (viewedRunKey === null ? null : this.resolveKey(viewedRunKey)),
    });
    this.publish();
    return true;
  }

  private activeCount(): number {
    return [...this.runs.values()].filter((run) => !run.streamSettled).length;
  }

  private resolveKey(runKey: string): string {
    let resolved = runKey;
    const visited = new Set<string>();
    while (this.aliases.has(resolved) && !visited.has(resolved)) {
      visited.add(resolved);
      resolved = this.aliases.get(resolved)!;
    }
    return resolved;
  }

  private publish(): void {
    this.snapshot = [...this.runs.values()];
    for (const listener of this.listeners) listener();
  }
}

export const chatRunStore = new ChatRunStore();
