import React, { useState, useEffect } from "react";
import type { ArrayVisualizerPayload, ArraySearchStep } from "@charan-interiors/contracts";
import { ChevronLeft, ChevronRight, Play, Pause, RotateCcw } from "lucide-react";

interface ArrayVisualizerRendererProps {
  data: ArrayVisualizerPayload;
}

export const ArrayVisualizerRenderer: React.FC<ArrayVisualizerRendererProps> = ({ data }) => {
  const {
    title = "Binary Search Visual Walkthrough",
    target,
    array = [],
    steps = [],
    result,
  } = data;

  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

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
      }, 1400);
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
    <div className="w-full my-3.5 overflow-hidden rounded-2xl border-0 bg-[#f5f5f5] shadow-xs">
      {/* Subtle toolbar */}
      <div className="flex items-center justify-between min-h-[2.5rem] px-3.5 py-1.5 border-b border-neutral-200/60 bg-[#f5f5f5]">
        <span className="text-[11px] font-medium text-neutral-500 lowercase tracking-wide">
          {title ? title.toLowerCase() : "array visualization"}
        </span>
        <span className="text-[10.5px] font-mono text-neutral-500 bg-neutral-200/50 px-2 py-0.5 rounded">
          target: {target}
        </span>
      </div>

      <div className="p-3 sm:p-3.5 space-y-3">
        {/* Step Controller Surface */}
        <div className="flex items-center justify-between rounded-xl bg-white p-2 shadow-2xs">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentStepIndex === 0}
              aria-label="Previous step"
              className="rounded-md p-1 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 disabled:opacity-30 cursor-pointer border-0"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="flex items-center gap-1 rounded-md bg-neutral-100 hover:bg-neutral-200 text-neutral-800 px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer border-0"
            >
              {isPlaying ? <Pause size={11} /> : <Play size={11} />}
              <span>{isPlaying ? "pause" : "auto-play"}</span>
            </button>
            <button
              type="button"
              onClick={handleNext}
              disabled={currentStepIndex >= steps.length - 1}
              aria-label="Next step"
              className="rounded-md p-1 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 disabled:opacity-30 cursor-pointer border-0"
            >
              <ChevronRight size={15} />
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset"
              title="Reset"
              className="rounded-md p-1 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 cursor-pointer border-0"
            >
              <RotateCcw size={12} />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10.5px] font-medium text-neutral-400">
              step <span className="font-mono text-neutral-700 font-semibold">{currentStepIndex + 1}</span> of{" "}
              <span className="font-mono text-neutral-500">{steps.length}</span>
            </span>
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-neutral-100">
              <div
                className="h-full bg-neutral-400 transition-all duration-200"
                style={{ width: `${((currentStepIndex + 1) / steps.length) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Array Grid Surface */}
        <div className="rounded-xl bg-white p-3.5 shadow-2xs overflow-x-auto">
          <div className="inline-flex min-w-full items-center justify-center gap-1.5 px-1 py-1">
            {array.map((val, idx) => {
              const isLow = idx === low;
              const isHigh = idx === high;
              const isMid = idx === mid;
              const isTargetMatch = idx === mid && String(val) === String(target) && isFound;
              const isInActiveRange = idx >= low && idx <= high;

              return (
                <div key={idx} className="flex flex-col items-center">
                  {/* Minimal Pointer Badges */}
                  <div className="h-4 flex items-center justify-center gap-0.5 select-none">
                    {isLow && (
                      <span className="rounded bg-neutral-200 px-1 py-0.2 text-[9px] font-mono font-bold text-neutral-700">
                        L
                      </span>
                    )}
                    {isMid && (
                      <span className="rounded bg-amber-100 px-1 py-0.2 text-[9px] font-mono font-bold text-amber-800">
                        M
                      </span>
                    )}
                    {isHigh && (
                      <span className="rounded bg-neutral-200 px-1 py-0.2 text-[9px] font-mono font-bold text-neutral-700">
                        H
                      </span>
                    )}
                  </div>

                  {/* Array Cell */}
                  <div
                    className={`flex h-11 w-10 sm:w-11 items-center justify-center rounded-lg font-mono text-[13px] font-medium transition-all duration-150 ${
                      isTargetMatch
                        ? "bg-emerald-500 text-white font-bold shadow-xs scale-105"
                        : isMid
                        ? "bg-amber-50 text-amber-900 ring-1 ring-amber-300 font-semibold"
                        : isInActiveRange
                        ? "bg-neutral-50 text-neutral-800"
                        : "bg-neutral-50/40 text-neutral-300 opacity-40"
                    }`}
                  >
                    {val}
                  </div>

                  {/* Index */}
                  <span className="mt-1 font-mono text-[9.5px] text-neutral-400 select-none">
                    {idx}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Explanation Surface */}
        {currentStep && (
          <div className="rounded-xl bg-white p-3 shadow-2xs text-xs text-neutral-700">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-semibold text-neutral-900">
                Step {currentStep.step}:
              </span>
              <span className="text-[10.5px] font-mono text-neutral-400">
                range [{low}..{high}] &bull; mid [{mid !== undefined ? mid : "N/A"}] = {mid !== undefined ? array[mid] : "N/A"}
              </span>
            </div>
            <p className="text-[11.5px] text-neutral-600 leading-relaxed">
              {currentStep.explanation}
            </p>
          </div>
        )}

        {/* Success Banner */}
        {isFound && result && (
          <div className="flex items-center justify-between rounded-xl bg-emerald-50 p-2.5 text-[11.5px] text-emerald-900 shadow-2xs">
            <span>
              Target <strong>{target}</strong> found at index <strong>[{result.index}]</strong> in{" "}
              <strong>{result.totalComparisons}</strong> comparisons
            </span>
            <span className="font-mono text-[10.5px] text-emerald-700">
              {result.timeComplexity}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
