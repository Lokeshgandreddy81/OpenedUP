import type { Request, Response, NextFunction } from "express";
import { randomUUID } from "node:crypto";
import { FeedbackSubmissionRequestSchema, type FeedbackStatus } from "@charan-interiors/contracts";
import { FeedbackRepository } from "../repositories/feedbackRepository.js";
import { FeedbackNotificationService } from "../application/feedbackNotification.service.js";
import { logger } from "../../../platform/observability/logger.js";
import { getRequestIdentity } from "../../../platform/auth/identity.js";

const repository = new FeedbackRepository();
const notificationService = new FeedbackNotificationService();

const VALID_FEEDBACK_STATUSES = new Set<FeedbackStatus>([
  "received",
  "under_discussion",
  "in_review",
  "planned",
  "resolved",
]);

function getFeedbackIdentity(req: Request): { userId?: string; isAdmin: boolean } {
  if (!req.principal?.uid && process.env["NODE_ENV"] === "production") {
    return { isAdmin: false };
  }
  const identity = getRequestIdentity(req);
  const feedbackAdmins = new Set(
    (process.env["FEEDBACK_ADMIN_USER_IDS"] || "")
      .split(",")
      .map((userId) => userId.trim())
      .filter(Boolean)
  );
  return {
    userId: identity.userId,
    isAdmin: identity.role === "admin" || feedbackAdmins.has(identity.userId),
  };
}

async function getAccessibleFeedback(
  id: string,
  userId: string | undefined,
  isAdmin: boolean,
  res: Response,
  requestId: string | undefined
) {
  const feedback = await repository.getById(id);
  if (
    !feedback ||
    (feedback.visibility === "private" && (!userId || feedback.userId !== userId) && !isAdmin)
  ) {
    res.status(404).json({ error: "Feedback not found.", requestId });
    return null;
  }
  return feedback;
}

export async function submitFeedback(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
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

    const identity = getFeedbackIdentity(req);
    const visibility = parseResult.data.visibility ?? "private";
    if (!identity.userId && visibility === "private") {
      res.status(401).json({ error: "Sign in to submit private feedback.", requestId: req.id });
      return;
    }
    const feedback = await repository.create(
      identity.userId ?? `anonymous-public-${randomUUID()}`,
      parseResult.data
    );

    // Return the actual provider result. The feedback remains saved if delivery is unavailable.
    const notification = await notificationService.notifyFounders(feedback).catch((err) => {
      logger.error({ err, feedbackId: feedback.id }, "Failed founder feedback notification");
      return { accepted: false, method: "failed" as const };
    });

    res.status(201).json({
      feedback,
      targetEmailConfigured: notificationService.getDestinationEmail(),
      notification,
    });
  } catch (error) {
    next(error);
  }
}

export async function listFeedback(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const identity = getFeedbackIdentity(req);
    const feedbacks = await repository.list(identity.userId, identity.isAdmin);
    res.json({
      feedbacks,
      targetEmailConfigured: notificationService.getDestinationEmail(),
      canManageFeedback: identity.isAdmin,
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
    const identity = getFeedbackIdentity(req);
    if (!(await getAccessibleFeedback(id, identity.userId, identity.isAdmin, res, req.id))) return;

    const { content, authorName, authorEmail } = req.body as {
      content?: string;
      authorName?: string;
      authorEmail?: string;
    };

    if (!content || typeof content !== "string" || content.trim().length === 0) {
      res.status(400).json({ error: "Comment content cannot be empty", requestId: req.id });
      return;
    }

    const name =
      (authorName && typeof authorName === "string" ? authorName : "") ||
      (req.principal?.email ? req.principal.email.split("@")[0] : "") ||
      "You";

    const email =
      (authorEmail && typeof authorEmail === "string" ? authorEmail : "") ||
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

    const identity = getFeedbackIdentity(req);
    if (!(await getAccessibleFeedback(id, identity.userId, identity.isAdmin, res, req.id))) return;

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
    if (!id || !status || !VALID_FEEDBACK_STATUSES.has(status)) {
      res.status(400).json({
        error:
          "Valid feedback ID and status ('received', 'under_discussion', 'in_review', 'planned', 'resolved') are required",
        requestId: req.id,
      });
      return;
    }

    const identity = getFeedbackIdentity(req);
    if (!identity.isAdmin) {
      res.status(identity.userId ? 403 : 401).json({
        error: "Only the team can update feedback status.",
        requestId: req.id,
      });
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

    const identity = getFeedbackIdentity(req);
    const feedback = await repository.getById(id);
    if (!feedback || (feedback.userId !== identity.userId && !identity.isAdmin)) {
      res.status(404).json({ error: "Feedback not found or unauthorized", requestId: req.id });
      return;
    }
    const deleted = await repository.delete(id, identity.userId ?? "", identity.isAdmin);
    if (!deleted) {
      res.status(404).json({ error: "Feedback not found or unauthorized", requestId: req.id });
      return;
    }

    res.status(204).end();
  } catch (error) {
    next(error);
  }
}
