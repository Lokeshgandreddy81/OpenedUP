import {
  classifyVisualFence,
  extractFencedBlocks,
  normalizeVisualFences,
} from "@charan-interiors/contracts";

type ArtifactCategory = "Code" | "Documents";

export function getArtifactFileInfo(fileName: string): {
  category: ArtifactCategory;
  language: string;
} | null {
  const extension = fileName.split(".").pop()?.trim().toLowerCase();
  if (!extension) return null;
  if (extension === "md" || extension === "markdown") {
    return { category: "Documents", language: "markdown" };
  }
  if (extension === "txt") return { category: "Documents", language: "text" };
  const languages: Record<string, string> = {
    js: "javascript",
    jsx: "jsx",
    ts: "typescript",
    tsx: "tsx",
    py: "python",
    html: "html",
    svg: "svg",
    mmd: "mermaid",
    mermaid: "mermaid",
    xml: "xml",
    css: "css",
    json: "json",
    jsonl: "a2ui",
    openui: "openui",
    ripple: "ripple",
    yaml: "yaml",
    yml: "yaml",
    sh: "bash",
    sql: "sql",
    rs: "rust",
    go: "go",
    java: "java",
    c: "c",
    cpp: "cpp",
  };
  const language = languages[extension];
  return language ? { category: "Code", language } : null;
}

const languageAliases: Record<string, string> = {
  js: "javascript",
  jsx: "jsx",
  ts: "typescript",
  tsx: "tsx",
  html: "markup",
  svg: "markup",
  xml: "markup",
  yml: "yaml",
  sh: "bash",
  shell: "bash",
};

const extensionByLanguage: Record<string, string> = {
  javascript: "js",
  js: "js",
  jsx: "jsx",
  typescript: "ts",
  ts: "ts",
  tsx: "tsx",
  python: "py",
  html: "html",
  svg: "svg",
  mermaid: "mmd",
  mmd: "mmd",
  markup: "html",
  xml: "xml",
  css: "css",
  scss: "scss",
  json: "json",
  a2ui: "jsonl",
  openui: "openui",
  ripple: "ripple",
  yaml: "yml",
  yml: "yml",
  bash: "sh",
  shell: "sh",
  sh: "sh",
  sql: "sql",
  rust: "rs",
  go: "go",
  java: "java",
  c: "c",
  cpp: "cpp",
  markdown: "md",
  md: "md",
};

export function getArtifactExtension(category: ArtifactCategory, language?: string): string {
  if (category === "Documents") return "md";
  return extensionByLanguage[language?.trim().toLowerCase() || ""] || "txt";
}

export function normalizeArtifactLanguage(language?: string): string {
  const normalized = language?.trim().toLowerCase() || "text";
  return languageAliases[normalized] || normalized;
}

export function isRenderableMarkup(
  category: ArtifactCategory,
  language?: string,
  content?: string
): boolean {
  if (category !== "Code") return false;
  const lang = (language || "").trim().toLowerCase();
  if (lang === "html" || lang === "svg" || lang === "xml" || lang === "markup") {
    return true;
  }
  if (classifyVisualFence(lang, content || "", true).kind !== "code") {
    return true;
  }
  if (content) {
    const trimmed = content.trim();
    if (
      /^<svg[\s>]/i.test(trimmed) ||
      /^<!doctype\s+html/i.test(trimmed) ||
      /^<html[\s>]/i.test(trimmed)
    ) {
      return true;
    }
  }
  return false;
}

export function formatArtifactSize(byteCount: number): string {
  if (!Number.isFinite(byteCount) || byteCount <= 0) return "0 B";
  if (byteCount < 1024) return `${byteCount} B`;
  if (byteCount < 1024 * 1024) return `${(byteCount / 1024).toFixed(1)} KB`;
  return `${(byteCount / (1024 * 1024)).toFixed(1)} MB`;
}

export function extractArtifactDraftFromAssistantMessage(
  rawContent: string,
  previousUserMessage?: string
): {
  category: ArtifactCategory;
  language: string;
  content: string;
  title: string;
} {
  const normalized = normalizeVisualFences(rawContent);
  const blocks = extractFencedBlocks(normalized).filter((block) => block.isClosed);
  const singleBlock = blocks.length === 1 ? blocks[0] : undefined;
  const singleBlockLang = singleBlock?.language.trim().split(/\s+/, 1)[0]?.toLowerCase() || "";
  const outsideText = singleBlock
    ? (normalized.slice(0, singleBlock.startIndex) + normalized.slice(singleBlock.endIndex)).trim()
    : "";
  const isSingleCodeArtifact =
    Boolean(singleBlock) && outsideText.length === 0 && !singleBlockLang.startsWith("sara-ui");

  const category: ArtifactCategory = isSingleCodeArtifact ? "Code" : "Documents";
  const language = isSingleCodeArtifact ? singleBlockLang || "text" : "markdown";
  const content = isSingleCodeArtifact ? (singleBlock?.body || "").trim() : normalized;
  const heading = normalized.match(/^#{1,2}\s+(.+)$/m)?.[1]?.trim();
  const promptTitle = previousUserMessage?.replace(/\s+/g, " ").trim();
  const title = (heading || promptTitle || `${category} from chat`).slice(0, 100);

  return { category, language, content, title };
}
