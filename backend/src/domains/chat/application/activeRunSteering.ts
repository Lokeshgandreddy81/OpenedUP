const MAX_RUN_ID_LENGTH = 128;
const MAX_PENDING_STEERING_NOTES = 10;
const MAX_STEERING_NOTE_CHARS = 2_000;

interface ActiveRunEntry {
  runId: string;
  ownerId: string;
  steerToken?: string | undefined;
  canSteerMidTurn: boolean;
  pendingNotes: string[];
}

export interface RegisteredActiveChatRun {
  consumeSteeringNotes: () => string[];
  markFinalStreaming: () => void;
  setSteerable: (steerable: boolean) => void;
  unregister: () => void;
}

export type InjectSteeringResult =
  | "injected"
  | "already_streaming_final"
  | "not_found"
  | "unauthorized";

const activeRuns = new Map<string, ActiveRunEntry>();

export function normalizeActiveRunId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed.length < 8 || trimmed.length > MAX_RUN_ID_LENGTH) return null;
  return /^[A-Za-z0-9_-]+$/.test(trimmed) ? trimmed : null;
}

export function sanitizeSteeringNote(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ")
    .replace(/\r\n/g, "\n")
    .trim()
    .slice(0, MAX_STEERING_NOTE_CHARS);
  return cleaned.length > 0 ? cleaned : null;
}

/** Registers an in-flight streaming chat run so mid-turn steering notes can be injected at step boundaries. */
export function registerActiveChatRun(params: {
  runId: string;
  ownerId: string;
  steerToken?: string | undefined;
}): RegisteredActiveChatRun {
  const entry: ActiveRunEntry = {
    runId: params.runId,
    ownerId: params.ownerId,
    ...(params.steerToken ? { steerToken: params.steerToken } : {}),
    canSteerMidTurn: true,
    pendingNotes: [],
  };
  activeRuns.set(params.runId, entry);

  return {
    consumeSteeringNotes() {
      if (activeRuns.get(params.runId) !== entry || entry.pendingNotes.length === 0) {
        return [];
      }
      const notes = [...entry.pendingNotes];
      entry.pendingNotes.length = 0;
      return notes;
    },
    markFinalStreaming() {
      if (activeRuns.get(params.runId) === entry) {
        entry.canSteerMidTurn = false;
      }
    },
    setSteerable(steerable: boolean) {
      if (activeRuns.get(params.runId) === entry) {
        entry.canSteerMidTurn = steerable;
      }
    },
    unregister() {
      if (activeRuns.get(params.runId) === entry) {
        activeRuns.delete(params.runId);
      }
    },
  };
}

/** Queues a user steering correction onto an active steerable run after verifying ownership. */
export function injectActiveRunSteering(params: {
  runId: string;
  ownerId: string;
  steerToken?: string | undefined;
  note: string;
}): InjectSteeringResult {
  const entry = activeRuns.get(params.runId);
  if (!entry) return "not_found";
  if (entry.ownerId !== params.ownerId) return "unauthorized";
  if (entry.steerToken && entry.steerToken !== params.steerToken) {
    return "unauthorized";
  }
  const cleanNote = sanitizeSteeringNote(params.note);
  if (!cleanNote) return "not_found";
  if (!entry.canSteerMidTurn) return "already_streaming_final";
  if (entry.pendingNotes.length >= MAX_PENDING_STEERING_NOTES) {
    entry.pendingNotes.shift();
  }
  entry.pendingNotes.push(cleanNote);
  return "injected";
}
