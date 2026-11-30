import type { ChatAttachmentFile } from "../../../app/files/chatAttachments";
import type { AiModelId, EffortLevel } from "../../chat/components/chatTypes";

export interface ChapterChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
  model?: AiModelId;
  effort?: EffortLevel;
  attachments?: ChatAttachmentFile[];
  attachmentsUnavailable?: boolean;
  analysisMode?: "compare-sources" | "knowledge-map" | "answer-review";
  citations?: Array<{
    id: string;
    pageNumber?: number;
    sourceName?: string;
    /** Bounded source text snapshot; old saved messages may not have one. */
    excerpt?: string;
  }>;
  findings?: ChapterChatFinding[];
  knowledgeMap?: ChapterKnowledgeMap;
  answerReview?: ChapterAnswerReview;
  action?: "connect-provider" | "check-provider-connection";
  abstained?: boolean;
  isStreaming?: boolean;
  generationStatus?: "stopped" | "error";
}

export interface ChapterChatFinding {
  kind: "agreement" | "disagreement" | "open_question";
  statement: string;
  sourceIds: string[];
}

export interface ChapterKnowledgeMap {
  nodes: Array<{ id: string; label: string; kind: string }>;
  edges: Array<{ from: string; to: string; relation: string; sourceIds: string[] }>;
}

export interface ChapterAnswerReview {
  summary: string;
  supportedPoints: Array<{ statement: string; sourceIds: string[] }>;
  missingInformation: string[];
}

export interface ChapterChatThread {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChapterChatMessage[];
}

export interface ChapterChatThreadCollection {
  activeThreadId: string;
  threads: ChapterChatThread[];
}

export function chapterChatThreadTitle(messages: ChapterChatMessage[], fallback = "New chat") {
  const firstQuestion = messages.find((message) => message.role === "user")?.content;
  if (!firstQuestion?.trim()) return fallback;
  const title = firstQuestion.replace(/\s+/g, " ").trim();
  return title.length > 48 ? `${title.slice(0, 47).trimEnd()}…` : title;
}

export function createChapterChatThread(
  messages: ChapterChatMessage[] = [],
  options: { id?: string; title?: string; now?: number } = {}
): ChapterChatThread {
  return {
    id: options.id ?? crypto.randomUUID(),
    title: options.title ?? chapterChatThreadTitle(messages),
    updatedAt: options.now ?? Date.now(),
    messages: messages.slice(-80),
  };
}

export function createChapterChatThreadCollection(
  messages: ChapterChatMessage[] = [],
  options: { now?: number; id?: string } = {}
): ChapterChatThreadCollection {
  const thread = createChapterChatThread(messages, {
    id: options.id,
    now: options.now,
  });
  return { activeThreadId: thread.id, threads: [thread] };
}

function isChapterChatMessage(value: unknown): value is ChapterChatMessage {
  if (!value || typeof value !== "object") return false;
  const message = value as Partial<ChapterChatMessage>;
  return (
    typeof message.id === "string" &&
    (message.role === "user" || message.role === "assistant") &&
    typeof message.content === "string"
  );
}

function validMessages(value: unknown): ChapterChatMessage[] {
  return Array.isArray(value) ? value.filter(isChapterChatMessage).slice(-80) : [];
}

export function restoreChapterChatThreadCollection(
  value: unknown,
  fallbackMessages: ChapterChatMessage[],
  options: { now?: number } = {}
): ChapterChatThreadCollection {
  const now = options.now ?? Date.now();
  if (Array.isArray(value)) {
    const legacyMessages = validMessages(value);
    return createChapterChatThreadCollection(
      legacyMessages.length ? legacyMessages : validMessages(fallbackMessages),
      {
        now,
      }
    );
  }

  if (value && typeof value === "object") {
    const stored = value as Partial<ChapterChatThreadCollection>;
    const threads = Array.isArray(stored.threads)
      ? stored.threads.flatMap((item) => {
          if (!item || typeof item !== "object") return [];
          const candidate = item as Partial<ChapterChatThread>;
          if (typeof candidate.id !== "string" || typeof candidate.title !== "string") return [];
          return [
            {
              id: candidate.id,
              title: candidate.title.trim() || "New chat",
              updatedAt:
                typeof candidate.updatedAt === "number" && Number.isFinite(candidate.updatedAt)
                  ? candidate.updatedAt
                  : now,
              messages: validMessages(candidate.messages),
            },
          ];
        })
      : [];
    if (threads.length) {
      const activeThreadId = threads.some((thread) => thread.id === stored.activeThreadId)
        ? stored.activeThreadId!
        : threads[0]!.id;
      return { activeThreadId, threads };
    }
  }

  return createChapterChatThreadCollection(validMessages(fallbackMessages), {
    now,
  });
}

export function activeChapterChatThread(collection: ChapterChatThreadCollection) {
  return (
    collection.threads.find((thread) => thread.id === collection.activeThreadId) ??
    collection.threads[0]
  );
}

export function updateChapterChatThreadMessages(
  collection: ChapterChatThreadCollection,
  threadId: string,
  messages: ChapterChatMessage[],
  now = Date.now()
): ChapterChatThreadCollection {
  return {
    ...collection,
    threads: collection.threads.map((thread) =>
      thread.id === threadId
        ? {
            ...thread,
            title: thread.title === "New chat" ? chapterChatThreadTitle(messages) : thread.title,
            updatedAt: now,
            messages: messages.slice(-80),
          }
        : thread
    ),
  };
}

export function addChapterChatThread(
  collection: ChapterChatThreadCollection,
  now = Date.now()
): ChapterChatThreadCollection {
  const thread = createChapterChatThread([], { now });
  return { activeThreadId: thread.id, threads: [thread, ...collection.threads] };
}

export function selectChapterChatThread(
  collection: ChapterChatThreadCollection,
  threadId: string
): ChapterChatThreadCollection {
  return collection.threads.some((thread) => thread.id === threadId)
    ? { ...collection, activeThreadId: threadId }
    : collection;
}

export function renameChapterChatThread(
  collection: ChapterChatThreadCollection,
  threadId: string,
  title: string,
  now = Date.now()
): ChapterChatThreadCollection {
  const cleanTitle = title.replace(/\s+/g, " ").trim().slice(0, 60);
  if (!cleanTitle) return collection;
  return {
    ...collection,
    threads: collection.threads.map((thread) =>
      thread.id === threadId ? { ...thread, title: cleanTitle, updatedAt: now } : thread
    ),
  };
}

export function clearChapterChatThread(
  collection: ChapterChatThreadCollection,
  threadId: string,
  now = Date.now()
): ChapterChatThreadCollection {
  return {
    ...collection,
    threads: collection.threads.map((thread) =>
      thread.id === threadId ? { ...thread, messages: [], updatedAt: now } : thread
    ),
  };
}

export function deleteChapterChatThread(
  collection: ChapterChatThreadCollection,
  threadId: string,
  now = Date.now()
): ChapterChatThreadCollection {
  const remainingThreads = collection.threads.filter((thread) => thread.id !== threadId);
  if (remainingThreads.length === collection.threads.length) return collection;
  if (remainingThreads.length === 0) {
    return createChapterChatThreadCollection([], { now });
  }
  return {
    activeThreadId:
      collection.activeThreadId === threadId ? remainingThreads[0]!.id : collection.activeThreadId,
    threads: remainingThreads,
  };
}

export function chapterChatThreadsForStorage(collection: ChapterChatThreadCollection) {
  return {
    ...collection,
    threads: collection.threads.map((thread) => ({
      ...thread,
      messages: thread.messages.map((message) => {
        const settledMessage = message.isStreaming
          ? {
              ...message,
              content: message.content || "Response stopped. You can try again.",
              isStreaming: false,
              generationStatus: "stopped" as const,
            }
          : message;
        if (!settledMessage.attachments?.length) return settledMessage;
        return {
          ...settledMessage,
          attachments: settledMessage.attachments.map(({ id, name, size, type, uploadedAt }) => ({
            id,
            name,
            size,
            ...(type ? { type } : {}),
            ...(uploadedAt ? { uploadedAt } : {}),
          })),
          attachmentsUnavailable: true,
        };
      }),
    })),
  };
}
