import React, { useMemo, useState } from "react";
import type { AIModelBenchmark } from "../types";

interface ComparisonSlot {
  slot: string;
  model: AIModelBenchmark;
}

interface ComparisonTradeoffChartProps {
  models: ComparisonSlot[];
}

type TradeoffMetric = "cost" | "time";

const SLOT_COLORS = ["#171717", "#2563eb", "#0f9f83", "#cc785c", "#7568d8"];

const CHART = {
  width: 760,
  height: 336,
  left: 66,
  right: 22,
  top: 22,
  bottom: 62,
};

function numberLabel(value: number, metric: TradeoffMetric): string {
  return metric === "cost" ? `$${value.toFixed(2)}` : `${value.toFixed(1)} min`;
}

export const ComparisonTradeoffChart: React.FC<ComparisonTradeoffChartProps> = ({ models }) => {
  const [metric, setMetric] = useState<TradeoffMetric>("cost");
  const data = useMemo(
    () =>
      models.flatMap(({ slot, model }, index) => {
        const intelligence = model.quality.intelligenceIndex;
        const value =
          metric === "cost"
            ? model.pricingAvailable === false
              ? null
              : model.pricing.costPerTaskUsd
            : model.performance.timePerTaskMinutes;
        if (
          intelligence == null ||
          value == null ||
          !Number.isFinite(intelligence) ||
          !Number.isFinite(value) ||
          intelligence < 0 ||
          value < 0 ||
          (metric === "time" && value === 0)
        ) {
          return [];
        }
        return [{ slot, model, index, intelligence, value }];
      }),
    [metric, models]
  );

  const plotWidth = CHART.width - CHART.left - CHART.right;
  const plotHeight = CHART.height - CHART.top - CHART.bottom;
  const maxX = Math.max(100, ...data.map((point) => point.intelligence));
  const maxY = Math.max(1, ...data.map((point) => point.value)) * 1.12;
  const x = (value: number) => CHART.left + (value / maxX) * plotWidth;
  const y = (value: number) => CHART.top + (1 - value / maxY) * plotHeight;
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <section className="rounded-2xl bg-white" aria-labelledby="comparison-tradeoff-heading">
      <div className="flex flex-col gap-3 px-4 pt-4 sm:flex-row sm:items-end sm:justify-between sm:px-5">
        <div>
          <h3
            id="comparison-tradeoff-heading"
            className="font-serif text-lg font-normal tracking-tight text-neutral-950"
          >
            Quality and efficiency
          </h3>
          <p className="mt-1 text-[11px] text-neutral-500">
            Compare Intelligence Index with per-task {metric === "cost" ? "cost" : "time"}. Lower
            values sit toward the bottom; higher index scores sit farther right.
          </p>
        </div>
        <div
          className="inline-flex w-fit items-center gap-1 rounded-full bg-neutral-100 p-1"
          role="group"
          aria-label="Choose efficiency metric"
        >
          {(["cost", "time"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={metric === option}
              onClick={() => setMetric(option)}
              className={`rounded-full px-3 py-1.5 text-[11px] transition-colors ${
                metric === option
                  ? "bg-white text-neutral-900 shadow-sm"
                  : "text-neutral-600 hover:text-neutral-900"
              }`}
            >
              {option === "cost" ? "Cost per task" : "Time per task"}
            </button>
          ))}
        </div>
      </div>

      {data.length === 0 ? (
        <div className="mx-4 my-4 rounded-xl bg-neutral-50 px-4 py-8 text-center text-sm text-neutral-500 sm:mx-5">
          No selected models have both an Intelligence Index score and{" "}
          {metric === "cost" ? "task cost" : "task time"}.
        </div>
      ) : (
        <div className="px-2 pb-2 pt-3 sm:px-4">
          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${CHART.width} ${CHART.height}`}
              className="block h-auto w-full"
              role="img"
              aria-labelledby="comparison-tradeoff-title comparison-tradeoff-description"
            >
              <title id="comparison-tradeoff-title">
                Intelligence Index compared with{" "}
                {metric === "cost" ? "cost per task" : "time per task"}
              </title>
              <desc id="comparison-tradeoff-description">
                Scatter plot showing {data.length} of {models.length} selected models with both
                measurements. Further right means a higher Intelligence Index score; lower on the
                chart means lower {metric === "cost" ? "cost" : "time"}.
              </desc>

              {ticks.map((fraction) => {
                const gridY = CHART.top + fraction * plotHeight;
                const value = maxY * (1 - fraction);
                return (
                  <g key={fraction}>
                    <line
                      x1={CHART.left}
                      x2={CHART.width - CHART.right}
                      y1={gridY}
                      y2={gridY}
                      stroke="#e5e7eb"
                      strokeDasharray={fraction === 1 ? undefined : "3 5"}
                    />
                    <text
                      x={CHART.left - 10}
                      y={gridY + 4}
                      textAnchor="end"
                      className="fill-neutral-500"
                      fontSize="10"
                    >
                      {numberLabel(value, metric)}
                    </text>
                  </g>
                );
              })}

              {ticks.map((fraction) => {
                const gridX = CHART.left + fraction * plotWidth;
                return (
                  <g key={fraction}>
                    <line
                      x1={gridX}
                      x2={gridX}
                      y1={CHART.top}
                      y2={CHART.height - CHART.bottom}
                      stroke="#f0f1f3"
                    />
                    <text
                      x={gridX}
                      y={CHART.height - CHART.bottom + 18}
                      textAnchor="middle"
                      className="fill-neutral-500"
                      fontSize="10"
                    >
                      {Math.round(maxX * fraction)}
                    </text>
                  </g>
                );
              })}

              <text
                x={CHART.left + plotWidth / 2}
                y={CHART.height - 9}
                textAnchor="middle"
                className="fill-neutral-700"
                fontSize="11"
              >
                Intelligence Index · higher is better
              </text>
              <text
                transform={`translate(15 ${CHART.top + plotHeight / 2}) rotate(-90)`}
                textAnchor="middle"
                className="fill-neutral-700"
                fontSize="11"
              >
                {metric === "cost" ? "Cost per task (USD)" : "Time per task (minutes)"}
              </text>

              {data.map((point) => {
                const color = SLOT_COLORS[point.index % SLOT_COLORS.length];
                const pointX = x(point.intelligence);
                const pointY = y(point.value);
                return (
                  <g key={point.model.id}>
                    <circle
                      cx={pointX}
                      cy={pointY}
                      r="7"
                      fill={color}
                      stroke="white"
                      strokeWidth="2"
                      tabIndex={0}
                      aria-label={`${point.slot}: ${point.model.name}; Intelligence Index ${point.intelligence}; ${metric === "cost" ? "cost" : "time per task"} ${numberLabel(point.value, metric)}`}
                    >
                      <title>
                        {`${point.slot} · ${point.model.name}: Index ${point.intelligence}, ${numberLabel(point.value, metric)}`}
                      </title>
                    </circle>
                    <text
                      x={pointX + 10}
                      y={pointY - 8}
                      className="fill-neutral-700"
                      fontSize="10"
                      pointerEvents="none"
                    >
                      {point.slot}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-2 text-[10px] text-neutral-600">
            {data.map((point) => (
              <li key={point.model.id} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-semibold text-white"
                  style={{ backgroundColor: SLOT_COLORS[point.index % SLOT_COLORS.length] }}
                >
                  {point.slot}
                </span>
                <span className="max-w-44 truncate" title={point.model.name}>
                  {point.model.name}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 px-2 text-[10px] text-neutral-400">
            Showing {data.length} of {models.length} selected models with both values.
          </p>
        </div>
      )}
    </section>
  );
};
