import { createHash, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export interface BufferedSseEvent {
  id: number;
  event: string;
  data: unknown;
}

export type StreamReplaySubscribeOutcome =
  | {
      status: "ok";
      replayed: BufferedSseEvent[];
      finished: boolean;
      unsubscribe: () => void;
    }
  | { status: "not_found" }
  | { status: "unauthorized" };

export interface ChatStreamReplayHandle {
  readonly runId: string;
  record: (event: string, data: unknown) => number;
  finish: () => void;
  hasActiveSubscribers: () => boolean;
  onSubscriberAttached: (callback: () => void) => void;
}

interface ReplayEntry {
  runId: string;
  ownerId: string;
  steerTokenHash?: string;
  nextSeq: number;
  events: BufferedSseEvent[];
  finished: boolean;
  finishedAt: number | null;
  subscribers: Set<(event: BufferedSseEvent | null) => void>;
  onAttachCallbacks: Set<() => void>;
  logPath?: string;
}

const MAX_BUFFERED_EVENTS = 1_500;
const MAX_TRACKED_RUNS = 200;
const COMPLETED_RUN_TTL_MS = 120_000;
const SAFE_RUN_ID_RE = /^[a-zA-Z0-9._-]{1,128}$/;

const replayEntries = new Map<string, ReplayEntry>();

function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function safeTokenHashEquals(expectedHash: string, rawActual: string): boolean {
  const actualHash = hashToken(rawActual);
  const a = Buffer.from(expectedHash, "utf8");
  const b = Buffer.from(actualHash, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function resolvePersistDir(overrideDir?: string): string | null {
  const raw =
    overrideDir ?? process.env["CHAT_STREAM_REPLAY_DIR"] ?? "/tmp/openedup-stream-replays";
  const trimmed = raw.trim();
  return trimmed ? trimmed : null;
}

function replayFilePath(runId: string, persistDir?: string): string | null {
  if (!SAFE_RUN_ID_RE.test(runId)) return null;
  const dir = resolvePersistDir(persistDir);
  if (!dir) return null;
  return path.join(dir, `${runId}.jsonl`);
}

function appendJsonlLine(filePath: string | undefined, line: unknown): void {
  if (!filePath) return;
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.appendFileSync(filePath, `${JSON.stringify(line)}\n`, "utf8");
  } catch {
    // Best-effort durable log: in-memory replay continues even if disk is unavailable.
  }
}

function hydrateReplayFromDisk(runId: string, persistDir?: string): ReplayEntry | null {
  const filePath = replayFilePath(runId, persistDir);
  if (!filePath || !fs.existsSync(filePath)) return null;
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const lines = raw.split("\n").filter((line) => line.trim().length > 0);
    if (lines.length === 0) return null;
    const header = JSON.parse(lines[0]!) as {
      kind?: string;
      runId?: string;
      ownerId?: string;
      steerTokenHash?: string;
    };
    if (header.kind !== "meta" || header.runId !== runId || typeof header.ownerId !== "string") {
      return null;
    }
    const events: BufferedSseEvent[] = [];
    let finished = false;
    let finishedAt: number | null = null;
    let nextSeq = 0;
    for (let i = 1; i < lines.length; i += 1) {
      const parsed = JSON.parse(lines[i]!) as
        | { kind: "event"; id: number; event: string; data: unknown }
        | { kind: "finish"; finishedAt: number };
      if (parsed.kind === "event" && typeof parsed.id === "number") {
        nextSeq = Math.max(nextSeq, parsed.id);
        events.push({ id: parsed.id, event: parsed.event, data: parsed.data });
      } else if (parsed.kind === "finish") {
        finished = true;
        finishedAt = typeof parsed.finishedAt === "number" ? parsed.finishedAt : Date.now();
      }
    }
    return {
      runId,
      ownerId: header.ownerId,
      ...(typeof header.steerTokenHash === "string"
        ? { steerTokenHash: header.steerTokenHash }
        : {}),
      nextSeq,
      events: events.slice(-MAX_BUFFERED_EVENTS),
      finished,
      finishedAt,
      subscribers: new Set(),
      onAttachCallbacks: new Set(),
      logPath: filePath,
    };
  } catch {
    return null;
  }
}

function pruneExpiredReplays(now = Date.now()): void {
  for (const [runId, entry] of replayEntries) {
    if (
      entry.finished &&
      entry.finishedAt !== null &&
      entry.subscribers.size === 0 &&
      now - entry.finishedAt >= COMPLETED_RUN_TTL_MS
    ) {
      replayEntries.delete(runId);
    }
  }
  while (replayEntries.size > MAX_TRACKED_RUNS) {
    let oldestRunId: string | null = null;
    for (const [runId, entry] of replayEntries) {
      if (entry.finished && entry.subscribers.size === 0) {
        oldestRunId = runId;
        break;
      }
    }
    if (!oldestRunId) {
      oldestRunId = replayEntries.keys().next().value ?? null;
    }
    if (!oldestRunId) break;
    replayEntries.delete(oldestRunId);
  }
}

export function clearInMemoryReplaysForTest(): void {
  replayEntries.clear();
}

export function createChatStreamReplay(params: {
  runId: string;
  ownerId: string;
  steerToken?: string | undefined;
  persistDir?: string | undefined;
}): ChatStreamReplayHandle {
  pruneExpiredReplays();
  const steerTokenHash = params.steerToken ? hashToken(params.steerToken) : undefined;
  const logPath = replayFilePath(params.runId, params.persistDir) ?? undefined;
  const entry: ReplayEntry = {
    runId: params.runId,
    ownerId: params.ownerId,
    ...(steerTokenHash ? { steerTokenHash } : {}),
    nextSeq: 0,
    events: [],
    finished: false,
    finishedAt: null,
    subscribers: new Set(),
    onAttachCallbacks: new Set(),
    ...(logPath ? { logPath } : {}),
  };
  replayEntries.set(params.runId, entry);
  if (logPath) {
    try {
      fs.mkdirSync(path.dirname(logPath), { recursive: true });
      fs.writeFileSync(
        logPath,
        `${JSON.stringify({
          kind: "meta",
          runId: params.runId,
          ownerId: params.ownerId,
          ...(steerTokenHash ? { steerTokenHash } : {}),
        })}\n`,
        "utf8"
      );
    } catch {
      // Best-effort durable log
    }
  }

  return {
    runId: params.runId,
    record: (event, data) => {
      entry.nextSeq += 1;
      const item: BufferedSseEvent = { id: entry.nextSeq, event, data };
      if (entry.events.length >= MAX_BUFFERED_EVENTS) {
        const tokenIdx = entry.events.findIndex((existing) => existing.event === "token");
        if (tokenIdx >= 0) entry.events.splice(tokenIdx, 1);
        else entry.events.shift();
      }
      entry.events.push(item);
      appendJsonlLine(entry.logPath, { kind: "event", ...item });
      for (const subscriber of entry.subscribers) {
        subscriber(item);
      }
      return item.id;
    },
    finish: () => {
      if (entry.finished) return;
      entry.finished = true;
      entry.finishedAt = Date.now();
      appendJsonlLine(entry.logPath, { kind: "finish", finishedAt: entry.finishedAt });
      for (const subscriber of entry.subscribers) {
        subscriber(null);
      }
      entry.subscribers.clear();
      entry.onAttachCallbacks.clear();
    },
    hasActiveSubscribers: () => entry.subscribers.size > 0,
    onSubscriberAttached: (callback) => {
      entry.onAttachCallbacks.add(callback);
    },
  };
}

export function subscribeChatStreamReplay(params: {
  runId: string;
  ownerId: string;
  steerToken?: string | undefined;
  lastEventId: number;
  persistDir?: string | undefined;
  onEvent: (event: BufferedSseEvent | null) => void;
}): StreamReplaySubscribeOutcome {
  pruneExpiredReplays();
  let entry = replayEntries.get(params.runId);
  if (!entry) {
    const hydrated = hydrateReplayFromDisk(params.runId, params.persistDir);
    if (hydrated) {
      entry = hydrated;
      replayEntries.set(params.runId, hydrated);
    }
  }
  if (!entry) return { status: "not_found" };
  if (entry.ownerId !== params.ownerId) return { status: "unauthorized" };
  if (entry.steerTokenHash) {
    if (!params.steerToken || !safeTokenHashEquals(entry.steerTokenHash, params.steerToken)) {
      return { status: "unauthorized" };
    }
  }

  const replayed = entry.events.filter((item) => item.id > params.lastEventId);
  if (entry.finished) {
    return {
      status: "ok",
      replayed,
      finished: true,
      unsubscribe: () => undefined,
    };
  }

  entry.subscribers.add(params.onEvent);
  for (const callback of entry.onAttachCallbacks) {
    callback();
  }
  return {
    status: "ok",
    replayed,
    finished: false,
    unsubscribe: () => {
      entry.subscribers.delete(params.onEvent);
    },
  };
}
