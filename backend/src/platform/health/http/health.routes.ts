import { Router } from "express";
import { getHealthz, getReadyz } from "./health.controller.js";
import { asyncHandler } from "../../http/middleware/asyncHandler.js";

export const healthRouter = Router();

healthRouter.get("/healthz", asyncHandler(getHealthz));
healthRouter.get("/health", asyncHandler(getHealthz));
healthRouter.get("/api/health", asyncHandler(getHealthz));
healthRouter.get("/readyz", asyncHandler(getReadyz));
healthRouter.get("/api/readyz", asyncHandler(getReadyz));
