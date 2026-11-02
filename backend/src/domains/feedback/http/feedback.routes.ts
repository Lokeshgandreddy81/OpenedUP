import { Router } from "express";
import {
  submitFeedback,
  listFeedback,
  addFeedbackComment,
  toggleFeedbackLike,
  deleteFeedback,
} from "./feedback.controller.js";

export const feedbackRouter = Router();

feedbackRouter.get("/", listFeedback);
feedbackRouter.post("/", submitFeedback);
feedbackRouter.post("/:id/comments", addFeedbackComment);
feedbackRouter.post("/:id/like", toggleFeedbackLike);
feedbackRouter.delete("/:id", deleteFeedback);
