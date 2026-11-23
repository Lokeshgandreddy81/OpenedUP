import test from "node:test";
import assert from "node:assert/strict";
import type { SegmentCorrectionMetadata } from "@charan-interiors/contracts";
import {
  changeSegmentType,
  mergeAdjacentSegments,
  renameSegment,
  setStartPageOrLine,
  shouldShowChapterReview,
  submitChapterCorrection,
  splitSegment,
} from "./chapterReviewOps.js";

const sampleSegments: SegmentCorrectionMetadata[] = [
  {
    id: "seg_1",
    title: "Introduction",
    segment_type: "front_matter",
    start_page: 1,
    end_page: 3,
    display_number: null,
  },
  {
    id: "seg_2",
    title: "Chapter 1: The Beginning",
    segment_type: "chapter",
    start_page: 4,
    end_page: 10,
    display_number: "1",
  },
  {
    id: "seg_3",
    title: "Chapter 2: The Journey",
    segment_type: "chapter",
    start_page: 11,
    end_page: 20,
    display_number: "2",
  },
];

test("shouldShowChapterReview: true ONLY for needs_review", () => {
  assert.equal(shouldShowChapterReview("needs_review"), true);
  assert.equal(shouldShowChapterReview("auto_accepted"), false);
  assert.equal(shouldShowChapterReview("no_structure"), false);
  assert.equal(shouldShowChapterReview("failed"), false);
  assert.equal(shouldShowChapterReview(undefined), false);
  assert.equal(shouldShowChapterReview(null), false);
});

test("setStartPageOrLine: updates start page and clamps end page cleanly", () => {
  const updated = setStartPageOrLine(sampleSegments, "seg_2", 5, "line_heading_5");
  const target = updated.find((s) => s.id === "seg_2");
  assert.ok(target);
  assert.equal(target.start_page, 5);
  assert.equal(target.start_line_id, "line_heading_5");
  assert.equal(target.start_boundary?.page_index, 4);
});

test("changeSegmentType: modifies segment classification cleanly", () => {
  const updated = changeSegmentType(sampleSegments, "seg_1", "chapter");
  assert.equal(updated[0]?.segment_type, "chapter");

  const reverted = changeSegmentType(updated, "seg_1", "front_matter");
  assert.equal(reverted[0]?.segment_type, "front_matter");
});

test("renameSegment: updates title when non-empty", () => {
  const updated = renameSegment(sampleSegments, "seg_2", "Chapter 1: Revised Title");
  assert.equal(updated[1]?.title, "Chapter 1: Revised Title");

  // Empty rename is ignored safely
  const ignored = renameSegment(sampleSegments, "seg_2", "   ");
  assert.equal(ignored[1]?.title, "Chapter 1: The Beginning");
});

test("mergeAdjacentSegments: merges segment with successor and preserves bounds", () => {
  const merged = mergeAdjacentSegments(sampleSegments, "seg_2");
  assert.equal(merged.length, 2);
  assert.equal(merged[1]?.id, "seg_2");
  assert.equal(merged[1]?.title, "Chapter 1: The Beginning & Chapter 2: The Journey");
  assert.equal(merged[1]?.start_page, 4);
  assert.equal(merged[1]?.end_page, 20);

  // Merging last segment returns unchanged
  const lastMerged = mergeAdjacentSegments(sampleSegments, "seg_3");
  assert.equal(lastMerged.length, 3);
});

test("splitSegment: splits target segment at midpoint", () => {
  const split = splitSegment(sampleSegments, "seg_2", 7, "Chapter 1B: The Middle");
  assert.equal(split.length, 4);
  assert.equal(split[1]?.id, "seg_2");
  assert.equal(split[1]?.start_page, 4);
  assert.equal(split[1]?.end_page, 6);

  assert.equal(split[2]?.title, "Chapter 1B: The Middle");
  assert.equal(split[2]?.start_page, 7);
  assert.equal(split[2]?.end_page, 10);
});

test("submitChapterCorrection: sends the signed-in Supabase bearer token", async () => {
  let requestHeaders: Headers | undefined;
  const result = await submitChapterCorrection(
    {
      documentHash: "document-hash",
      pipelineVersion: "5a.3.0",
      version: 1,
      machineSegments: sampleSegments,
      userSegments: sampleSegments,
      wasAutoAccepted: false,
    },
    async () => "fresh-access-token",
    async (_input, init) => {
      requestHeaders = new Headers(init?.headers);
      return new Response(
        JSON.stringify({ success: true, correction_id: "correction-1", version: 1, created_at: 1 }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
  );

  assert.equal(requestHeaders?.get("Authorization"), "Bearer fresh-access-token");
  assert.equal(result.correction_id, "correction-1");
});

test("submitChapterCorrection: rejects before sending when no signed-in session exists", async () => {
  let requestSent = false;

  await assert.rejects(
    submitChapterCorrection(
      {
        documentHash: "document-hash",
        pipelineVersion: "5a.3.0",
        version: 1,
        machineSegments: sampleSegments,
        userSegments: sampleSegments,
        wasAutoAccepted: false,
      },
      async () => null,
      async () => {
        requestSent = true;
        return new Response(null, { status: 200 });
      }
    ),
    /Sign in to save chapter corrections\./
  );

  assert.equal(requestSent, false);
});
