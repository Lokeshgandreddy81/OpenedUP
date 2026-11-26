import express, { type Express, type RequestHandler } from "express";
import { createArtifactHandlers } from "../../domains/artifacts/http/artifact.controller.js";
import { createArtifactRouter } from "../../domains/artifacts/http/artifact.routes.js";
import { ArtifactRepository } from "../../domains/artifacts/repositories/artifactRepository.js";
import { requireSupabaseUser } from "../../platform/auth/supabaseAuth.js";
import { errorHandler } from "../../platform/http/middleware/errorHandler.js";
import { requestIdMiddleware } from "../../platform/http/middleware/requestId.js";
import { requestLogger } from "../../platform/http/middleware/requestLogger.js";

export interface ArtifactsServiceOptions {
  repository: ArtifactRepository;
  authenticate?: RequestHandler;
}

export function createArtifactsServiceApp(options: ArtifactsServiceOptions): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  app.use(express.json({ limit: "4mb" }));
  app.use(requestIdMiddleware, requestLogger);

  const storageDriver = options.repository.driverName;
  app.get("/healthz", (_req, res) => {
    res.json({ status: "ok", service: "artifacts", storageDriver });
  });
  app.get("/readyz", async (_req, res) => {
    try {
      await options.repository.healthCheck();
      res.json({
        status: "ready",
        service: "artifacts",
        storageDriver,
        durableStorage: storageDriver === "postgres",
      });
    } catch {
      res.status(503).json({
        status: "degraded",
        service: "artifacts",
        storageDriver,
        durableStorage: false,
      });
    }
  });
  app.use(
    "/api/artifacts",
    options.authenticate ?? requireSupabaseUser,
    createArtifactRouter(createArtifactHandlers(options.repository))
  );
  app.use(errorHandler);
  return app;
}
