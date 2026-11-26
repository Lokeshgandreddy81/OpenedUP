/**
 * Validates mandatory environment variables when starting the server in production mode.
 * Fails fast with clear fatal error messages if critical persistent storage or security
 * configurations are missing or insecure.
 */
export function assertProductionConfig(): void {
  const isProductionRuntime =
    process.env["NODE_ENV"] === "production" ||
<<<<<<< HEAD
=======
    process.env["VERCEL"] === "1" ||
>>>>>>> 9de0e57 (wip: preserve workspace changes before rebase onto origin/main)
    process.env["OPENEDUP_CONTAINER_RUNTIME"] === "1";
  if (!isProductionRuntime) {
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

  // 3. In production, warn if CRON_SECRET is unset (do not crash)
  if (!process.env["CRON_SECRET"]?.trim()) {
    console.warn(
      "WARN: CRON_SECRET environment variable is unset in production. Periodic cron endpoints (/api/cron/*) will reject all requests with 401 until configured."
    );
  }

  // 4. Production persistence must use PostgreSQL; SQLite is local-development only.
  const databaseUrl = process.env["DATABASE_URL"]?.trim();
  if (!databaseUrl) {
    throw new Error(
      "FATAL: DATABASE_URL is required in production. Configure the PostgreSQL connection string; SQLite is not supported for production persistence."
    );
  }
  let protocol: string;
  try {
    protocol = new URL(databaseUrl).protocol;
  } catch {
    throw new Error("FATAL: DATABASE_URL must be a valid PostgreSQL connection URI.");
  }
  if (protocol !== "postgres:" && protocol !== "postgresql:") {
    throw new Error("FATAL: DATABASE_URL must use the postgres:// or postgresql:// scheme.");
  }
}
