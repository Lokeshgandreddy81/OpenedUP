import React, { useEffect, useState } from "react";
import { Check, ChevronDown, ChevronUp, Copy } from "lucide-react";
import Prism from "prismjs";
import "../../../app/rendering/registerPrismLanguages";
import { MermaidRenderer, IntelligentUiDispatcher } from "./intelligent-ui";

interface AssistantResponseProps {
  content: string;
  isStreaming: boolean;
  isLatestResponse?: boolean;
  previewOnly?: boolean;
  hideStructuredPreview?: boolean;
}

export const AssistantResponse: React.FC<AssistantResponseProps> = ({
  content,
  isStreaming,
  isLatestResponse = false,
  previewOnly = false,
  hideStructuredPreview = false,
}) => {
  const [isSettling, setIsSettling] = useState(false);

  useEffect(() => {
    if (!isLatestResponse || isStreaming || !content.trim()) {
      setIsSettling(false);
      return;
    }

    setIsSettling(true);
    const timeout = window.setTimeout(() => setIsSettling(false), 650);
    return () => window.clearTimeout(timeout);
  }, [content, isLatestResponse, isStreaming]);

  const responseState = isLatestResponse
    ? isStreaming
      ? "assistant-response-streaming"
      : isSettling
        ? "assistant-response-settling"
        : ""
    : "";

  return (
    <div
      className={`assistant-markdown min-w-0 w-full ${responseState}`}
      aria-live={isStreaming ? "off" : undefined}
    >
      {((isStreaming && isLatestResponse) || isSettling) && (
        <span className="assistant-response-glow" aria-hidden="true" />
      )}
      <div className="assistant-response-content">
        <MarkdownBlocks
          content={content}
          isStreaming={isStreaming}
          previewOnly={previewOnly}
          hideStructuredPreview={hideStructuredPreview}
        />
      </div>
    </div>
  );
};

function MarkdownBlocks({
  content,
  isStreaming,
  previewOnly,
  hideStructuredPreview,
}: {
  content: string;
  isStreaming: boolean;
  previewOnly: boolean;
  hideStructuredPreview: boolean;
}) {
  if (!content.trim() && isStreaming) {
    return null;
  }

  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const allBlocks: React.ReactNode[] = [];
  const proseBlocks: React.ReactNode[] = [];
  const previewBlocks: React.ReactNode[] = [];
  let precedingParagraph = "";
  let index = 0;
  while (index < lines.length) {
    const line = lines[index] ?? "";
    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (line.startsWith("```")) {
      const startIndex = index;
      const language = line.slice(3).trim();
      index += 1;
      const code: string[] = [];
      while (index < lines.length && !lines[index]?.startsWith("```")) {
        code.push(lines[index] ?? "");
        index += 1;
      }
      const isCodeComplete = index < lines.length || !isStreaming;
      if (index < lines.length) index += 1;
      const lineReference = parseLineReference(precedingParagraph, code.length);
      precedingParagraph = "";

      const blockNode = renderVisualOrCodeBlock({
        startIndex,
        rawLanguage: language,
        code: code.join("\n"),
        isCodeComplete,
        isStreaming,
        lineReference,
      });
      previewBlocks.push(blockNode);
      allBlocks.push(blockNode);
      continue;
    }

    if (isTableStart(lines, index)) {
      const tableRows = [parseTableRow(line)];
      index += 2;
      while (index < lines.length && lines[index]?.includes("|")) {
        tableRows.push(parseTableRow(lines[index] ?? ""));
        index += 1;
      }
      const [header, ...body] = tableRows;
      precedingParagraph = "";
      const tableNode = (
        <div
          key={`table-${index}`}
          className="assistant-table-scroll"
          role="region"
          aria-label="Scrollable table"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                {header?.map((cell, cellIndex) => (
                  <th key={cellIndex}>
                    <InlineMarkdown text={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {header?.map((_, cellIndex) => (
                    <td key={cellIndex}>
                      <InlineMarkdown text={row[cellIndex] ?? ""} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      previewBlocks.push(tableNode);
      allBlocks.push(tableNode);
      continue;
    }

    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      precedingParagraph = "";
      const Tag = heading[1]?.length === 1 ? "h2" : heading[1]?.length === 2 ? "h3" : "h4";
      const headingNode = (
        <Tag key={`heading-${index}`}>
          <InlineMarkdown text={heading[2] ?? ""} />
        </Tag>
      );
      proseBlocks.push(headingNode);
      allBlocks.push(headingNode);
      index += 1;
      continue;
    }

    if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
      precedingParagraph = "";
      const hrNode = <hr key={`rule-${index}`} />;
      proseBlocks.push(hrNode);
      allBlocks.push(hrNode);
      index += 1;
      continue;
    }

    if (/^\s*[-*+]\s+/.test(line)) {
      precedingParagraph = "";
      const items: string[] = [];
      while (index < lines.length && /^\s*[-*+]\s+/.test(lines[index] ?? "")) {
        items.push((lines[index] ?? "").replace(/^\s*[-*+]\s+/, ""));
        index += 1;
      }
      const ulNode = (
        <ul key={`list-${index}`}>
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>
              <InlineMarkdown text={item} />
            </li>
          ))}
        </ul>
      );
      proseBlocks.push(ulNode);
      allBlocks.push(ulNode);
      continue;
    }

    if (/^\s*\d+[.)]\s+/.test(line)) {
      precedingParagraph = "";
      const items: string[] = [];
      while (index < lines.length && /^\s*\d+[.)]\s+/.test(lines[index] ?? "")) {
        items.push((lines[index] ?? "").replace(/^\s*\d+[.)]\s+/, ""));
        index += 1;
      }
      const olNode = (
        <ol key={`ordered-${index}`}>
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>
              <InlineMarkdown text={item} />
            </li>
          ))}
        </ol>
      );
      proseBlocks.push(olNode);
      allBlocks.push(olNode);
      continue;
    }

    if (line.startsWith("> ")) {
      precedingParagraph = "";
      const quote: string[] = [];
      while (index < lines.length && lines[index]?.startsWith("> ")) {
        quote.push((lines[index] ?? "").slice(2));
        index += 1;
      }
      const quoteNode = (
        <blockquote key={`quote-${index}`}>
          <InlineMarkdown text={quote.join("\n")} />
        </blockquote>
      );
      proseBlocks.push(quoteNode);
      allBlocks.push(quoteNode);
      continue;
    }

    const paragraph = [line];
    index += 1;
    while (index < lines.length && lines[index]?.trim() && !startsBlock(lines, index)) {
      paragraph.push(lines[index] ?? "");
      index += 1;
    }
    precedingParagraph = paragraph.join("\n");
    const paragraphNode = (
      <p key={`paragraph-${index}`}>
        <InlineMarkdown text={paragraph.join("\n")} />
      </p>
    );
    proseBlocks.push(paragraphNode);
    allBlocks.push(paragraphNode);
  }

  if (previewOnly) return <>{previewBlocks}</>;
  if (hideStructuredPreview && previewBlocks.length > 0) return <>{proseBlocks}</>;

  return <>{allBlocks}</>;
}

function renderVisualOrCodeBlock({
  startIndex,
  rawLanguage,
  code,
  isCodeComplete,
  isStreaming,
  lineReference,
}: {
  startIndex: number;
  rawLanguage: string;
  code: string;
  isCodeComplete: boolean;
  isStreaming: boolean;
  lineReference: CodeLineReference | null;
}): React.ReactNode {
  const normLang = rawLanguage.trim().toLowerCase();

  // 1. Mermaid Diagrams
  if (normLang === "mermaid") {
    return (
      <MermaidRenderer
        key={`mermaid-${startIndex}`}
        chart={code}
        isStreaming={!isCodeComplete && isStreaming}
      />
    );
  }

  // 2. Intelligent UI Direct Dispatch (sara-ui, sara-ui:*, json:*, gantt)
  if (
    normLang === "sara-ui" ||
    normLang.startsWith("sara-ui:") ||
    normLang.startsWith("json:") ||
    normLang === "gantt"
  ) {
    if (normLang === "gantt" && /^\s*gantt\b/i.test(code)) {
      return (
        <MermaidRenderer
          key={`mermaid-gantt-${startIndex}`}
          chart={code}
          title="Gantt Timeline Diagram"
          isStreaming={!isCodeComplete && isStreaming}
        />
      );
    }

    try {
      const parsed = JSON.parse(code);
      return (
        <IntelligentUiDispatcher
          key={`sara-ui-${startIndex}`}
          payload={parsed}
          rawContent={code}
          isStreaming={!isCodeComplete && isStreaming}
        />
      );
    } catch {
      if (!isCodeComplete && isStreaming) {
        return (
          <div
            key={`sara-ui-loading-${startIndex}`}
            className="my-3 rounded-xl border border-neutral-200 bg-neutral-50/60 p-4 text-center text-xs text-neutral-500 animate-pulse"
          >
            Synthesizing educational visualization...
          </div>
        );
      }
      return (
        <IntelligentUiDispatcher
          key={`sara-ui-fallback-${startIndex}`}
          payload={null}
          rawContent={code}
          isStreaming={false}
        />
      );
    }
  }

  // 3. JSON code block with embedded intelligent UI payload
  if (normLang === "json" && isCodeComplete && code.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(code);
      if (
        parsed &&
        typeof parsed === "object" &&
        typeof parsed.type === "string" &&
        [
          "mermaid",
          "gantt",
          "cpu_scheduling",
          "array_visualization",
          "array",
          "binary_search",
          "process_lifecycle",
          "lifecycle",
          "execution_pipeline",
          "pipeline",
          "comparison_table",
          "table",
          "chart",
        ].includes(parsed.type.toLowerCase())
      ) {
        return (
          <IntelligentUiDispatcher
            key={`sara-ui-json-${startIndex}`}
            payload={parsed}
            rawContent={code}
            isStreaming={false}
          />
        );
      }
    } catch {
      // Non-UI JSON, fall through to regular code block
    }
  }

  // 4. Standard Prism code block
  return (
    <AssistantCodeBlock
      key={`code-${startIndex}`}
      language={rawLanguage}
      code={code}
      isCodeComplete={isCodeComplete}
      isStreaming={isStreaming}
      lineReference={lineReference}
    />
  );
}

const codeLanguageAliases: Record<string, string> = {
  py: "python",
  python3: "python",
  js: "javascript",
  jsx: "jsx",
  ts: "typescript",
  tsx: "tsx",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  html: "markup",
  xml: "markup",
  yml: "yaml",
  "c++": "cpp",
  golang: "go",
};

const AssistantCodeBlock = React.memo(function AssistantCodeBlock({
  language,
  code,
  isCodeComplete,
  isStreaming,
  lineReference,
}: {
  language: string;
  code: string;
  isCodeComplete: boolean;
  isStreaming: boolean;
  lineReference: CodeLineReference | null;
}) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const requestedLanguage = language.trim().split(/\s+/, 1)[0]?.toLowerCase() ?? "";
  const prismLanguage = codeLanguageAliases[requestedLanguage] ?? requestedLanguage;
  const codeLines = code.split("\n");
  if (code.endsWith("\n")) codeLines.pop();
  const lineCount = Math.max(1, codeLines.length);
  const canCollapse = !isStreaming && lineCount > 18;
  const isCollapsed = canCollapse && !isExpanded;
  const visibleCode = isCollapsed ? codeLines.slice(0, 18).join("\n") : code;
  const grammar = isCodeComplete
    ? (Prism.languages[prismLanguage] as Prism.Grammar | undefined)
    : undefined;
  const tokens = grammar ? Prism.tokenize(visibleCode, grammar) : [visibleCode];

  const copyCode = async () => {
    try {
      await writeTextToClipboard(code);
      setCopied(true);
      setCopyFailed(false);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  };

  return (
    <div className="assistant-code-block assistant-code-with-line-numbers">
      <div className="assistant-code-toolbar">
        <span className="assistant-code-language">{requestedLanguage || "code"}</span>
        <div className="assistant-code-actions">
          {!isStreaming && (
            <button
              type="button"
              onClick={copyCode}
              aria-label={
                copied ? "Code copied to clipboard" : copyFailed ? "Copy code failed" : "Copy code"
              }
              title={copied ? "Copied!" : copyFailed ? "Copy failed" : "Copy code"}
              className={`assistant-code-copy border-0 ${copied ? "!text-neutral-900 bg-neutral-200/80 font-medium" : ""}`}
            >
              {copied ? (
                <Check size={14} aria-hidden="true" strokeWidth={2} className="text-neutral-900" />
              ) : (
                <Copy size={14} aria-hidden="true" strokeWidth={1.75} />
              )}
              <span className={copied ? "text-neutral-900 font-medium" : ""}>
                {copied ? "Copied" : copyFailed ? "Try copy" : "Copy code"}
              </span>
            </button>
          )}
        </div>
      </div>
      <pre
        tabIndex={0}
        aria-label={`${requestedLanguage || "Code"} code with line numbers. Scroll horizontally to read long lines.`}
      >
        <code>
          {renderCodeLines(tokens).map((line, index) => {
            const lineNumber = index + 1;
            const isReferenced = Boolean(
              lineReference && lineNumber >= lineReference.start && lineNumber <= lineReference.end
            );
            return (
              <span
                key={lineNumber}
                className={`assistant-code-line ${isReferenced ? `assistant-code-line-${lineReference?.kind}` : ""}`}
              >
                <span className="assistant-code-line-number" aria-hidden="true">
                  {lineNumber}
                </span>
                <span className="assistant-code-line-content">
                  {line.length ? line : "\u00a0"}
                  {isReferenced && (
                    <span className="sr-only">
                      {lineReference?.kind === "issue"
                        ? "Referenced issue line"
                        : "Referenced line"}
                    </span>
                  )}
                </span>
              </span>
            );
          })}
        </code>
      </pre>
      {canCollapse && (
        <button
          type="button"
          className="assistant-code-expand"
          aria-expanded={!isCollapsed}
          onClick={() => setIsExpanded((current) => !current)}
        >
          {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          {isCollapsed ? `Show all ${lineCount} lines` : "Show less"}
        </button>
      )}
    </div>
  );
});

interface CodeLineReference {
  start: number;
  end: number;
  kind: "issue" | "reference";
}

function parseLineReference(text: string, lineCount: number): CodeLineReference | null {
  const match = /\b(?:lines?|l)\s*(\d+)(?:\s*(?:-|–|—|to)\s*(\d+))?\b/i.exec(text);
  if (!match || lineCount === 0) return null;
  const first = Math.min(lineCount, Number(match[1]));
  const last = Math.min(lineCount, Number(match[2] ?? match[1]));
  return {
    start: Math.min(first, last),
    end: Math.max(first, last),
    kind: /\b(?:bug|error|issue|exception|invalid|fail(?:s|ed|ing)?)\b/i.test(text)
      ? "issue"
      : "reference",
  };
}

function renderCodeLines(tokens: Prism.TokenStream): React.ReactNode[][] {
  const lines: React.ReactNode[][] = [[]];
  const items = Array.isArray(tokens) ? tokens : [tokens];

  for (const [tokenIndex, token] of items.entries()) {
    const contentLines =
      typeof token === "string"
        ? token.split("\n").map((part) => [part])
        : renderCodeLines(token.content).map((part, lineIndex) => {
            const aliases = Array.isArray(token.alias)
              ? token.alias
              : token.alias
                ? [token.alias]
                : [];
            return [
              <span
                key={`${tokenIndex}-${lineIndex}`}
                className={["token", token.type, ...aliases].join(" ")}
              >
                {part}
              </span>,
            ];
          });

    for (const [lineIndex, content] of contentLines.entries()) {
      if (lineIndex > 0) lines.push([]);
      lines[lines.length - 1]?.push(...content);
    }
  }

  return lines;
}

async function writeTextToClipboard(text: string) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall through to the legacy copy command when browser clipboard access is denied.
    }
  }
  const fallback = document.createElement("textarea");
  fallback.value = text;
  fallback.setAttribute("readonly", "");
  fallback.style.position = "fixed";
  fallback.style.opacity = "0";
  document.body.appendChild(fallback);
  let copied = false;
  try {
    fallback.select();
    copied = document.execCommand("copy");
  } finally {
    fallback.remove();
  }
  if (!copied) throw new Error("Clipboard copy was unavailable");
}

function startsBlock(lines: string[], index: number): boolean {
  const line = lines[index] ?? "";
  return (
    line.startsWith("```") ||
    /^#{1,6}\s/.test(line) ||
    /^\s*[-*+]\s+/.test(line) ||
    /^\s*\d+[.)]\s+/.test(line) ||
    isTableStart(lines, index) ||
    line.startsWith("> ")
  );
}

function isTableStart(lines: string[], index: number): boolean {
  return Boolean(
    lines[index]?.includes("|") &&
    lines[index + 1] &&
    /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[index + 1] ?? "")
  );
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function InlineMarkdown({ text }: { text: string }) {
  const markdownText = text
    .replace(/ {2,}\n|\\\n/g, "@@MD_BR@@")
    .replace(/\n/g, " ")
    .replaceAll("@@MD_BR@@", "\n");
  const tokens = markdownText.split(
    /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|~~[^~]+~~|\[[^\]]+\]\([^)]+\))/g
  );
  return (
    <>
      {tokens.map((token, index) => {
        if (token.startsWith("**") && token.endsWith("**"))
          return <strong key={index}>{token.slice(2, -2)}</strong>;
        if (token.startsWith("*") && token.endsWith("*"))
          return <em key={index}>{token.slice(1, -1)}</em>;
        if (token.startsWith("~~") && token.endsWith("~~"))
          return <del key={index}>{token.slice(2, -2)}</del>;
        if (token.startsWith("`") && token.endsWith("`"))
          return <code key={index}>{token.slice(1, -1)}</code>;
        const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
        if (link) {
          const href = safeHref(link[2] ?? "");
          return href ? (
            <a key={index} href={href} target="_blank" rel="noreferrer">
              {link[1]}
            </a>
          ) : (
            <React.Fragment key={index}>{link[1]}</React.Fragment>
          );
        }
        return token
          .split("\n")
          .flatMap((part, partIndex) =>
            partIndex ? [<br key={`${index}-${partIndex}`} />, part] : [part]
          );
      })}
    </>
  );
}

function safeHref(value: string): string | null {
  try {
    const url = new URL(value, "https://openedup.invalid");
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
