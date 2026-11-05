import React, { useState, useEffect, useMemo } from "react";
import type { ArrayVisualizerPayload, ArraySearchStep } from "@charan-interiors/contracts";
import { ChevronLeft, ChevronRight, Play, Pause, RotateCcw } from "lucide-react";

interface ArrayVisualizerRendererProps {
  data: ArrayVisualizerPayload;
}

type ArrayResultType = NonNullable<ArrayVisualizerPayload["result"]>;

function autoComputeBinarySearchSteps(
  rawArray: (number | string)[],
  targetVal: number | string | undefined
): {
  computedSteps: ArraySearchStep[];
  computedResult: ArrayResultType;
} {
  const steps: ArraySearchStep[] = [];
  const numericArray = rawArray.map((v) => Number(v));
  const numericTarget = targetVal !== undefined ? Number(targetVal) : NaN;

  if (Number.isNaN(numericTarget) || rawArray.length === 0) {
    return {
      computedSteps: [
        {
          step: 1,
          low: 0,
          high: Math.max(0, rawArray.length - 1),
          action: "examine",
          explanation: `Array contains ${rawArray.length} items.`,
        },
      ],
      computedResult: {
        found: false,
        index: -1,
        totalComparisons: 0,
        timeComplexity: "O(log n)",
        spaceComplexity: "O(1)",
      },
    };
  }

  let low = 0;
  let high = numericArray.length - 1;
  let stepCount = 0;
  let foundIndex = -1;

  while (low <= high) {
    stepCount += 1;
    const mid = Math.floor((low + high) / 2);
    const midVal = numericArray[mid];

    if (midVal === numericTarget) {
      foundIndex = mid;
      steps.push({
        step: stepCount,
        low,
        high,
        mid,
        action: "found",
        examinedIndex: mid,
        examinedValue: midVal,
        explanation: `Comparing middle index [${mid}] (${midVal}) with target ${numericTarget}. Match found!`,
      });
      break;
    } else if (midVal < numericTarget) {
      steps.push({
        step: stepCount,
        low,
        high,
        mid,
        action: "search_right",
        examinedIndex: mid,
        examinedValue: midVal,
        explanation: `Comparing middle index [${mid}] (${midVal}) with target ${numericTarget}. Since ${midVal} < ${numericTarget}, discard left half. New search range starts at index [${mid + 1}].`,
      });
      low = mid + 1;
    } else {
      steps.push({
        step: stepCount,
        low,
        high,
        mid,
        action: "search_left",
        examinedIndex: mid,
        examinedValue: midVal,
        explanation: `Comparing middle index [${mid}] (${midVal}) with target ${numericTarget}. Since ${midVal} > ${numericTarget}, discard right half. New search range ends at index [${mid - 1}].`,
      });
      high = mid - 1;
    }
  }

  if (foundIndex === -1 && numericArray.length > 0) {
    stepCount += 1;
    steps.push({
      step: stepCount,
      action: "not_found",
      explanation: `Search range exhausted (low ${low} > high ${high}). Target ${numericTarget} was not found in the array.`,
    });
  }

  return {
    computedSteps: steps,
    computedResult: {
      found: foundIndex !== -1,
      index: foundIndex,
      totalComparisons: stepCount,
      timeComplexity: "O(log n)",
      spaceComplexity: "O(1)",
    },
  };
}

export const ArrayVisualizerRenderer: React.FC<ArrayVisualizerRendererProps> = ({ data }) => {
  const {
    title = "Binary Search Visual Walkthrough",
    target,
    array = [],
    steps: providedSteps = [],
    result: providedResult,
  } = data;

  // Auto-generate steps if missing or empty
  const { effectiveSteps, effectiveResult } = useMemo(() => {
    if (providedSteps && providedSteps.length > 0) {
      return {
        effectiveSteps: providedSteps,
        effectiveResult: providedResult,
      };
    }
    const { computedSteps, computedResult } = autoComputeBinarySearchSteps(array, target);
    return {
      effectiveSteps: computedSteps,
      effectiveResult: providedResult || computedResult,
    };
  }, [providedSteps, providedResult, array, target]);

  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const safeStepIndex = Math.min(currentStepIndex, Math.max(0, effectiveSteps.length - 1));

  useEffect(() => {
    let timer: number | undefined;
    if (isPlaying) {
      timer = window.setInterval(() => {
        setCurrentStepIndex((prev) => {
          if (prev >= effectiveSteps.length - 1) {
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
  }, [isPlaying, effectiveSteps.length]);

  const currentStep: ArraySearchStep | undefined = effectiveSteps[safeStepIndex];

  const handleNext = () => {
    if (safeStepIndex < effectiveSteps.length - 1) {
      setCurrentStepIndex(safeStepIndex + 1);
    }
  };

  const handlePrev = () => {
    if (safeStepIndex > 0) {
      setCurrentStepIndex(safeStepIndex - 1);
    }
  };

  const handleReset = () => {
    setIsPlaying(false);
    setCurrentStepIndex(0);
  };

  const low = currentStep?.low ?? 0;
  const high = currentStep?.high ?? array.length - 1;
  const mid = currentStep?.mid;
  const isSearchComplete = safeStepIndex === effectiveSteps.length - 1;
  const isMatchFound =
    currentStep?.action === "found" || (Boolean(effectiveResult?.found) && isSearchComplete);

  return (
    <section className="my-5 w-full space-y-5 text-slate-800">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-sm font-semibold tracking-tight text-slate-900">
          {typeof title === "string" && title.trim() ? title : "Array visualization"}
        </h3>
        {target !== undefined && (
          <span className="text-xs font-semibold text-violet-700">Target: {String(target)}</span>
        )}
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handlePrev}
            disabled={currentStepIndex === 0}
            aria-label="Previous step"
            className="rounded-md p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 cursor-pointer border-0"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="flex items-center gap-1 rounded-md bg-violet-700 hover:bg-violet-800 text-white px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer border-0"
          >
            {isPlaying ? <Pause size={11} /> : <Play size={11} />}
            <span>{isPlaying ? "pause" : "auto-play"}</span>
          </button>
          <button
            type="button"
            onClick={handleNext}
            disabled={currentStepIndex >= effectiveSteps.length - 1}
            aria-label="Next step"
            className="rounded-md p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 cursor-pointer border-0"
          >
            <ChevronRight size={15} />
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset"
            title="Reset"
            className="rounded-md p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer border-0"
          >
            <RotateCcw size={12} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500">
            step{" "}
            <span className="font-mono text-slate-900 font-semibold tabular-nums">
              {safeStepIndex + 1}
            </span>{" "}
            of{" "}
            <span className="font-mono text-slate-700 tabular-nums">{effectiveSteps.length}</span>
          </span>
          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-violet-600 transition-all duration-200"
              style={{
                width: `${((safeStepIndex + 1) / Math.max(1, effectiveSteps.length)) * 100}%`,
              }}
            />
          </div>
        </div>
      </div>

      <div className="w-full pb-1">
        <div className="flex w-full flex-wrap items-start justify-center gap-x-2 gap-y-4 px-1 py-1">
          {array.map((val, idx) => {
            const isLow = idx === low;
            const isHigh = idx === high;
            const isMid = idx === mid;
            const isTargetMatch =
              (idx === mid && String(val) === String(target) && isMatchFound) ||
              (Boolean(effectiveResult?.found) && effectiveResult?.index === idx && isSearchComplete);
            const isInActiveRange = idx >= low && idx <= high;

            const pointerLabel = isTargetMatch
              ? "target match"
              : isMid
                ? "middle pointer"
                : isLow
                  ? "low boundary"
                  : isHigh
                    ? "high boundary"
                    : isInActiveRange
                      ? "active search range"
                      : "eliminated";

            return (
              <div
                key={idx}
                className="flex flex-col items-center"
                role="group"
                aria-label={`Index ${idx}: value ${val} (${pointerLabel})`}
              >
                {/* Minimal Pointer Badges matching Benchmark theme */}
                <div className="h-5 flex items-center justify-center gap-1 select-none mb-1">
                  {isLow && (
                    <span className="text-[10px] font-mono font-bold text-sky-700" title="Low pointer">
                      L
                    </span>
                  )}
                  {isMid && (
                    <span
                      className="text-[10px] font-mono font-bold text-violet-700"
                      title="Mid pointer"
                    >
                      M
                    </span>
                  )}
                  {isHigh && (
                    <span className="text-[10px] font-mono font-bold text-amber-700" title="High pointer">
                      H
                    </span>
                  )}
                </div>

                {/* Array Cell */}
                <div
                  className={`flex h-12 w-11 sm:w-12 items-center justify-center rounded-lg font-mono text-sm font-semibold tabular-nums transition-all duration-150 ${
                    isTargetMatch
                      ? "bg-emerald-600 text-white scale-105"
                      : isMid
                        ? "bg-violet-700 text-white"
                        : isInActiveRange
                          ? "bg-slate-100 text-slate-800"
                          : "text-slate-300"
                  }`}
                >
                  {val}
                </div>

                {/* Index */}
                <span className="mt-1 font-mono text-[10px] text-slate-400 select-none tabular-nums">
                  {idx}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step Explanation Surface */}
      {currentStep && (
        <div className="text-sm text-slate-700">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-1.5">
            <span className="text-xs font-semibold text-slate-900">Step {currentStep.step}:</span>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              range [{low}..{high}] &bull; mid [{mid !== undefined ? mid : "N/A"}] ={" "}
              {mid !== undefined ? array[mid] : "N/A"}
            </span>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">{currentStep.explanation}</p>
        </div>
      )}

      {/* Result / Conclusion Banner */}
      {isSearchComplete && effectiveResult && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 text-sm ${
            effectiveResult.found ? "text-emerald-800" : "text-amber-800"
          }`}
        >
          <span>
            {effectiveResult.found ? (
              <>
                Target <strong>{target}</strong> found at index{" "}
                <strong>[{effectiveResult.index}]</strong> in{" "}
                <strong>{effectiveResult.totalComparisons}</strong> comparisons
              </>
            ) : (
              <>
                Target <strong>{target}</strong> not found in array (
                <strong>{effectiveResult.totalComparisons}</strong> comparisons)
              </>
            )}
          </span>
          <span
            className={`font-mono text-xs font-semibold ${
              effectiveResult.found ? "text-emerald-700" : "text-amber-700"
            }`}
          >
            {effectiveResult.timeComplexity}
          </span>
        </div>
      )}
    </section>
  );
};
