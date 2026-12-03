export const MAX_PROMPT_HISTORY = 100;

export interface PromptHistoryNavState {
  entries: readonly string[];
  index: number;
  draft: string;
}

export interface PromptHistoryStepResult {
  index: number;
  draft: string;
  text: string;
}

export function prependPromptHistory(
  entries: readonly string[],
  prompt: string
): string[] {
  const normalized = prompt.trim();
  if (!normalized) return [...entries];
  if (entries[0] === normalized) return [...entries];
  return [normalized, ...entries].slice(0, MAX_PROMPT_HISTORY);
}

export function navigatePromptHistory(
  state: PromptHistoryNavState,
  direction: "up" | "down",
  currentText: string
): PromptHistoryStepResult | null {
  const { entries, index, draft } = state;
  if (entries.length === 0) return null;

  if (direction === "up") {
    if (index < 0) {
      return {
        index: 0,
        draft: currentText,
        text: entries[0]!,
      };
    }
    const nextIndex = Math.min(entries.length - 1, index + 1);
    if (nextIndex === index) return null;
    return {
      index: nextIndex,
      draft,
      text: entries[nextIndex]!,
    };
  }

  // direction === "down"
  if (index < 0) return null;
  if (index === 0) {
    return {
      index: -1,
      draft: "",
      text: draft,
    };
  }
  const nextIndex = index - 1;
  return {
    index: nextIndex,
    draft,
    text: entries[nextIndex]!,
  };
}

export function canNavigateHistoryOnKey(
  key: "ArrowUp" | "ArrowDown",
  text: string,
  selectionStart: number,
  selectionEnd: number,
  isHistoryBrowsing: boolean
): boolean {
  if (selectionStart !== selectionEnd) return false;
  if (text.length === 0) return key === "ArrowUp";
  if (!isHistoryBrowsing) return false;
  if (key === "ArrowUp") return !text.slice(0, selectionStart).includes("\n");
  return !text.slice(selectionStart).includes("\n");
}

const STORAGE_KEY_PREFIX = "sara_prompt_history_v1:";

export function loadPromptHistory(userId: string | null | undefined): string[] {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${userId ?? "anon"}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .slice(0, MAX_PROMPT_HISTORY);
  } catch {
    return [];
  }
}

export function savePromptHistory(
  userId: string | null | undefined,
  entries: readonly string[]
): void {
  try {
    window.localStorage.setItem(
      `${STORAGE_KEY_PREFIX}${userId ?? "anon"}`,
      JSON.stringify(entries.slice(0, MAX_PROMPT_HISTORY))
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
