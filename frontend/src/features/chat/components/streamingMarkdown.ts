type InlineMarker = "**" | "~~" | "*" | "`";

function isEscaped(value: string, index: number): boolean {
  let slashCount = 0;
  for (let cursor = index - 1; cursor >= 0 && value[cursor] === "\\"; cursor -= 1) {
    slashCount += 1;
  }
  return slashCount % 2 === 1;
}

function canOpen(value: string, index: number, marker: InlineMarker): boolean {
  const next = value[index + marker.length];
  if (!next || /\s/.test(next)) return false;
  if (
    marker === "*" &&
    /[\p{L}\p{N}]/u.test(value[index - 1] ?? "") &&
    /[\p{L}\p{N}]/u.test(next)
  ) {
    return false;
  }
  const previous = value[index - 1];
  return marker === "**" || !previous || /[\s([{<"'“‘—–-]/.test(previous);
}

function canClose(value: string, index: number, marker: InlineMarker): boolean {
  const previous = value[index - 1];
  if (!previous || /\s/.test(previous)) return false;
  const next = value[index + marker.length];
  return !next || /[\s.,!?;:)}\]}>"'”’—–-]/.test(next);
}

export function completeStreamingInlineMarkdown(value: string): string {
  const openMarkers: Array<{ marker: InlineMarker; index: number }> = [];
  let inCode = false;
  let index = 0;

  while (index < value.length) {
    if (!inCode && value[index] === "\\") {
      index += 2;
      continue;
    }

    if (value[index] === "]" && value[index + 1] === "(") {
      const destinationEnd = value.indexOf(")", index + 2);
      if (destinationEnd === -1) break;
      index = destinationEnd + 1;
      continue;
    }

    if (value[index] === "`" && value[index - 1] !== "`") {
      if (value[index + 1] === "`") return value;
      if (inCode) {
        inCode = false;
        if (openMarkers.at(-1)?.marker === "`") openMarkers.pop();
        else return value;
      } else {
        inCode = true;
        openMarkers.push({ marker: "`", index });
      }
      index += 1;
      continue;
    }
    if (inCode) {
      index += 1;
      continue;
    }

    const markerRun = value.slice(index).match(/^(\*+|~+)/)?.[0] ?? "";
    if ((markerRun.startsWith("*") && markerRun.length > 2) || markerRun === "~") return value;
    const marker: InlineMarker | null = markerRun === "**"
      ? "**"
      : markerRun === "*"
        ? "*"
        : markerRun === "~~"
          ? "~~"
          : null;
    if (!marker || isEscaped(value, index)) {
      index += 1;
      continue;
    }

    const top = openMarkers.at(-1);
    if (top?.marker === marker && canClose(value, index, marker)) {
      openMarkers.pop();
    } else if (openMarkers.some((open) => open.marker === marker)) {
      return value;
    } else if (canOpen(value, index, marker)) {
      openMarkers.push({ marker, index });
    }
    index += markerRun.length;
  }

  if (openMarkers.length !== 1) return value;
  const open = openMarkers[0]!;
  if (!canClose(value, value.length, open.marker)) return value;
  return value + open.marker;
}
