import assert from "node:assert/strict";
import test from "node:test";
import type { ChapterChatRequest } from "@charan-interiors/contracts";
import { resolveChapterCitations, resolveChapterConflictFindings } from "./chapterChat.service.js";

const request = {
  evidence: [{ id: "passage-1", pageNumber: 7, text: "A supporting passage from the PDF." }],
  attachments: [{ name: "reference.txt", content: "A supporting passage from the attachment." }],
  images: [{ name: "diagram.png" }],
  imagePages: [{ pageNumber: 8 }],
} as unknown as ChapterChatRequest;

test("resolves citations to bounded excerpts from supplied text sources only", () => {
  const citations = resolveChapterCitations(request, ["p1", "A1", "I1", "V1", "MISSING"]);

  assert.deepEqual(citations, [
    {
      id: "passage-1",
      pageNumber: 7,
      excerpt: "A supporting passage from the PDF.",
    },
    {
      id: "attachment-1",
      sourceName: "reference.txt",
      excerpt: "A supporting passage from the attachment.",
    },
    { id: "image-1", sourceName: "diagram.png" },
    { id: "image-page-8", pageNumber: 8 },
  ]);
});

test("discards unknown aliases, de-duplicates references, and caps excerpt size and count", () => {
  const boundedRequest = {
    evidence: Array.from({ length: 10 }, (_, index) => ({
      id: `passage-${index + 1}`,
      pageNumber: index + 1,
      text: "x".repeat(2_000),
    })),
  } as unknown as ChapterChatRequest;

  const citations = resolveChapterCitations(boundedRequest, [
    "P1",
    "p1",
    "unknown",
    "P2",
    "P3",
    "P4",
    "P5",
    "P6",
    "P7",
    "P8",
    "P9",
  ]);

  assert.equal(citations.length, 8);
  assert.equal(citations[0]?.excerpt?.length, 1_200);
  assert.equal(
    citations.some((citation) => citation.id === "passage-9"),
    false
  );
});

test("comparison findings require host-resolved cross-source evidence", () => {
  const compareRequest = { ...request, analysisMode: "compare-sources" } as ChapterChatRequest;
  const result = resolveChapterConflictFindings(compareRequest, [
    {
      kind: "disagreement",
      statement: "The chapter gives a different date from the attachment.",
      citationIds: ["P1", "A1"],
    },
    {
      kind: "agreement",
      statement: "This reference is fabricated.",
      citationIds: ["P1", "A999"],
    },
    {
      kind: "disagreement",
      statement: "This only cites the selected chapter.",
      citationIds: ["P1"],
    },
    {
      kind: "open_question",
      statement: "The attachment does not specify the reason.",
      citationIds: ["A1"],
    },
  ]);

  assert.deepEqual(result.findings, [
    {
      kind: "disagreement",
      statement: "The chapter gives a different date from the attachment.",
      sourceIds: ["passage-1", "attachment-1"],
    },
    {
      kind: "open_question",
      statement: "The attachment does not specify the reason.",
      sourceIds: ["attachment-1"],
    },
  ]);
  assert.deepEqual(
    result.citations.map((citation) => citation.id),
    ["passage-1", "attachment-1"]
  );
});

test("comparison findings are unavailable outside explicit comparison mode", () => {
  const result = resolveChapterConflictFindings(request, [
    { kind: "disagreement", statement: "A conflict.", citationIds: ["P1", "A1"] },
  ]);
  assert.deepEqual(result, { findings: [], citations: [] });
});
