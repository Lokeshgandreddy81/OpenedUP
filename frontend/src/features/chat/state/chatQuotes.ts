import type { ChatQuote } from "../components/chatTypes";

export function addUniqueQuote(
  quotes: readonly ChatQuote[],
  next: ChatQuote
): ChatQuote[] {
  const normalized = next.text.trim();
  if (!normalized) return [...quotes];
  const exists = quotes.some(
    (item) =>
      item.text.trim() === normalized &&
      (item.sourceMessageId ?? "") === (next.sourceMessageId ?? "")
  );
  if (exists) return [...quotes];
  return [...quotes, { ...next, text: normalized }];
}

export function buildPromptWithQuotes(
  text: string,
  quotes: readonly ChatQuote[] | undefined
): string {
  if (!quotes || quotes.length === 0) return text;
  const formattedQuotes = quotes
    .map((quote) => {
      const header = quote.sourceLabel ? `[Quote — ${quote.sourceLabel}]` : "[Quoted context]";
      const quotedLines = quote.text
        .split("\n")
        .map((line) => `> ${line}`)
        .join("\n");
      return `${header}\n${quotedLines}`;
    })
    .join("\n\n");
  const trimmed = text.trim();
  return trimmed ? `${formattedQuotes}\n\n${trimmed}` : formattedQuotes;
}
