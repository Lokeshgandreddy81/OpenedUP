import type { ChatMessage } from "../components/chatTypes";

export interface InThreadMessageMatch {
  messageId: string;
  role: "user" | "assistant";
  occurrenceCount: number;
}

export interface InThreadFindResult {
  matchedMessageIds: ReadonlySet<string>;
  matches: readonly InThreadMessageMatch[];
  totalOccurrences: number;
}

/** Counts non-overlapping case-insensitive occurrences without compiling regular expressions. */
export function countCaseInsensitiveOccurrences(haystack: string, needle: string): number {
  const normalizedNeedle = needle.toLowerCase();
  if (!normalizedNeedle || !haystack) {
    return 0;
  }

  const normalizedHaystack = haystack.toLowerCase();
  let count = 0;
  let cursor = 0;

  while (cursor <= normalizedHaystack.length - normalizedNeedle.length) {
    const matchIndex = normalizedHaystack.indexOf(normalizedNeedle, cursor);
    if (matchIndex === -1) {
      break;
    }
    count += 1;
    cursor = matchIndex + normalizedNeedle.length;
  }

  return count;
}

/** Finds all transcript messages matching the trimmed query in content or attachment filenames. */
export function findMatchesInMessages(
  messages: readonly ChatMessage[],
  query: string
): InThreadFindResult {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      matchedMessageIds: new Set<string>(),
      matches: [],
      totalOccurrences: 0,
    };
  }

  const lower = trimmed.toLowerCase();
  const matchedMessageIds = new Set<string>();
  const matches: InThreadMessageMatch[] = [];
  let totalOccurrences = 0;

  for (const message of messages) {
    let occurrenceCount = countCaseInsensitiveOccurrences(message.content, trimmed);
    if (
      occurrenceCount === 0 &&
      message.attachments?.some((attachment) => attachment.name.toLowerCase().includes(lower))
    ) {
      occurrenceCount = 1;
    }

    if (occurrenceCount > 0) {
      matchedMessageIds.add(message.id);
      matches.push({
        messageId: message.id,
        role: message.role,
        occurrenceCount,
      });
      totalOccurrences += occurrenceCount;
    }
  }

  return {
    matchedMessageIds,
    matches,
    totalOccurrences,
  };
}

/** Advances or rewinds the active match index within [0, matchCount - 1], returning -1 when empty. */
export function stepFindMatchIndex(
  currentIndex: number,
  matchCount: number,
  direction: "next" | "prev"
): number {
  if (!Number.isFinite(matchCount) || matchCount <= 0) {
    return -1;
  }

  const total = Math.trunc(matchCount);
  if (total <= 0) {
    return -1;
  }

  if (!Number.isFinite(currentIndex) || currentIndex < 0 || currentIndex >= total) {
    return direction === "next" ? 0 : total - 1;
  }

  const normalizedIndex = Math.trunc(currentIndex);
  if (direction === "next") {
    return (normalizedIndex + 1) % total;
  }

  return (normalizedIndex - 1 + total) % total;
}
