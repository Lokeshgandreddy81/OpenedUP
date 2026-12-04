export interface ArtifactDiffLine {
  kind: "same" | "added" | "removed";
  text: string;
}

export interface ArtifactSplitDiffRow {
  left?: {
    lineNumber: number;
    text: string;
    kind: "same" | "removed";
  };
  right?: {
    lineNumber: number;
    text: string;
    kind: "same" | "added";
  };
}

export interface ArtifactDiff {
  lines: ArtifactDiffLine[];
  splitRows: ArtifactSplitDiffRow[];
  addedCount: number;
  removedCount: number;
  tooLarge: boolean;
}

const MAX_DIFF_LINES = 1_200;

export function diffArtifactContent(before: string, after: string): ArtifactDiff {
  const oldLines = before.split("\n");
  const newLines = after.split("\n");
  if (oldLines.length + newLines.length > MAX_DIFF_LINES * 2) {
    return { lines: [], splitRows: [], addedCount: 0, removedCount: 0, tooLarge: true };
  }

  const rows = oldLines.length + 1;
  const columns = newLines.length + 1;
  const lcs = Array.from({ length: rows }, () => new Uint16Array(columns));
  for (let oldIndex = oldLines.length - 1; oldIndex >= 0; oldIndex -= 1) {
    const row = lcs[oldIndex]!;
    const nextRow = lcs[oldIndex + 1]!;
    for (let newIndex = newLines.length - 1; newIndex >= 0; newIndex -= 1) {
      row[newIndex] =
        oldLines[oldIndex] === newLines[newIndex]
          ? nextRow[newIndex + 1]! + 1
          : Math.max(nextRow[newIndex]!, row[newIndex + 1]!);
    }
  }

  const lines: ArtifactDiffLine[] = [];
  let oldIndex = 0;
  let newIndex = 0;
  while (oldIndex < oldLines.length && newIndex < newLines.length) {
    if (oldLines[oldIndex] === newLines[newIndex]) {
      lines.push({ kind: "same", text: oldLines[oldIndex]! });
      oldIndex += 1;
      newIndex += 1;
    } else if (lcs[oldIndex + 1]![newIndex]! >= lcs[oldIndex]![newIndex + 1]!) {
      lines.push({ kind: "removed", text: oldLines[oldIndex++]! });
    } else {
      lines.push({ kind: "added", text: newLines[newIndex++]! });
    }
  }
  while (oldIndex < oldLines.length) lines.push({ kind: "removed", text: oldLines[oldIndex++]! });
  while (newIndex < newLines.length) lines.push({ kind: "added", text: newLines[newIndex++]! });

  let addedCount = 0;
  let removedCount = 0;
  const splitRows: ArtifactSplitDiffRow[] = [];
  let leftLine = 1;
  let rightLine = 1;

  let i = 0;
  while (i < lines.length) {
    if (lines[i]!.kind === "same") {
      splitRows.push({
        left: { lineNumber: leftLine++, text: lines[i]!.text, kind: "same" },
        right: { lineNumber: rightLine++, text: lines[i]!.text, kind: "same" },
      });
      i += 1;
    } else {
      const removedBatch: string[] = [];
      const addedBatch: string[] = [];
      while (i < lines.length && lines[i]!.kind !== "same") {
        if (lines[i]!.kind === "removed") {
          removedBatch.push(lines[i]!.text);
          removedCount += 1;
        } else if (lines[i]!.kind === "added") {
          addedBatch.push(lines[i]!.text);
          addedCount += 1;
        }
        i += 1;
      }
      const maxBatch = Math.max(removedBatch.length, addedBatch.length);
      for (let b = 0; b < maxBatch; b += 1) {
        const leftText = removedBatch[b];
        const rightText = addedBatch[b];
        splitRows.push({
          left:
            leftText !== undefined
              ? { lineNumber: leftLine++, text: leftText, kind: "removed" }
              : undefined,
          right:
            rightText !== undefined
              ? { lineNumber: rightLine++, text: rightText, kind: "added" }
              : undefined,
        });
      }
    }
  }

  return { lines, splitRows, addedCount, removedCount, tooLarge: false };
}
