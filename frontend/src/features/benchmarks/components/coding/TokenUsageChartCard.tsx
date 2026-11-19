import React, { useMemo, useRef, useState } from "react";
import { Info } from "lucide-react";
import {
  CODING_AGENT_TOKEN_USAGE_MODELS,
  DEFAULT_CODING_AGENT_TOKEN_USAGE_MODEL_IDS,
  filterCodingAgentTokenUsageModels,
} from "../data/codingAgentTokenUsage";
import { BENCHMARK_CATALOG_FILTER_ITEMS, ModelsFilterControl } from "../ui/ChartCardControls";
const TOKEN_USAGE_COLOR = "#D07A5D";
const MAX_TOTAL_TOKENS_M = 30;

const formatM = (value: number): string => {
  if (value < 1) return `${Math.round(value * 1000)}k`;
  const rounded = value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  return `${rounded}M`;
};

// ── Chart geometry ──
const SVG_HEIGHT = 265;
const BASELINE_Y = 175;
const MAX_BAR_HEIGHT = 145;
const GRIDLINE_VALUES = [5, 10, 15, 20, 25];

export const TokenUsageChartCard: React.FC = () => {
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>(() => [
    ...DEFAULT_CODING_AGENT_TOKEN_USAGE_MODEL_IDS,
  ]);
  const [selectedCatalogIds, setSelectedCatalogIds] = useState<string[]>(() =>
    BENCHMARK_CATALOG_FILTER_ITEMS.map((model) => model.id)
  );
  const [hoveredModel, setHoveredModel] = useState<
    (typeof CODING_AGENT_TOKEN_USAGE_MODELS)[number] | null
  >(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  const chartModels = useMemo(
    () =>
      filterCodingAgentTokenUsageModels(
        CODING_AGENT_TOKEN_USAGE_MODELS,
        selectedModelIds,
        selectedCatalogIds,
        BENCHMARK_CATALOG_FILTER_ITEMS.map((item) => item.id)
      ),
    [selectedModelIds, selectedCatalogIds]
  );

  const catalogOptions = useMemo(() => {
    const availableModelIds = new Set(
      CODING_AGENT_TOKEN_USAGE_MODELS.flatMap((model) => model.catalogModelIds)
    );
    return BENCHMARK_CATALOG_FILTER_ITEMS.map((item) => ({
      ...item,
      badge: availableModelIds.has(item.id) ? "Has data" : "No data",
    }));
  }, []);

  const effectiveMaxTokens = useMemo(() => {
    const maxObserved = Math.max(...chartModels.map((model) => model.totalTokens), 0.1);
    return Math.max(MAX_TOTAL_TOKENS_M, Math.ceil(maxObserved / 5) * 5);
  }, [chartModels]);

  const SVG_TOTAL_WIDTH = Math.max(1140, chartModels.length * 76);
  const slotWidth = SVG_TOTAL_WIDTH / Math.max(1, chartModels.length);
  const barWidth = Math.min(46, Math.max(36, slotWidth - 28));

  return (
    <div className="w-full max-w-[1560px] mx-auto font-sans px-1">
      <div ref={containerRef} className="w-full bg-white rounded-2xl relative select-none">
        {/* ── Tab bar ── */}
        <div className="flex items-center gap-1 px-6 sm:px-8 pt-4 pb-3 border-b border-transparent">
          <span className="px-3 py-1.5 rounded-md text-[13px] font-semibold bg-[#F1F3F5] text-neutral-900 select-none">
            Token Usage
          </span>
        </div>

        <div className="p-6 sm:p-8">
          {/* ── Title, Subtitle & Action Controls Row ── */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-2">
            <div className="flex flex-col max-w-2xl">
              <h3 className="font-serif text-[24px] sm:text-[26px] font-normal text-neutral-900 tracking-tight leading-tight">
                Token Usage per Task
              </h3>
              <p className="text-[12.5px] text-neutral-500 mt-1 leading-normal">
                Artificial Analysis mean total tokens per evaluated task
              </p>
            </div>

            <div className="flex flex-col items-end gap-2.5 shrink-0 self-start sm:self-auto">
              <ModelsFilterControl
                models={CODING_AGENT_TOKEN_USAGE_MODELS}
                selectedIds={selectedModelIds}
                onChangeSelection={setSelectedModelIds}
                defaultIds={DEFAULT_CODING_AGENT_TOKEN_USAGE_MODEL_IDS}
                swatchColorFor={(model) => model.modelColor}
                shownCount={chartModels.length}
                selectedCatalogIds={selectedCatalogIds}
                onChangeCatalogSelection={setSelectedCatalogIds}
                catalogOptions={catalogOptions}
                catalogShownCount={
                  new Set(chartModels.flatMap((model) => model.catalogModelIds)).size
                }
              />
            </div>
          </div>

          {/* ── Legend + Watermark ── */}
          <div className="flex items-center justify-between w-full mb-2">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5 text-[12px] text-neutral-600">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: TOKEN_USAGE_COLOR }}
                />
                Total tokens per task
              </span>
            </div>
          </div>

          {/* ── Chart ── */}
          {chartModels.length === 0 ? (
            <div className="flex items-center justify-center h-[265px]">
              <p className="text-[13px] text-neutral-500">
                {selectedModelIds.length === 0 || selectedCatalogIds.length === 0
                  ? "No models selected."
                  : "No token measurements are available for the selected models."}
              </p>
            </div>
          ) : (
            <div className="w-full overflow-x-auto no-scrollbar">
              <svg
                role="img"
                aria-labelledby="coding-agent-token-chart-title coding-agent-token-chart-description"
                viewBox={`0 0 ${SVG_TOTAL_WIDTH} ${SVG_HEIGHT}`}
                className="w-full h-auto overflow-visible select-none"
                style={{ minWidth: `${SVG_TOTAL_WIDTH}px`, maxHeight: "310px" }}
              >
                <title id="coding-agent-token-chart-title">Mean tokens per coding task</title>
                <desc id="coding-agent-token-chart-description">
                  Bar chart comparing the mean total tokens per task for selected coding-agent
                  configurations. Exact values are available in the data table after the chart.
                </desc>
                {/* Gridlines */}
                {GRIDLINE_VALUES.map((value) => {
                  const y = BASELINE_Y - (value / effectiveMaxTokens) * MAX_BAR_HEIGHT;
                  return (
                    <line
                      key={value}
                      x1={0}
                      x2={SVG_TOTAL_WIDTH}
                      y1={y}
                      y2={y}
                      stroke="#E5E7EB"
                      strokeWidth={1}
                      strokeDasharray="3 4"
                    />
                  );
                })}

                {chartModels.map((model, index) => {
                  const cx = index * slotWidth + slotWidth / 2;
                  const bx = cx - barWidth / 2;

                  const totalHeight = (model.totalTokens / effectiveMaxTokens) * MAX_BAR_HEIGHT;
                  const topY = BASELINE_Y - totalHeight;

                  return (
                    <g key={model.id}>
                      <rect
                        x={bx}
                        y={topY}
                        width={barWidth}
                        height={totalHeight}
                        rx={2.5}
                        fill={TOKEN_USAGE_COLOR}
                      />

                      {/* Total label above bar */}
                      <text
                        x={cx}
                        y={topY - 8}
                        textAnchor="middle"
                        fill="#0F172A"
                        fontSize={11.5}
                        fontWeight={600}
                        className="select-none font-sans tabular-nums pointer-events-none"
                      >
                        {formatM(model.totalTokens)}
                      </text>

                      {/* ── Labels below Baseline ── */}

                      {/* Line 1: Agent Name */}
                      <text
                        x={cx}
                        y={BASELINE_Y + 19}
                        textAnchor="middle"
                        fill="#0F172A"
                        fontSize={11.5}
                        fontWeight={600}
                        className="select-none font-sans pointer-events-none"
                      >
                        {model.agentName}
                      </text>

                      {/* Line 2: Model Name line 1 */}
                      <text
                        x={cx}
                        y={BASELINE_Y + 34}
                        textAnchor="middle"
                        fill="#334155"
                        fontSize={11}
                        fontWeight={500}
                        className="select-none font-sans pointer-events-none"
                      >
                        {model.modelLines[0] || ""}
                      </text>

                      {/* Line 3: Model Name line 2 */}
                      {model.modelLines[1] && (
                        <text
                          x={cx}
                          y={BASELINE_Y + 48}
                          textAnchor="middle"
                          fill="#64748B"
                          fontSize={10.5}
                          fontWeight={400}
                          className="select-none font-sans pointer-events-none"
                        >
                          {model.modelLines[1]}
                        </text>
                      )}

                      {/* Line 4: Model Name line 3 */}
                      {model.modelLines[2] && (
                        <text
                          x={cx}
                          y={BASELINE_Y + 62}
                          textAnchor="middle"
                          fill="#94A3B8"
                          fontSize={10}
                          fontWeight={400}
                          className="select-none font-sans pointer-events-none"
                        >
                          {model.modelLines[2]}
                        </text>
                      )}

                      {/* Provider */}
                      {model.providerDisplay && (
                        <text
                          x={cx}
                          y={BASELINE_Y + 34 + 14 * model.modelLines.length}
                          textAnchor="middle"
                          fill="#94A3B8"
                          fontSize={10}
                          fontWeight={400}
                          className="select-none font-sans pointer-events-none"
                        >
                          {model.providerDisplay}
                        </text>
                      )}

                      {/* Full column invisible hover hit area */}
                      <rect
                        x={index * slotWidth}
                        y={0}
                        width={slotWidth}
                        height={SVG_HEIGHT}
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={(e) => {
                          const rect = containerRef.current?.getBoundingClientRect();
                          const clientRect = e.currentTarget.getBoundingClientRect();
                          if (rect) {
                            setTooltipPos({
                              x: clientRect.left - rect.left + clientRect.width / 2,
                              y: clientRect.top - rect.top + topY,
                            });
                          }
                          setHoveredModel(model);
                        }}
                        onMouseLeave={() => {
                          setHoveredModel(null);
                          setTooltipPos(null);
                        }}
                      />
                    </g>
                  );
                })}
              </svg>

              <table className="sr-only">
                <caption>
                  Mean total tokens per task for the selected coding-agent configurations
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Agent</th>
                    <th scope="col">Configuration</th>
                    <th scope="col">Mean total tokens per task</th>
                  </tr>
                </thead>
                <tbody>
                  {chartModels.map((model) => (
                    <tr key={model.id}>
                      <th scope="row">{model.agentName}</th>
                      <td>{model.name}</td>
                      <td>{Math.round(model.totalTokens * 1_000_000)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Interactive Tooltip Card */}
              {hoveredModel && tooltipPos && (
                <div
                  className="absolute z-50 bg-white border border-neutral-200/80 rounded-xl p-3.5 shadow-xl pointer-events-none transition-all duration-75 min-w-[240px]"
                  style={{
                    left: `${Math.min(
                      (containerRef.current?.clientWidth || 900) - 260,
                      Math.max(20, tooltipPos.x - 120)
                    )}px`,
                    top: `${Math.max(20, tooltipPos.y - 130)}px`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-1.5">
                    <span className="text-[13px] font-bold text-neutral-900 leading-snug">
                      {hoveredModel.agentName}
                    </span>
                    <span className="text-[11.5px] text-neutral-400 font-mono">
                      {hoveredModel.creatorName}
                    </span>
                  </div>

                  <div className="text-[12px] font-medium text-neutral-700 mt-1">
                    {hoveredModel.name}
                  </div>

                  <div className="flex flex-col gap-1.5 mt-2.5 text-[11.5px] pt-1.5 border-t border-neutral-100">
                    <div className="flex items-center justify-between">
                      <span className="text-neutral-500">Total Tokens:</span>
                      <span className="font-bold text-neutral-900 font-mono tabular-nums text-sm">
                        {formatM(hoveredModel.totalTokens)}
                      </span>
                    </div>
                    <span className="text-[10.5px] text-neutral-400">
                      Artificial Analysis · mean per task
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Source and methodology ── */}
          <div className="mt-6">
            <div className="flex items-start gap-2 py-3 text-[12.5px] text-neutral-500 leading-normal">
              <Info size={14} className="text-neutral-400 mt-0.5 shrink-0" />
              <span>
                Values are mean total tokens per task from the Artificial Analysis Coding Agent
                Index v2.1 snapshot checked November 18, 2026. This view uses the published
                total-token field rather than input, cached-input, and output splits.{" "}
                <a
                  href="https://artificialanalysis.ai/agents/coding-agents"
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2 hover:text-neutral-700"
                >
                  Source
                </a>
                .
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
