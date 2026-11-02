import os from "node:os";
import path from "node:path";

/**
 * Validates mandatory environment variables when starting the server in production mode.
 * Fails fast with clear fatal error messages if critical persistent storage or security
 * configurations are missing or insecure.
 */
export function assertProductionConfig(): void {
  if (process.env["NODE_ENV"] !== "production") {
    return;
  }

  // 1. ALLOW_DEV_HEADER_AUTH must not be enabled in production
  if (process.env["ALLOW_DEV_HEADER_AUTH"] === "true") {
    throw new Error("FATAL: ALLOW_DEV_HEADER_AUTH cannot be enabled in production environments.");
  }

  // 2. BYOK_ENCRYPTION_KEY must be configured as a 32-byte base64 string
  const byokKey = process.env["BYOK_ENCRYPTION_KEY"]?.trim();
  if (!byokKey) {
    throw new Error(
      "FATAL: BYOK_ENCRYPTION_KEY environment variable is missing. A base64-encoded 32-byte key is required in production."
    );
  }
  const decoded = Buffer.from(byokKey, "base64");
  if (decoded.length !== 32) {
    throw new Error(
      `FATAL: BYOK_ENCRYPTION_KEY must be a valid base64-encoded 32-byte key (got ${decoded.length} bytes).`
    );
  }

  // 3. CHAT_DB_PATH must be set and must point to persistent, non-temporary storage
  const dbPath = process.env["CHAT_DB_PATH"]?.trim();
  if (!dbPath) {
    throw new Error(
      "FATAL: CHAT_DB_PATH environment variable is unset. A persistent storage file path is required in production (e.g. /data/chat.sqlite)."
    );
  }

  if (dbPath === ":memory:") {
    throw new Error(
      "FATAL: CHAT_DB_PATH cannot be ':memory:' in production. Persistent durable storage is required."
    );
  }

  const resolvedDb = path.resolve(dbPath);
  const resolvedTmp = path.resolve(os.tmpdir());
  if (
    resolvedDb.startsWith(resolvedTmp) ||
    resolvedDb.startsWith("/tmp") ||
    resolvedDb.startsWith("/var/tmp")
  ) {
    throw new Error(
      `FATAL: CHAT_DB_PATH points to a temporary directory (${dbPath}). A durable persistent volume is required.`
    );
  }
}
