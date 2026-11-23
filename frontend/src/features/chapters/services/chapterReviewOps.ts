import type {
  SaveChapterCorrectionRequest,
  SaveChapterCorrectionResponse,
  SegmentCorrectionMetadata,
} from "@charan-interiors/contracts";
import { getSupabaseAccessToken } from "../../../app/integrations/supabaseAuth";

/**
 * Pure predicate: Review chapters state must only be shown for needs_review documents.
 * Documents with auto_accepted (or undefined) must use the existing viewer unchanged.
 */
export function shouldShowChapterReview(status?: string | null): boolean {
  return status === "needs_review";
}

/**
 * Sets the starting page and optional line ID for a segment.
 */
export function setStartPageOrLine(
  segments: SegmentCorrectionMetadata[],
  segmentId: string,
  startPage: number,
  startLineId?: string
): SegmentCorrectionMetadata[] {
  return segments.map((seg) => {
    if (seg.id !== segmentId) return seg;
    const clampedPage = Math.max(1, Math.floor(startPage));
    const clampedEnd = Math.max(clampedPage, seg.end_page);
    return {
      ...seg,
      start_page: clampedPage,
      end_page: clampedEnd,
      start_line_id: startLineId || seg.start_line_id,
      start_boundary: {
        page_index: clampedPage - 1,
        y: seg.start_boundary?.y ?? 0.0,
        line_id: startLineId || seg.start_boundary?.line_id,
      },
    };
  });
}

/**
 * Changes the structural classification of a segment.
 */
export function changeSegmentType(
  segments: SegmentCorrectionMetadata[],
  segmentId: string,
  newType: SegmentCorrectionMetadata["segment_type"]
): SegmentCorrectionMetadata[] {
  return segments.map((seg) => (seg.id === segmentId ? { ...seg, segment_type: newType } : seg));
}

/**
 * Renames a segment.
 */
export function renameSegment(
  segments: SegmentCorrectionMetadata[],
  segmentId: string,
  newTitle: string
): SegmentCorrectionMetadata[] {
  const trimmed = newTitle.trim();
  if (!trimmed) return segments;
  return segments.map((seg) => (seg.id === segmentId ? { ...seg, title: trimmed } : seg));
}

/**
 * Merges a segment with its immediate successor.
 */
export function mergeAdjacentSegments(
  segments: SegmentCorrectionMetadata[],
  firstSegmentId: string
): SegmentCorrectionMetadata[] {
  const index = segments.findIndex((s) => s.id === firstSegmentId);
  if (index === -1 || index >= segments.length - 1) {
    return segments;
  }

  const first = segments[index]!;
  const second = segments[index + 1]!;

  const merged: SegmentCorrectionMetadata = {
    id: first.id,
    title: `${first.title} & ${second.title}`,
    segment_type: first.segment_type,
    start_page: Math.min(first.start_page, second.start_page),
    end_page: Math.max(first.end_page, second.end_page),
    display_number: first.display_number,
    start_line_id: first.start_line_id,
    end_line_id: second.end_line_id,
    start_boundary: first.start_boundary,
    end_boundary: second.end_boundary,
  };

  return [...segments.slice(0, index), merged, ...segments.slice(index + 2)];
}

/**
 * Splits a segment into two at a specified page boundary.
 */
export function splitSegment(
  segments: SegmentCorrectionMetadata[],
  segmentId: string,
  splitPage: number,
  splitTitle?: string
): SegmentCorrectionMetadata[] {
  const index = segments.findIndex((s) => s.id === segmentId);
  if (index === -1) return segments;

  const target = segments[index]!;
  if (splitPage <= target.start_page || splitPage > target.end_page) {
    return segments;
  }

  const part1: SegmentCorrectionMetadata = {
    ...target,
    end_page: splitPage - 1,
    end_boundary: {
      page_index: splitPage - 2,
      y: 1.0,
    },
  };

  const title2 = splitTitle?.trim() || `${target.title} (Part 2)`;
  const part2: SegmentCorrectionMetadata = {
    id: `${target.id}_split_${Date.now()}`,
    title: title2,
    segment_type: target.segment_type,
    start_page: splitPage,
    end_page: target.end_page,
    display_number: null,
    start_boundary: {
      page_index: splitPage - 1,
      y: 0.0,
    },
    end_boundary: target.end_boundary,
  };

  return [...segments.slice(0, index), part1, part2, ...segments.slice(index + 1)];
}

export interface SubmitChapterCorrectionParams {
  documentHash: string;
  pipelineVersion: string;
  version: number;
  machineSegments: SegmentCorrectionMetadata[];
  userSegments: SegmentCorrectionMetadata[];
  wasAutoAccepted: boolean;
  approvedAsIs?: boolean;
}

/**
 * Submits chapter corrections or one-click approval to the backend API.
 */
export async function submitChapterCorrection(
  params: SubmitChapterCorrectionParams,
  getAccessToken: typeof getSupabaseAccessToken = getSupabaseAccessToken,
  fetcher: typeof fetch = fetch
): Promise<SaveChapterCorrectionResponse> {
  const accessToken = await getAccessToken();
  if (!accessToken) {
    throw new Error("Sign in to save chapter corrections.");
  }

  const idempotencyKey = `corr_${params.documentHash}_v${params.version}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  const payload: SaveChapterCorrectionRequest = {
    document_hash: params.documentHash,
    pipeline_version: params.pipelineVersion,
    version: params.version,
    idempotency_key: idempotencyKey,
    was_auto_accepted: params.wasAutoAccepted,
    machine_output: { segments: params.machineSegments },
    user_output: { segments: params.userSegments },
    approved_as_is: Boolean(params.approvedAsIs),
  };

  const response = await fetcher("/api/chapter-corrections", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(
      (errorBody as { error?: string })?.error ||
        `Failed to submit chapter correction (HTTP ${response.status})`
    );
  }

  return (await response.json()) as SaveChapterCorrectionResponse;
}
