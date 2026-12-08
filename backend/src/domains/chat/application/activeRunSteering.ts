import { createHash, timingSafeEqual } from "node:crypto";

const MAX_PENDING_STEERING_NOTES = 10;
const MAX_STEERING_NOTE_CHARS = 2_000;
const CANCEL_TOMBSTONE_TTL_MS = 120_000;
const MAX_CANCEL_TOMBSTONES = 500;

interface ActiveRunEntry {
  runId: string;
  ownerId: string;
  steerToken?: string | undefined;
  canSteerMidTurn: boolean;
  pendingNotes: string[];
  onCancel?: (() => void) | undefined;
}

interface CancelTombstone {
  ownerId: string;
  steerToken?: string | undefined;
  expiresAt: number;
}

export interface RegisteredActiveChatRun {
  consumeSteeringNotes: () => string[];
  markFinalStreaming: () => void;
  setSteerable: (steerable: boolean) => void;
  unregister: () => void;
}

export type InjectSteeringResult =
  "injected" | "already_streaming_final" | "not_found" | "unauthorized";

const activeRuns = new Map<string, ActiveRunEntry>();
const cancelledTombstones = new Map<string, CancelTombstone>();

function pruneCancelTombstones(now = Date.now()): void {
  for (const [id, entry] of cancelledTombstones) {
    if (entry.expiresAt <= now) {
      cancelledTombstones.delete(id);
    }
  }
  while (cancelledTombstones.size > MAX_CANCEL_TOMBSTONES) {
    const oldest = cancelledTombstones.keys().next().value;
    if (!oldest) break;
    cancelledTombstones.delete(oldest);
  }
}

export const SAFE_RUN_ID_RE = /^[A-Za-z0-9_-]{8,128}$/;

/** Constant-time secret/digest comparison via fixed-length SHA-256 digests. */
export function safeSecretEquals(expected: string, actual: string | undefined): boolean {
  if (!actual) return false;
  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  const actualDigest = createHash("sha256").update(actual, "utf8").digest();
  return timingSafeEqual(expectedDigest, actualDigest);
}

export function normalizeActiveRunId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return SAFE_RUN_ID_RE.test(trimmed) ? trimmed : null;
}

export function sanitizeSteeringNote(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/(?:(?![\t\n\r])\p{Cc})/gu, " ")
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
  onCancel?: (() => void) | undefined;
}): RegisteredActiveChatRun {
  const entry: ActiveRunEntry = {
    runId: params.runId,
    ownerId: params.ownerId,
    ...(params.steerToken ? { steerToken: params.steerToken } : {}),
    ...(params.onCancel ? { onCancel: params.onCancel } : {}),
    canSteerMidTurn: true,
    pendingNotes: [],
  };
  activeRuns.set(params.runId, entry);

  const tombstone = cancelledTombstones.get(params.runId);
  if (
    tombstone &&
    tombstone.expiresAt > Date.now() &&
    tombstone.ownerId === params.ownerId &&
    (!tombstone.steerToken ||
      !params.steerToken ||
      safeSecretEquals(params.steerToken, tombstone.steerToken))
  ) {
    cancelledTombstones.delete(params.runId);
    entry.onCancel?.();
  }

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
  if (entry.steerToken && !safeSecretEquals(entry.steerToken, params.steerToken)) {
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

export type CancelActiveRunResult = "cancelled" | "not_found" | "unauthorized";

/** Explicitly cancels an active background chat run after verifying ownership and token. */
export function cancelActiveChatRun(params: {
  runId: string;
  ownerId: string;
  steerToken?: string | undefined;
}): CancelActiveRunResult {
  pruneCancelTombstones();
  const entry = activeRuns.get(params.runId);
  if (!entry) {
    if (params.steerToken) {
      cancelledTombstones.set(params.runId, {
        ownerId: params.ownerId,
        steerToken: params.steerToken,
        expiresAt: Date.now() + CANCEL_TOMBSTONE_TTL_MS,
      });
      return "cancelled";
    }
    return "not_found";
  }
  if (entry.ownerId !== params.ownerId) return "unauthorized";
  if (entry.steerToken && !safeSecretEquals(entry.steerToken, params.steerToken)) {
    return "unauthorized";
  }
  entry.onCancel?.();
  return "cancelled";
}
