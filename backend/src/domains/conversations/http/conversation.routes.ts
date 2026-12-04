import { Router } from "express";
import {
  AppendConversationMessageRequestSchema,
  CreateConversationRequestSchema,
  ForkConversationRequestSchema,
  UpdateConversationMessageAttachmentsRequestSchema,
  UpdateConversationRequestSchema,
} from "@charan-interiors/contracts";
import { validateBody } from "../../../platform/http/middleware/validate.js";
import { ChatRequestSchema } from "@charan-interiors/contracts";
import { asyncHandler } from "../../../platform/http/middleware/asyncHandler.js";
import {
  appendConversationMessage,
  createConversation,
  deleteConversation,
  deleteMessagesFrom,
  forkConversation,
  getConversationMessageAttachment,
  getConversation,
  listConversations,
  searchConversations,
  updateConversation,
  updateConversationMessageAttachments,
} from "./conversation.controller.js";
import { compactConversation } from "../../chat/http/chat.controller.js";

export const conversationRouter = Router();
conversationRouter.get("/", asyncHandler(listConversations));
conversationRouter.get("/search", asyncHandler(searchConversations));
conversationRouter.post(
  "/",
  validateBody(CreateConversationRequestSchema),
  asyncHandler(createConversation)
);
conversationRouter.get("/:id", asyncHandler(getConversation));
conversationRouter.post(
  "/:id/compact",
  validateBody(ChatRequestSchema),
  asyncHandler(compactConversation)
);
conversationRouter.post(
  "/:id/fork",
  validateBody(ForkConversationRequestSchema),
  asyncHandler(forkConversation)
);
conversationRouter.patch(
  "/:id",
  validateBody(UpdateConversationRequestSchema),
  asyncHandler(updateConversation)
);
conversationRouter.delete("/:id", asyncHandler(deleteConversation));
conversationRouter.delete("/:id/messages/:messageId", asyncHandler(deleteMessagesFrom));
conversationRouter.get(
  "/:id/messages/:messageId/attachments/:attachmentIndex",
  asyncHandler(getConversationMessageAttachment)
);
conversationRouter.patch(
  "/:id/messages/:messageId/attachments",
  validateBody(UpdateConversationMessageAttachmentsRequestSchema),
  asyncHandler(updateConversationMessageAttachments)
);
conversationRouter.post(
  "/:id/messages",
  validateBody(AppendConversationMessageRequestSchema),
  asyncHandler(appendConversationMessage)
);
