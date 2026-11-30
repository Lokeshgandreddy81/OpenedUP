import type { ChatMessage } from "@charan-interiors/contracts";
import type {
  ConversationCheckpoint,
  StoredMessage,
} from "../../conversations/repositories/conversationRepository.js";

export function selectMessagesForCompaction(
  messages: StoredMessage[],
  checkpoint: ConversationCheckpoint | null,
  retainRecent = 8
): StoredMessage[] {
  const afterCheckpoint = messagesAfterCheckpoint(messages, checkpoint);
  return afterCheckpoint.slice(0, Math.max(0, afterCheckpoint.length - retainRecent));
}

export function messagesAfterCheckpoint(
  messages: StoredMessage[],
  checkpoint: ConversationCheckpoint | null
): StoredMessage[] {
  return checkpoint
    ? messages.filter((message) => message.sequence > checkpoint.coveredThroughSequence)
    : messages;
}

/** Keeps the visible transcript intact while reducing model input to a checkpoint plus recent turns. */
export function projectConversationContext(
  messages: ChatMessage[],
  checkpoint: ConversationCheckpoint | null
): ChatMessage[] {
  if (!checkpoint) return messages;
  const recent = messages.filter(
    (message) => message.sequence === undefined || message.sequence > checkpoint.coveredThroughSequence
  );
  const checkpointMessage: ChatMessage = {
    role: "assistant",
    content: `[Conversation checkpoint — earlier context summarized]\n${checkpoint.summary}`,
  };
  return [checkpointMessage, ...recent];
}
