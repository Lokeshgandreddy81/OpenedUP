import assert from "node:assert/strict";
import test from "node:test";
import { validateAndRepairChapters } from "./chapterRepair.js";

test("validateAndRepairChapters: handles empty raw chapters by generating a complete document fallback", () => {
  const result = validateAndRepairChapters([], 25, "Operations Manual");
  assert.equal(result.totalPages, 25);
  assert.equal(result.chapters.length, 1);
  const fallback = result.chapters[0];
  assert.equal(fallback?.title, "Operations Manual");
  assert.equal(fallback?.start_page, 1);
  assert.equal(fallback?.end_page, 25);
  assert.equal(fallback?.is_explicit_chapter, false);
});

test("validateAndRepairChapters: generates Front Matter section when first chapter starts after page 1", () => {
  const rawChapters = [
    {
      title: "Chapter 1: Getting Started",
      start_page: 5,
      end_page: 15,
      summary: "Introductory concepts.",
    },
    {
      title: "Chapter 2: Deep Dive",
      start_page: 16,
      end_page: 30,
      summary: "Advanced concepts.",
    },
  ];

  const result = validateAndRepairChapters(rawChapters, 30, "Tech Manual");
  assert.equal(result.chapters.length, 3);

  const frontMatter = result.chapters[0];
  assert.equal(frontMatter?.title, "Front Matter & Preface");
  assert.equal(frontMatter?.section_type, "front_matter");
  assert.equal(frontMatter?.start_page, 1);
  assert.equal(frontMatter?.end_page, 4);

  const ch1 = result.chapters[1];
  assert.equal(ch1?.title, "Chapter 1: Getting Started");
  assert.equal(ch1?.start_page, 5);
  assert.equal(ch1?.end_page, 15);
});

test("validateAndRepairChapters: repairs page overlaps and gaps between adjacent chapters", () => {
  const overlapping = [
    {
      title: "Chapter 1",
      start_page: 1,
      end_page: 20, // overlaps with Chapter 2 starting at 15
    },
    {
      title: "Chapter 2",
      start_page: 15,
      end_page: 25,
    },
    {
      title: "Chapter 3",
      start_page: 30, // gap of pages 26-29 from Chapter 2
      end_page: 40,
    },
  ];

  const result = validateAndRepairChapters(overlapping, 40, "Overlaps Test");
  assert.equal(result.chapters.length, 3);

  // Chapter 1 end_page should be adjusted to 14 so it precedes Chapter 2
  assert.equal(result.chapters[0]?.start_page, 1);
  assert.equal(result.chapters[0]?.end_page, 14);

  // Chapter 2 should bridge the gap to Chapter 3 (end_page adjusted to 29)
  assert.equal(result.chapters[1]?.start_page, 15);
  assert.equal(result.chapters[1]?.end_page, 29);

  // Chapter 3 remains 30..40
  assert.equal(result.chapters[2]?.start_page, 30);
  assert.equal(result.chapters[2]?.end_page, 40);
});

test("validateAndRepairChapters: generates Back Matter when gap at end exceeds 4 pages", () => {
  const chapters = [
    {
      title: "Chapter 1",
      start_page: 1,
      end_page: 10,
    },
  ];

  // Document total pages is 20, leaving a 10-page gap at the end
  const result = validateAndRepairChapters(chapters, 20, "Back Matter Test");
  assert.equal(result.chapters.length, 2);

  const backMatter = result.chapters[1];
  assert.equal(backMatter?.title, "Back Matter & Index");
  assert.equal(backMatter?.section_type, "back_matter");
  assert.equal(backMatter?.start_page, 11);
  assert.equal(backMatter?.end_page, 20);
});

test("validateAndRepairChapters: expands last chapter when gap at end is under 4 pages", () => {
  const chapters = [
    {
      title: "Chapter 1",
      start_page: 1,
      end_page: 10,
    },
  ];

  // Document total pages is 12, leaving a 2-page gap (< 4)
  const result = validateAndRepairChapters(chapters, 12, "Small Gap Test");
  assert.equal(result.chapters.length, 1);
  assert.equal(result.chapters[0]?.end_page, 12);
});

test("validateAndRepairChapters: preserves single-page shared boundaries between consecutive chapters", () => {
  const sharedBoundary = [
    { title: "Chapter 1", start_page: 1, end_page: 5 },
    { title: "Chapter 2", start_page: 5, end_page: 10 },
  ];

  const result = validateAndRepairChapters(sharedBoundary, 10, "Shared Boundary Test");
  assert.equal(result.chapters.length, 2);
  assert.equal(result.chapters[0]?.start_page, 1);
  assert.equal(result.chapters[0]?.end_page, 5);
  assert.equal(result.chapters[1]?.start_page, 5);
  assert.equal(result.chapters[1]?.end_page, 10);
});

test("validateAndRepairChapters: keeps short PDFs (<= 3 pages) as a single complete document", () => {
  const fragmented = [
    { title: "Intro", start_page: 1, end_page: 1, extracted_text: "Part one" },
    { title: "Details", start_page: 1, end_page: 1, extracted_text: "Part two" },
    { title: "Summary", start_page: 2, end_page: 2, extracted_text: "Part three" },
  ];
  const result = validateAndRepairChapters(fragmented, 2, "Cheat Sheet");
  assert.equal(result.totalPages, 2);
  assert.equal(result.chapters.length, 1);
  assert.equal(result.chapters[0]?.title, "Cheat Sheet");
  assert.equal(result.chapters[0]?.start_page, 1);
  assert.equal(result.chapters[0]?.end_page, 2);
  assert.match(result.chapters[0]?.extracted_text ?? "", /Part one/);
  assert.match(result.chapters[0]?.extracted_text ?? "", /Part three/);
});
