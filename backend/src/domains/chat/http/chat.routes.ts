import { Router } from "express";
import {
  ChapterChatRequestSchema,
  ChatRequestSchema,
  WorkspaceRulesRequestSchema,
} from "@charan-interiors/contracts";
import {
  handleChat,
  handleChatStream,
  handleCancelSwarmAgent,
  handleChapterChat,
  handleChapterChatStream,
  handleGetSkills,
  handleGetRules,
  handleSaveRules,
} from "./chat.controller.js";
import { validateBody } from "../../../platform/http/middleware/validate.js";
import { asyncHandler } from "../../../platform/http/middleware/asyncHandler.js";
import {
  createChatRateLimiter,
  createConcurrentStreamLimiter,
} from "../../../platform/http/middleware/rateLimiter.js";

export const chatRouter = Router();

export const chatRateLimiter = createChatRateLimiter();
export const chatStreamLimiter = createConcurrentStreamLimiter();

chatRouter.post(
  "/chat",
  chatRateLimiter,
  validateBody(ChatRequestSchema),
  asyncHandler(handleChat)
);
chatRouter.post(
  "/chat/stream",
  chatRateLimiter,
  chatStreamLimiter,
  validateBody(ChatRequestSchema),
  asyncHandler(handleChatStream)
);
chatRouter.post(
  "/chat/swarm/:swarmId/agents/:agentId/cancel",
  asyncHandler(handleCancelSwarmAgent)
);
chatRouter.post(
  "/chat/chapter",
  chatRateLimiter,
  validateBody(ChapterChatRequestSchema),
  asyncHandler(handleChapterChat)
);
chatRouter.post(
  "/chat/chapter/stream",
  chatRateLimiter,
  chatStreamLimiter,
  validateBody(ChapterChatRequestSchema),
  asyncHandler(handleChapterChatStream)
);
chatRouter.get("/chat/skills", handleGetSkills);
chatRouter.get("/chat/rules", handleGetRules);
chatRouter.post("/chat/rules", validateBody(WorkspaceRulesRequestSchema), handleSaveRules);
