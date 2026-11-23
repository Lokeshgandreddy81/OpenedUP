import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  GitMerge,
  MoreHorizontal,
  Scissors,
  Save,
  X,
} from "lucide-react";
import type { SegmentCorrectionMetadata, UncertainBoundary } from "@charan-interiors/contracts";
import { SegmentTypePicker } from "./SegmentTypePicker";
import {
  changeSegmentType,
  getSavedChapterCorrection,
  mergeAdjacentSegments,
  renameSegment,
  setSegmentPageRange,
  splitSegment,
  submitChapterCorrection,
} from "../services/chapterReviewOps";

function compactUncertaintyReason(reason: string): string {
  return reason
    .replace(/^Non-monotonic boundary order between /i, "Out-of-order boundary: ")
    .replace(/\s+\(p\d+\)/gi, "");
}

export interface ChapterReviewPanelProps {
  documentHash: string;
  pipelineVersion: string;
  uncertainBoundaries: UncertainBoundary[];
  initialSegments: SegmentCorrectionMetadata[];
  totalPages?: number;
  onPageSelect?: (pageNumber: number) => void;
  onPreviewRangeChange?: (startPage: number, endPage: number) => void;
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
  onPreviewRangeChange,
  onDismissReview,
  onSavedCorrection,
}) => {
  const [segments, setSegments] = useState<SegmentCorrectionMetadata[]>(initialSegments);
  const [baselineSegments, setBaselineSegments] =
    useState<SegmentCorrectionMetadata[]>(initialSegments);
  const [correctionVersion, setCorrectionVersion] = useState(0);
  const [isLoadingSavedCorrection, setIsLoadingSavedCorrection] = useState(true);
  const [showUncertainties, setShowUncertainties] = useState(false);
  const [showAllUncertainties, setShowAllUncertainties] = useState(false);
  const [openActionsId, setOpenActionsId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const actionsMenuRef = useRef<HTMLDivElement | null>(null);
  const actionTriggerRef = useRef<HTMLButtonElement | null>(null);
  const contentScrollRef = useRef<HTMLDivElement | null>(null);
  const hasEdits = JSON.stringify(segments) !== JSON.stringify(baselineSegments);

  useEffect(() => {
    let active = true;
    setSegments(initialSegments);
    setBaselineSegments(initialSegments);
    setCorrectionVersion(0);
    setIsLoadingSavedCorrection(true);
    setSubmissionError(null);

    void getSavedChapterCorrection(documentHash, pipelineVersion)
      .then((saved) => {
        if (!active || !saved) return;
        setSegments(saved.userSegments);
        setBaselineSegments(saved.userSegments);
        setCorrectionVersion(saved.version);
      })
      .catch((err: unknown) => {
        if (active) {
          setSubmissionError(
            err instanceof Error
              ? `Saved edits could not be loaded: ${err.message}`
              : "Saved edits could not be loaded."
          );
        }
      })
      .finally(() => {
        if (active) setIsLoadingSavedCorrection(false);
      });

    return () => {
      active = false;
    };
  }, [documentHash, initialSegments, pipelineVersion]);

  useEffect(() => {
    if (!openActionsId) return;

    const dismissOnOutsideClick = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        !actionsMenuRef.current?.contains(target) &&
        !actionTriggerRef.current?.contains(target)
      ) {
        setOpenActionsId(null);
      }
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenActionsId(null);
        actionTriggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", dismissOnOutsideClick);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOnOutsideClick);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [openActionsId]);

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
      const saved = await submitChapterCorrection({
        documentHash,
        pipelineVersion,
        version: correctionVersion + 1,
        machineSegments: initialSegments,
        userSegments: segments,
        wasAutoAccepted: false,
        approvedAsIs: !hasEdits && JSON.stringify(segments) === JSON.stringify(initialSegments),
      });
      setCorrectionVersion(saved.version);
      setBaselineSegments(segments);
      onSavedCorrection?.(segments);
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
      const saved = await submitChapterCorrection({
        documentHash,
        pipelineVersion,
        version: correctionVersion + 1,
        machineSegments: initialSegments,
        userSegments: segments,
        wasAutoAccepted: false,
        approvedAsIs: false,
      });
      setCorrectionVersion(saved.version);
      setBaselineSegments(segments);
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

  const visibleUncertainties = showAllUncertainties
    ? uncertainBoundaries
    : uncertainBoundaries.slice(0, 2);
  const updateSegmentsAndPreview = (
    updatedSegments: SegmentCorrectionMetadata[],
    previewSegmentId: string
  ) => {
    setSegments(updatedSegments);
    const previewSegment = updatedSegments.find((segment) => segment.id === previewSegmentId);
    if (previewSegment) {
      onPreviewRangeChange?.(previewSegment.start_page, previewSegment.end_page);
    }
  };

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden bg-white text-neutral-900"
      aria-busy={isLoadingSavedCorrection}
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-3 bg-white px-4 py-3">
        <div className="min-w-0">
          <h2 className="font-serif text-xl font-medium tracking-tight text-neutral-950">
            Review chapters
          </h2>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleLooksRight}
            disabled={isSubmitting || isLoadingSavedCorrection}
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
            disabled={isSubmitting || isLoadingSavedCorrection}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[3px] bg-neutral-950 px-3 text-xs font-medium text-white transition-colors hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700 focus-visible:ring-offset-2 cursor-pointer disabled:opacity-50"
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
      <div ref={contentScrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-2">
        {/* Uncertain Boundaries Section */}
        {uncertainBoundaries.length > 0 && (
          <section className="space-y-1">
            <button
              type="button"
              onClick={() => setShowUncertainties((showing) => !showing)}
              aria-expanded={showUncertainties}
              className="flex h-8 w-full items-center justify-between rounded-full px-1.5 text-left text-xs text-neutral-600 transition-colors hover:bg-neutral-50 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                <span>Review notes</span>
                <span className="font-mono text-[11px] text-neutral-500 tabular-nums">
                  {uncertainBoundaries.length}
                </span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-neutral-400 transition-transform ${showUncertainties ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>
            {showUncertainties && (
              <>
                <div className="space-y-0.5 pl-1.5">
                  {visibleUncertainties.map((ub, idx) => {
                    const pageNumber = ub.boundary.page_index + 1;
                    return (
                      <div
                        key={`ub_${idx}`}
                        className="flex min-h-8 items-center justify-between gap-3 rounded-md px-1.5 py-1 hover:bg-neutral-50"
                      >
                        <span
                          className="min-w-0 truncate text-xs text-neutral-700"
                          title={ub.reason}
                        >
                          {compactUncertaintyReason(ub.reason)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onPageSelect && onPageSelect(pageNumber)}
                          disabled={!onPageSelect || isLoadingSavedCorrection}
                          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2 font-mono text-[11px] text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 tabular-nums disabled:opacity-40 cursor-pointer"
                          aria-label={`View page ${pageNumber}`}
                        >
                          <span>{pageNumber}</span>
                          <ChevronRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                {uncertainBoundaries.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setShowAllUncertainties((showing) => !showing)}
                    className="ml-2 rounded-full px-2 py-1 text-[11px] font-medium text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700 cursor-pointer"
                  >
                    {showAllUncertainties ? "Show fewer" : `Show all ${uncertainBoundaries.length}`}
                  </button>
                )}
              </>
            )}
          </section>
        )}

        <section className="space-y-1">
          <div className="grid grid-cols-[minmax(0,1fr)_112px_64px] items-baseline gap-x-1">
            <h3 className="font-serif text-lg font-medium tracking-tight text-neutral-900">
              Chapters{" "}
              <span className="ml-1 font-sans text-xs font-normal text-neutral-500 tabular-nums">
                {segments.length}
              </span>
            </h3>
            <span className="text-center text-[10px] font-medium tracking-wide text-neutral-500 uppercase">
              Pages
            </span>
          </div>

          <div className="space-y-0.5">
            {segments.map((seg, idx) => {
              const canMergeWithNext = idx < segments.length - 1;
              const canSplit = seg.end_page > seg.start_page;
              const isActionsOpen = openActionsId === seg.id;
              return (
                <div
                  key={seg.id}
                  className="grid min-w-0 grid-cols-[minmax(0,1fr)_112px_64px] items-center gap-x-1 rounded-md px-1 py-1 transition-colors hover:bg-neutral-50"
                >
                  <div className="flex min-w-0 items-center gap-1">
                    <input
                      type="text"
                      value={seg.title}
                      disabled={isLoadingSavedCorrection}
                      onChange={(e) => setSegments(renameSegment(segments, seg.id, e.target.value))}
                      className="h-8 min-w-0 flex-1 truncate border-0 bg-transparent px-0.5 py-1 text-[13px] font-medium text-neutral-900 outline-none placeholder:text-neutral-400 focus-visible:ring-2 focus-visible:ring-brand-purple/50 focus-visible:ring-offset-2"
                      placeholder="Segment title"
                      aria-label={`Chapter title ${idx + 1}`}
                      title={seg.title}
                    />
                  </div>

                  <div className="flex shrink-0 items-center justify-self-center gap-0.5 text-neutral-700">
                    <span aria-hidden="true" className="font-mono text-[10px] text-neutral-400">
                      p.
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={totalPages}
                      value={seg.start_page}
                      disabled={isLoadingSavedCorrection}
                      onChange={(e) => {
                        const nextPage = Number(e.target.value);
                        if (Number.isFinite(nextPage) && nextPage > 0) {
                          const updatedSegments = setSegmentPageRange(
                            segments,
                            seg.id,
                            nextPage,
                            seg.end_page,
                            totalPages
                          );
                          updateSegmentsAndPreview(updatedSegments, seg.id);
                        }
                      }}
                      aria-label={`Start page for ${seg.title}`}
                      className="chapter-review-page-input h-7 w-7 appearance-none border-0 bg-transparent px-0 py-1 text-center font-mono text-xs font-medium text-neutral-900 outline-none focus-visible:ring-2 focus-visible:ring-brand-purple/50 focus-visible:ring-offset-2 tabular-nums"
                    />
                    <span aria-hidden="true" className="px-0.5 text-neutral-500">
                      –
                    </span>
                    <input
                      type="number"
                      min={seg.start_page}
                      max={totalPages}
                      value={seg.end_page}
                      disabled={isLoadingSavedCorrection}
                      onChange={(e) => {
                        const nextPage = Number(e.target.value);
                        if (Number.isFinite(nextPage) && nextPage > 0) {
                          const updatedSegments = setSegmentPageRange(
                            segments,
                            seg.id,
                            seg.start_page,
                            nextPage,
                            totalPages
                          );
                          updateSegmentsAndPreview(updatedSegments, seg.id);
                        }
                      }}
                      aria-label={`End page for ${seg.title}`}
                      className="chapter-review-page-input h-7 w-7 appearance-none border-0 bg-transparent px-0 py-1 text-center font-mono text-xs font-medium text-neutral-900 outline-none focus-visible:ring-2 focus-visible:ring-brand-purple/50 focus-visible:ring-offset-2 tabular-nums"
                    />
                  </div>

                  <div className="relative flex min-w-0 items-center justify-self-end gap-0">
                    <button
                      type="button"
                      onClick={() => onPageSelect && onPageSelect(seg.start_page)}
                      disabled={!onPageSelect || isLoadingSavedCorrection}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full text-neutral-600 hover:bg-neutral-200/70 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700 disabled:opacity-40 cursor-pointer"
                      aria-label={`View page ${seg.start_page}`}
                      title={`View page ${seg.start_page}`}
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      ref={isActionsOpen ? actionTriggerRef : undefined}
                      type="button"
                      onClick={() => setOpenActionsId(isActionsOpen ? null : seg.id)}
                      disabled={isLoadingSavedCorrection}
                      aria-expanded={isActionsOpen}
                      aria-haspopup="true"
                      aria-controls={`chapter-actions-${seg.id}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-neutral-200/70 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700 disabled:opacity-50 cursor-pointer"
                      title="More chapter actions"
                      aria-label={`More actions for ${seg.title}`}
                    >
                      <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {isActionsOpen && (
                      <div
                        ref={actionsMenuRef}
                        id={`chapter-actions-${seg.id}`}
                        className="absolute right-0 top-full z-20 mt-1 w-48 rounded-xl bg-white p-2 shadow-lg shadow-black/10"
                      >
                        <SegmentTypePicker
                          id={`chapter-type-${seg.id}`}
                          value={seg.segment_type}
                          disabled={isLoadingSavedCorrection}
                          onChange={(type) =>
                            setSegments(changeSegmentType(segments, seg.id, type))
                          }
                        />
                        {(canMergeWithNext || canSplit) && (
                          <div className="mt-2 space-y-0.5 border-t border-neutral-100 pt-1.5">
                            {canMergeWithNext && (
                              <button
                                type="button"
                                disabled={isLoadingSavedCorrection}
                                onClick={() => {
                                  updateSegmentsAndPreview(
                                    mergeAdjacentSegments(segments, seg.id),
                                    seg.id
                                  );
                                  setOpenActionsId(null);
                                }}
                                className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-xs text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 disabled:opacity-50 cursor-pointer"
                              >
                                <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
                                Merge with next
                              </button>
                            )}
                            {canSplit && (
                              <button
                                type="button"
                                disabled={isLoadingSavedCorrection}
                                onClick={() => {
                                  const splitAt =
                                    seg.start_page + Math.ceil((seg.end_page - seg.start_page) / 2);
                                  const updatedSegments = splitSegment(segments, seg.id, splitAt);
                                  setSegments(updatedSegments);
                                  onPreviewRangeChange?.(seg.start_page, seg.end_page);
                                  setOpenActionsId(null);
                                }}
                                className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-xs text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950 disabled:opacity-50 cursor-pointer"
                              >
                                <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
                                Split at midpoint
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
      <div className="absolute bottom-4 right-4 z-30 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => contentScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Scroll review to start"
          title="Back to start"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-white text-neutral-600 shadow-sm ring-1 ring-neutral-200 transition-colors hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700"
        >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => {
            const content = contentScrollRef.current;
            content?.scrollTo({ top: content.scrollHeight, behavior: "smooth" });
          }}
          aria-label="Scroll review to end"
          title="Go to end"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-white text-neutral-600 shadow-sm ring-1 ring-neutral-200 transition-colors hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700"
        >
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
