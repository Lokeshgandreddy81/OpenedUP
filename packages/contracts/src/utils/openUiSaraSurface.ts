import { CompositePresentationPayloadSchema } from "../schemas/intelligentUi.js";
import type { CompositePresentationPayload } from "../types/intelligentUi.js";

export type OpenUiSurfaceResult =
  | { success: true; payload: CompositePresentationPayload }
  | { success: false; issues: Array<{ path: string; message: string }> };

type OpenUiValue = string | null | string[];
type OpenUiCall = { name: string; args: OpenUiValue[] };

function invalid(message: string, path = ""): OpenUiSurfaceResult {
  return { success: false, issues: [{ path, message }] };
}

function skipWhitespace(source: string, start: number): number {
  let index = start;
  while (/\s/.test(source[index] ?? "")) index += 1;
  return index;
}

function parseString(source: string, start: number): { value: string; next: number } | null {
  if (source[start] !== '"') return null;
  let escaped = false;
  for (let index = start + 1; index < source.length; index += 1) {
    const character = source[index]!;
    if (escaped) {
      escaped = false;
      continue;
    }
    if (character === "\\") {
      escaped = true;
      continue;
    }
    if (character === '"') {
      try {
        const value: unknown = JSON.parse(source.slice(start, index + 1));
        return typeof value === "string" ? { value, next: index + 1 } : null;
      } catch {
        return null;
      }
    }
  }
  return null;
}

function parseReferenceArray(
  source: string,
  start: number
): { value: string[]; next: number } | null {
  if (source[start] !== "[") return null;
  const references: string[] = [];
  let index = skipWhitespace(source, start + 1);
  if (source[index] === "]") return { value: references, next: index + 1 };

  while (index < source.length) {
    const match = /^[a-z_][a-z0-9_]*/i.exec(source.slice(index));
    if (!match || !/^[a-z_]/.test(match[0])) return null;
    references.push(match[0]);
    index = skipWhitespace(source, index + match[0].length);
    if (source[index] === "]") return { value: references, next: index + 1 };
    if (source[index] !== ",") return null;
    index = skipWhitespace(source, index + 1);
  }
  return null;
}

function parseCall(source: string): OpenUiCall | null {
  const head = /^([A-Z][A-Za-z0-9_]*)\s*\(/.exec(source);
  if (!head) return null;
  const name = head[1]!;
  let index = head[0].length;
  const args: OpenUiValue[] = [];

  while (index < source.length) {
    index = skipWhitespace(source, index);
    if (source[index] === ")") {
      const rest = source.slice(index + 1).trim();
      return rest === "" || rest === ";" ? { name, args } : null;
    }

    const stringValue = parseString(source, index);
    const arrayValue = parseReferenceArray(source, index);
    if (stringValue) {
      args.push(stringValue.value);
      index = stringValue.next;
    } else if (arrayValue) {
      args.push(arrayValue.value);
      index = arrayValue.next;
    } else if (source.slice(index, index + 4) === "null") {
      args.push(null);
      index += 4;
    } else {
      return null;
    }

    index = skipWhitespace(source, index);
    if (source[index] === ")") {
      const rest = source.slice(index + 1).trim();
      return rest === "" || rest === ";" ? { name, args } : null;
    }
    if (source[index] !== ",") return null;
    index = skipWhitespace(source, index + 1);
    if (source[index] === ")") return null;
  }
  return null;
}

/**
 * Adapts a deliberately small, static OpenUI Lang 1.1 library into Sara's
 * validated composite presentation contract. It is not a general OpenUI parser.
 */
export function adaptOpenUiSaraSurface(input: unknown): OpenUiSurfaceResult {
  if (typeof input !== "string" || input.length > 48_000) {
    return invalid("OpenUI program must be text under 48 KB.");
  }

  const lines = input
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("//") && !line.startsWith("#"));
  if (lines.length < 2 || lines.length > 13) {
    return invalid("Sara OpenUI needs one root and between one and twelve child statements.");
  }

  const statements = new Map<string, OpenUiCall>();
  for (const [lineIndex, line] of lines.entries()) {
    const equalsIndex = line.indexOf("=");
    if (equalsIndex < 0)
      return invalid("Each OpenUI line must be a component assignment.", `line.${lineIndex + 1}`);
    const name = line.slice(0, equalsIndex).trim();
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name) || statements.has(name)) {
      return invalid(
        "Statement names must be unique identifiers.",
        `line.${lineIndex + 1}`
      );
    }
    const call = parseCall(line.slice(equalsIndex + 1).trim());
    if (!call) {
      return invalid(
        "Only single-line literal component calls are supported; expressions and actions are not allowed.",
        `line.${lineIndex + 1}`
      );
    }
    statements.set(name, call);
  }

  const root = statements.get("root");
  if (
    !root ||
    root.name !== "Presentation" ||
    root.args.length !== 3 ||
    typeof root.args[0] !== "string" ||
    (root.args[1] !== null && typeof root.args[1] !== "string") ||
    !Array.isArray(root.args[2])
  ) {
    return invalid(
      'The root must be Presentation("title", "subtitle" or null, [child references]).',
      "root"
    );
  }

  const [title, subtitle, childIds] = root.args as [string, string | null, string[]];
  if (
    childIds.length < 1 ||
    childIds.length > 12 ||
    new Set(childIds).size !== childIds.length ||
    statements.size !== childIds.length + 1
  ) {
    return invalid("Every declared child must be referenced exactly once by the root.", "root");
  }

  const blocks: Array<Record<string, unknown>> = [];
  for (const childId of childIds) {
    const child = statements.get(childId);
    if (!child) return invalid("Root references an undeclared child.", `root.${childId}`);
    if (child.name === "Text" && child.args.length === 2) {
      const [blockTitle, body] = child.args;
      if ((blockTitle !== null && typeof blockTitle !== "string") || typeof body !== "string") {
        return invalid("Text accepts a string or null title and a string body.", childId);
      }
      blocks.push({ kind: "text", ...(blockTitle ? { title: blockTitle } : {}), body });
    } else if (child.name === "Callout" && child.args.length === 3) {
      const [tone, blockTitle, body] = child.args;
      if (
        typeof tone !== "string" ||
        (blockTitle !== null && typeof blockTitle !== "string") ||
        typeof body !== "string"
      ) {
        return invalid("Callout accepts a tone, string or null title, and string body.", childId);
      }
      blocks.push({ kind: "callout", tone, ...(blockTitle ? { title: blockTitle } : {}), body });
    } else {
      return invalid("Only Sara catalog components Text and Callout are supported.", childId);
    }
  }

  const parsed = CompositePresentationPayloadSchema.safeParse({
    type: "composite",
    title,
    ...(subtitle ? { subtitle } : {}),
    blocks,
  });
  if (!parsed.success) {
    return {
      success: false,
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    };
  }
  return { success: true, payload: parsed.data as CompositePresentationPayload };
}
