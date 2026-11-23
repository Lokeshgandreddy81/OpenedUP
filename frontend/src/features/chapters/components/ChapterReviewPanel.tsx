import React, { useState } from "react";
import { AlertTriangle, Check, ChevronRight, GitMerge, Scissors, Save, X } from "lucide-react";
import type { SegmentCorrectionMetadata, UncertainBoundary } from "@charan-interiors/contracts";
import {
  changeSegmentType,
  mergeAdjacentSegments,
  renameSegment,
  setStartPageOrLine,
  splitSegment,
  submitChapterCorrection,
} from "../services/chapterReviewOps";

export interface ChapterReviewPanelProps {
  documentHash: string;
  pipelineVersion: string;
  uncertainBoundaries: UncertainBoundary[];
  initialSegments: SegmentCorrectionMetadata[];
  onPageSelect?: (pageNumber: number) => void;
  onDismissReview: () => void;
  onSavedCorrection?: (updatedSegments: SegmentCorrectionMetadata[]) => void;
}

export const ChapterReviewPanel: React.FC<ChapterReviewPanelProps> = ({
  documentHash,
  pipelineVersion,
  uncertainBoundaries,
  initialSegments,
  onPageSelect,
  onDismissReview,
  onSavedCorrection,
}) => {
  const [segments, setSegments] = useState<SegmentCorrectionMetadata[]>(initialSegments);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleLooksRight = async () => {
    setIsSubmitting(true);
    setSubmissionError(null);
    try {
      await submitChapterCorrection({
        documentHash,
        pipelineVersion,
        version: 1,
        machineSegments: initialSegments,
        userSegments: segments,
        wasAutoAccepted: false,
        approvedAsIs: true,
      });
      setSuccessMessage("Review approved. Chapters accepted as extracted.");
      setTimeout(() => {
        onDismissReview();
      }, 1000);
    } catch (err) {
      setSubmissionError(err instanceof Error ? err.message : "Failed to approve review.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveCorrections = async () => {
    setIsSubmitting(true);
    setSubmissionError(null);
    try {
      await submitChapterCorrection({
        documentHash,
        pipelineVersion,
        version: 1,
        machineSegments: initialSegments,
        userSegments: segments,
        wasAutoAccepted: false,
        approvedAsIs: false,
      });
      setSuccessMessage("Corrections saved successfully.");
      if (onSavedCorrection) {
        onSavedCorrection(segments);
      }
      setTimeout(() => {
        onDismissReview();
      }, 1200);
    } catch (err) {
      setSubmissionError(err instanceof Error ? err.message : "Failed to save corrections.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const SEGMENT_TYPES: Array<SegmentCorrectionMetadata["segment_type"]> = [
    "front_matter",
    "part",
    "chapter",
    "back_matter",
    "other",
  ];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden border-l border-neutral-200 bg-white text-neutral-900">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50/80 px-4 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-brand-purple" />
          <h2 className="font-serif text-base font-normal tracking-tight text-neutral-950">
            Review Chapters
          </h2>
          <span className="rounded-full border border-brand-purple/20 bg-brand-blue-light px-2.5 py-1 text-xs font-medium text-brand-purple tabular-nums">
            {uncertainBoundaries.length} uncertain{" "}
            {uncertainBoundaries.length === 1 ? "boundary" : "boundaries"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLooksRight}
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-offset-2 cursor-pointer disabled:opacity-50"
            title="Approve extraction as-is without manual adjustments"
          >
            <Check className="w-3.5 h-3.5 text-emerald-600" />
            <span>Looks right</span>
          </button>
          <button
            type="button"
            onClick={handleSaveCorrections}
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand-purple px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-brand-purple-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-offset-2 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save edits</span>
          </button>
          <button
            type="button"
            onClick={onDismissReview}
            className="rounded-full p-1.5 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-offset-2 cursor-pointer"
            aria-label="Close review panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Messages */}
      {submissionError && (
        <div
          role="alert"
          className="flex items-center gap-2 border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
          <span>{submissionError}</span>
        </div>
      )}
      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2 border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-800"
        >
          <Check className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {/* Uncertain Boundaries Section */}
        {uncertainBoundaries.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Flagged Uncertainties
            </h3>
            <div className="space-y-2">
              {uncertainBoundaries.map((ub, idx) => {
                const pageNumber = ub.boundary.page_index + 1;
                return (
                  <div
                    key={`ub_${idx}`}
                    className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-700" />
                        <span className="text-xs font-medium text-amber-900">{ub.reason}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onPageSelect && onPageSelect(pageNumber)}
                        className="flex shrink-0 items-center gap-1 rounded-full border border-neutral-200 bg-white px-2.5 py-1 font-mono text-xs text-neutral-700 transition-colors hover:border-brand-purple/30 hover:text-brand-purple tabular-nums cursor-pointer"
                      >
                        <span>Page {pageNumber}</span>
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs text-neutral-600 tabular-nums">
                      <span>y: {ub.boundary.y.toFixed(3)}</span>
                      {ub.boundary.line_id && <span>line: {ub.boundary.line_id}</span>}
                      {ub.candidate_alternatives?.length > 0 && (
                        <span>
                          candidates: {ub.candidate_alternatives.map((c) => c.title).join(", ")}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Segments Editorial Controls */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Segment Boundaries ({segments.length})
            </h3>
          </div>

          <div className="space-y-2">
            {segments.map((seg, idx) => {
              const canMergeWithNext = idx < segments.length - 1;
              return (
                <div
                  key={seg.id}
                  className="space-y-2 rounded-xl border border-neutral-200 bg-white p-3 transition-colors hover:border-neutral-300"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-5 text-right font-mono text-xs text-neutral-500 tabular-nums">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={seg.title}
                      onChange={(e) => setSegments(renameSegment(segments, seg.id, e.target.value))}
                      className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-brand-purple/30 focus:border-brand-purple"
                      placeholder="Segment title"
                    />
                    <select
                      value={seg.segment_type}
                      onChange={(e) =>
                        setSegments(
                          changeSegmentType(
                            segments,
                            seg.id,
                            e.target.value as SegmentCorrectionMetadata["segment_type"]
                          )
                        )
                      }
                      className="max-w-[42%] rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-700 focus:outline-none focus:ring-2 focus:ring-brand-purple/30 focus:border-brand-purple"
                    >
                      {SEGMENT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Page Controls & Boundary Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-neutral-600">Pages:</span>
                      <input
                        type="number"
                        min={1}
                        value={seg.start_page}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          if (!isNaN(val)) {
                            setSegments(setStartPageOrLine(segments, seg.id, val));
                          }
                        }}
                        className="w-12 rounded-md border border-neutral-200 bg-white px-1.5 py-0.5 text-center font-mono text-[11px] text-neutral-800 focus:outline-none focus:ring-2 focus:ring-brand-purple/30 focus:border-brand-purple tabular-nums"
                      />
                      <span className="text-neutral-400">–</span>
                      <span className="font-mono text-[11px] text-neutral-600 tabular-nums">
                        {seg.end_page}
                      </span>
                      <button
                        type="button"
                        onClick={() => onPageSelect && onPageSelect(seg.start_page)}
                        className="ml-1 text-[11px] text-brand-purple underline underline-offset-2 hover:text-brand-purple-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-purple cursor-pointer"
                      >
                        view p.{seg.start_page}
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      {canMergeWithNext && (
                        <button
                          type="button"
                          onClick={() => setSegments(mergeAdjacentSegments(segments, seg.id))}
                          className="flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[11px] text-neutral-700 transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-purple cursor-pointer"
                          title="Merge with following section"
                        >
                          <GitMerge className="w-3 h-3" />
                          <span>Merge next</span>
                        </button>
                      )}
                      {seg.end_page > seg.start_page && (
                        <button
                          type="button"
                          onClick={() => {
                            const splitAt = Math.floor((seg.start_page + seg.end_page) / 2);
                            setSegments(splitSegment(segments, seg.id, splitAt));
                          }}
                          className="flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[11px] text-neutral-700 transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-purple cursor-pointer"
                          title="Split section at midpoint page"
                        >
                          <Scissors className="w-3 h-3" />
                          <span>Split</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
