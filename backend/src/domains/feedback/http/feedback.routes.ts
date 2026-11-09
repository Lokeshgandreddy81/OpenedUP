import { Router } from "express";
import {
  submitFeedback,
  listFeedback,
  addFeedbackComment,
  toggleFeedbackLike,
  updateFeedbackStatus,
  deleteFeedback,
} from "./feedback.controller.js";
import { createRateLimiter } from "../../../platform/http/middleware/rateLimiter.js";

export const feedbackRouter = Router();

const feedbackReadLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
  message: "Too many feedback read requests. Please wait and try again.",
});

const feedbackMutationLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 15,
  message: "Too many feedback submissions or reactions. Please wait a minute and try again.",
});

feedbackRouter.get("/", feedbackReadLimiter, listFeedback);
feedbackRouter.post("/", feedbackMutationLimiter, submitFeedback);
feedbackRouter.post("/:id/comments", feedbackMutationLimiter, addFeedbackComment);
feedbackRouter.post("/:id/like", feedbackMutationLimiter, toggleFeedbackLike);
feedbackRouter.patch("/:id/status", updateFeedbackStatus);
feedbackRouter.delete("/:id", deleteFeedback);
