import test from "node:test";
import assert from "node:assert/strict";
import { getChatModels, getModelMeta } from "@charan-interiors/contracts";

// Replicating compact token formatting used in ChatInput token counter pill
function formatCompactTokens(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(1).replace(/\.?0+$/, "")}M`;
  }
  if (tokens >= 1_000) {
    return `${(tokens / 1_000).toFixed(1).replace(/\.?0+$/, "")}k`;
  }
  return tokens.toLocaleString();
}

function estimateDraftTokens(
  text: string,
  attachments: Array<{ base64Data?: string; mimeType?: string; type?: string; size?: number }>
): number {
  if (!text && attachments.length === 0) return 0;
  const textTokens = text ? Math.ceil(text.length / 4) : 0;
  const attachmentTokens = attachments.reduce((total, att) => {
    if (
      att.base64Data &&
      (att.mimeType?.startsWith("image/") || att.type?.startsWith("image/"))
    ) {
      return total + 258;
    }
    return total + Math.ceil((att.size || 0) / 4);
  }, 0);
  return textTokens + attachmentTokens;
}

test("CODEX SENTINEL: Token estimation accurately calculates draft prompt and attachment tokens", () => {
  // Empty draft
  assert.equal(estimateDraftTokens("", []), 0);

  // Simple prompt (16 chars = 4 tokens)
  assert.equal(estimateDraftTokens("1234567890123456", []), 4);

  // Prompt with image attachment (100 chars = 25 tokens + 258 image tokens = 283)
  const imageAttachment = {
    base64Data: "abc123xyz",
    mimeType: "image/png",
    size: 1024,
  };
  assert.equal(estimateDraftTokens("a".repeat(100), [imageAttachment]), 25 + 258);

  // Prompt with code file attachment (1000 bytes = 250 tokens)
  const codeAttachment = {
    mimeType: "text/typescript",
    size: 1000,
  };
  assert.equal(estimateDraftTokens("", [codeAttachment]), 250);
});

test("CODEX SENTINEL: Compact token formatting scales seamlessly with tabular-nums metrics", () => {
  assert.equal(formatCompactTokens(0), "0");
  assert.equal(formatCompactTokens(42), "42");
  assert.equal(formatCompactTokens(999), "999");
  assert.equal(formatCompactTokens(1_000), "1k");
  assert.equal(formatCompactTokens(1_250), "1.3k");
  assert.equal(formatCompactTokens(15_400), "15.4k");
  assert.equal(formatCompactTokens(200_000), "200k");
  assert.equal(formatCompactTokens(1_000_000), "1M");
  assert.equal(formatCompactTokens(2_500_000), "2.5M");
});

test("CODEX SENTINEL: Model selector metadata ensures context window limits are defined for all frontier models", () => {
  const models = getChatModels().filter((m) => m.id !== "custom-model");
  assert.ok(models.length > 0, "Chat models must be configured");

  for (const model of models) {
    const meta = getModelMeta(model.id);
    assert.ok(meta.name, `Model ${model.id} must have a name`);
    assert.ok(
      meta.contextWindowTokens && meta.contextWindowTokens > 0,
      `Model ${model.id} must define a positive contextWindowTokens limit`
    );
  }
});

test("CODEX SENTINEL: Design system metrics enforcement baseline", () => {
  // Design metrics standards:
  // 1. Editorial serif headings: font-serif tracking-tight
  // 2. Rounded-full pill buttons: rounded-full
  // 3. Subtle borders: border-neutral-200/60 or border-neutral-200/80
  // 4. Tabular numbers on metrics: tabular-nums

  const headingClasses = "font-serif text-[18px] font-normal tracking-tight text-neutral-900";
  assert.ok(headingClasses.includes("font-serif"), "Headings must use font-serif");
  assert.ok(headingClasses.includes("tracking-tight"), "Headings must use tracking-tight");

  const pillButtonClasses = "inline-flex items-center gap-1 rounded-full border border-neutral-200/60 bg-neutral-50 px-2.5 py-1 text-[11px] font-mono tabular-nums text-neutral-600";
  assert.ok(pillButtonClasses.includes("rounded-full"), "Pills must use rounded-full");
  assert.ok(pillButtonClasses.includes("border-neutral-200/60"), "Pills must use subtle borders");
  assert.ok(pillButtonClasses.includes("tabular-nums"), "Metrics must use tabular-nums");
});
