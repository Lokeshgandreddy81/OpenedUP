import React, { useState } from "react";
import { Check, Code2, Copy, Eye } from "lucide-react";
import {
  normalizeVisualFences,
  sanitizeHtmlForPreview,
  sanitizeSvgMarkup,
} from "@charan-interiors/contracts";
import Prism from "prismjs";
import "../../../app/rendering/registerPrismLanguages";
import {
  formatArtifactSize,
  isRenderableMarkup,
  normalizeArtifactLanguage,
} from "../utils/artifactFormats";
import {
  IntelligentUiDispatcher,
  MermaidRenderer,
} from "../../chat/components/intelligent-ui";

interface ArtifactContentViewProps {
  category: "Code" | "Documents";
  content: string;
  language?: string;
}

export const ArtifactContentView: React.FC<ArtifactContentViewProps> = ({
  category,
  content,
  language,
}) => {
  const [hasCopied, setHasCopied] = useState(false);
  const canRenderLive = isRenderableMarkup(category, language, content);
  const [activeTab, setActiveTab] = useState<"preview" | "code">(
    canRenderLive ? "preview" : "code"
  );

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(content);
        setHasCopied(true);
        setTimeout(() => setHasCopied(false), 1800);
      }
    } catch {
      // Fallback: silent fail
    }
  };

  if (category === "Documents") return <MarkdownDocument content={content} />;

  if (!content.trim()) {
    return (
      <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-neutral-200/60 bg-neutral-50/50 px-6 text-center text-neutral-500">
        <Code2 size={18} className="text-neutral-400" aria-hidden="true" />
        <p className="text-sm">Add code to preview it here</p>
      </div>
    );
  }

  const normalizedLanguage = normalizeArtifactLanguage(language);
  const rawLangLower = (language || "").trim().toLowerCase();
  const isMermaidArtifact = rawLangLower === "mermaid" || rawLangLower === "mmd";
  const isSaraUiArtifact = rawLangLower.startsWith("sara-ui");
  const highlighted = tokenizeCode(content, normalizedLanguage);
  const lineCount = content.split("\n").length;

  const renderLiveVisualPreview = () => {
    if (isMermaidArtifact) {
      return (
        <div className="min-h-0 flex-1 overflow-auto bg-white p-4">
          <MermaidRenderer chart={content} isStreaming={false} />
        </div>
      );
    }
    if (isSaraUiArtifact) {
      const fenceType = rawLangLower.startsWith("sara-ui:")
        ? rawLangLower.slice("sara-ui:".length).trim()
        : undefined;
      let parsed: unknown = null;
      try {
        parsed = JSON.parse(content);
      } catch {
        parsed = null;
      }
      return (
        <div className="min-h-0 flex-1 overflow-auto bg-white p-4">
          <IntelligentUiDispatcher
            payload={parsed}
            fenceType={fenceType}
            rawContent={content}
            isStreaming={false}
          />
        </div>
      );
    }
    // Static, non-scripted sandboxed HTML/SVG preview (scripts and unsafe embedded content stripped).
    return (
      <div className="min-h-0 flex-1 bg-neutral-50/30 p-2">
        <iframe
          title="Artifact live preview"
          sandbox=""
          referrerPolicy="no-referrer"
          className="h-full min-h-[360px] w-full rounded-xl border border-neutral-200/60 bg-white shadow-xs"
          srcDoc={makeSandboxedHtml(content)}
        />
      </div>
    );
  };

  return (
    <section className="artifact-code-view flex h-full min-h-[280px] flex-col overflow-hidden rounded-2xl border border-neutral-200/60 bg-white text-[13px] text-neutral-800 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      <header className="flex h-11 shrink-0 items-center justify-between border-b border-neutral-200/60 bg-neutral-50/60 px-4">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-xs font-medium text-neutral-600">
            {language || "text"}
          </span>
          {canRenderLive && (
            <div
              role="tablist"
              aria-label="Preview and code views"
              className="inline-flex items-center rounded-full bg-neutral-200/60 p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "preview"}
                onClick={() => setActiveTab("preview")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                  activeTab === "preview"
                    ? "bg-white text-neutral-900 shadow-sm"
                    : "text-neutral-600 hover:text-neutral-900"
                }`}
              >
                <Eye size={12} />
                <span>Live preview</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "code"}
                onClick={() => setActiveTab("code")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                  activeTab === "code"
                    ? "bg-white text-neutral-900 shadow-sm"
                    : "text-neutral-600 hover:text-neutral-900"
                }`}
              >
                <Code2 size={12} />
                <span>Code</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] tabular-nums text-neutral-400">
            {lineCount} {lineCount === 1 ? "line" : "lines"}
          </span>
          <span className="text-[11px] text-neutral-300">·</span>
          <span className="text-[11px] tabular-nums text-neutral-400">
            {formatArtifactSize(new Blob([content]).size)}
          </span>
          <button
            type="button"
            aria-label={hasCopied ? "Code copied to clipboard" : "Copy code"}
            onClick={handleCopy}
            className="inline-flex h-7 items-center gap-1.5 rounded-full border border-neutral-200/60 bg-white px-2.5 text-[11px] font-medium text-neutral-700 shadow-xs transition-colors hover:bg-neutral-50 hover:text-neutral-900"
          >
            {hasCopied ? (
              <>
                <Check size={12} className="text-emerald-600" />
                <span className="text-emerald-700">Copied</span>
              </>
            ) : (
              <>
                <Copy size={12} />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </header>

      {canRenderLive && activeTab === "preview" ? (
        renderLiveVisualPreview()
      ) : (
        <div className="min-h-0 flex-1 overflow-auto py-4 font-mono leading-6 bg-neutral-50/40">
          <div className="grid w-max min-w-full grid-cols-[3rem_auto] gap-x-5 px-4">
            <div aria-hidden="true" className="text-right text-neutral-400 select-none tabular-nums">
              {Array.from({ length: lineCount }, (_, index) => (
                <div key={index} className="h-6">
                  {index + 1}
                </div>
              ))}
            </div>
            <pre className="m-0 whitespace-pre font-mono leading-6">
              <code>{highlighted ? renderCodeTokens(highlighted) : content}</code>
            </pre>
          </div>
        </div>
      )}
    </section>
  );
};

function tokenizeCode(content: string, language: string): Prism.TokenStream | null {
  const grammar = Prism.languages[language];
  if (!grammar) return null;
  return Prism.tokenize(content, grammar);
}

function renderCodeTokens(tokens: Prism.TokenStream): React.ReactNode {
  if (!Array.isArray(tokens)) {
    if (typeof tokens === "string") return tokens;
    const aliases = Array.isArray(tokens.alias) ? tokens.alias : tokens.alias ? [tokens.alias] : [];
    return (
      <span className={["token", tokens.type, ...aliases].join(" ")}>
        {renderCodeTokens(tokens.content)}
      </span>
    );
  }
  return tokens.map((token, index) => (
    <React.Fragment key={index}>{renderCodeTokens(token)}</React.Fragment>
  ));
}

export function makeSandboxedHtml(content: string): string {
  const isSvg = /^\s*<svg[\s>]/i.test(content.trim());
  const sanitized = isSvg ? sanitizeSvgMarkup(content) : sanitizeHtmlForPreview(content);
  const bodyStyles = isSvg
    ? "display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;box-sizing:border-box;background:#ffffff;"
    : "font:15px/1.55 system-ui,-apple-system,sans-serif;margin:24px;color:#172033;background:#ffffff;";

  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; script-src 'none'; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none';"><style>html{color-scheme:light;height:100%}body{${bodyStyles}}img,svg,canvas{max-width:100%;height:auto;display:block}</style></head><body>${sanitized}</body></html>`;
}

const markdownInlinePattern =
  /(\[[^\]]+\]\([^\s)]+\)|`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_)/g;

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  return text
    .split(markdownInlinePattern)
    .filter(Boolean)
    .map((part, index) => {
      const key = `${keyPrefix}-${index}`;
      const link = part.match(/^\[([^\]]+)\]\(([^\s)]+)\)$/);
      if (link) {
        try {
          const url = new URL(link[2], window.location.href);
          if (url.protocol === "http:" || url.protocol === "https:") {
            return (
              <a
                key={key}
                href={url.href}
                target="_blank"
                rel="noreferrer"
                className="text-neutral-900 underline decoration-neutral-300 underline-offset-2 hover:text-black"
              >
                {link[1]}
              </a>
            );
          }
        } catch {
          /* Invalid URLs remain plain text. */
        }
        return <span key={key}>{link[1]}</span>;
      }
      if (part.startsWith("`"))
        return (
          <code
            key={key}
            className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[0.9em] text-neutral-800"
          >
            {part.slice(1, -1)}
          </code>
        );
      if (part.startsWith("**") || part.startsWith("__"))
        return (
          <strong key={key} className="font-semibold text-neutral-900">
            {part.slice(2, -2)}
          </strong>
        );
      if (part.startsWith("*") || part.startsWith("_"))
        return <em key={key}>{part.slice(1, -1)}</em>;
      return <React.Fragment key={key}>{part}</React.Fragment>;
    });
}

const MarkdownDocument: React.FC<{ content: string }> = ({ content }) => {
  const normalized = normalizeVisualFences(content);
  const lines = normalized.replace(/\r\n?/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let index = 0;
  let blockId = 0;

  while (index < lines.length) {
    const line = lines[index] ?? "";
    if (!line.trim()) {
      index += 1;
      continue;
    }
    const fence = line.match(/^\s*```\s*([\w+:-]*)\s*$/);
    if (fence) {
      const codeLines: string[] = [];
      const rawLanguage = fence[1]?.trim().toLowerCase() || "";
      index += 1;
      while (index < lines.length && !/^\s*```\s*$/.test(lines[index] ?? "")) {
        codeLines.push(lines[index] ?? "");
        index += 1;
      }
      index += 1;
      const codeContent = codeLines.join("\n");

      // Render persisted Mermaid & Intelligent UI visuals inside saved document artifacts
      if (rawLanguage === "mermaid" || rawLanguage === "mmd" || rawLanguage.startsWith("mermaid:")) {
        blocks.push(
          <MermaidRenderer key={`block-${blockId++}`} chart={codeContent} isStreaming={false} />
        );
        continue;
      }
      if (
        rawLanguage === "sara-ui" ||
        rawLanguage.startsWith("sara-ui:") ||
        rawLanguage.startsWith("json:")
      ) {
        const fenceType = rawLanguage.includes(":")
          ? rawLanguage.slice(rawLanguage.indexOf(":") + 1).trim()
          : undefined;
        let parsed: unknown = null;
        try {
          parsed = JSON.parse(codeContent);
        } catch {
          parsed = null;
        }
        blocks.push(
          <IntelligentUiDispatcher
            key={`block-${blockId++}`}
            payload={parsed}
            fenceType={fenceType}
            rawContent={codeContent}
            isStreaming={false}
          />
        );
        continue;
      }

      const normalizedLang = rawLanguage ? normalizeArtifactLanguage(rawLanguage) : "";
      const highlightedTokens = normalizedLang ? tokenizeCode(codeContent, normalizedLang) : null;
      blocks.push(
        <div
          key={`block-${blockId++}`}
          className="my-4 overflow-hidden rounded-xl border border-neutral-200/60 bg-neutral-50/50 shadow-2xs"
        >
          {rawLanguage && (
            <div className="flex h-7 items-center justify-between border-b border-neutral-200/60 bg-neutral-50/80 px-3.5 text-[11px] font-mono text-neutral-500">
              <span>{rawLanguage}</span>
            </div>
          )}
          <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-6 text-neutral-800">
            <code>{highlightedTokens ? renderCodeTokens(highlightedTokens) : codeContent}</code>
          </pre>
        </div>
      );
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const level = heading[1]!.length;
      const headingClass =
        level === 1
          ? "font-serif text-2xl font-normal tracking-tight text-neutral-950 mt-6 mb-2"
          : level === 2
            ? "font-serif text-xl font-normal tracking-tight text-neutral-950 mt-5 mb-2"
            : "font-serif text-lg font-normal tracking-tight text-neutral-900 mt-4 mb-1.5";
      blocks.push(
        React.createElement(
          `h${level}`,
          {
            key: `block-${blockId++}`,
            className: headingClass,
          },
          renderInline(heading[2]!, `h-${blockId}`)
        )
      );
      index += 1;
      continue;
    }
    if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
      blocks.push(<hr key={`block-${blockId++}`} className="my-5 border-neutral-200/60" />);
      index += 1;
      continue;
    }
    const list = line.match(/^\s*(?:[-*+]\s+|\d+[.)]\s+)(.*)$/);
    if (list) {
      const items: string[] = [];
      while (index < lines.length) {
        const item = (lines[index] ?? "").match(/^\s*(?:[-*+]\s+|\d+[.)]\s+)(.*)$/);
        if (!item) break;
        items.push(item[1] ?? "");
        index += 1;
      }
      const ordered = /^\s*\d+[.)]/.test(line);
      const ListTag = ordered ? "ol" : "ul";
      blocks.push(
        <ListTag
          key={`block-${blockId++}`}
          className={`my-3 space-y-1 pl-6 text-[15px] leading-7 text-neutral-700 ${ordered ? "list-decimal" : "list-disc"}`}
        >
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>{renderInline(item, `li-${blockId}-${itemIndex}`)}</li>
          ))}
        </ListTag>
      );
      continue;
    }
    if (/^>\s?/.test(line)) {
      const quote = line.replace(/^>\s?/, "");
      blocks.push(
        <blockquote
          key={`block-${blockId++}`}
          className="my-3 border-l-2 border-neutral-300 pl-4 italic text-neutral-600"
        >
          {renderInline(quote, `q-${blockId}`)}
        </blockquote>
      );
      index += 1;
      continue;
    }
    const paragraph: string[] = [line];
    index += 1;
    while (
      index < lines.length &&
      (lines[index] ?? "").trim() &&
      !/^(#{1,6}\s|\s*```|\s*(?:[-*+]\s+|\d+[.)]\s+)|>\s?)/.test(lines[index] ?? "")
    ) {
      paragraph.push(lines[index] ?? "");
      index += 1;
    }
    blocks.push(
      <p
        key={`block-${blockId++}`}
        className="my-3 whitespace-pre-wrap text-[15px] leading-7 text-neutral-700"
      >
        {renderInline(paragraph.join("\n"), `p-${blockId}`)}
      </p>
    );
  }
  return (
    <article className="h-full overflow-y-auto rounded-2xl border border-neutral-200/60 bg-white px-7 py-6">
      {blocks.length ? blocks : <p className="text-sm text-neutral-400">This document is empty.</p>}
    </article>
  );
};
