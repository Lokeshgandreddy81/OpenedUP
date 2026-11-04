import React, { useState, useEffect } from "react";
import type { ArrayVisualizerPayload, ArraySearchStep } from "@charan-interiors/contracts";
import { ChevronLeft, ChevronRight, Play, Pause, RotateCcw, CheckCircle2, Search } from "lucide-react";

interface ArrayVisualizerRendererProps {
  data: ArrayVisualizerPayload;
}

export const ArrayVisualizerRenderer: React.FC<ArrayVisualizerRendererProps> = ({ data }) => {
  const {
    title = "Binary Search Visual Walkthrough",
    algorithm = "Binary Search (O(log n))",
    target,
    array = [],
    steps = [],
    result,
  } = data;

  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // Auto-play timer
  useEffect(() => {
    let timer: number | undefined;
    if (isPlaying) {
      timer = window.setInterval(() => {
        setCurrentStepIndex((prev) => {
          if (prev >= steps.length - 1) {
            setIsPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, 1500);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying, steps.length]);

  const currentStep: ArraySearchStep | undefined = steps[currentStepIndex];

  const handleNext = () => {
    if (currentStepIndex < steps.length - 1) {
      setCurrentStepIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1);
    }
  };

  const handleReset = () => {
    setIsPlaying(false);
    setCurrentStepIndex(0);
  };

  const low = currentStep?.low ?? 0;
  const high = currentStep?.high ?? array.length - 1;
  const mid = currentStep?.mid;
  const isFound = currentStep?.action === "found" || currentStepIndex === steps.length - 1;

  return (
    <div className="my-5 overflow-hidden rounded-2xl border border-neutral-200/90 bg-white shadow-xs">
      {/* Header */}
      <div className="border-b border-neutral-100 bg-neutral-50/80 px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Search size={16} className="text-neutral-700" />
            <h3 className="text-[14px] font-semibold text-neutral-900">{title}</h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-mono font-medium text-neutral-600">
              Target: <strong className="text-neutral-900 font-bold">{target}</strong>
            </span>
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 border border-blue-200/50">
              {algorithm}
            </span>
          </div>
        </div>
      </div>

      <div className="p-5">
        {/* Interactive Step Navigator */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-neutral-50 p-2.5 border border-neutral-200/70">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentStepIndex === 0}
              aria-label="Previous step"
              className="rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-200/70 disabled:opacity-30 disabled:pointer-events-none cursor-pointer border-0"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              aria-label={isPlaying ? "Pause playback" : "Auto play"}
              className="flex items-center gap-1 rounded-lg bg-neutral-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-neutral-800 cursor-pointer border-0"
            >
              {isPlaying ? <Pause size={13} /> : <Play size={13} />}
              <span>{isPlaying ? "Pause" : "Auto-Play"}</span>
            </button>
            <button
              type="button"
              onClick={handleNext}
              disabled={currentStepIndex >= steps.length - 1}
              aria-label="Next step"
              className="rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-200/70 disabled:opacity-30 disabled:pointer-events-none cursor-pointer border-0"
            >
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset to beginning"
              title="Reset"
              className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-200/70 cursor-pointer border-0"
            >
              <RotateCcw size={14} />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-neutral-600">
              Step <span className="font-mono font-bold text-neutral-900">{currentStepIndex + 1}</span> of{" "}
              <span className="font-mono text-neutral-700">{steps.length}</span>
            </span>
            <div className="h-2 w-24 overflow-hidden rounded-full bg-neutral-200">
              <div
                className="h-full bg-neutral-800 transition-all duration-200"
                style={{ width: `${((currentStepIndex + 1) / steps.length) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Array Visualization Grid */}
        <div className="my-6 overflow-x-auto pb-4 pt-6">
          <div className="inline-flex min-w-full items-center justify-center gap-2 px-2">
            {array.map((val, idx) => {
              const isLow = idx === low;
              const isHigh = idx === high;
              const isMid = idx === mid;
              const isTargetMatch = idx === mid && String(val) === String(target) && isFound;
              const isInActiveRange = idx >= low && idx <= high;

              return (
                <div key={idx} className="flex flex-col items-center">
                  {/* Top Pointer Badges */}
                  <div className="h-6 flex items-center justify-center gap-1 select-none">
                    {isLow && (
                      <span className="rounded bg-blue-600 px-1.5 py-0.2 text-[10px] font-bold text-white shadow-xs">
                        L
                      </span>
                    )}
                    {isMid && (
                      <span className="rounded bg-amber-500 px-1.5 py-0.2 text-[10px] font-bold text-white shadow-xs">
                        M
                      </span>
                    )}
                    {isHigh && (
                      <span className="rounded bg-purple-600 px-1.5 py-0.2 text-[10px] font-bold text-white shadow-xs">
                        H
                      </span>
                    )}
                  </div>

                  {/* Array Cell */}
                  <div
                    className={`relative flex h-14 w-12 sm:w-14 items-center justify-center rounded-xl border-2 font-mono text-base font-bold transition-all duration-200 ${
                      isTargetMatch
                        ? "border-emerald-500 bg-emerald-500 text-white shadow-md scale-105"
                        : isMid
                        ? "border-amber-400 bg-amber-50 text-amber-900 shadow-sm"
                        : isInActiveRange
                        ? "border-neutral-300 bg-white text-neutral-900 shadow-xs"
                        : "border-neutral-200 bg-neutral-50/70 text-neutral-400 opacity-35"
                    }`}
                  >
                    {val}
                  </div>

                  {/* Bottom Index Label */}
                  <span className="mt-1.5 font-mono text-[11px] text-neutral-400 select-none">
                    [{idx}]
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Reasoning Card */}
        {currentStep && (
          <div className="rounded-xl border border-neutral-200/90 bg-neutral-50/60 p-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-md bg-neutral-200/70 p-1 text-neutral-700">
                <Search size={14} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-neutral-900">
                    Step {currentStep.step}:
                  </span>
                  <span className="text-xs font-mono text-neutral-600">
                    Range: [{low}..{high}] | Mid: {mid !== undefined ? `[${mid}] = ${array[mid]}` : "N/A"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-neutral-700 leading-relaxed">
                  {currentStep.explanation}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Success Banner when Target is Found */}
        {isFound && result && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
            <div className="flex items-center gap-2 font-medium">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>
                Target <strong>{target}</strong> found at index <strong>[{result.index}]</strong> in{" "}
                <strong>{result.totalComparisons}</strong> comparisons!
              </span>
            </div>
            <span className="font-mono text-[11px] text-emerald-800 font-semibold">
              Time: {result.timeComplexity} | Space: {result.spaceComplexity}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
