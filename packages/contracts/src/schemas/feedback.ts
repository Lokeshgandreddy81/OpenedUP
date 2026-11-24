import { z } from "zod";
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_SENTIMENTS,
  FEEDBACK_STATUSES,
  FEEDBACK_VISIBILITIES,
} from "../types/index.js";

export const FeedbackCategorySchema = z.enum(FEEDBACK_CATEGORIES);
export const FeedbackVisibilitySchema = z.enum(FEEDBACK_VISIBILITIES);
export const FeedbackSentimentSchema = z.enum(FEEDBACK_SENTIMENTS);
export const FeedbackStatusSchema = z.enum(FEEDBACK_STATUSES);

export const FeedbackSubmissionRequestSchema = z.object({
  category: FeedbackCategorySchema,
  visibility: FeedbackVisibilitySchema.optional(),
  title: z.string().trim().min(2, "Title is too short").max(200, "Title is too long"),
  message: z
    .string()
    .trim()
    .min(5, "Feedback message must be at least 5 characters")
    .max(5000, "Feedback is too long"),
  sentiment: FeedbackSentimentSchema.optional(),
  userEmail: z.string().trim().email("Invalid email address").optional().or(z.literal("")),
  userName: z.string().trim().max(100).optional(),
  tags: z.array(z.string().trim().max(50)).max(10).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const FeedbackCommentRequestSchema = z.object({
  content: z
    .string()
    .refine((content) => content.trim().length > 0, "Comment content cannot be empty"),
  authorName: z.string().optional(),
  authorEmail: z.string().optional(),
});

export const FeedbackStatusRequestSchema = z.object({ status: FeedbackStatusSchema });

export const FeedbackErrorResponseSchema = z.object({
  error: z.string(),
  requestId: z.string().optional(),
  statusCode: z.number().int().optional(),
  details: z.unknown().optional(),
  retryAfter: z.number().optional(),
});

export const FeedbackCommentSchema = z.object({
  id: z.string(),
  authorName: z.string(),
  authorEmail: z.string().optional(),
  content: z.string(),
  createdAt: z.number(),
});

export const FeedbackItemSchema = z.object({
  id: z.string(),
  userId: z.string(),
  userEmail: z.string().optional(),
  userName: z.string().optional(),
  category: FeedbackCategorySchema,
  visibility: FeedbackVisibilitySchema,
  sentiment: FeedbackSentimentSchema.optional(),
  title: z.string(),
  message: z.string(),
  tags: z.array(z.string()),
  metadata: z.record(z.string(), z.unknown()),
  status: FeedbackStatusSchema,
  likesCount: z.number().int().nonnegative(),
  comments: z.array(FeedbackCommentSchema),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const FeedbackNotificationResultSchema = z.object({
  accepted: z.boolean(),
  method: z.enum(["resend", "webhook", "not_configured", "failed"]),
});

export const FeedbackListResponseSchema = z.object({
  feedbacks: z.array(FeedbackItemSchema),
  targetEmailConfigured: z.string().optional(),
  canManageFeedback: z.boolean(),
});

export const FeedbackSubmissionResponseSchema = z.object({
  feedback: FeedbackItemSchema,
  targetEmailConfigured: z.string().optional(),
  notification: FeedbackNotificationResultSchema,
});

export const FeedbackCommentResponseSchema = z.object({ comment: FeedbackCommentSchema });
export const FeedbackLikeResponseSchema = z.object({
  likesCount: z.number().int().nonnegative(),
});
export const FeedbackStatusResponseSchema = z.object({ status: FeedbackStatusSchema });
