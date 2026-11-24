import { createFeedbackApp } from "./domains/feedback/feedbackApp.js";
import { envConfig } from "./platform/config/index.js";
import { logger } from "./platform/observability/logger.js";
import { closePostgresPool } from "./platform/database/postgres.js";

const app = createFeedbackApp();
export default app;

const isVercelFunction =
  process.env["VERCEL"] === "1" && process.env["OPENEDUP_CONTAINER_RUNTIME"] !== "1";

if (!isVercelFunction) {
  const server = app.listen(envConfig.PORT, "0.0.0.0", () => {
    logger.info("Feedback service listening");
  });

  let shuttingDown = false;
  const handleShutdown = (signal: string): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Feedback service shutting down");
    const forceExit = setTimeout(() => process.exit(1), 10_000);
    forceExit.unref();
    void closePostgresPool()
      .catch((error) => logger.warn({ error }, "Could not close Feedback Postgres pool"))
      .finally(() => {
        server.close(() => {
          clearTimeout(forceExit);
          process.exit(0);
        });
      });
  };

  process.on("SIGTERM", () => handleShutdown("SIGTERM"));
  process.on("SIGINT", () => handleShutdown("SIGINT"));
}
