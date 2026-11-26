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

function isSortedNumericArray(values: (number | string)[]): values is number[] {
  if (values.length === 0) return false;
  let prev = -Infinity;
  for (const v of values) {
    if (typeof v !== "number" || !Number.isFinite(v)) return false;
    if (v < prev) return false;
    prev = v;
  }
  return true;
}

export function resolveArraySteps(data: {
  algorithm?: string;
  array?: (number | string)[];
  target?: number | string;
  steps?: ArraySearchStep[];
  result?: ArrayResultType;
}): {
  effectiveSteps: ArraySearchStep[];
  effectiveResult: ArrayResultType | undefined;
} {
  const array = data.array ?? [];
  if (data.steps && data.steps.length > 0) {
    return {
      effectiveSteps: data.steps,
      effectiveResult: data.result,
    };
  }
  const isBinarySearch = !data.algorithm || /binary\s*search/i.test(data.algorithm);
  const hasNumericTarget = typeof data.target === "number" && Number.isFinite(data.target);
  if (isBinarySearch && hasNumericTarget && isSortedNumericArray(array)) {
    const { computedSteps, computedResult } = autoComputeBinarySearchSteps(array, data.target);
    return {
      effectiveSteps: computedSteps,
      effectiveResult: data.result || computedResult,
    };
  }
  return {
    effectiveSteps: [
      {
        step: 1,
        low: 0,
        high: Math.max(0, array.length - 1),
        action: "examine",
        explanation: `Showing ${array.length} array ${array.length === 1 ? "element" : "elements"}.`,
      },
    ],
    effectiveResult: data.result,
  };
}

export const ArrayVisualizerRenderer: React.FC<ArrayVisualizerRendererProps> = ({ data }) => {
  const {
    title = "Array Visualization",
    target,
    array = [],
    steps: providedSteps = [],
    result: providedResult,
  } = data;

  const { effectiveSteps, effectiveResult } = useMemo(
    () =>
      resolveArraySteps({
        algorithm: data.algorithm,
        array,
        target,
        steps: providedSteps,
        result: providedResult,
      }),
    [data.algorithm, providedSteps, providedResult, array, target]
  );

  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () =>
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => {
      setPrefersReducedMotion(preference.matches);
      if (preference.matches) setIsPlaying(false);
    };
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  const safeStepIndex = Math.min(currentStepIndex, Math.max(0, effectiveSteps.length - 1));

  useEffect(() => {
    let timer: number | undefined;
    if (isPlaying && !prefersReducedMotion) {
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
  }, [isPlaying, prefersReducedMotion, effectiveSteps.length]);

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
    <section
      className="my-5 w-full rounded-2xl border border-neutral-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-5 text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
      tabIndex={0}
      role="region"
      aria-label={`${typeof title === "string" && title.trim() ? title : "Array visualization"}. Use left and right arrow keys to step through.`}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          handlePrev();
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          handleNext();
        }
      }}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-serif text-[16px] font-normal tracking-tight text-neutral-900">
          {typeof title === "string" && title.trim() ? title : "Array visualization"}
        </h3>
        {target !== undefined && (
          <span className="text-xs font-medium text-neutral-600">
            Target:{" "}
            <span className="font-mono font-semibold text-neutral-900 tabular-nums">
              {String(target)}
            </span>
          </span>
        )}
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrev}
            disabled={currentStepIndex === 0}
            aria-label="Previous step"
            className="rounded-full p-1.5 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 disabled:opacity-30 cursor-pointer border-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            disabled={prefersReducedMotion}
            aria-describedby={prefersReducedMotion ? "array-motion-reduced-note" : undefined}
            title={
              prefersReducedMotion
                ? "Auto-play is disabled by your reduced-motion preference"
                : undefined
            }
            onClick={() => setIsPlaying(!isPlaying)}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="flex items-center gap-1.5 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer border-0 shadow-2xs active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
          >
            {isPlaying ? <Pause size={12} /> : <Play size={12} />}
            <span>{isPlaying ? "pause" : "auto-play"}</span>
          </button>
          <button
            type="button"
            onClick={handleNext}
            disabled={currentStepIndex >= effectiveSteps.length - 1}
            aria-label="Next step"
            className="rounded-full p-1.5 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 disabled:opacity-30 cursor-pointer border-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
          >
            <ChevronRight size={15} />
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset"
            title="Reset"
            className="rounded-full p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 cursor-pointer border-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
          >
            <RotateCcw size={13} />
          </button>
        </div>
        {prefersReducedMotion && (
          <span id="array-motion-reduced-note" className="sr-only">
            Auto-play is disabled by your reduced-motion preference. Use the step controls to move
            through the search.
          </span>
        )}

        <div className="flex items-center gap-2.5">
          <span className="text-xs font-medium text-neutral-500">
            step{" "}
            <span className="font-mono text-neutral-900 font-semibold tabular-nums">
              {safeStepIndex + 1}
            </span>{" "}
            of{" "}
            <span className="font-mono text-neutral-700 tabular-nums">{effectiveSteps.length}</span>
          </span>
          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-neutral-100 border border-neutral-200/60">
            <div
              className="h-full bg-neutral-900 transition-all duration-200"
              style={{
                width: `${((safeStepIndex + 1) / Math.max(1, effectiveSteps.length)) * 100}%`,
              }}
            />
          </div>
        </div>
      </div>

      <div className="w-full overflow-x-auto pb-1">
        <div className="flex min-w-max flex-nowrap items-start justify-center gap-x-2 px-1 py-1">
          {array.map((val, idx) => {
            const isLow = idx === low;
            const isHigh = idx === high;
            const isMid = idx === mid;
            const isTargetMatch =
              (idx === mid && String(val) === String(target) && isMatchFound) ||
              (Boolean(effectiveResult?.found) &&
                effectiveResult?.index === idx &&
                isSearchComplete);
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
                {/* Pointer Badges matching clean Codex design */}
                <div className="h-5 flex items-center justify-center gap-1 select-none mb-1">
                  {isLow && (
                    <span
                      className="text-[10px] font-mono font-bold text-neutral-900"
                      title="Low pointer"
                    >
                      L
                    </span>
                  )}
                  {isMid && (
                    <span
                      className="text-[10px] font-mono font-bold text-neutral-900"
                      title="Mid pointer"
                    >
                      M
                    </span>
                  )}
                  {isHigh && (
                    <span
                      className="text-[10px] font-mono font-bold text-neutral-900"
                      title="High pointer"
                    >
                      H
                    </span>
                  )}
                </div>

                {/* Array Cell */}
                <div
                  className={`flex h-12 w-11 sm:w-12 items-center justify-center rounded-xl font-mono text-sm font-semibold tabular-nums transition-all duration-150 ${
                    isTargetMatch
                      ? "bg-emerald-600 text-white scale-105 shadow-xs"
                      : isMid
                        ? "bg-neutral-900 text-white shadow-xs"
                        : isInActiveRange
                          ? "bg-neutral-100 text-neutral-900 border border-neutral-200/80"
                          : "text-neutral-300 bg-neutral-50/60"
                  }`}
                >
                  {val}
                </div>

                {/* Index */}
                <span className="mt-1 font-mono text-[10px] text-neutral-400 select-none tabular-nums">
                  {idx}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step Explanation Surface */}
      {currentStep && (
        <div className="text-sm text-neutral-700">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-1.5">
            <span className="text-xs font-semibold text-neutral-900">
              Step <span className="tabular-nums">{currentStep.step}</span>:
            </span>
            <span className="text-xs font-mono text-neutral-500 tabular-nums">
              range [{low}..{high}] &bull; mid [{mid !== undefined ? mid : "N/A"}] ={" "}
              {mid !== undefined ? array[mid] : "N/A"}
            </span>
          </div>
          <p className="text-sm text-neutral-700 leading-relaxed">{currentStep.explanation}</p>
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
