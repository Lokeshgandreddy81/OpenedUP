import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronRight,
  GitMerge,
  Scissors,
  Save,
  X,
} from "lucide-react";
import type {
  SegmentCorrectionMetadata,
  UncertainBoundary,
} from "@charan-interiors/contracts";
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
    <div className="flex flex-col h-full bg-zinc-950 text-zinc-100 border-l border-zinc-800 w-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 bg-zinc-900/60">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          <h2 className="text-sm font-semibold tracking-wide text-zinc-200">Review Chapters</h2>
          <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
            {uncertainBoundaries.length} uncertain {uncertainBoundaries.length === 1 ? "boundary" : "boundaries"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLooksRight}
            disabled={isSubmitting}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
            title="Approve extraction as-is without manual adjustments"
          >
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>Looks right</span>
          </button>
          <button
            type="button"
            onClick={handleSaveCorrections}
            disabled={isSubmitting}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save edits</span>
          </button>
          <button
            type="button"
            onClick={onDismissReview}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
            aria-label="Close review panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Messages */}
      {submissionError && (
        <div className="px-4 py-2 bg-red-950/60 border-b border-red-800/50 text-red-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
          <span>{submissionError}</span>
        </div>
      )}
      {successMessage && (
        <div className="px-4 py-2 bg-emerald-950/60 border-b border-emerald-800/50 text-emerald-300 text-xs flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {/* Uncertain Boundaries Section */}
        {uncertainBoundaries.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Flagged Uncertainties
            </h3>
            <div className="space-y-2">
              {uncertainBoundaries.map((ub, idx) => {
                const pageNumber = ub.boundary.page_index + 1;
                return (
                  <div
                    key={`ub_${idx}`}
                    className="p-3 rounded-lg border border-amber-500/20 bg-amber-500/5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="text-xs font-medium text-amber-300">
                          {ub.reason}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onPageSelect && onPageSelect(pageNumber)}
                        className="flex items-center gap-1 text-xs font-mono text-zinc-300 hover:text-white bg-zinc-800 px-2 py-0.5 rounded cursor-pointer transition-colors shrink-0"
                      >
                        <span>Page {pageNumber}</span>
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="text-[11px] font-mono text-zinc-400 flex flex-wrap gap-x-3 gap-y-1">
                      <span>y: {ub.boundary.y.toFixed(3)}</span>
                      {ub.boundary.line_id && <span>line: {ub.boundary.line_id}</span>}
                      {ub.candidate_alternatives?.length > 0 && (
                        <span>candidates: {ub.candidate_alternatives.map((c) => c.title).join(", ")}</span>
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
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Segment Boundaries ({segments.length})
            </h3>
          </div>

          <div className="space-y-2">
            {segments.map((seg, idx) => {
              const canMergeWithNext = idx < segments.length - 1;
              return (
                <div
                  key={seg.id}
                  className="p-3 rounded-lg border border-zinc-800 bg-zinc-900/50 space-y-2 hover:border-zinc-700 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-zinc-500 w-5 text-right tabular-nums">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={seg.title}
                      onChange={(e) => setSegments(renameSegment(segments, seg.id, e.target.value))}
                      className="flex-1 bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500 font-medium"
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
                      className="bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-300 focus:outline-none focus:border-indigo-500"
                    >
                      {SEGMENT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Page Controls & Boundary Actions */}
                  <div className="flex items-center justify-between text-xs pt-1 border-t border-zinc-800/60">
                    <div className="flex items-center gap-2">
                      <span className="text-zinc-500 text-[11px]">Pages:</span>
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
                        className="w-12 bg-zinc-950 border border-zinc-800 rounded px-1.5 py-0.5 text-[11px] font-mono text-center text-zinc-200"
                      />
                      <span className="text-zinc-600">–</span>
                      <span className="text-[11px] font-mono text-zinc-400">{seg.end_page}</span>
                      <button
                        type="button"
                        onClick={() => onPageSelect && onPageSelect(seg.start_page)}
                        className="text-[10px] text-indigo-400 hover:text-indigo-300 underline cursor-pointer ml-1"
                      >
                        view p.{seg.start_page}
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      {canMergeWithNext && (
                        <button
                          type="button"
                          onClick={() => setSegments(mergeAdjacentSegments(segments, seg.id))}
                          className="flex items-center gap-1 px-2 py-0.5 text-[11px] rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer"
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
                          className="flex items-center gap-1 px-2 py-0.5 text-[11px] rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer"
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
