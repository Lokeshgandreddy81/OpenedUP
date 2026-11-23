import React, { useEffect, useState } from "react";
import { AlertTriangle, Check, ChevronRight, GitMerge, Scissors, Save, X } from "lucide-react";
import type { SegmentCorrectionMetadata, UncertainBoundary } from "@charan-interiors/contracts";
import {
  changeSegmentType,
  mergeAdjacentSegments,
  renameSegment,
  setSegmentPageRange,
  splitSegment,
  submitChapterCorrection,
} from "../services/chapterReviewOps";

export interface ChapterReviewPanelProps {
  documentHash: string;
  pipelineVersion: string;
  uncertainBoundaries: UncertainBoundary[];
  initialSegments: SegmentCorrectionMetadata[];
  totalPages?: number;
  onPageSelect?: (pageNumber: number) => void;
  onDismissReview: () => void;
  onSavedCorrection?: (updatedSegments: SegmentCorrectionMetadata[]) => void;
}

export const ChapterReviewPanel: React.FC<ChapterReviewPanelProps> = ({
  documentHash,
  pipelineVersion,
  uncertainBoundaries,
  initialSegments,
  totalPages,
  onPageSelect,
  onDismissReview,
  onSavedCorrection,
}) => {
  const [segments, setSegments] = useState<SegmentCorrectionMetadata[]>(initialSegments);
  const [showAllUncertainties, setShowAllUncertainties] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const hasEdits = JSON.stringify(segments) !== JSON.stringify(initialSegments);

  useEffect(() => {
    setSegments(initialSegments);
  }, [initialSegments]);

  const validateSubmission = () => {
    if (!/^[a-f0-9]{64}$/i.test(documentHash)) {
      return "This document is missing its review ID. Reload the chapter extraction before saving.";
    }
    if (segments.some((segment) => !segment.title.trim())) {
      return "Add a title to each segment before saving.";
    }
    return null;
  };

  const handleLooksRight = async () => {
    const validationMessage = validateSubmission();
    if (validationMessage) {
      setSubmissionError(validationMessage);
      return;
    }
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
        approvedAsIs: !hasEdits,
      });
      setSuccessMessage(
        hasEdits ? "Your edits were saved and approved." : "Chapters approved as extracted."
      );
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
    const validationMessage = validateSubmission();
    if (validationMessage) {
      setSubmissionError(validationMessage);
      return;
    }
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
  const visibleUncertainties = showAllUncertainties
    ? uncertainBoundaries
    : uncertainBoundaries.slice(0, 2);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-white text-neutral-900">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-3 bg-white px-4 py-3">
        <div className="min-w-0">
          <h2 className="font-serif text-lg font-medium tracking-tight text-neutral-950">
            Chapter review
          </h2>
          <span className="mt-1 inline-flex rounded-full bg-neutral-950 px-2.5 py-1 text-[11px] font-medium text-white tabular-nums">
            {uncertainBoundaries.length} flags
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleLooksRight}
            disabled={isSubmitting}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-offset-2 cursor-pointer disabled:opacity-50"
            title="Approve chapters as shown"
            aria-label="Approve chapters as shown"
          >
            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span>Approve</span>
          </button>
          <button
            type="button"
            onClick={handleSaveCorrections}
            disabled={isSubmitting}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-3 text-xs font-medium text-white transition-colors hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700 focus-visible:ring-offset-2 cursor-pointer disabled:opacity-50"
            title="Save edits"
            aria-label="Save edits"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={onDismissReview}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-offset-2 cursor-pointer"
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
      <div className="flex-1 overflow-y-auto px-4 py-2 space-y-5">
        {/* Uncertain Boundaries Section */}
        {uncertainBoundaries.length > 0 && (
          <section className="space-y-1.5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-xs font-medium text-neutral-500">Boundary flags</h3>
              {uncertainBoundaries.length > 2 && !showAllUncertainties && (
                <span className="ml-auto text-[11px] text-neutral-500 tabular-nums">
                  Showing 2 of {uncertainBoundaries.length}
                </span>
              )}
              {uncertainBoundaries.length > 2 && (
                <button
                  type="button"
                  onClick={() => setShowAllUncertainties((showing) => !showing)}
                  className="shrink-0 rounded-full px-3 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700 cursor-pointer"
                >
                  {showAllUncertainties ? "Show fewer" : "Show all"}
                </button>
              )}
            </div>
            <div className="space-y-0.5">
              {visibleUncertainties.map((ub, idx) => {
                const pageNumber = ub.boundary.page_index + 1;
                return (
                  <div
                    key={`ub_${idx}`}
                    className="flex items-start justify-between gap-3 py-1.5"
                  >
                    <div className="min-w-0">
                      <span className="text-xs leading-5 text-neutral-700">{ub.reason}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onPageSelect && onPageSelect(pageNumber)}
                        className="inline-flex h-7 items-center gap-1 rounded-full px-2 font-mono text-[11px] text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 tabular-nums cursor-pointer"
                      >
                        <span>p. {pageNumber}</span>
                        <ChevronRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className="space-y-1.5">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-medium text-neutral-900">
              Segments <span className="ml-1 font-sans text-xs font-normal text-neutral-500 tabular-nums">{segments.length}</span>
            </h3>
          </div>

          <div className="space-y-1">
            {segments.map((seg, idx) => {
              const canMergeWithNext = idx < segments.length - 1;
              const canSplit = seg.end_page > seg.start_page;
              return (
                <div
                  key={seg.id}
                  className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-2 py-1"
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="w-7 shrink-0 font-mono text-[11px] font-semibold tracking-wide text-neutral-600 tabular-nums">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <input
                      type="text"
                      value={seg.title}
                      onChange={(e) => setSegments(renameSegment(segments, seg.id, e.target.value))}
                      className="min-w-0 flex-1 border-0 bg-transparent px-0.5 py-1 text-[13px] font-medium text-neutral-900 outline-none placeholder:text-neutral-400 focus-visible:ring-2 focus-visible:ring-brand-purple/50 focus-visible:ring-offset-2"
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
                      className="w-[82px] shrink-0 border-0 bg-transparent px-0.5 py-1 text-[11px] text-neutral-600 outline-none focus-visible:ring-2 focus-visible:ring-brand-purple/50 focus-visible:ring-offset-2"
                    >
                      {SEGMENT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t.replace("_", " ")}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex shrink-0 items-center justify-self-center gap-1 text-neutral-700">
                    <span aria-hidden="true" className="font-mono text-[10px] text-neutral-500">
                      p.
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={totalPages}
                      value={seg.start_page}
                      onChange={(e) => {
                        const nextPage = Number(e.target.value);
                        if (Number.isFinite(nextPage) && nextPage > 0) {
                          setSegments(
                            setSegmentPageRange(
                              segments,
                              seg.id,
                              nextPage,
                              seg.end_page,
                              totalPages
                            )
                          );
                        }
                      }}
                      aria-label={`Start page for ${seg.title}`}
                      className="w-7 border-0 bg-transparent px-0 py-1 text-center font-mono text-xs font-medium text-neutral-900 outline-none focus-visible:ring-2 focus-visible:ring-brand-purple/50 focus-visible:ring-offset-2 tabular-nums"
                    />
                    <span aria-hidden="true" className="px-0.5 text-neutral-500">
                      –
                    </span>
                    <input
                      type="number"
                      min={seg.start_page}
                      max={totalPages}
                      value={seg.end_page}
                      onChange={(e) => {
                        const nextPage = Number(e.target.value);
                        if (Number.isFinite(nextPage) && nextPage > 0) {
                          setSegments(
                            setSegmentPageRange(
                              segments,
                              seg.id,
                              seg.start_page,
                              nextPage,
                              totalPages
                            )
                          );
                        }
                      }}
                      aria-label={`End page for ${seg.title}`}
                      className="w-7 border-0 bg-transparent px-0 py-1 text-center font-mono text-xs font-medium text-neutral-900 outline-none focus-visible:ring-2 focus-visible:ring-brand-purple/50 focus-visible:ring-offset-2 tabular-nums"
                    />
                  </div>

                  <div className="flex min-w-0 items-center justify-self-end gap-0.5">
                    <button
                      type="button"
                      onClick={() => onPageSelect && onPageSelect(seg.start_page)}
                      disabled={!onPageSelect}
                      className="rounded-full px-1.5 py-1 text-[10px] font-medium text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700 disabled:opacity-40 cursor-pointer"
                      aria-label={`View page ${seg.start_page}`}
                    >
                      View
                    </button>
                    {canMergeWithNext && (
                      <button
                        type="button"
                        onClick={() => setSegments(mergeAdjacentSegments(segments, seg.id))}
                        className="flex h-7 items-center gap-1 rounded-full bg-transparent px-1 text-[10px] font-medium text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700 cursor-pointer"
                        title="Merge with following section"
                        aria-label={`Merge ${seg.title} with next segment`}
                      >
                        <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Merge</span>
                      </button>
                    )}
                    {canSplit && (
                      <button
                        type="button"
                        onClick={() => {
                          const splitAt =
                            seg.start_page + Math.ceil((seg.end_page - seg.start_page) / 2);
                          setSegments(splitSegment(segments, seg.id, splitAt));
                        }}
                        className="flex h-7 items-center gap-1 rounded-full bg-transparent px-1 text-[10px] font-medium text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700 cursor-pointer"
                        title="Split section at midpoint page"
                        aria-label={`Split ${seg.title} at midpoint page`}
                      >
                        <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Split</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
