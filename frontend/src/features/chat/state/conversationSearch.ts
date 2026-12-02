import type { ConversationSearchHit } from "@charan-interiors/contracts";
import type { ChatConversation, ChatMessage } from "../components/chatTypes";

export interface SidebarSearchEntry {
  conversationId: string;
  title: string;
  isPinned: boolean;
  matchType: "title" | "message";
  messageId?: string;
  messageRole?: "user" | "assistant";
  snippet?: string;
}

const MAX_HIGHLIGHT_MATCHES = 256;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Extracts a whitespace-normalized excerpt centered around the first case-insensitive match. */
export function extractLocalSearchSnippet(text: string, query: string, maxLength = 120): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return "";

  const effectiveMaxLength = Number.isFinite(maxLength)
    ? Math.max(1, Math.trunc(maxLength))
    : 120;
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return normalized.length <= effectiveMaxLength
      ? normalized
      : `${normalized.slice(0, effectiveMaxLength).trimEnd()}…`;
  }

  const matchIndex = normalized.toLowerCase().indexOf(needle);
  if (matchIndex === -1 || normalized.length <= effectiveMaxLength) {
    return normalized.length <= effectiveMaxLength
      ? normalized
      : `${normalized.slice(0, effectiveMaxLength).trimEnd()}…`;
  }

  const halfContext = Math.max(0, Math.floor((effectiveMaxLength - needle.length) / 2));
  let start = Math.max(0, matchIndex - halfContext);
  let end = start + effectiveMaxLength;
  if (end > normalized.length) {
    end = normalized.length;
    start = Math.max(0, end - effectiveMaxLength);
  }

  const prefix = start > 0 ? "…" : "";
  const suffix = end < normalized.length ? "…" : "";
  return `${prefix}${normalized.slice(start, end).trim()}${suffix}`;
}

/** Splits text into plain segments flagging case-insensitive matches for safe React rendering. */
export function splitHighlightedText(
  text: string,
  query: string
): Array<{ text: string; matched: boolean }> {
  const trimmedQuery = query.trim();
  if (!trimmedQuery || !text) {
    return [{ text, matched: false }];
  }

  const lowerText = text.toLowerCase();
  const lowerNeedle = trimmedQuery.toLowerCase();

  // Fall back to escaped regex if Unicode case folding alters character indices (e.g. İ).
  if (lowerText.length !== text.length || lowerNeedle.length !== trimmedQuery.length) {
    const pattern = new RegExp(escapeRegExp(trimmedQuery), "gi");
    const segments: Array<{ text: string; matched: boolean }> = [];
    let cursor = 0;
    let matchCount = 0;

    for (const match of text.matchAll(pattern)) {
      const matchIndex = match.index ?? -1;
      if (matchIndex < 0 || match[0].length === 0) continue;
      if (matchIndex > cursor) {
        segments.push({ text: text.slice(cursor, matchIndex), matched: false });
      }
      segments.push({ text: match[0], matched: true });
      cursor = matchIndex + match[0].length;
      matchCount += 1;
      if (matchCount >= MAX_HIGHLIGHT_MATCHES) break;
    }

    if (cursor < text.length) {
      segments.push({ text: text.slice(cursor), matched: false });
    }
    return segments.length > 0 ? segments : [{ text, matched: false }];
  }

  const segments: Array<{ text: string; matched: boolean }> = [];
  let cursor = 0;
  let matchCount = 0;

  while (cursor < text.length) {
    const matchIndex = lowerText.indexOf(lowerNeedle, cursor);
    if (matchIndex === -1 || matchCount >= MAX_HIGHLIGHT_MATCHES) {
      segments.push({ text: text.slice(cursor), matched: false });
      break;
    }
    if (matchIndex > cursor) {
      segments.push({ text: text.slice(cursor, matchIndex), matched: false });
    }
    segments.push({
      text: text.slice(matchIndex, matchIndex + trimmedQuery.length),
      matched: true,
    });
    cursor = matchIndex + trimmedQuery.length;
    matchCount += 1;
  }

  return segments.length > 0 ? segments : [{ text, matched: false }];
}

/** Merges local in-memory conversation matches with remote search hits by conversationId. */
export function mergeConversationSearchResults(input: {
  query: string;
  conversations: readonly ChatConversation[];
  remoteResults?: readonly ConversationSearchHit[];
}): SidebarSearchEntry[] {
  const trimmedQuery = input.query.trim();
  if (!trimmedQuery) return [];

  const lowerQuery = trimmedQuery.toLowerCase();
  const entriesByConversation = new Map<string, SidebarSearchEntry>();
  const archivedConversationIds = new Set<string>();
  const localConversationsById = new Map<string, ChatConversation>();

  for (const conv of input.conversations) {
    localConversationsById.set(conv.id, conv);
    if (conv.isArchived) {
      archivedConversationIds.add(conv.id);
      continue;
    }

    let matchedMessage: ChatMessage | undefined;
    for (let i = conv.messages.length - 1; i >= 0; i -= 1) {
      const message = conv.messages[i];
      if (message && message.content.toLowerCase().includes(lowerQuery)) {
        matchedMessage = message;
        break;
      }
    }

    if (matchedMessage) {
      entriesByConversation.set(conv.id, {
        conversationId: conv.id,
        title: conv.title,
        isPinned: Boolean(conv.isPinned),
        matchType: "message",
        messageId: matchedMessage.id,
        messageRole: matchedMessage.role,
        snippet: extractLocalSearchSnippet(matchedMessage.content, trimmedQuery),
      });
      continue;
    }

    if (conv.title.toLowerCase().includes(lowerQuery)) {
      entriesByConversation.set(conv.id, {
        conversationId: conv.id,
        title: conv.title,
        isPinned: Boolean(conv.isPinned),
        matchType: "title",
      });
    }
  }

  for (const hit of input.remoteResults ?? []) {
    if (hit.isArchived || archivedConversationIds.has(hit.conversationId)) {
      continue;
    }

    const localConv = localConversationsById.get(hit.conversationId);
    const remoteEntry: SidebarSearchEntry = {
      conversationId: hit.conversationId,
      title: localConv?.title || hit.title,
      isPinned: localConv?.isPinned ?? hit.isPinned,
      matchType: hit.matchType,
      ...(hit.matchType === "message"
        ? {
            ...(hit.messageId !== undefined ? { messageId: hit.messageId } : {}),
            ...(hit.messageRole !== undefined ? { messageRole: hit.messageRole } : {}),
            snippet: hit.snippet,
          }
        : {}),
    };

    const existing = entriesByConversation.get(hit.conversationId);
    if (!existing) {
      entriesByConversation.set(hit.conversationId, remoteEntry);
      continue;
    }

    if (existing.matchType === "title" && remoteEntry.matchType === "message") {
      entriesByConversation.set(hit.conversationId, remoteEntry);
    }
  }

  return Array.from(entriesByConversation.values()).sort(
    (a, b) => Number(b.isPinned) - Number(a.isPinned)
  );
}
