import type { ChatQuote } from "../components/chatTypes";

export function formatQuoteLocationLabel(
  quote: Pick<ChatQuote, "sourceLabel" | "language" | "startLine" | "endLine">
): string | null {
  if (typeof quote.startLine === "number") {
    const scope = quote.language || quote.sourceLabel || "Code";
    const range =
      typeof quote.endLine === "number" && quote.endLine > quote.startLine
        ? `L${quote.startLine}–L${quote.endLine}`
        : `L${quote.startLine}`;
    return `${scope} · ${range}`;
  }
  return quote.sourceLabel ?? null;
}

export function addUniqueQuote(quotes: readonly ChatQuote[], next: ChatQuote): ChatQuote[] {
  const normalized = next.text.trim();
  if (!normalized) return [...quotes];
  const exists = quotes.some(
    (item) =>
      item.text.trim() === normalized &&
      (item.sourceMessageId ?? "") === (next.sourceMessageId ?? "") &&
      (item.startLine ?? null) === (next.startLine ?? null) &&
      (item.endLine ?? null) === (next.endLine ?? null)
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
      const loc = formatQuoteLocationLabel(quote);
      const header =
        typeof quote.startLine === "number"
          ? `[Comment — ${loc}]`
          : loc
            ? `[Quote — ${loc}]`
            : "[Quoted context]";
      const quotedLines = quote.text
        .split("\n")
        .map((line) => `> ${line}`)
        .join("\n");
      const trimmedNote = quote.note?.trim();
      return trimmedNote
        ? `${header}\n${quotedLines}\nNote: ${trimmedNote}`
        : `${header}\n${quotedLines}`;
    })
    .join("\n\n");
  const trimmed = text.trim();
  return trimmed ? `${formattedQuotes}\n\n${trimmed}` : formattedQuotes;
}
