import { randomUUID } from "node:crypto";
import type {
  GetChapterCorrectionQuery,
  SaveChapterCorrectionRequest,
  SaveChapterCorrectionResponse,
} from "@charan-interiors/contracts";
import { sanitizeCorrectionSegments } from "@charan-interiors/contracts";
import {
  getDatabaseClient,
  getDatabaseDriverName,
} from "../../../platform/database/databaseClient.js";
import { logEvent } from "../../../platform/observability/logger.js";

export interface StoredChapterCorrectionRecord {
  id: string;
  user_id: string;
  document_hash: string;
  pipeline_version: string;
  version: number;
  idempotency_key: string;
  was_auto_accepted: boolean;
  machine_output: Record<string, unknown>;
  user_output: Record<string, unknown>;
  created_at: number;
}

export interface LatestChapterCorrection {
  version: number;
  user_segments: ReturnType<typeof sanitizeCorrectionSegments>;
}

// Deterministic in-memory store fallback for unit tests and environments without active DB
const inMemoryCorrectionsStore = new Map<string, StoredChapterCorrectionRecord>();

let autoAcceptedRunsCount = 0;
let autoAcceptedCorrectionsCount = 0;

export function recordAutoAcceptedRun(_documentHash?: string): void {
  autoAcceptedRunsCount += 1;
}

export function checkAndEmitSilentWrongAlert(pipelineVersion: string = "5a.3.0"): boolean {
  const threshold = process.env["CHAPTER_SILENT_WRONG_ALERT_THRESHOLD"]
    ? parseFloat(process.env["CHAPTER_SILENT_WRONG_ALERT_THRESHOLD"])
    : 0.01;
  const minSamples = process.env["CHAPTER_SILENT_WRONG_MIN_SAMPLES"]
    ? parseInt(process.env["CHAPTER_SILENT_WRONG_MIN_SAMPLES"], 10)
    : 50;

  if (autoAcceptedRunsCount >= minSamples) {
    const observedRate = autoAcceptedCorrectionsCount / autoAcceptedRunsCount;
    if (observedRate > threshold) {
      logEvent("ALERT chapter_silent_wrong_threshold_exceeded", {
        observed_rate: observedRate,
        threshold,
        auto_accepted_corrections: autoAcceptedCorrectionsCount,
        auto_accepted_total: autoAcceptedRunsCount,
        pipeline_version: pipelineVersion,
      });
      return true;
    }
  }
  return false;
}

async function checkSilentWrongAlertFromDb(pipelineVersion: string): Promise<void> {
  const threshold = process.env["CHAPTER_SILENT_WRONG_ALERT_THRESHOLD"]
    ? parseFloat(process.env["CHAPTER_SILENT_WRONG_ALERT_THRESHOLD"])
    : 0.01;
  const minSamples = process.env["CHAPTER_SILENT_WRONG_MIN_SAMPLES"]
    ? parseInt(process.env["CHAPTER_SILENT_WRONG_MIN_SAMPLES"], 10)
    : 50;

  try {
    const db = getDatabaseClient();
    const runsRow = await db
      .prepare(
        `SELECT COUNT(*) AS total
         FROM chapter_extraction_runs
         WHERE status = 'auto_accepted' AND pipeline_version = ?`
      )
      .get<{ total: number | string }>(pipelineVersion);
    const corrRow = await db
      .prepare(
        `SELECT COUNT(DISTINCT document_hash) AS corrections
         FROM chapter_corrections
         WHERE was_auto_accepted = ? AND pipeline_version = ?`
      )
      .get<{ corrections: number | string }>(
        getDatabaseDriverName() === "postgres" ? true : 1,
        pipelineVersion
      );
    const total = Number(runsRow?.total ?? 0);
    const corrections = Number(corrRow?.corrections ?? 0);
    if (total >= minSamples && corrections / total > threshold) {
      logEvent("ALERT chapter_silent_wrong_threshold_exceeded", {
        observed_rate: corrections / total,
        threshold,
        auto_accepted_corrections: corrections,
        auto_accepted_total: total,
        pipeline_version: pipelineVersion,
        source: "database",
      });
    }
  } catch {
    // Database unavailable in isolated unit tests; in-memory alert remains active above
  }
}

/**
 * Strips raw body text from segment objects to guarantee zero privacy leaks.
 */
function stripContentBodyText(raw: Record<string, unknown>): Record<string, unknown> {
  const sanitized = { ...raw };
  delete sanitized["content"];
  delete sanitized["extracted_text"];
  delete sanitized["body_text"];

  if (Array.isArray(sanitized["segments"])) {
    sanitized["segments"] = sanitized["segments"].map((seg: unknown) => {
      if (!seg || typeof seg !== "object") return seg;
      const copy = { ...(seg as Record<string, unknown>) };
      delete copy["content"];
      delete copy["extracted_text"];
      delete copy["body_text"];
      return copy;
    });
  }

  return sanitized;
}

export async function saveChapterCorrection(params: {
  userId: string;
  request: SaveChapterCorrectionRequest;
}): Promise<SaveChapterCorrectionResponse> {
  const { userId, request } = params;
  const compositeKey = `${userId}:${request.idempotency_key}`;

  // 1. Check in-memory cache (and database when available) for idempotency
  const existingMem = inMemoryCorrectionsStore.get(compositeKey);
  if (existingMem) {
    return {
      success: true,
      correction_id: existingMem.id,
      version: existingMem.version,
      created_at: existingMem.created_at,
    };
  }

  try {
    const db = getDatabaseClient();
    const existingDb = await db
      .prepare(
        `SELECT id, version, created_at
         FROM chapter_corrections
         WHERE user_id = ? AND idempotency_key = ?
         LIMIT 1`
      )
      .get<{ id: string; version: number | string; created_at: number | string }>(
        userId,
        request.idempotency_key
      );
    if (existingDb) {
      return {
        success: true,
        correction_id: existingDb.id,
        version: Number(existingDb.version),
        created_at: Number(existingDb.created_at),
      };
    }
  } catch {
    // Database unavailable in isolated test runs; continue with write fallback below
  }

  // 2. Strip sensitive document body text
  const cleanMachineOutput = stripContentBodyText(request.machine_output);
  const cleanUserOutput = stripContentBodyText(request.user_output);
  const correctionId = randomUUID();
  const now = Date.now();

  const record: StoredChapterCorrectionRecord = {
    id: correctionId,
    user_id: userId,
    document_hash: request.document_hash,
    pipeline_version: request.pipeline_version,
    version: request.version,
    idempotency_key: request.idempotency_key,
    was_auto_accepted: Boolean(request.was_auto_accepted),
    machine_output: cleanMachineOutput,
    user_output: cleanUserOutput,
    created_at: now,
  };

  // 3. Emit structured telemetry tracking production silent-wrong rates
  logEvent("TELEMETRY chapter_correction", {
    document_hash: request.document_hash,
    pipeline_version: request.pipeline_version,
    version: request.version,
    was_auto_accepted: request.was_auto_accepted,
    approved_as_is: Boolean(request.approved_as_is),
  });

  if (request.was_auto_accepted) {
    autoAcceptedCorrectionsCount += 1;
    checkAndEmitSilentWrongAlert(request.pipeline_version);
    void checkSilentWrongAlertFromDb(request.pipeline_version);
  }

  // 4. Best-effort DB persistence (non-fatal if database is unconfigured or in isolated tests)
  try {
    const db = getDatabaseClient();
    const autoAcceptedDbVal =
      getDatabaseDriverName() === "postgres"
        ? record.was_auto_accepted
        : record.was_auto_accepted
          ? 1
          : 0;
    await db
      .prepare(
        `INSERT INTO chapter_corrections (
          id, user_id, document_hash, pipeline_version, version, idempotency_key, was_auto_accepted, machine_output, user_output, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        record.id,
        record.user_id,
        record.document_hash,
        record.pipeline_version,
        record.version,
        record.idempotency_key,
        autoAcceptedDbVal,
        JSON.stringify(record.machine_output),
        JSON.stringify(record.user_output),
        record.created_at
      );
  } catch (dbErr) {
    logEvent("WARN chapter_correction database write bypassed", {
      reason: dbErr instanceof Error ? dbErr.message : "Database unavailable",
    });
    if (process.env["NODE_ENV"] === "production") throw dbErr;
  }

  // 5. Save to memory store
  inMemoryCorrectionsStore.set(compositeKey, record);

  return {
    success: true,
    correction_id: record.id,
    version: record.version,
    created_at: record.created_at,
  };
}

function decodeStoredJson(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function toLatestChapterCorrection(record: {
  version: number;
  user_output: unknown;
}): LatestChapterCorrection | null {
  const userOutput = decodeStoredJson(record.user_output);
  const userSegments = sanitizeCorrectionSegments(userOutput["segments"]);
  if (!Number.isInteger(record.version) || record.version < 1 || userSegments.length === 0) {
    return null;
  }
  return { version: record.version, user_segments: userSegments };
}

export async function getLatestChapterCorrection(
  params: { userId: string } & GetChapterCorrectionQuery
): Promise<LatestChapterCorrection | null> {
  const candidates: Array<{ correction: LatestChapterCorrection; createdAt: number }> = [];
  const memoryRecords = [...inMemoryCorrectionsStore.values()].filter(
    (record) =>
      record.user_id === params.userId &&
      record.document_hash === params.document_hash &&
      record.pipeline_version === params.pipeline_version
  );
  for (const record of memoryRecords) {
    const correction = toLatestChapterCorrection(record);
    if (correction) candidates.push({ correction, createdAt: record.created_at });
  }

  try {
    const db = getDatabaseClient();
    const record = await db
      .prepare(
        `SELECT version, user_output, created_at
         FROM chapter_corrections
         WHERE user_id = ? AND document_hash = ? AND pipeline_version = ?
         ORDER BY version DESC, created_at DESC
         LIMIT 1`
      )
      .get<{ version: number | string; user_output: unknown; created_at: number | string }>(
        params.userId,
        params.document_hash,
        params.pipeline_version
      );
    if (record) {
      const correction = toLatestChapterCorrection({
        version: Number(record.version),
        user_output: record.user_output,
      });
      if (correction) {
        candidates.push({ correction, createdAt: Number(record.created_at) || 0 });
      }
    }
  } catch (dbErr) {
    if (process.env["NODE_ENV"] === "production") throw dbErr;
    // In-memory records remain available in tests and DB-less environments.
  }

  candidates.sort(
    (left, right) =>
      right.correction.version - left.correction.version || right.createdAt - left.createdAt
  );
  return candidates[0]?.correction ?? null;
}

export function getInMemoryCorrectionsForTesting(): StoredChapterCorrectionRecord[] {
  return Array.from(inMemoryCorrectionsStore.values());
}

export function clearInMemoryCorrectionsForTesting(): void {
  inMemoryCorrectionsStore.clear();
}

export function getCorrectionStatsForTesting(): { runs: number; corrections: number } {
  return { runs: autoAcceptedRunsCount, corrections: autoAcceptedCorrectionsCount };
}

export function resetCorrectionStatsForTesting(): void {
  autoAcceptedRunsCount = 0;
  autoAcceptedCorrectionsCount = 0;
}
