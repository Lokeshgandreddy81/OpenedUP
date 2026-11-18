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
      className="rounded-2xl bg-neutral-50/80 px-4 py-4 sm:px-5"
      aria-label="Workload cost estimate"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h3 className="font-serif text-lg font-normal tracking-tight text-neutral-950">
            Estimate your workload
          </h3>
          <p className="mt-1 max-w-xl text-[11px] leading-relaxed text-neutral-500">
            Uses listed input, cache-read, and output rates. Output includes reasoning tokens; cache
            writes, provider discounts, and provider-specific rates are not included.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-[11px] text-neutral-500">
            Uncached input tokens
            <input
              type="number"
              min={0}
              step={10_000}
              value={inputTokens}
              onChange={(event) => setInputTokens(Math.max(0, Number(event.target.value) || 0))}
              className="h-8 w-28 rounded-full bg-white px-3 text-right font-mono tabular-nums text-neutral-800 outline-none focus-visible:ring-2 focus-visible:ring-[#0047FF]/25"
            />
          </label>
          <label className="flex items-center gap-2 text-[11px] text-neutral-500">
            Cached input
            <input
              type="number"
              min={0}
              step={10_000}
              value={cachedInputTokens}
              onChange={(event) =>
                setCachedInputTokens(Math.max(0, Number(event.target.value) || 0))
              }
              className="h-8 w-28 rounded-full bg-white px-3 text-right font-mono tabular-nums text-neutral-800 outline-none focus-visible:ring-2 focus-visible:ring-[#0047FF]/25"
            />
          </label>
          <label className="flex items-center gap-2 text-[11px] text-neutral-500">
            Output + reasoning
            <input
              type="number"
              min={0}
              step={5_000}
              value={outputTokens}
              onChange={(event) => setOutputTokens(Math.max(0, Number(event.target.value) || 0))}
              className="h-8 w-28 rounded-full bg-white px-3 text-right font-mono tabular-nums text-neutral-800 outline-none focus-visible:ring-2 focus-visible:ring-[#0047FF]/25"
            />
          </label>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 lg:grid-cols-5">
        {models.map((model) => {
          const estimate = estimateWorkloadCost(
            model,
            inputTokens,
            cachedInputTokens,
            outputTokens
          );
          return (
            <div key={model.id} className="min-w-0 rounded-xl bg-white px-3 py-2.5">
              <div className="truncate text-[10px] font-medium text-neutral-500" title={model.name}>
                {model.name}
              </div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-neutral-950">
                {estimate === null ? "Unavailable" : formatUsd(estimate.total)}
              </div>
              <div className="mt-0.5 text-[9px] tabular-nums text-neutral-400">
                {estimate !== null
                  ? `${formatUsd(estimate.input)} input · ${formatUsd(estimate.cachedInput)} cache · ${formatUsd(estimate.output)} output`
                  : "Per-token rates not published"}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
