import { Router } from "express";
import {
  submitFeedback,
  listFeedback,
  addFeedbackComment,
  toggleFeedbackLike,
  updateFeedbackStatus,
  deleteFeedback,
} from "./feedback.controller.js";

export const feedbackRouter = Router();

feedbackRouter.get("/", listFeedback);
feedbackRouter.post("/", submitFeedback);
feedbackRouter.post("/:id/comments", addFeedbackComment);
feedbackRouter.post("/:id/like", toggleFeedbackLike);
feedbackRouter.patch("/:id/status", updateFeedbackStatus);
feedbackRouter.delete("/:id", deleteFeedback);
