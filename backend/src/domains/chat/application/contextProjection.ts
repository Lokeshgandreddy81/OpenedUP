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

export const MAX_COMPACT_SUBAGENTS = 20;
export const MAX_COMPACT_IDLE_SUBAGENTS = 10;
const MAX_COMPACT_SUBAGENT_TITLE_CHARS = 120;

export interface CompactSubagentEntry {
  id: string;
  role: string;
  typeName?: string | undefined;
  status: string;
  objective?: string | undefined;
}

export interface ProjectConversationContextOptions {
  activeSubagents?: readonly CompactSubagentEntry[] | undefined;
  injectSubagentsWithoutCheckpoint?: boolean | undefined;
}

function cleanCompactText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function truncateCompactText(value: string, maxChars: number): string {
  const chars = Array.from(value);
  if (chars.length <= maxChars) return value;
  return `${chars.slice(0, Math.max(0, maxChars - 1)).join("")}…`;
}

function isActiveCompactSubagentStatus(status: string): boolean {
  const normalized = status.trim().toLowerCase();
  return normalized === "running" || normalized === "queued";
}

/**
 * Selects subagent summaries for compaction checkpoints: active (`running` or `queued`)
 * runs first, then up to {@link MAX_COMPACT_IDLE_SUBAGENTS} non-active runs, capped at
 * {@link MAX_COMPACT_SUBAGENTS} total.
 */
export function selectSubagentsForCompaction(
  runs: readonly CompactSubagentEntry[]
): CompactSubagentEntry[] {
  if (runs.length === 0) return [];
  const active: CompactSubagentEntry[] = [];
  const nonActive: CompactSubagentEntry[] = [];
  for (const run of runs) {
    if (isActiveCompactSubagentStatus(run.status)) {
      active.push(run);
    } else {
      nonActive.push(run);
    }
  }
  return [...active, ...nonActive.slice(0, MAX_COMPACT_IDLE_SUBAGENTS)].slice(
    0,
    MAX_COMPACT_SUBAGENTS
  );
}

/** Formats selected subagent entries as a `<subagents>` checkpoint block, or `""` when empty. */
export function formatSubagentsCheckpointBlock(runs: readonly CompactSubagentEntry[]): string {
  if (runs.length === 0) return "";
  const lines = runs.map((entry) => {
    const id = cleanCompactText(entry.id) || "unknown";
    const typeName = entry.typeName ? cleanCompactText(entry.typeName) : "";
    const status = cleanCompactText(entry.status) || "unknown";
    const details = [typeName, status].filter(Boolean).join(", ");
    const rawTitle = cleanCompactText(entry.objective ?? "") || cleanCompactText(entry.role);
    const title = rawTitle ? truncateCompactText(rawTitle, MAX_COMPACT_SUBAGENT_TITLE_CHARS) : "";
    const head = `- ${id} (${details})`;
    return title ? `${head}: ${title}` : head;
  });
  return ["<subagents>", ...lines, "</subagents>"].join("\n");
}

/** Keeps the visible transcript intact while reducing model input to a checkpoint plus recent turns. */
export function projectConversationContext(
  messages: ChatMessage[],
  checkpoint: ConversationCheckpoint | null,
  options?: ProjectConversationContextOptions
): ChatMessage[] {
  if (!checkpoint) {
    if (options?.injectSubagentsWithoutCheckpoint && options.activeSubagents?.length) {
      const subagentsBlock = formatSubagentsCheckpointBlock(
        selectSubagentsForCompaction(options.activeSubagents)
      );
      if (subagentsBlock) {
        return [{ role: "assistant", content: subagentsBlock }, ...messages];
      }
    }
    return messages;
  }
  const recent = messages.filter(
    (message) =>
      message.sequence === undefined || message.sequence > checkpoint.coveredThroughSequence
  );
  const baseContent = `[Conversation checkpoint — earlier context summarized]\n${checkpoint.summary}`;
  const hasExistingSubagents = checkpoint.summary.includes("<subagents>");
  const subagentsBlock =
    !hasExistingSubagents && options?.activeSubagents?.length
      ? formatSubagentsCheckpointBlock(selectSubagentsForCompaction(options.activeSubagents))
      : "";
  const checkpointMessage: ChatMessage = {
    role: "assistant",
    content: subagentsBlock ? `${baseContent.trimEnd()}\n\n${subagentsBlock}` : baseContent,
  };
  return [checkpointMessage, ...recent];
}
