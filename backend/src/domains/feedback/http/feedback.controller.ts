import type { Request, Response, NextFunction } from "express";
import { FeedbackSubmissionRequestSchema, type FeedbackStatus } from "@charan-interiors/contracts";
import { FeedbackRepository } from "../repositories/feedbackRepository.js";
import { FeedbackNotificationService } from "../application/feedbackNotification.service.js";
import { logger } from "../../../platform/observability/logger.js";

const repository = new FeedbackRepository();
const notificationService = new FeedbackNotificationService();

function getUserId(req: Request): string {
  return req.principal?.uid || "default";
}

export async function submitFeedback(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parseResult = FeedbackSubmissionRequestSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({
        error: "Invalid feedback payload",
        details: parseResult.error.flatten(),
        requestId: req.id,
      });
      return;
    }

    const userId = getUserId(req);
    const feedback = await repository.create(userId, parseResult.data);

    // Asynchronously dispatch founder email notification (won't block HTTP response)
    void notificationService.notifyFounders(feedback).catch((err) => {
      logger.warn({ err, feedbackId: feedback.id }, "Failed background founder notification");
    });

    res.status(201).json({
      feedback,
      targetEmailConfigured: notificationService.getDestinationEmail(),
    });
  } catch (error) {
    next(error);
  }
}

export async function listFeedback(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = getUserId(req);
    const feedbacks = await repository.list(userId);
    res.json({
      feedbacks,
      targetEmailConfigured: notificationService.getDestinationEmail(),
    });
  } catch (error) {
    next(error);
  }
}

export async function addFeedbackComment(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ error: "Feedback ID is required", requestId: req.id });
      return;
    }

    const { content, authorName, authorEmail } = req.body as {
      content?: string;
      authorName?: string;
      authorEmail?: string;
    };

    if (!content || typeof content !== "string" || content.trim().length === 0) {
      res.status(400).json({ error: "Comment content cannot be empty", requestId: req.id });
      return;
    }

    const name = (authorName && typeof authorName === "string" ? authorName : "") ||
      (req.principal?.email ? req.principal.email.split("@")[0] : "") ||
      "You";

    const email = (authorEmail && typeof authorEmail === "string" ? authorEmail : "") ||
      req.principal?.email ||
      undefined;

    const comment = await repository.addComment(id, name, email, content);
    res.status(201).json({ comment });
  } catch (error) {
    next(error);
  }
}

export async function toggleFeedbackLike(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ error: "Feedback ID is required", requestId: req.id });
      return;
    }

    const likesCount = await repository.toggleLike(id);
    res.json({ likesCount });
  } catch (error) {
    next(error);
  }
}

export async function updateFeedbackStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const { status } = req.body as { status?: FeedbackStatus };
    if (!id || !status) {
      res.status(400).json({ error: "Feedback ID and status are required", requestId: req.id });
      return;
    }

    const updated = await repository.updateStatus(id, status);
    res.json({ status: updated });
  } catch (error) {
    next(error);
  }
}

export async function deleteFeedback(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ error: "Feedback ID is required", requestId: req.id });
      return;
    }

    const userId = getUserId(req);
    const deleted = await repository.delete(id, userId);
    if (!deleted) {
      res.status(404).json({ error: "Feedback not found or unauthorized", requestId: req.id });
      return;
    }

    res.status(204).end();
  } catch (error) {
    next(error);
  }
}
