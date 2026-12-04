import React, { useState } from "react";
import type { AIModelBenchmark } from "../types";

interface WorkloadCostEstimatorProps {
  models: AIModelBenchmark[];
}

export function estimateWorkloadCost(
  model: AIModelBenchmark,
  inputTokens: number,
  outputTokens: number
): ReturnType<typeof calculateWorkloadCost>;
export function estimateWorkloadCost(
  model: AIModelBenchmark,
  inputTokens: number,
  cachedInputTokens: number,
  outputTokens: number
): ReturnType<typeof calculateWorkloadCost>;
export function estimateWorkloadCost(
  model: AIModelBenchmark,
  inputTokens: number,
  cachedInputTokensOrOutputTokens: number,
  maybeOutputTokens?: number
) {
  const cachedInputTokens = maybeOutputTokens == null ? 0 : cachedInputTokensOrOutputTokens;
  const outputTokens = maybeOutputTokens ?? cachedInputTokensOrOutputTokens;
  return calculateWorkloadCost(model, inputTokens, cachedInputTokens, outputTokens);
}

function calculateWorkloadCost(
  model: AIModelBenchmark,
  inputTokens: number,
  cachedInputTokens: number,
  outputTokens: number
) {
  if (model.pricingAvailable === false) return null;

  const inputCost = (inputTokens * model.pricing.inputPricePer1M) / 1_000_000;
  const cachedInputCost = (cachedInputTokens * model.pricing.cacheHitPricePer1M) / 1_000_000;
  const outputCost = (outputTokens * model.pricing.outputPricePer1M) / 1_000_000;
  return {
    total: inputCost + cachedInputCost + outputCost,
    input: inputCost,
    cachedInput: cachedInputCost,
    output: outputCost,
  };
}

function formatUsd(value: number): string {
  if (value === 0) return "$0.00";
  if (value < 0.01) return `<$0.01`;
  return `$${value.toFixed(2)}`;
}

export const WorkloadCostEstimator: React.FC<WorkloadCostEstimatorProps> = ({ models }) => {
  const [inputTokens, setInputTokens] = useState(100_000);
  const [cachedInputTokens, setCachedInputTokens] = useState(0);
  const [outputTokens, setOutputTokens] = useState(25_000);

  return (
    <section
      className="rounded-none border border-neutral-200 bg-neutral-50/80 px-6 py-7 sm:px-8 sm:py-8"
      aria-label="Workload cost estimate"
    >
      <div className="mb-8 flex flex-col gap-6">
        <div className="min-w-0">
          <h3 className="font-serif text-xl font-normal tracking-tight text-neutral-950 sm:text-2xl">
            Estimate your workload
          </h3>
        </div>
        <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="flex min-w-0 flex-col gap-2 text-sm font-medium text-neutral-700">
            <span>Uncached input tokens</span>
            <input
              type="number"
              min={0}
              step={10_000}
              value={inputTokens}
              onChange={(event) => setInputTokens(Math.max(0, Number(event.target.value) || 0))}
              className="h-12 w-full rounded-none bg-white px-4 font-mono text-base tabular-nums text-neutral-900 outline-none ring-1 ring-neutral-300 focus-visible:ring-2 focus-visible:ring-neutral-700"
            />
          </label>
          <label className="flex min-w-0 flex-col gap-2 text-sm font-medium text-neutral-700">
            <span>Cached input tokens</span>
            <input
              type="number"
              min={0}
              step={10_000}
              value={cachedInputTokens}
              onChange={(event) =>
                setCachedInputTokens(Math.max(0, Number(event.target.value) || 0))
              }
              className="h-12 w-full rounded-none bg-white px-4 font-mono text-base tabular-nums text-neutral-900 outline-none ring-1 ring-neutral-300 focus-visible:ring-2 focus-visible:ring-neutral-700"
            />
          </label>
          <label className="flex min-w-0 flex-col gap-2 text-sm font-medium text-neutral-700">
            <span>Output + reasoning tokens</span>
            <input
              type="number"
              min={0}
              step={5_000}
              value={outputTokens}
              onChange={(event) => setOutputTokens(Math.max(0, Number(event.target.value) || 0))}
              className="h-12 w-full rounded-none bg-white px-4 font-mono text-base tabular-nums text-neutral-900 outline-none ring-1 ring-neutral-300 focus-visible:ring-2 focus-visible:ring-neutral-700"
            />
          </label>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {models.map((model) => {
          const estimate = estimateWorkloadCost(
            model,
            inputTokens,
            cachedInputTokens,
            outputTokens
          );
          return (
            <div
              key={model.id}
              className="min-h-32 min-w-0 rounded-none border border-neutral-200 bg-white px-5 py-5 sm:px-6"
            >
              <div className="truncate text-base font-medium text-neutral-800" title={model.name}>
                {model.name}
              </div>
              <div className="mt-3 font-mono text-2xl font-semibold tabular-nums text-neutral-950">
                {estimate === null ? "Unavailable" : formatUsd(estimate.total)}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums text-neutral-600">
                {estimate !== null ? (
                  <>
                    <span>{formatUsd(estimate.input)} input</span>
                    <span>{formatUsd(estimate.cachedInput)} cached</span>
                    <span>{formatUsd(estimate.output)} output</span>
                  </>
                ) : (
                  "Per-token rates not published"
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
