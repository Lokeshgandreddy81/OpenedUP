export interface UnclosedInlineMath {
  prefix: string;
  expression: string;
}

export function splitUnclosedInlineMath(span: string): UnclosedInlineMath | null {
  let codeSpanOpen = false;
  let mathStart = -1;
  for (let index = 0; index < span.length; index += 1) {
    if (span[index] === "`") {
      codeSpanOpen = !codeSpanOpen;
      continue;
    }
    if (codeSpanOpen) continue;
    if (span.startsWith("\\(", index)) {
      mathStart = index;
      index += 1;
    } else if (span.startsWith("\\)", index) && mathStart >= 0) {
      mathStart = -1;
      index += 1;
    }
  }
  return mathStart >= 0
    ? { prefix: span.slice(0, mathStart), expression: span.slice(mathStart + 2) }
    : null;
}
