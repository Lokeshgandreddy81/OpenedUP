import express, { type Express } from "express";
import { attachFeedbackUser } from "../../platform/auth/supabaseAuth.js";
import { assertSafeEnvironment } from "../../platform/auth/identity.js";
import { resolveSupabaseConfig } from "../../platform/config/index.js";
import { errorHandler } from "../../platform/http/middleware/errorHandler.js";
import { requestIdMiddleware } from "../../platform/http/middleware/requestId.js";
import { requestLogger } from "../../platform/http/middleware/requestLogger.js";
import { asyncHandler } from "../../platform/http/middleware/asyncHandler.js";
import {
  getDatabaseClient,
  getDatabaseDriverName,
  isPostgresRequired,
} from "../../platform/database/databaseClient.js";
import { feedbackRouter } from "./http/feedback.routes.js";

function assertFeedbackServiceConfig(): void {
  assertSafeEnvironment();
  if (!isPostgresRequired()) return;

  const databaseUrl = process.env["DATABASE_URL"]?.trim();
  if (!databaseUrl) {
    throw new Error("FATAL: DATABASE_URL is required for the Feedback service in production.");
  }

  let protocol: string;
  try {
    protocol = new URL(databaseUrl).protocol;
  } catch {
    throw new Error("FATAL: DATABASE_URL must be a valid PostgreSQL connection URI.");
  }
  if (protocol !== "postgres:" && protocol !== "postgresql:") {
    throw new Error(
      "FATAL: Feedback service requires PostgreSQL; SQLite is not supported in production."
    );
  }

  const auth = resolveSupabaseConfig();
  if (!auth.url || !auth.publishableKey) {
    throw new Error(
      "FATAL: Supabase URL and publishable key are required for Feedback authentication."
    );
  }
}

async function checkDatabase(): Promise<boolean> {
  try {
    const row = await getDatabaseClient().get<{ ok?: number | string }>("SELECT 1 AS ok");
    return row !== undefined && (row.ok === 1 || row.ok === "1");
  } catch {
    return false;
  }
}

export function createFeedbackApp(): Express {
  assertFeedbackServiceConfig();
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  app.use(express.json({ limit: "4mb" }));
  app.use(requestIdMiddleware);
  app.use(requestLogger);

  app.get(
    ["/healthz", "/health", "/api/health"],
    asyncHandler(async (_req, res) => {
      const healthy = await checkDatabase();
      const driver = getDatabaseDriverName();
      const durable = healthy && driver === "postgres";
      const postgresRequired = isPostgresRequired();
      const status = healthy && (!postgresRequired || durable) ? 200 : 503;
      res.status(status).json({
        status: status === 200 ? "ok" : "unhealthy",
        database: healthy ? "ok" : "error",
        driver,
        timestamp: new Date().toISOString(),
      });
    })
  );

  app.get(
    ["/readyz", "/api/readyz"],
    asyncHandler(async (_req, res) => {
      const healthy = await checkDatabase();
      const driver = getDatabaseDriverName();
      const persistentStorageReady = healthy && driver === "postgres";
      const ready = healthy && (!isPostgresRequired() || persistentStorageReady);
      res.status(ready ? 200 : 503).json({
        status: ready ? "ready" : "degraded",
        databaseReady: healthy,
        driver,
        persistentStorageReady,
        timestamp: new Date().toISOString(),
      });
    })
  );

  app.use("/api/feedback", attachFeedbackUser, feedbackRouter);
  app.use((_req, res) => {
    res.status(404).json({ error: "Route not found", requestId: res.getHeader("X-Request-Id") });
  });
  app.use(errorHandler);
  return app;
}
