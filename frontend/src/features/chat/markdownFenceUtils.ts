export interface MarkdownFence {
  character: "`" | "~";
  length: number;
  info: string;
}

export function parseMarkdownFence(line: string): MarkdownFence | null {
  const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
  if (!match) return null;
  const marker = match[1] ?? "";
  const info = match[2] ?? "";
  if (marker.startsWith("`") && info.includes("`")) return null;
  return { character: marker[0] as "`" | "~", length: marker.length, info };
}

export function isMarkdownFenceClose(line: string, fence: MarkdownFence): boolean {
  const marker = fence.character === "`" ? "`" : "~";
  return new RegExp(`^ {0,3}${marker}{${fence.length},}\\s*$`).test(line);
}

export function isMarkdownFenceOpen(line: string): boolean {
  return parseMarkdownFence(line) !== null;
}

export function collectMarkdownSectionHeadings(
  lines: string[]
): Array<{ line: number; text: string }> {
  const headings: Array<{ line: number; text: string }> = [];
  let activeFence: MarkdownFence | null = null;

  lines.forEach((line, index) => {
    if (activeFence) {
      if (isMarkdownFenceClose(line, activeFence)) activeFence = null;
      return;
    }

    const opening = parseMarkdownFence(line);
    if (opening) {
      activeFence = opening;
      return;
    }

    const match = /^ {0,3}(#{1,3})\s+(.+)$/.exec(line);
    if (match?.[2]) headings.push({ line: index, text: match[2] });
  });

  return headings;
}
