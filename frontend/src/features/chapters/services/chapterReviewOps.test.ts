import test from "node:test";
import assert from "node:assert/strict";
import type { SegmentCorrectionMetadata } from "@charan-interiors/contracts";
import { SEGMENT_TYPES } from "../components/segmentTypes";
import {
  changeSegmentType,
  getSavedChapterCorrection,
  mergeAdjacentSegments,
  renameSegment,
  setSegmentPageRange,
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

test("setSegmentPageRange: updates inclusive endpoints and boundary coordinates", () => {
  const updated = setSegmentPageRange(sampleSegments, "seg_2", 6, 12, 18);
  const target = updated.find((segment) => segment.id === "seg_2");
  assert.ok(target);
  assert.equal(target.start_page, 6);
  assert.equal(target.end_page, 12);
  assert.deepEqual(target.start_boundary, { page_index: 5, y: 0, line_id: undefined });
  assert.deepEqual(target.end_boundary, { page_index: 11, y: 1, line_id: undefined });

  const clamped = setSegmentPageRange(updated, "seg_2", 20, 3, 18).find(
    (segment) => segment.id === "seg_2"
  );
  assert.ok(clamped);
  assert.equal(clamped.start_page, 18);
  assert.equal(clamped.end_page, 18);
});

test("changeSegmentType: modifies segment classification cleanly", () => {
  for (const type of SEGMENT_TYPES) {
    const updated = changeSegmentType(sampleSegments, "seg_1", type);
    assert.equal(updated[0]?.segment_type, type);
    assert.equal(updated[1]?.segment_type, "chapter", "other segments stay unchanged");
  }
});

test("renameSegment: preserves typed text so the input can be cleared and replaced", () => {
  const updated = renameSegment(sampleSegments, "seg_2", "Chapter 1: Revised Title");
  assert.equal(updated[1]?.title, "Chapter 1: Revised Title");

  const cleared = renameSegment(updated, "seg_2", "");
  assert.equal(cleared[1]?.title, "");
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

test("splitSegment: avoids an existing generated segment ID", () => {
  const existingCollision = [...sampleSegments, { ...sampleSegments[0]!, id: "seg_2_split_7" }];
  const split = splitSegment(existingCollision, "seg_2", 7);
  const splitIds = split.map((segment) => segment.id);
  assert.equal(new Set(splitIds).size, splitIds.length);
  assert.ok(splitIds.includes("seg_2_split_7_2"));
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

test("getSavedChapterCorrection: loads the latest user segments with the signed-in token", async () => {
  let requestUrl = "";
  let requestHeaders: Headers | undefined;
  const saved = await getSavedChapterCorrection(
    "a".repeat(64),
    "5a.3.0",
    async () => "fresh-access-token",
    async (input, init) => {
      requestUrl = String(input);
      requestHeaders = new Headers(init?.headers);
      return new Response(
        JSON.stringify({
          correction: { version: 2, user_segments: sampleSegments },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
  );

  assert.equal(
    requestUrl,
    `/api/chapter-corrections?document_hash=${"a".repeat(64)}&pipeline_version=5a.3.0`
  );
  assert.equal(requestHeaders?.get("Authorization"), "Bearer fresh-access-token");
  assert.equal(saved?.version, 2);
  assert.equal(saved?.userSegments[0]?.title, "Introduction");
});

test("getSavedChapterCorrection: returns null without making a request when signed out", async () => {
  let requestSent = false;
  const saved = await getSavedChapterCorrection(
    "a".repeat(64),
    "5a.3.0",
    async () => null,
    async () => {
      requestSent = true;
      return new Response(null, { status: 200 });
    }
  );

  assert.equal(saved, null);
  assert.equal(requestSent, false);
});
