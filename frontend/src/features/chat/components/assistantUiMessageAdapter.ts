import type { ChatMessage } from "./chatTypes";

/** Text-only shape accepted by assistant-ui's ExternalStoreRuntime converter. */
export interface AssistantUiMessageLike {
  id: string;
  role: "user" | "assistant";
  content: string | readonly { type: "text"; text: string }[];
  createdAt?: Date;
}

/** Projects a Sara message into assistant-ui's external-store message contract. */
export function toAssistantUiMessage(message: ChatMessage): AssistantUiMessageLike | null {
  if (!message.id.trim() || (message.attachments?.length ?? 0) > 0) return null;
  const createdAt = message.timestamp ? new Date(message.timestamp) : undefined;
  if (createdAt && Number.isNaN(createdAt.getTime())) return null;

  return {
    id: message.id,
    role: message.role,
    content: [{ type: "text", text: message.content }],
    ...(createdAt ? { createdAt } : {}),
  };
}

/** Imports only plain text assistant-ui messages; unsupported parts are never discarded. */
export function fromAssistantUiMessage(value: unknown): ChatMessage | null {
  if (!value || typeof value !== "object") return null;
  const message = value as Record<string, unknown>;
  if (
    typeof message.id !== "string" ||
    !message.id.trim() ||
    (message.role !== "user" && message.role !== "assistant") ||
    (message.attachments !== undefined &&
      (!Array.isArray(message.attachments) || message.attachments.length > 0))
  ) {
    return null;
  }

  let content: string;
  if (typeof message.content === "string") {
    content = message.content;
  } else if (Array.isArray(message.content)) {
    const parts: string[] = [];
    for (const part of message.content) {
      if (!part || typeof part !== "object") return null;
      const candidate = part as Record<string, unknown>;
      if (candidate.type !== "text" || typeof candidate.text !== "string") return null;
      parts.push(candidate.text);
    }
    content = parts.join("");
  } else {
    return null;
  }

  const createdAt = message.createdAt;
  if (
    createdAt !== undefined &&
    (!(createdAt instanceof Date) || Number.isNaN(createdAt.getTime()))
  ) {
    return null;
  }

  return {
    id: message.id,
    role: message.role,
    content,
    ...(createdAt ? { timestamp: createdAt.toISOString() } : {}),
  };
}
