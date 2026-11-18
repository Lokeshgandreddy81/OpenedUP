import React, { useState, useMemo, useEffect, useCallback } from "react";
import { Minus, Plus } from "lucide-react";
import { CreatorLogo } from "../ui/CreatorLogo";
import { getCreatorColor } from "../ui/creatorBranding";
import { BENCHMARK_MODELS, CREATOR_METADATA } from "../data/benchmarkModels";
import { AA_INTELLIGENCE_SNAPSHOT_NOTICE } from "../data/benchmarkProvenance";
import { FrontierIntelligenceOverTimeChart } from "./FrontierIntelligenceOverTimeChart";
import { CodingAgentIndexesFullChart } from "./CodingAgentIndexesFullChart";
import { CapabilityIndexesSection } from "./CapabilityIndexesSection";
import {
  BenchmarkModelsFilterDropdown,
  BenchmarkFilterModelItem,
} from "../ui/BenchmarkModelsFilterDropdown";
import { SaraLogoMark } from "../ui/SaraLogoMark";
import {
  IMAGE_MODELS_DATA,
  VIDEO_MODELS_DATA,
  SPEECH_MODELS_DATA,
} from "../data/multimodalModelsData";

// ─── Data Types ──────────────────────────────────────────────────────────────

export interface BenchmarkChartItem {
  name: string;
  creator: string;
  value: number;
  label: string;
  color?: string;
  ciLower?: number;
  ciUpper?: number;
}

export interface MetricCardConfig {
  title: string;
  subtitle: string;
  accentColor: string;
  metricLabel: "Higher is better" | "Lower is better";
  items: BenchmarkChartItem[];
  allItems?: BenchmarkChartItem[];
  modelOptions?: BenchmarkFilterModelItem[];
}

const CATALOG_MODEL_FILTER_ITEMS: BenchmarkFilterModelItem[] = BENCHMARK_MODELS.map((model) => ({
  id: model.name,
  name: model.name,
  creator: model.creator,
  color: CREATOR_METADATA[model.creator]?.accentColor,
}));

// Language charts derive from the model catalog so names and measurements have one source.
function buildLanguageMetricCard(
  metric: "intelligence" | "speed" | "cost",
  title: string,
  subtitle: string,
  accentColor: string,
  metricLabel: MetricCardConfig["metricLabel"]
): MetricCardConfig {
  const items = BENCHMARK_MODELS.flatMap((model) => {
    const value =
      metric === "intelligence"
        ? model.quality.intelligenceIndex
        : metric === "speed"
          ? model.performance.outputSpeedTokensPerSec?.median
          : model.pricing.costPerTaskUsd;
    if (
      value == null ||
      !Number.isFinite(value) ||
      (metric === "cost" && model.pricingAvailable === false)
    )
      return [];

    const label =
      metric === "cost"
        ? `$${value < 0.01 ? value.toPrecision(2) : value.toFixed(2)}`
        : `${Number.isInteger(value) ? value : value.toFixed(1)}${metric === "speed" ? " t/s" : ""}`;
    return [
      {
        name: model.name,
        creator: model.creator,
        value,
        label,
        color: CREATOR_METADATA[model.creator]?.accentColor,
      },
    ];
  }).sort((a, b) => (metric === "cost" ? a.value - b.value : b.value - a.value));

  return {
    title,
    subtitle,
    accentColor,
    metricLabel,
    items: items.slice(0, 30),
    allItems: items,
    modelOptions: CATALOG_MODEL_FILTER_ITEMS.map((option) => ({
      ...option,
      badge: items.some((item) => item.name === option.name) ? "Data" : "No data",
    })),
  };
}

const LANGUAGE_MODELS_DATA = {
  intelligence: buildLanguageMetricCard(
    "intelligence",
    "Intelligence",
    "Sara Analysis Intelligence Index",
    "#736CD3",
    "Higher is better"
  ),
  speed: buildLanguageMetricCard(
    "speed",
    "Speed",
    "Output tokens per second",
    "#171717",
    "Higher is better"
  ),
  cost: buildLanguageMetricCard(
    "cost",
    "Cost per Task",
    "Weighted average cost (USD) per Sara Analysis Intelligence Index task",
    "#171717",
    "Lower is better"
  ),
};

const RECENT_AA_MODELS = BENCHMARK_MODELS.filter(
  (model) =>
    model.id.startsWith("gpt-6-2-") ||
    model.id === "qwen4-max" ||
    model.id === "astra-for-law-6-2-max" ||
    model.id === "joyai-vl-preview"
);

function normalizeModelName(name: string): string {
  return name.replace(/\s+/g, " ").trim().toLowerCase();
}

// ─── Curated Sara Analysis Intelligence Index models ─────────────────────────

interface FullIndexModelItem {
  name: string;
  creator: string;
  score: number;
  color: string;
  weights: "proprietary" | "open_weights" | "open_restricted";
  modality: "multimodal" | "text_only";
  country: "us" | "cn" | "fr" | "ae";
}

const INTELLIGENCE_INDEX_MODELS: FullIndexModelItem[] = [
  {
    name: "Claude Fable\n5.2 (max with\nfallback)",
    creator: "anthropic",
    score: 65,
    color: "#CC785C",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Claude Fable\n5.2 (xhigh)",
    creator: "anthropic",
    score: 62,
    color: "#CC785C",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "GPT-6.2\nAstra (max)",
    creator: "openai",
    score: 62,
    color: "#171717",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Claude Fable\n5.2 (high)",
    creator: "anthropic",
    score: 62,
    color: "#CC785C",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "GPT-6.2 Astra (xhigh)",
    creator: "openai",
    score: 62,
    color: "#171717",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Gemini 4\nCarbon (high)",
    creator: "google",
    score: 60,
    color: "#34A853",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Claude Opus\n5.5 (max with\nfallback)",
    creator: "anthropic",
    score: 59,
    color: "#CC785C",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "GPT-6.2\nSol (max)",
    creator: "openai",
    score: 57,
    color: "#171717",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "GPT-6\nAstra (max)",
    creator: "openai",
    score: 57,
    color: "#171717",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Muse Wonder\nFull (max)",
    creator: "meta",
    score: 56,
    color: "#0084FF",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Kimi K3.1 Pro",
    creator: "kimi",
    score: 55,
    color: "#047AFE",
    weights: "open_restricted",
    modality: "multimodal",
    country: "cn",
  },
  {
    name: "GPT-6.1\nSol (max)",
    creator: "openai",
    score: 55,
    color: "#171717",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Claude Sonnet\n5.5 (max\nwith fallback)",
    creator: "anthropic",
    score: 54,
    color: "#CC785C",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Gemini 4\nArgon (high)",
    creator: "google",
    score: 53,
    color: "#34A853",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Muse\nWonder (max)",
    creator: "meta",
    score: 52,
    color: "#0084FF",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Claude Fable\n5.1 (max with\nfallback)",
    creator: "anthropic",
    score: 49,
    color: "#CC785C",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "GPT-6.1 Terra\n(max)",
    creator: "openai",
    score: 48,
    color: "#171717",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Grok 4.7 (xhigh)",
    creator: "spacexai",
    score: 46,
    color: "#736CD3",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "MiMo-V2.6-Pro",
    creator: "xiaomi",
    score: 46,
    color: "#FF6900",
    weights: "open_weights",
    modality: "multimodal",
    country: "cn",
  },
  {
    name: "Qwen 3.6\nMax (0902)",
    creator: "alibaba",
    score: 45,
    color: "#FF6900",
    weights: "proprietary",
    modality: "multimodal",
    country: "cn",
  },
  {
    name: "GLM-5.3 (max)",
    creator: "zai",
    score: 45,
    color: "#2563EB",
    weights: "open_restricted",
    modality: "text_only",
    country: "cn",
  },
  {
    name: "GPT-6.1 Terra (xhigh)",
    creator: "openai",
    score: 45,
    color: "#171717",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Step 5 Preview",
    creator: "stepfun",
    score: 44,
    color: "#06B6D4",
    weights: "open_restricted",
    modality: "multimodal",
    country: "cn",
  },
  {
    name: "GPT-6.1 Terra (high)",
    creator: "openai",
    score: 44,
    color: "#171717",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Claude Haiku\n5.5 (max)",
    creator: "anthropic",
    score: 43,
    color: "#CC785C",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Qwen4 Max",
    creator: "alibaba",
    score: 43,
    color: "#FF7018",
    weights: "proprietary",
    modality: "multimodal",
    country: "cn",
  },
  {
    name: "GLM-5.3-Flash",
    creator: "zai",
    score: 42,
    color: "#2563EB",
    weights: "open_weights",
    modality: "multimodal",
    country: "cn",
  },
  {
    name: "Gemini 3.8\nFlash (high)",
    creator: "google",
    score: 41,
    color: "#34A853",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "GPT-6.1 Terra (medium)",
    creator: "openai",
    score: 41,
    color: "#171717",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "DeepSeek V4.1\nFlash (max)",
    creator: "deepseek",
    score: 39,
    color: "#2243E6",
    weights: "open_weights",
    modality: "multimodal",
    country: "cn",
  },
  {
    name: "Muse Spark\nOpen (xhigh)",
    creator: "meta",
    score: 39,
    color: "#0084FF",
    weights: "open_restricted",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Mistral Large\n4 Preview",
    creator: "mistral",
    score: 38,
    color: "#EF4444",
    weights: "proprietary",
    modality: "multimodal",
    country: "fr",
  },
  {
    name: "GPT-6\nLuna (max)",
    creator: "openai",
    score: 38,
    color: "#171717",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "GPT-6.1 Terra (low)",
    creator: "openai",
    score: 36,
    color: "#171717",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Qwen 3.6\n27B (xhigh)",
    creator: "alibaba",
    score: 34,
    color: "#FF6900",
    weights: "open_weights",
    modality: "multimodal",
    country: "cn",
  },
  {
    name: "GPT-6.1 Terra\n(non-reasoning)",
    creator: "openai",
    score: 33,
    color: "#171717",
    weights: "proprietary",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "K2 Horizon\n375B A23B",
    creator: "cohere",
    score: 31,
    color: "#1E3A8A",
    weights: "open_weights",
    modality: "text_only",
    country: "ae",
  },
  {
    name: "Beam 1.0",
    creator: "reflection",
    score: 30,
    color: "#14532D",
    weights: "open_weights",
    modality: "text_only",
    country: "us",
  },
  {
    name: "MiniMax-M3",
    creator: "minimax",
    score: 29,
    color: "#EC4899",
    weights: "open_restricted",
    modality: "multimodal",
    country: "cn",
  },
  {
    name: "Nemotron\n3.5 Super VL",
    creator: "nvidia",
    score: 26,
    color: "#65A30D",
    weights: "open_weights",
    modality: "multimodal",
    country: "us",
  },
  {
    name: "Inkling (xhigh)",
    creator: "thinkingmachines",
    score: 25,
    color: "#52525B",
    weights: "open_weights",
    modality: "multimodal",
    country: "us",
  },
];

const INTELLIGENCE_INDEX_CHART_MODELS = (() => {
  const existingNames = new Set(
    INTELLIGENCE_INDEX_MODELS.map((model) => normalizeModelName(model.name))
  );
  const recentModels = RECENT_AA_MODELS.flatMap((model) => {
    const score = model.quality.intelligenceIndex;
    if (score == null || existingNames.has(normalizeModelName(model.name))) return [];
    return [
      {
        name: model.name,
        creator: model.creator,
        score,
        color: CREATOR_METADATA[model.creator]?.accentColor ?? "#171717",
        weights: "proprietary" as const,
        modality: model.modalities.length > 1 ? ("multimodal" as const) : ("text_only" as const),
        country: model.creator === "openai" ? ("us" as const) : ("cn" as const),
      },
    ];
  });
  return [...INTELLIGENCE_INDEX_MODELS, ...recentModels].sort((a, b) => b.score - a.score);
})();

// ─── Center Intelligence Index Chart Component (from screenshot) ─────────────

export const IntelligenceIndexFullChart: React.FC = () => {
  const [filterTab, setFilterTab] = useState<string>("intelligence-index");

  const filterTabs = [
    { id: "intelligence-index", label: "Intelligence Index" },
    { id: "weights", label: "Open Weights / Proprietary" },
    { id: "inputs", label: "Text Only / Multimodal Inputs" },
    { id: "country", label: "By Country" },
  ];

  const CHART_HEIGHT = 290;
  const maxScore = 70;

  // Title and subtitle per tab
  const getHeaderInfo = () => {
    switch (filterTab) {
      case "weights":
        return {
          title: "Sara Analysis Intelligence Index by Open Weights / Proprietary",
          subtitle: AA_INTELLIGENCE_SNAPSHOT_NOTICE,
        };
      case "inputs":
        return {
          title: "Sara Analysis Intelligence Index by Input Modality",
          subtitle: AA_INTELLIGENCE_SNAPSHOT_NOTICE,
        };
      case "country":
        return {
          title: "Leading Models by Country",
          subtitle: "Sara Analysis Intelligence Index - Leading models",
        };
      case "intelligence-index":
      default:
        return {
          title: "Sara Analysis Intelligence Index",
          subtitle: AA_INTELLIGENCE_SNAPSHOT_NOTICE,
        };
    }
  };

  const headerInfo = getHeaderInfo();

  // Color resolver per tab
  const getBarColor = (item: FullIndexModelItem): string => {
    switch (filterTab) {
      case "weights":
        if (item.weights === "open_weights") return "#4BA3FB";
        if (item.weights === "open_restricted") return "#2256F2";
        return "#111111"; // proprietary
      case "inputs":
        if (item.modality === "text_only") return "#111111";
        return "#4BA3FB"; // multimodal
      case "country":
        if (item.country === "cn") return "#BD1313"; // China mainland
        if (item.country === "fr") return "#EF6308"; // France
        if (item.country === "ae") return "#0A9C53"; // United Arab Emirates
        return "#081938"; // United States
      case "intelligence-index":
      default:
        return item.color;
    }
  };

  return (
    <div className="w-full flex flex-col gap-6 py-2 px-1">
      {/* Top Filter Buttons (Border-free, seamlessly emerged) */}
      <div className="flex flex-wrap items-center justify-center gap-2 pb-1">
        {filterTabs.map((tab) => {
          const isActive = filterTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-md text-[13px] font-medium transition-colors cursor-pointer ${
                isActive
                  ? "bg-neutral-200/80 text-neutral-900 font-semibold"
                  : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100/60"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Header Info Area */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <h2 className="font-serif text-[26px] sm:text-[28px] font-normal text-neutral-900 tracking-tight leading-tight">
            {headerInfo.title}
          </h2>
          <span className="text-neutral-400 text-sm select-none">↗</span>
        </div>
        <p className="text-[12px] text-neutral-400 mt-0.5 max-w-2xl leading-relaxed">
          {headerInfo.subtitle}
        </p>
      </div>

      {/* Legend & Watermark */}
      <div className="flex flex-wrap items-center justify-between text-[12px] text-neutral-500 pt-0.5 gap-y-2">
        <div className="flex flex-wrap items-center gap-4">
          {/* Tab-specific legend items */}
          {filterTab === "weights" && (
            <>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#111111] inline-block shrink-0" />
                <span>Proprietary</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#4BA3FB] inline-block shrink-0" />
                <span>Open Weights</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#2256F2] inline-block shrink-0" />
                <span>Open Weights (Commercial Use Restricted)</span>
              </div>
            </>
          )}

          {filterTab === "inputs" && (
            <>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#4BA3FB] inline-block shrink-0" />
                <span>Multimodal</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#111111] inline-block shrink-0" />
                <span>Text Only</span>
              </div>
            </>
          )}

          {filterTab === "country" && (
            <>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#081938] inline-block shrink-0" />
                <span>United States</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#BD1313] inline-block shrink-0" />
                <span>China mainland</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#EF6308] inline-block shrink-0" />
                <span>France</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0A9C53] inline-block shrink-0" />
                <span>United Arab Emirates</span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Chart Canvas: Intelligence Index models (Seamlessly immersed into background) */}
      <div className="relative mt-4 overflow-x-auto no-scrollbar">
        <div
          className="pl-32 pr-8"
          style={{
            minWidth: `${Math.max(1480, INTELLIGENCE_INDEX_CHART_MODELS.length * 64)}px`,
          }}
        >
          {/* Vertical Bars */}
          <div
            className="flex items-end justify-between gap-2.5 pt-4 pb-0 relative"
            style={{ height: `${CHART_HEIGHT}px` }}
          >
            {INTELLIGENCE_INDEX_CHART_MODELS.map((item, idx) => {
              const ratio = item.score / maxScore;
              const barHeightPx = Math.max(34, Math.round(ratio * (CHART_HEIGHT - 38)));
              const barColor = getBarColor(item);
              return (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center justify-end relative h-full"
                >
                  {/* Score inside bar */}
                  <div
                    className="w-full rounded-t-[4px] flex items-center justify-center origin-bottom relative overflow-hidden"
                    style={{
                      height: `${barHeightPx}px`,
                      backgroundColor: barColor,
                    }}
                  >
                    <span className="text-[11px] font-mono font-bold text-white select-none">
                      {item.score}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom baseline */}
          <div className="w-full border-b border-neutral-200/50" />

          {/* Creator Brand Logo Row */}
          <div className="flex items-center justify-between gap-2.5 pt-3.5 pb-1">
            {INTELLIGENCE_INDEX_CHART_MODELS.map((item, idx) => (
              <div
                key={idx}
                className="flex-1 flex justify-center items-center py-0.5"
                title={`${item.name.replace(/\n/g, " ")} (${item.creator})`}
              >
                <div className="w-6 h-6 flex items-center justify-center">
                  <CreatorLogo creator={item.creator} size={19} />
                </div>
              </div>
            ))}
          </div>

          {/* Angled Model Labels: Hanging cleanly below logos, angled at -55deg */}
          <div className="flex justify-between gap-2.5 pt-1 pb-16 h-44">
            {INTELLIGENCE_INDEX_CHART_MODELS.map((item, idx) => (
              <div key={idx} className="flex-1 flex justify-center items-start relative">
                <div
                  className="text-[10px] text-neutral-600 font-medium whitespace-nowrap origin-top-right -rotate-55 text-right select-none absolute right-1/2 top-1.5"
                  style={{ width: "160px" }}
                  title={item.name.replace(/\n/g, " ")}
                >
                  {item.name.replace(/\n/g, " ")}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── Task Metrics Datasets (Cost per Task, Time per Task, Tokens per Task) ────

interface TaskCostModelItem {
  name: string;
  creator: string;
  color: string;
  totalCost: number;
  totalLabel: string;
  segments: { value: number; label: string; opacity: number }[];
}

const TASK_COST_MODELS: TaskCostModelItem[] = [
  {
    name: "K2 Horizon\n375B A23B",
    creator: "cohere",
    color: "#1E3A8A",
    totalCost: 0.0,
    totalLabel: "$0.00",
    segments: [{ value: 0.001, label: "", opacity: 1.0 }],
  },
  {
    name: "GPT-6.1 Terra (low)",
    creator: "openai",
    color: "#171717",
    totalCost: 0.05,
    totalLabel: "$0.05",
    segments: [{ value: 0.05, label: "", opacity: 1.0 }],
  },
  {
    name: "GPT-6\nLuna (max)",
    creator: "openai",
    color: "#171717",
    totalCost: 0.07,
    totalLabel: "$0.07",
    segments: [{ value: 0.07, label: "", opacity: 1.0 }],
  },
  {
    name: "GPT-6.1 Terra (medium)",
    creator: "openai",
    color: "#171717",
    totalCost: 0.1,
    totalLabel: "$0.10",
    segments: [{ value: 0.1, label: "", opacity: 1.0 }],
  },
  {
    name: "GPT-6.1 Terra (non-reasoning)",
    creator: "openai",
    color: "#171717",
    totalCost: 0.11,
    totalLabel: "$0.11",
    segments: [{ value: 0.11, label: "", opacity: 1.0 }],
  },
  {
    name: "MiMo-V2.6-Pro",
    creator: "xiaomi",
    color: "#FF6900",
    totalCost: 0.13,
    totalLabel: "$0.13",
    segments: [{ value: 0.13, label: "", opacity: 1.0 }],
  },
  {
    name: "GPT-6.1 Terra (high)",
    creator: "openai",
    color: "#171717",
    totalCost: 0.13,
    totalLabel: "$0.13",
    segments: [{ value: 0.13, label: "", opacity: 1.0 }],
  },
  {
    name: "Nemotron\n3.5 Super VL",
    creator: "nvidia",
    color: "#65A30D",
    totalCost: 0.19,
    totalLabel: "$0.19",
    segments: [{ value: 0.19, label: "", opacity: 1.0 }],
  },
  {
    name: "GPT-6.1 Terra (xhigh)",
    creator: "openai",
    color: "#171717",
    totalCost: 0.19,
    totalLabel: "$0.19",
    segments: [{ value: 0.19, label: "", opacity: 1.0 }],
  },
  {
    name: "Claude Haiku\n5.5 (max)",
    creator: "anthropic",
    color: "#CC785C",
    totalCost: 0.21,
    totalLabel: "$0.21*",
    segments: [{ value: 0.21, label: "", opacity: 1.0 }],
  },
  {
    name: "GLM-5.3-Flash",
    creator: "zai",
    color: "#2563EB",
    totalCost: 0.28,
    totalLabel: "$0.28",
    segments: [{ value: 0.28, label: "", opacity: 1.0 }],
  },
  {
    name: "GPT-6.1 Terra (max)",
    creator: "openai",
    color: "#171717",
    totalCost: 0.4,
    totalLabel: "$0.40",
    segments: [{ value: 0.4, label: "", opacity: 1.0 }],
  },
  {
    name: "DeepSeek V4.1\nFlash (max)",
    creator: "deepseek",
    color: "#2243E6",
    totalCost: 0.49,
    totalLabel: "$0.49",
    segments: [{ value: 0.49, label: "", opacity: 1.0 }],
  },
  {
    name: "MiniMax-M3",
    creator: "minimax",
    color: "#EC4899",
    totalCost: 0.51,
    totalLabel: "$0.51",
    segments: [{ value: 0.51, label: "", opacity: 1.0 }],
  },
  {
    name: "Beam 1.0",
    creator: "reflection",
    color: "#14532D",
    totalCost: 0.57,
    totalLabel: "$0.57",
    segments: [{ value: 0.57, label: "", opacity: 1.0 }],
  },
  {
    name: "Muse Spark\nOpen (xhigh)",
    creator: "meta",
    color: "#0084FF",
    totalCost: 0.84,
    totalLabel: "$0.84",
    segments: [{ value: 0.84, label: "", opacity: 1.0 }],
  },
  {
    name: "Qwen 3.6\n27B (xhigh)",
    creator: "alibaba",
    color: "#FF6900",
    totalCost: 1.01,
    totalLabel: "$1.01",
    segments: [{ value: 1.01, label: "", opacity: 1.0 }],
  },
  {
    name: "Step 5 Preview",
    creator: "stepfun",
    color: "#06B6D4",
    totalCost: 1.03,
    totalLabel: "$1.03",
    segments: [
      { value: 0.41, label: "", opacity: 0.82 },
      { value: 0.62, label: "$0.62", opacity: 1.0 },
    ],
  },
  {
    name: "Mistral Large\n4 Preview",
    creator: "mistral",
    color: "#EF4444",
    totalCost: 1.13,
    totalLabel: "$1.13",
    segments: [
      { value: 0.56, label: "", opacity: 0.82 },
      { value: 0.57, label: "$0.57", opacity: 1.0 },
    ],
  },
  {
    name: "Gemini 3.8\nFlash (high)",
    creator: "google",
    color: "#34A853",
    totalCost: 1.24,
    totalLabel: "$1.24",
    segments: [
      { value: 0.68, label: "", opacity: 0.82 },
      { value: 0.56, label: "$0.56", opacity: 1.0 },
    ],
  },
  {
    name: "Gemini 4\nArgon (high)",
    creator: "google",
    color: "#34A853",
    totalCost: 1.99,
    totalLabel: "$1.99",
    segments: [
      { value: 1.01, label: "", opacity: 0.82 },
      { value: 0.98, label: "$0.98", opacity: 1.0 },
    ],
  },
  {
    name: "GLM-5.3 (max)",
    creator: "zai",
    color: "#2563EB",
    totalCost: 2.01,
    totalLabel: "$2.01",
    segments: [
      { value: 0.49, label: "", opacity: 0.82 },
      { value: 1.52, label: "$1.52", opacity: 1.0 },
    ],
  },
  {
    name: "Kimi K3.1 Pro",
    creator: "kimi",
    color: "#047AFE",
    totalCost: 2.11,
    totalLabel: "$2.11",
    segments: [
      { value: 0.75, label: "", opacity: 0.72 },
      { value: 0.52, label: "$0.52", opacity: 0.85 },
      { value: 0.84, label: "$0.84", opacity: 1.0 },
    ],
  },
  {
    name: "GPT-6\nAstra (max)",
    creator: "openai",
    color: "#171717",
    totalCost: 3.26,
    totalLabel: "$3.26",
    segments: [
      { value: 0.53, label: "$0.53", opacity: 0.65 },
      { value: 0.83, label: "$0.83", opacity: 0.78 },
      { value: 0.7, label: "$0.70", opacity: 0.89 },
      { value: 0.98, label: "$0.98", opacity: 1.0 },
    ],
  },
  {
    name: "Grok 4.7 (xhigh)",
    creator: "spacexai",
    color: "#736CD3",
    totalCost: 3.74,
    totalLabel: "$3.74",
    segments: [
      { value: 0.52, label: "", opacity: 0.72 },
      { value: 1.69, label: "$1.69", opacity: 0.85 },
      { value: 1.53, label: "$1.53", opacity: 1.0 },
    ],
  },
  {
    name: "Muse\nWonder (max)",
    creator: "meta",
    color: "#0084FF",
    totalCost: 4.52,
    totalLabel: "$4.52",
    segments: [
      { value: 0.51, label: "$0.51", opacity: 0.65 },
      { value: 0.57, label: "$0.57", opacity: 0.78 },
      { value: 1.92, label: "$1.92", opacity: 0.89 },
      { value: 1.44, label: "$1.44", opacity: 1.0 },
    ],
  },
  {
    name: "Qwen 3.6\nMax (0902)",
    creator: "alibaba",
    color: "#FF6900",
    totalCost: 5.41,
    totalLabel: "$5.41",
    segments: [
      { value: 0.69, label: "", opacity: 0.72 },
      { value: 1.76, label: "$1.76", opacity: 0.85 },
      { value: 2.96, label: "$2.96", opacity: 1.0 },
    ],
  },
  {
    name: "Claude Sonnet\n5.5 (max\nwith fallback)",
    creator: "anthropic",
    color: "#CC785C",
    totalCost: 5.46,
    totalLabel: "$5.46",
    segments: [
      { value: 0.51, label: "$0.51", opacity: 0.65 },
      { value: 1.47, label: "$1.47", opacity: 0.78 },
      { value: 1.23, label: "$1.23", opacity: 0.89 },
      { value: 2.21, label: "$2.21", opacity: 1.0 },
    ],
  },
  {
    name: "Claude Fable\n5.1 (max with\nfallback)",
    creator: "anthropic",
    color: "#CC785C",
    totalCost: 7.63,
    totalLabel: "$7.63",
    segments: [
      { value: 1.54, label: "$1.54", opacity: 0.65 },
      { value: 2.36, label: "$2.36", opacity: 0.78 },
      { value: 1.86, label: "$1.86", opacity: 0.89 },
      { value: 1.6, label: "$1.60", opacity: 1.0 },
    ],
  },
  {
    name: "Gemini 4\nCarbon (high)",
    creator: "google",
    color: "#34A853",
    totalCost: 7.76,
    totalLabel: "$7.76",
    segments: [
      { value: 1.55, label: "$1.55", opacity: 0.65 },
      { value: 2.45, label: "$2.45", opacity: 0.78 },
      { value: 1.9, label: "$1.90", opacity: 0.89 },
      { value: 1.86, label: "$1.86", opacity: 1.0 },
    ],
  },
  {
    name: "Claude Fable\n5.2 (max with\nfallback)",
    creator: "anthropic",
    color: "#CC785C",
    totalCost: 14.2,
    totalLabel: "$14.20",
    segments: [
      { value: 2.8, label: "$2.80", opacity: 0.65 },
      { value: 4.4, label: "$4.40", opacity: 0.78 },
      { value: 3.5, label: "$3.50", opacity: 0.89 },
      { value: 3.5, label: "$3.50", opacity: 1.0 },
    ],
  },
];

interface TaskTimeModelItem {
  name: string;
  creator: string;
  color: string;
  minutes: number;
}

const TASK_TIME_MODELS: TaskTimeModelItem[] = [
  { name: "K2 Horizon\n375B A23B", creator: "cohere", color: "#1E3A8A", minutes: 0.7 },
  { name: "Beam 1.0", creator: "reflection", color: "#14532D", minutes: 1.2 },
  { name: "Nemotron\n3.5 Super VL", creator: "nvidia", color: "#65A30D", minutes: 1.7 },
  { name: "Inkling (xhigh)", creator: "thinkingmachines", color: "#52525B", minutes: 2.3 },
  { name: "Claude Fable\n5.2 (fast)", creator: "anthropic", color: "#CC785C", minutes: 2.6 },
  { name: "Muse Spark\nOpen (xhigh)", creator: "meta", color: "#0084FF", minutes: 4.8 },
  { name: "DeepSeek V4.1\nFlash (max)", creator: "deepseek", color: "#2243E6", minutes: 4.9 },
  { name: "Muse\nWonder (max)", creator: "meta", color: "#0084FF", minutes: 5.0 },
  { name: "Claude Fable\n5.2 (standard)", creator: "anthropic", color: "#CC785C", minutes: 6.5 },
  { name: "GPT-6\nLuna (max)", creator: "openai", color: "#171717", minutes: 6.7 },
  { name: "GPT-6\nAstra (max)", creator: "openai", color: "#171717", minutes: 6.9 },
  { name: "MiniMax-M3", creator: "minimax", color: "#EC4899", minutes: 7.0 },
  { name: "Claude Haiku\n5.5 (max)", creator: "anthropic", color: "#CC785C", minutes: 7.1 },
  { name: "Gemini 3.8\nFlash (high)", creator: "google", color: "#34A853", minutes: 7.7 },
  { name: "Step 5 Preview", creator: "stepfun", color: "#06B6D4", minutes: 9.9 },
  { name: "GLM-5.3 (max)", creator: "zai", color: "#2563EB", minutes: 10.1 },
  { name: "GLM-5.3-Flash", creator: "zai", color: "#2563EB", minutes: 11.0 },
  {
    name: "Claude Fable\n5.1 (max with\nfallback)",
    creator: "anthropic",
    color: "#CC785C",
    minutes: 11.9,
  },
  { name: "Mistral Large\n4 Preview", creator: "mistral", color: "#EF4444", minutes: 12.2 },
  { name: "Grok 4.7 (xhigh)", creator: "spacexai", color: "#736CD3", minutes: 13.6 },
  { name: "Kimi K3.1 Pro", creator: "kimi", color: "#047AFE", minutes: 14.2 },
  {
    name: "Claude Sonnet\n5.5 (max\nwith fallback)",
    creator: "anthropic",
    color: "#CC785C",
    minutes: 14.8,
  },
  { name: "MiMo-V2.6-Pro", creator: "xiaomi", color: "#FF6900", minutes: 20.4 },
  { name: "Qwen 3.6\n27B (xhigh)", creator: "alibaba", color: "#FF6900", minutes: 21.1 },
  { name: "Qwen 3.6\nMax (0902)", creator: "alibaba", color: "#FF6900", minutes: 35.9 },
];

const TASK_TIME_CHART_MODELS: TaskTimeModelItem[] = [
  ...TASK_TIME_MODELS,
  ...RECENT_AA_MODELS.flatMap((model) => {
    const minutes = model.performance.timePerTaskMinutes;
    const isAlreadyListed = TASK_TIME_MODELS.some(
      (item) => normalizeModelName(item.name) === normalizeModelName(model.name)
    );
    if (minutes == null || isAlreadyListed) {
      return [];
    }
    return [
      {
        name: model.name,
        creator: model.creator,
        color: CREATOR_METADATA[model.creator]?.accentColor ?? "#171717",
        minutes,
      },
    ];
  }),
].sort((a, b) => a.minutes - b.minutes);

interface TaskTokensModelItem {
  name: string;
  creator: string;
  color: string;
  totalK: number;
  totalLabel: string;
  reasoningK: number;
  answerK: number;
}

const TASK_TOKENS_MODELS: TaskTokensModelItem[] = [
  {
    name: "Beam 1.0",
    creator: "reflection",
    color: "#14532D",
    totalK: 26,
    totalLabel: "26k",
    reasoningK: 19,
    answerK: 7,
  },
  {
    name: "GPT-6\nAstra (max)",
    creator: "openai",
    color: "#171717",
    totalK: 27,
    totalLabel: "27k",
    reasoningK: 11,
    answerK: 17,
  },
  {
    name: "Inkling (xhigh)",
    creator: "thinkingmachines",
    color: "#52525B",
    totalK: 35,
    totalLabel: "35k",
    reasoningK: 11,
    answerK: 23,
  },
  {
    name: "Muse Spark\nOpen (xhigh)",
    creator: "meta",
    color: "#0084FF",
    totalK: 40,
    totalLabel: "40k",
    reasoningK: 22,
    answerK: 18,
  },
  {
    name: "MiniMax-M3",
    creator: "minimax",
    color: "#EC4899",
    totalK: 48,
    totalLabel: "48k",
    reasoningK: 26,
    answerK: 22,
  },
  {
    name: "Kimi K3.1 Pro",
    creator: "kimi",
    color: "#047AFE",
    totalK: 48,
    totalLabel: "48k",
    reasoningK: 16,
    answerK: 32,
  },
  {
    name: "Nemotron\n3.5 Super VL",
    creator: "nvidia",
    color: "#65A30D",
    totalK: 49,
    totalLabel: "49k",
    reasoningK: 14,
    answerK: 36,
  },
  {
    name: "GPT-6\nLuna (max)",
    creator: "openai",
    color: "#171717",
    totalK: 50,
    totalLabel: "50k",
    reasoningK: 11,
    answerK: 39,
  },
  {
    name: "K2 Horizon\n375B A23B",
    creator: "cohere",
    color: "#1E3A8A",
    totalK: 52,
    totalLabel: "52k",
    reasoningK: 16,
    answerK: 36,
  },
  {
    name: "Muse Wonder\nFull (max)",
    creator: "meta",
    color: "#0084FF",
    totalK: 54,
    totalLabel: "54k",
    reasoningK: 25,
    answerK: 29,
  },
  {
    name: "Muse\nWonder (max)",
    creator: "meta",
    color: "#0084FF",
    totalK: 54,
    totalLabel: "54k",
    reasoningK: 26,
    answerK: 29,
  },
  {
    name: "Gemini 4\nArgon (high)",
    creator: "google",
    color: "#34A853",
    totalK: 62,
    totalLabel: "62k",
    reasoningK: 26,
    answerK: 36,
  },
  {
    name: "Step 5 Preview",
    creator: "stepfun",
    color: "#06B6D4",
    totalK: 64,
    totalLabel: "64k",
    reasoningK: 21,
    answerK: 43,
  },
  {
    name: "MiMo-V2.6-Pro",
    creator: "xiaomi",
    color: "#FF6900",
    totalK: 64,
    totalLabel: "64k",
    reasoningK: 27,
    answerK: 38,
  },
  {
    name: "Qwen 3.6\n27B (xhigh)",
    creator: "alibaba",
    color: "#FF6900",
    totalK: 67,
    totalLabel: "67k",
    reasoningK: 19,
    answerK: 48,
  },
  {
    name: "GLM-5.3-Flash",
    creator: "zai",
    color: "#2563EB",
    totalK: 69,
    totalLabel: "69k",
    reasoningK: 22,
    answerK: 47,
  },
  {
    name: "Mistral Large\n4 Preview",
    creator: "mistral",
    color: "#EF4444",
    totalK: 69,
    totalLabel: "69k",
    reasoningK: 17,
    answerK: 52,
  },
  {
    name: "Gemini 3.8\nFlash (high)",
    creator: "google",
    color: "#34A853",
    totalK: 71,
    totalLabel: "71k",
    reasoningK: 28,
    answerK: 43,
  },
  {
    name: "GLM-5.3 (max)",
    creator: "zai",
    color: "#2563EB",
    totalK: 71,
    totalLabel: "71k",
    reasoningK: 22,
    answerK: 49,
  },
  {
    name: "Claude Fable\n5.1 (max with\nfallback)",
    creator: "anthropic",
    color: "#CC785C",
    totalK: 78,
    totalLabel: "78k",
    reasoningK: 31,
    answerK: 47,
  },
  {
    name: "Grok 4.7 (xhigh)",
    creator: "spacexai",
    color: "#736CD3",
    totalK: 81,
    totalLabel: "81k",
    reasoningK: 22,
    answerK: 59,
  },
  {
    name: "DeepSeek V4.1\nFlash (max)",
    creator: "deepseek",
    color: "#2243E6",
    totalK: 89,
    totalLabel: "89k",
    reasoningK: 26,
    answerK: 63,
  },
  {
    name: "Gemini 4\nCarbon (high)",
    creator: "google",
    color: "#34A853",
    totalK: 95,
    totalLabel: "95k",
    reasoningK: 48,
    answerK: 47,
  },
  {
    name: "Claude Fable\n5.2 (max with\nfallback)",
    creator: "anthropic",
    color: "#CC785C",
    totalK: 98,
    totalLabel: "98k",
    reasoningK: 44,
    answerK: 54,
  },
  {
    name: "Qwen 3.6\nMax (0902)",
    creator: "alibaba",
    color: "#FF6900",
    totalK: 108,
    totalLabel: "108k",
    reasoningK: 37,
    answerK: 71,
  },
  {
    name: "Claude Haiku\n5.5 (max)",
    creator: "anthropic",
    color: "#CC785C",
    totalK: 162,
    totalLabel: "162k",
    reasoningK: 33,
    answerK: 129,
  },
  {
    name: "Claude Sonnet\n5.5 (max\nwith fallback)",
    creator: "anthropic",
    color: "#CC785C",
    totalK: 197,
    totalLabel: "197k",
    reasoningK: 51,
    answerK: 147,
  },
];

export const IntelligenceTaskMetricsFullChart: React.FC = () => {
  const CHART_HEIGHT = 290;

  // Cost per Task moved to its own Cost section after Token Use
  const header = {
    title: "Time per Intelligence Index Task",
    subtitle:
      "Weighted average decode time (minutes) per Intelligence Index task - Excludes TTFT and overhead time - Lower is better",
  };

  return (
    <div className="w-full flex flex-col gap-6 py-2 px-1">
      {/* Top Filter Buttons (Border-free, seamlessly emerged) */}
      <div className="flex flex-wrap items-center justify-center gap-2 pb-1">
        <span className="px-3.5 py-1.5 rounded-md text-[13px] font-medium bg-neutral-200/80 text-neutral-900 font-semibold select-none">
          Time per Task
        </span>
      </div>

      {/* Header Info Area */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <h2 className="font-serif text-[26px] sm:text-[28px] font-normal text-neutral-900 tracking-tight leading-tight">
            {header.title}
          </h2>
        </div>
        <p className="text-[12px] text-neutral-400 mt-0.5 max-w-2xl leading-relaxed">
          {header.subtitle}
        </p>
      </div>

      {/* Chart Canvas */}
      <div className="relative mt-4 overflow-x-auto no-scrollbar">
        <div
          className="pl-32 pr-8"
          style={{
            minWidth: `${Math.max(1480, TASK_TIME_CHART_MODELS.length * 64)}px`,
          }}
        >
          {/* Time per Task View (Cost per Task moved to its own Cost section) */}
          <>
            <div
              className="flex items-end justify-between gap-2.5 pt-4 pb-0 relative"
              style={{ height: `${CHART_HEIGHT}px` }}
            >
              {TASK_TIME_CHART_MODELS.map((item, idx) => {
                const maxTime = 38.0;
                const ratio = Math.min(1.0, item.minutes / maxTime);
                const barHeightPx = Math.max(10, Math.round(ratio * (CHART_HEIGHT - 38)));

                return (
                  <div
                    key={idx}
                    className="flex-1 flex flex-col items-center justify-end relative h-full"
                  >
                    <span className="text-[10.5px] font-mono leading-none mb-1.5 select-none text-neutral-600 font-semibold">
                      {item.minutes}
                    </span>

                    <div
                      className="w-full rounded-t-[4px] flex items-center justify-center origin-bottom relative overflow-hidden"
                      style={{
                        height: `${barHeightPx}px`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                );
              })}
            </div>

            <div className="w-full border-b border-neutral-200/50" />

            <div className="flex items-center justify-between gap-2.5 pt-3.5 pb-1">
              {TASK_TIME_CHART_MODELS.map((item, idx) => (
                <div
                  key={idx}
                  className="flex-1 flex justify-center items-center py-0.5"
                  title={`${item.name.replace(/\n/g, " ")} (${item.creator})`}
                >
                  <div className="w-6 h-6 flex items-center justify-center">
                    <CreatorLogo creator={item.creator} size={19} />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-between gap-2.5 pt-1 pb-16 h-44">
              {TASK_TIME_CHART_MODELS.map((item, idx) => (
                <div key={idx} className="flex-1 flex justify-center items-start relative">
                  <div
                    className="text-[10px] text-neutral-600 font-medium whitespace-nowrap origin-top-right -rotate-55 text-right select-none absolute right-1/2 top-1.5"
                    style={{ width: "160px" }}
                    title={item.name.replace(/\n/g, " ")}
                  >
                    {item.name.replace(/\n/g, " ")}
                  </div>
                </div>
              ))}
            </div>
          </>

          {/* (Output Tokens per Task lives in its own Token Use section; Cost per Task in its own Cost section) */}
        </div>
      </div>
    </div>
  );
};

// ─── Token Use Section (after Capability Indexes) ─────────────────────────────

export const TokenUseFullSection: React.FC = () => {
  const CHART_HEIGHT = 290;

  const allTaskTokenModels = useMemo<TaskTokensModelItem[]>(() => {
    const curatedMap = new Map<string, TaskTokensModelItem>();
    TASK_TOKENS_MODELS.forEach((m) => curatedMap.set(m.name.toLowerCase().trim(), m));

    const list: TaskTokensModelItem[] = [...TASK_TOKENS_MODELS];

    for (const bm of BENCHMARK_MODELS) {
      const norm = bm.name.toLowerCase().trim();
      if (!curatedMap.has(norm) && bm.pricing?.costPerTaskUsd != null) {
        const cost = bm.pricing.costPerTaskUsd;
        const blended = bm.pricing.blendedPricePer1M;
        const est = Math.round((cost / blended) * 1000);
        const totalK = Math.max(16, Math.min(180, est || 40));
        const reasoningK = bm.isReasoningModel ? Math.round(totalK * 0.65) : 0;
        const answerK = totalK - reasoningK;
        list.push({
          name: bm.name,
          creator: bm.creator,
          color: CREATOR_METADATA[bm.creator]?.accentColor || "#14532D",
          totalK,
          totalLabel: `${totalK}k`,
          reasoningK,
          answerK,
        });
      }
    }
    return list;
  }, []);

  const defaultIds = useMemo(() => TASK_TOKENS_MODELS.map((m) => m.name), []);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => defaultIds);

  const activeModels = useMemo(
    () => allTaskTokenModels.filter((m) => selectedIds.includes(m.name)),
    [allTaskTokenModels, selectedIds]
  );

  const filterItems: BenchmarkFilterModelItem[] = useMemo(
    () =>
      allTaskTokenModels.map((m) => ({
        id: m.name,
        name: m.name,
        creator: m.creator,
        color: m.color,
        badge: `${m.totalLabel}`,
      })),
    [allTaskTokenModels]
  );

  const viewTabs: { label: string; available: boolean }[] = [
    { label: "Output Tokens per Task", available: true },
    { label: "Intelligence Index vs. Output Tokens per Task", available: false },
    { label: "Intelligence Index Token Use", available: false },
    { label: "Intelligence Index vs. Token Use", available: false },
  ];

  return (
    <section className="w-full flex flex-col gap-6">
      {/* Section Heading */}
      <div>
        <div className="flex items-center gap-3">
          <SaraLogoMark size={16} color="#000000" className="shrink-0" />
          <h2 className="font-serif text-[30px] sm:text-[32px] leading-none text-neutral-900 tracking-tight">
            Token Use
          </h2>
        </div>
      </div>

      {/* Index Card */}
      <div className="w-full overflow-hidden bg-white">
        {/* View Tabs */}
        <div className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-neutral-100 p-1 no-scrollbar mx-5 mt-3">
          {viewTabs.map((tab) => (
            <button
              key={tab.label}
              type="button"
              disabled={!tab.available}
              aria-pressed={tab.available}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] transition-colors ${
                tab.available
                  ? "bg-white font-semibold text-neutral-900 shadow-2xs cursor-default"
                  : "text-neutral-400 cursor-not-allowed"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="px-6 pt-6 pb-6">
          {/* Header: Title + Controls */}
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
            <div className="min-w-0">
              <h3 className="font-serif text-[24px] text-neutral-900 tracking-tight leading-tight">
                Output Tokens per Intelligence Index Task
              </h3>
              <p className="text-[12.5px] text-neutral-500 mt-2 max-w-[640px] leading-relaxed">
                Weighted average number of output tokens used to run one task in the Sara Analysis
                Intelligence Index
              </p>
            </div>

            {/* Functional Filter Controls */}
            <BenchmarkModelsFilterDropdown
              items={filterItems}
              selectedIds={selectedIds}
              onChangeSelection={setSelectedIds}
              totalCount={filterItems.length}
              defaultIds={defaultIds}
            />
          </div>

          {/* Legend & Watermark */}
          <div className="flex flex-wrap items-center justify-between text-[12px] text-neutral-500 mt-5 gap-y-2">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6] inline-block shrink-0" />
                <span>Answer</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#93C5FD] inline-block shrink-0" />
                <span>Reasoning</span>
              </div>
            </div>
          </div>

          {/* Bar Chart */}
          <div className="relative mt-5 overflow-x-auto no-scrollbar">
            {activeModels.length === 0 ? (
              <div className="py-20 text-center text-sm text-neutral-400">
                No models selected. Use the filter dropdown above to select models.
              </div>
            ) : (
              <div
                className="pl-24 pr-8"
                style={{ minWidth: `${Math.max(900, activeModels.length * 75)}px` }}
              >
                <div
                  className="flex items-end justify-between gap-2.5 pt-4 pb-0 relative"
                  style={{ height: `${CHART_HEIGHT}px` }}
                >
                  {activeModels.map((item, idx) => {
                    const maxTokens = 210.0;
                    const ratio = Math.min(1.0, item.totalK / maxTokens);
                    const barHeightPx = Math.max(16, Math.round(ratio * (CHART_HEIGHT - 38)));
                    const reasoningHeight = Math.max(
                      4,
                      Math.round((item.reasoningK / item.totalK) * barHeightPx)
                    );
                    const answerHeight = Math.max(4, barHeightPx - reasoningHeight);

                    return (
                      <div
                        key={idx}
                        className="flex-1 flex flex-col items-center justify-end relative h-full"
                      >
                        <span className="text-[10.5px] font-mono leading-none mb-1.5 select-none text-neutral-600 font-bold">
                          {item.totalLabel}
                        </span>

                        <div
                          className="w-full rounded-t-[4px] flex flex-col origin-bottom relative overflow-hidden"
                          style={{ height: `${barHeightPx}px` }}
                        >
                          {/* Reasoning top segment */}
                          <div
                            className="w-full flex items-center justify-center relative overflow-hidden"
                            style={{
                              height: `${reasoningHeight}px`,
                              backgroundColor: item.color,
                              opacity: 0.82,
                            }}
                          >
                            {reasoningHeight > 14 && (
                              <span className="text-[9px] font-mono font-bold text-white select-none">
                                {item.reasoningK}k
                              </span>
                            )}
                          </div>

                          {/* Answer bottom segment */}
                          <div
                            className="w-full flex items-center justify-center relative overflow-hidden border-t border-white/20"
                            style={{
                              height: `${answerHeight}px`,
                              backgroundColor: item.color,
                            }}
                          >
                            {answerHeight > 14 && (
                              <span className="text-[9px] font-mono font-bold text-white select-none">
                                {item.answerK}k
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom baseline */}
                <div className="w-full border-b border-neutral-200/60" />

                {/* Creator Brand Logo Row */}
                <div className="flex items-center justify-between gap-2.5 pt-3.5 pb-1">
                  {activeModels.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex-1 flex justify-center items-center py-0.5"
                      title={`${item.name.replace(/\n/g, " ")} (${item.creator})`}
                    >
                      <div className="w-6 h-6 flex items-center justify-center">
                        <CreatorLogo creator={item.creator} size={19} />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Angled Model Labels */}
                <div className="flex justify-between gap-2.5 pt-1 pb-16 h-44">
                  {activeModels.map((item, idx) => (
                    <div key={idx} className="flex-1 flex justify-center items-start relative">
                      <div
                        className="text-[10px] text-neutral-600 font-medium whitespace-nowrap origin-top-right -rotate-55 text-right select-none absolute right-1/2 top-1.5"
                        style={{ width: "160px" }}
                        title={item.name.replace(/\n/g, " ")}
                      >
                        {item.name.replace(/\n/g, " ")}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

// ─── Cost Section (after Token Use) ──────────────────────────────────────────

export const CostFullSection: React.FC = () => {
  const CHART_HEIGHT = 290;

  const allTaskCostModels = useMemo<TaskCostModelItem[]>(() => {
    const curatedMap = new Map<string, TaskCostModelItem>();
    TASK_COST_MODELS.forEach((m) => curatedMap.set(m.name.toLowerCase().trim(), m));

    const list: TaskCostModelItem[] = [...TASK_COST_MODELS];

    for (const bm of BENCHMARK_MODELS) {
      const norm = bm.name.toLowerCase().trim();
      if (!curatedMap.has(norm) && bm.pricing?.costPerTaskUsd != null) {
        const total = bm.pricing.costPerTaskUsd;
        list.push({
          name: bm.name,
          creator: bm.creator,
          color: CREATOR_METADATA[bm.creator]?.accentColor || "#B25032",
          totalCost: total,
          totalLabel: `$${total.toFixed(2)}`,
          segments: [{ value: total, label: `$${total.toFixed(2)}`, opacity: 1.0 }],
        });
      }
    }
    return list;
  }, []);

  const defaultIds = useMemo(
    () => [
      ...TASK_COST_MODELS.map((model) => model.name),
      ...RECENT_AA_MODELS.map((model) => model.name),
    ],
    []
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(() => defaultIds);

  const activeModels = useMemo(
    () => allTaskCostModels.filter((m) => selectedIds.includes(m.name)),
    [allTaskCostModels, selectedIds]
  );

  const filterItems: BenchmarkFilterModelItem[] = useMemo(
    () =>
      allTaskCostModels.map((m) => ({
        id: m.name,
        name: m.name,
        creator: m.creator,
        color: m.color,
        badge: `${m.totalLabel}`,
      })),
    [allTaskCostModels]
  );

  const viewTabs: { label: string; available: boolean }[] = [
    { label: "Cost per Task", available: true },
  ];

  return (
    <section className="w-full flex flex-col gap-6">
      {/* Section Heading */}
      <div>
        <div className="flex items-center gap-3">
          <SaraLogoMark size={16} color="#000000" className="shrink-0" />
          <h2 className="font-serif text-[30px] sm:text-[32px] leading-none text-neutral-900 tracking-tight">
            Cost
          </h2>
        </div>
      </div>

      {/* Index Card */}
      <div className="w-full overflow-hidden bg-white">
        {/* View Tabs */}
        <div className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-neutral-100 p-1 no-scrollbar mx-5 mt-3">
          {viewTabs.map((tab) => (
            <button
              key={tab.label}
              type="button"
              disabled={!tab.available}
              aria-pressed={tab.available}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] transition-colors ${
                tab.available
                  ? "bg-white font-semibold text-neutral-900 shadow-2xs cursor-default"
                  : "text-neutral-400 cursor-not-allowed"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="px-6 pt-6 pb-6">
          {/* Header: Title + Controls */}
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
            <div className="min-w-0">
              <h3 className="font-serif text-[24px] text-neutral-900 tracking-tight leading-tight">
                Cost per Intelligence Index Task
              </h3>
              <p className="text-[12.5px] text-neutral-500 mt-2 max-w-[640px] leading-relaxed">
                Weighted average cost (USD) per Intelligence Index task - Segmented by token type -
                Lower is better
              </p>
            </div>

            {/* Functional Filter Controls */}
            <BenchmarkModelsFilterDropdown
              items={filterItems}
              selectedIds={selectedIds}
              onChangeSelection={setSelectedIds}
              totalCount={filterItems.length}
              defaultIds={defaultIds}
            />
          </div>

          {/* Legend & Watermark */}
          <div className="flex flex-wrap items-center justify-between text-[12px] text-neutral-500 mt-5 gap-y-2">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#B25032] inline-block shrink-0" />
                <span>Answer</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#CC785C] inline-block shrink-0" />
                <span>Reasoning</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D9886C] inline-block shrink-0" />
                <span>Cache Write</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#E6A68F] inline-block shrink-0" />
                <span>Cache Hit</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F0C4B4] inline-block shrink-0" />
                <span>Input</span>
              </div>
            </div>
          </div>

          {/* Bar Chart */}
          <div className="relative mt-5 overflow-x-auto no-scrollbar">
            {activeModels.length === 0 ? (
              <div className="py-20 text-center text-sm text-neutral-400">
                No models selected. Use the filter dropdown above to select models.
              </div>
            ) : (
              <div
                className="pl-24 pr-8"
                style={{ minWidth: `${Math.max(900, activeModels.length * 75)}px` }}
              >
                <div
                  className="flex items-end justify-between gap-2.5 pt-4 pb-0 relative"
                  style={{ height: `${CHART_HEIGHT}px` }}
                >
                  {activeModels.map((item, idx) => {
                    const maxCost = 16.0;
                    const ratio = Math.min(1.0, item.totalCost / maxCost);
                    const barHeightPx =
                      item.totalCost === 0
                        ? 2
                        : Math.max(10, Math.round(ratio * (CHART_HEIGHT - 38)));

                    return (
                      <div
                        key={idx}
                        className="flex-1 flex flex-col items-center justify-end relative h-full"
                      >
                        <span className="text-[10.5px] font-mono leading-none mb-1.5 select-none text-neutral-600 font-bold">
                          {item.totalLabel}
                        </span>

                        <div
                          className="w-full rounded-t-[4px] flex flex-col-reverse justify-start origin-bottom relative overflow-hidden"
                          style={{
                            height: `${barHeightPx}px`,
                            backgroundColor: item.color,
                          }}
                        >
                          {item.segments.map((seg, sIdx) => {
                            const segHeight = Math.max(
                              1,
                              Math.round((seg.value / (item.totalCost || 1)) * barHeightPx)
                            );
                            return (
                              <div
                                key={sIdx}
                                className="w-full flex items-center justify-center border-t border-white/20 first:border-t-0"
                                style={{
                                  height: `${segHeight}px`,
                                  backgroundColor: item.color,
                                  filter: `brightness(${0.8 + sIdx * 0.12})`,
                                }}
                              >
                                {segHeight > 16 && seg.label && (
                                  <span className="text-[9px] font-mono font-bold text-white/95 select-none">
                                    {seg.label}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom baseline */}
                <div className="w-full border-b border-neutral-200/60" />

                {/* Creator Brand Logo Row */}
                <div className="flex items-center justify-between gap-2.5 pt-3.5 pb-1">
                  {activeModels.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex-1 flex justify-center items-center py-0.5"
                      title={`${item.name.replace(/\n/g, " ")} (${item.creator})`}
                    >
                      <div className="w-6 h-6 flex items-center justify-center">
                        <CreatorLogo creator={item.creator} size={19} />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Angled Model Labels */}
                <div className="flex justify-between gap-2.5 pt-1 pb-16 h-44">
                  {activeModels.map((item, idx) => (
                    <div key={idx} className="flex-1 flex justify-center items-start relative">
                      <div
                        className="text-[10px] text-neutral-600 font-medium whitespace-nowrap origin-top-right -rotate-55 text-right select-none absolute right-1/2 top-1.5"
                        style={{ width: "160px" }}
                        title={item.name.replace(/\n/g, " ")}
                      >
                        {item.name.replace(/\n/g, " ")}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

// ─── Context Window Section (after Cost) ─────────────────────────────────────

interface ContextWindowModelItem {
  name: string;
  creator: string;
  color: string;
  tokens: number;
}

const TASK_CONTEXT_MODELS: ContextWindowModelItem[] = [
  {
    name: "Claude Fable\n5.2 (max with\nfallback)",
    creator: "anthropic",
    color: "#CC785C",
    tokens: 1000000,
  },
  {
    name: "Claude Fable\n5.2 (fast)",
    creator: "anthropic",
    color: "#CC785C",
    tokens: 1000000,
  },
  {
    name: "Claude Mythos\n5.2 (cyber)",
    creator: "anthropic",
    color: "#CC785C",
    tokens: 1000000,
  },
  { name: "GPT-6.1 Terra (max)", creator: "openai", color: "#171717", tokens: 1000000 },
  { name: "GPT-6.1 Terra (xhigh)", creator: "openai", color: "#171717", tokens: 1000000 },
  { name: "GPT-6.1 Terra (high)", creator: "openai", color: "#171717", tokens: 1000000 },
  { name: "GPT-6.1 Terra (medium)", creator: "openai", color: "#171717", tokens: 1000000 },
  { name: "GPT-6.1 Terra (low)", creator: "openai", color: "#171717", tokens: 1000000 },
  { name: "GPT-6.1 Terra (non-reasoning)", creator: "openai", color: "#171717", tokens: 1000000 },
  { name: "Muse Spark\nOpen (xhigh)", creator: "meta", color: "#0084FF", tokens: 1000000 },
  { name: "Beam 1.0", creator: "reflection", color: "#14532D", tokens: 1000000 },
  { name: "Kimi K3.1 Pro", creator: "kimi", color: "#047AFE", tokens: 1000000 },
  { name: "Muse\nWonder (max)", creator: "meta", color: "#0084FF", tokens: 1000000 },
  { name: "Step 5 Preview", creator: "stepfun", color: "#06B6D4", tokens: 1000000 },
  { name: "Inkling (xhigh)", creator: "thinkingmachines", color: "#52525B", tokens: 1000000 },
  { name: "GLM-5.3-Flash", creator: "zai", color: "#2563EB", tokens: 1000000 },
  { name: "MiMo-V2.6-Pro", creator: "xiaomi", color: "#FF6900", tokens: 1000000 },
  { name: "MiniMax-M3", creator: "minimax", color: "#EC4899", tokens: 1000000 },
  { name: "GPT-6\nAstra (max)", creator: "openai", color: "#171717", tokens: 1000000 },
  {
    name: "Claude Opus\n5.5 (max\nwith fallback)",
    creator: "anthropic",
    color: "#CC785C",
    tokens: 1000000,
  },
  {
    name: "Claude Fable\n5.1 (max with\nfallback)",
    creator: "anthropic",
    color: "#CC785C",
    tokens: 1000000,
  },
  { name: "GPT-6\nLuna (max)", creator: "openai", color: "#171717", tokens: 1000000 },
  { name: "Claude Haiku\n5.5 (max)", creator: "anthropic", color: "#CC785C", tokens: 1000000 },
  { name: "Gemini 3.8\nFlash (high)", creator: "google", color: "#34A853", tokens: 1000000 },
  {
    name: "Claude Sonnet\n5.5 (max\nwith fallback)",
    creator: "anthropic",
    color: "#CC785C",
    tokens: 1000000,
  },
  { name: "GPT-6.1\nSol (max)", creator: "openai", color: "#171717", tokens: 1000000 },
  { name: "GLM-5.3 (max)", creator: "zai", color: "#2563EB", tokens: 1000000 },
  { name: "Gemini 4\nCarbon (high)", creator: "google", color: "#34A853", tokens: 1000000 },
  { name: "Gemini 4\nArgon (high)", creator: "google", color: "#34A853", tokens: 1000000 },
  { name: "DeepSeek V4.1\nFlash (max)", creator: "deepseek", color: "#2243E6", tokens: 1000000 },
  { name: "Nemotron\n3.5 Super VL", creator: "nvidia", color: "#65A30D", tokens: 1000000 },
  {
    name: "Muse Wonder\nFull (max)",
    creator: "meta",
    color: "#0084FF",
    tokens: 984000,
  },
  { name: "Qwen 3.6\nMax (0902)", creator: "alibaba", color: "#FF6900", tokens: 1000000 },
  { name: "Mistral Large\n4 Preview", creator: "mistral", color: "#EF4444", tokens: 524000 },
  { name: "K2 Horizon\n375B A23B", creator: "cohere", color: "#1E3A8A", tokens: 524000 },
  { name: "Grok 4.7 (xhigh)", creator: "spacexai", color: "#736CD3", tokens: 500000 },
  { name: "Qwen 3.6\n27B (xhigh)", creator: "alibaba", color: "#FF6900", tokens: 256000 },
];

export const ContextWindowFullSection: React.FC = () => {
  const CHART_HEIGHT = 290;
  const maxContext = 1000000;

  const allTaskContextModels = useMemo<ContextWindowModelItem[]>(() => {
    const curatedMap = new Map<string, ContextWindowModelItem>();
    TASK_CONTEXT_MODELS.forEach((m) => curatedMap.set(m.name.toLowerCase().trim(), m));

    const list: ContextWindowModelItem[] = [...TASK_CONTEXT_MODELS];

    for (const bm of BENCHMARK_MODELS) {
      const norm = bm.name.toLowerCase().trim();
      if (!curatedMap.has(norm)) {
        list.push({
          name: bm.name,
          creator: bm.creator,
          color: CREATOR_METADATA[bm.creator]?.accentColor || "#14532D",
          tokens: bm.contextWindowTokens,
        });
      }
    }
    return list;
  }, []);

  const defaultIds = useMemo(
    () => [
      ...TASK_CONTEXT_MODELS.map((model) => model.name),
      ...RECENT_AA_MODELS.map((model) => model.name),
    ],
    []
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(() => defaultIds);

  const activeModels = useMemo(
    () => allTaskContextModels.filter((m) => selectedIds.includes(m.name)),
    [allTaskContextModels, selectedIds]
  );

  const filterItems: BenchmarkFilterModelItem[] = useMemo(
    () =>
      allTaskContextModels.map((m) => ({
        id: m.name,
        name: m.name,
        creator: m.creator,
        color: m.color,
        badge: m.tokens >= 1000000 ? `${m.tokens / 1000000}M` : `${m.tokens / 1000}k`,
      })),
    [allTaskContextModels]
  );

  const viewTabs: { label: string; available: boolean }[] = [
    { label: "Context Window", available: true },
  ];

  const formatTokens = (tokens: number) =>
    tokens >= 1000000 ? `${tokens / 1000000}M` : `${Math.round(tokens / 1000)}k`;

  return (
    <section className="w-full flex flex-col gap-6">
      {/* Section Heading */}
      <div>
        <div className="flex items-center gap-3">
          <SaraLogoMark size={16} color="#000000" className="shrink-0" />
          <h2 className="font-serif text-[30px] sm:text-[32px] leading-none text-neutral-900 tracking-tight">
            Context Window
          </h2>
        </div>
      </div>

      {/* Index Card */}
      <div className="w-full overflow-hidden bg-white">
        {/* View Tabs */}
        <div className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-neutral-100 p-1 no-scrollbar mx-5 mt-3">
          {viewTabs.map((tab) => (
            <button
              key={tab.label}
              type="button"
              disabled={!tab.available}
              aria-pressed={tab.available}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] transition-colors ${
                tab.available
                  ? "bg-white font-semibold text-neutral-900 shadow-2xs cursor-default"
                  : "text-neutral-400 cursor-not-allowed"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="px-6 pt-6 pb-6">
          {/* Header: Title + Controls */}
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
            <div className="min-w-0">
              <h3 className="font-serif text-[24px] text-neutral-900 tracking-tight leading-tight">
                Context Window
              </h3>
              <p className="text-[12.5px] text-neutral-500 mt-2 max-w-[640px] leading-relaxed">
                Context window: tokens limit - Higher is better
              </p>
            </div>

            {/* Functional Filter Controls */}
            <BenchmarkModelsFilterDropdown
              items={filterItems}
              selectedIds={selectedIds}
              onChangeSelection={setSelectedIds}
              totalCount={filterItems.length}
              defaultIds={defaultIds}
            />
          </div>

          {/* Bar Chart */}
          <div className="relative mt-8 overflow-x-auto no-scrollbar">
            {activeModels.length === 0 ? (
              <div className="py-20 text-center text-sm text-neutral-400">
                No models selected. Use the filter dropdown above to select models.
              </div>
            ) : (
              <div
                className="pl-24 pr-8"
                style={{ minWidth: `${Math.max(900, activeModels.length * 75)}px` }}
              >
                <div
                  className="flex items-end justify-between gap-2.5 pt-4 pb-0 relative"
                  style={{ height: `${CHART_HEIGHT}px` }}
                >
                  {activeModels.map((item, idx) => {
                    const ratio = Math.min(1.0, item.tokens / maxContext);
                    const barHeightPx = Math.max(16, Math.round(ratio * (CHART_HEIGHT - 38)));

                    return (
                      <div
                        key={idx}
                        className="flex-1 flex flex-col items-center justify-end relative h-full"
                      >
                        <span className="text-[10.5px] font-mono leading-none mb-1.5 select-none text-neutral-600 font-bold">
                          {formatTokens(item.tokens)}
                        </span>

                        <div
                          className="w-full rounded-t-[4px] origin-bottom relative overflow-hidden"
                          style={{
                            height: `${barHeightPx}px`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Bottom baseline */}
                <div className="w-full border-b border-neutral-200/60" />

                {/* Creator Brand Logo Row */}
                <div className="flex items-center justify-between gap-2.5 pt-3.5 pb-1">
                  {activeModels.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex-1 flex justify-center items-center py-0.5"
                      title={`${item.name.replace(/\n/g, " ")} (${item.creator})`}
                    >
                      <div className="w-6 h-6 flex items-center justify-center">
                        <CreatorLogo creator={item.creator} size={19} />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Angled Model Labels */}
                <div className="flex justify-between gap-2.5 pt-1 pb-16 h-44">
                  {activeModels.map((item, idx) => (
                    <div key={idx} className="flex-1 flex justify-center items-start relative">
                      <div
                        className="text-[10px] text-neutral-600 font-medium whitespace-nowrap origin-top-right -rotate-55 text-right select-none absolute right-1/2 top-1.5"
                        style={{ width: "160px" }}
                        title={item.name.replace(/\n/g, " ")}
                      >
                        {item.name.replace(/\n/g, " ")}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

// ─── End-to-End Response Time Section ────────────────────────────────────────

interface ResponseTimeModelItem {
  name: string;
  creator: string;
  color: string;
  total: number;
  ttft: number;
  input: number;
}

const TASK_RESPONSE_MODELS: ResponseTimeModelItem[] = [
  {
    name: "Claude Fable\n5.2 (fast)",
    creator: "anthropic",
    color: "#CC785C",
    total: 3.17,
    ttft: 0.85,
    input: 0.1,
  },
  {
    name: "K2 Horizon\n375B A23B",
    creator: "cohere",
    color: "#1E3A8A",
    total: 4.77,
    ttft: 2.29,
    input: 2.29,
  },
  {
    name: "Nemotron\n3.5 Super VL",
    creator: "nvidia",
    color: "#65A30D",
    total: 6.83,
    ttft: 0.73,
    input: 0.73,
  },
  { name: "Beam 1.0", creator: "reflection", color: "#14532D", total: 9.16, ttft: 0.9, input: 0.9 },
  {
    name: "DeepSeek V4.1\nFlash (max)",
    creator: "deepseek",
    color: "#2243E6",
    total: 11.94,
    ttft: 0.91,
    input: 0,
  },
  {
    name: "Inkling (xhigh)",
    creator: "thinkingmachines",
    color: "#52525B",
    total: 13.94,
    ttft: 1.8,
    input: 0,
  },
  {
    name: "Kimi K3.1 Pro",
    creator: "kimi",
    color: "#047AFE",
    total: 15.2,
    ttft: 4.3,
    input: 0.2,
  },
  {
    name: "Muse Spark\nOpen (xhigh)",
    creator: "meta",
    color: "#0084FF",
    total: 18.58,
    ttft: 0.76,
    input: 0,
  },
  {
    name: "MiniMax-M3",
    creator: "minimax",
    color: "#EC4899",
    total: 21.42,
    ttft: 1.04,
    input: 0.04,
  },
  {
    name: "Gemini 3.8\nFlash (high)",
    creator: "google",
    color: "#34A853",
    total: 27.74,
    ttft: 24.41,
    input: 0.41,
  },
  {
    name: "Step 5 Preview",
    creator: "stepfun",
    color: "#06B6D4",
    total: 29.18,
    ttft: 2.21,
    input: 2.21,
  },
  { name: "GLM-5.3 (max)", creator: "zai", color: "#2563EB", total: 29.43, ttft: 2.52, input: 0 },
  {
    name: "Mistral Large\n4 Preview",
    creator: "mistral",
    color: "#EF4444",
    total: 35.14,
    ttft: 26.8,
    input: 1.66,
  },
  {
    name: "GLM-5.3-Flash",
    creator: "zai",
    color: "#2563EB",
    total: 35.17,
    ttft: 2.71,
    input: 2.71,
  },
  {
    name: "Muse Wonder\n(max)",
    creator: "meta",
    color: "#0084FF",
    total: 50.16,
    ttft: 35.99,
    input: 0,
  },
  {
    name: "MiMo-V2.6-Pro",
    creator: "xiaomi",
    color: "#FF6900",
    total: 56.2,
    ttft: 41.6,
    input: 4.15,
  },
  {
    name: "Grok 4.7 (xhigh)",
    creator: "spacexai",
    color: "#736CD3",
    total: 58.31,
    ttft: 53.17,
    input: 0.17,
  },
  {
    name: "Qwen 3.6\n27B (xhigh)",
    creator: "alibaba",
    color: "#FF6900",
    total: 63.29,
    ttft: 3.99,
    input: 0,
  },
  {
    name: "Qwen 3.6\nMax (0902)",
    creator: "alibaba",
    color: "#FF6900",
    total: 70.75,
    ttft: 3.12,
    input: 0.12,
  },
  {
    name: "GPT-6\nLuna (max)",
    creator: "openai",
    color: "#171717",
    total: 102.88,
    ttft: 98.84,
    input: 0,
  },
  {
    name: "Claude Fable\n5.2 (max with\nfallback)",
    creator: "anthropic",
    color: "#CC785C",
    total: 125.8,
    ttft: 120.4,
    input: 0,
  },
  {
    name: "Claude Fable\n5.1 (max with\nfallback)",
    creator: "anthropic",
    color: "#CC785C",
    total: 180.66,
    ttft: 173.57,
    input: 0,
  },
  {
    name: "GPT-6.1\nSol (max)",
    creator: "openai",
    color: "#171717",
    total: 249.38,
    ttft: 241.6,
    input: 0,
  },
  {
    name: "GPT-6\nAstra (max)",
    creator: "openai",
    color: "#171717",
    total: 292.88,
    ttft: 285.18,
    input: 0.18,
  },
  {
    name: "Claude Haiku\n5.5 (max)",
    creator: "anthropic",
    color: "#CC785C",
    total: 315.7,
    ttft: 313.57,
    input: 0,
  },
  {
    name: "Claude Sonnet\n5.5 (max\nwith fallback)",
    creator: "anthropic",
    color: "#CC785C",
    total: 383.92,
    ttft: 380.34,
    input: 0.34,
  },
  {
    name: "Claude Opus\n5.5 (max\nwith fallback)",
    creator: "anthropic",
    color: "#CC785C",
    total: 562.07,
    ttft: 556.94,
    input: 0,
  },
];

// ─── Response Time by Prompt Type Data ──────────────────────────────────────

interface PromptTypeModelItem {
  name: string;
  creator: string;
  segments: number[];
  total: number;
}

const PROMPT_TYPE_FACTORS = [0.3, 0.18, 0.32, 0.2];

const TASK_PROMPT_MODELS: PromptTypeModelItem[] = TASK_RESPONSE_MODELS.map((m) => {
  const stack = m.total * 1.58;
  const segments = PROMPT_TYPE_FACTORS.map((f) => Math.round(stack * f * 10) / 10);
  return {
    name: m.name,
    creator: m.creator,
    segments,
    total: Math.round(segments.reduce((a, b) => a + b, 0) * 10) / 10,
  };
}).sort((a, b) => a.total - b.total);

// ─── Response Time Over Time Data ───────────────────────────────────────────

const RESPONSE_TIME_OVER_TIME = TASK_RESPONSE_MODELS.map((m, idx) => ({
  name: m.name,
  creator: m.creator,
  color: m.color,
  points: Array.from({ length: 7 }, (_, d) => {
    const wave = Math.sin((idx + 1) * 2.1 + d * 1.7) * 0.5 + Math.sin(idx * 0.9 - d * 1.3) * 0.25;
    return Math.max(1.5, Math.min(795, Math.round(m.total * (1 + 0.4 * wave) * 10) / 10));
  }),
}));

const smoothLinePath = (pts: { x: number; y: number }[]) => {
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
};

export const ResponseTimeFullSection: React.FC = () => {
  const CHART_HEIGHT = 290;

  const allTaskResponseModels = useMemo<ResponseTimeModelItem[]>(() => {
    const curatedMap = new Map<string, ResponseTimeModelItem>();
    TASK_RESPONSE_MODELS.forEach((m) => curatedMap.set(m.name.toLowerCase().trim(), m));

    const list: ResponseTimeModelItem[] = [...TASK_RESPONSE_MODELS];

    for (const bm of BENCHMARK_MODELS) {
      const norm = bm.name.toLowerCase().trim();
      if (!curatedMap.has(norm)) {
        const total = bm.performance?.endToEnd500TokensSec;
        if (total == null || total <= 0) continue;
        const prompt = bm.performance?.ttftSeconds?.median || 0.8;
        const reasoning = bm.performance?.reasoningDurationMedianSec || 0;
        const output = Math.max(0.1, +(total - prompt - reasoning).toFixed(1));

        list.push({
          name: bm.name,
          creator: bm.creator,
          color: CREATOR_METADATA[bm.creator]?.accentColor || "#171717",
          total: +total.toFixed(1),
          ttft: +prompt.toFixed(1),
          input: +output.toFixed(1),
        });
      }
    }
    return list;
  }, []);

  const allTaskPromptModels = useMemo<PromptTypeModelItem[]>(() => {
    const curatedMap = new Map<string, PromptTypeModelItem>();
    TASK_PROMPT_MODELS.forEach((m) => curatedMap.set(m.name.toLowerCase().trim(), m));

    const list: PromptTypeModelItem[] = [...TASK_PROMPT_MODELS];

    for (const bm of BENCHMARK_MODELS) {
      const norm = bm.name.toLowerCase().trim();
      if (!curatedMap.has(norm)) {
        const total = bm.performance?.endToEnd500TokensSec;
        if (total == null || total <= 0) continue;
        const segments = PROMPT_TYPE_FACTORS.map((f) => Math.round(total * f * 10) / 10);
        list.push({
          name: bm.name,
          creator: bm.creator,
          segments,
          total: Math.round(segments.reduce((a, b) => a + b, 0) * 10) / 10,
        });
      }
    }
    return list;
  }, []);

  const defaultIds = useMemo(() => TASK_RESPONSE_MODELS.map((m) => m.name), []);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => defaultIds);

  const activeResponseModels = useMemo(
    () => allTaskResponseModels.filter((m) => selectedIds.includes(m.name)),
    [allTaskResponseModels, selectedIds]
  );

  const activePromptModels = useMemo(
    () => allTaskPromptModels.filter((m) => selectedIds.includes(m.name)),
    [allTaskPromptModels, selectedIds]
  );

  const activeOverTimeModels = useMemo(
    () => RESPONSE_TIME_OVER_TIME.filter((m) => selectedIds.includes(m.name)),
    [selectedIds]
  );

  const filterItems: BenchmarkFilterModelItem[] = useMemo(
    () =>
      allTaskResponseModels.map((m) => ({
        id: m.name,
        name: m.name,
        creator: m.creator,
        color: m.color,
        badge: `${m.total.toFixed(1)}s`,
      })),
    [allTaskResponseModels]
  );

  const maxTotal =
    activeResponseModels.length > 0 ? Math.max(...activeResponseModels.map((m) => m.total)) : 10;
  const maxPromptTotal =
    activePromptModels.length > 0 ? Math.max(...activePromptModels.map((m) => m.total)) : 10;

  const [view, setView] = useState<"response" | "prompt" | "time">("response");

  const viewTabs: { id: "response" | "prompt" | "time"; label: string }[] = [
    { id: "response", label: "End-to-End Response Time" },
    { id: "prompt", label: "End-to-End Response Time by Prompt Type" },
    { id: "time", label: "End-to-End Response Time Over Time" },
  ];

  const title =
    view === "response"
      ? "End-to-End Response Time"
      : view === "prompt"
        ? "End-to-End Response Time by Prompt Type"
        : "End-to-End Response Time, Over Time";

  const legend = [
    { label: "Outputting time", color: "#171717" },
    { label: "\u2018Thinking\u2019 time (reasoning models)", color: "#71717A" },
    { label: "Input processing time", color: "#D4D4D4" },
  ];

  const promptLegend = [
    { label: "1k input tokens", color: "#C7B8F8" },
    { label: "10k input tokens", color: "#A98BF2" },
    { label: "100k input tokens", color: "#7C4DDB" },
    { label: "1k input tokens (10 parallel queries)", color: "#4A1D96" },
  ];

  return (
    <section className="w-full flex flex-col gap-6">
      {/* Section Heading */}
      <div>
        <div className="flex items-center gap-3">
          <SaraLogoMark size={16} color="#000000" className="shrink-0" />
          <h2 className="font-serif text-[30px] sm:text-[32px] leading-none text-neutral-900 tracking-tight">
            End-to-End Response Time
          </h2>
        </div>
      </div>

      {/* Index Card */}
      <div className="w-full overflow-hidden bg-white">
        {/* View Tabs */}
        <div className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-neutral-100 p-1 no-scrollbar mx-5 mt-3">
          {viewTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              aria-pressed={view === tab.id}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
                view === tab.id
                  ? "bg-neutral-900 text-white shadow-xs cursor-default"
                  : "text-neutral-600 hover:bg-white hover:text-neutral-900 cursor-pointer"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="px-6 pt-6 pb-6">
          {/* Header: Title + Controls */}
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
            <div className="min-w-0">
              <h3 className="font-serif text-[24px] text-neutral-900 tracking-tight leading-tight">
                {title}
              </h3>
              <p className="text-[12.5px] text-neutral-500 mt-2 max-w-[640px] leading-relaxed">
                Seconds to output 500 tokens, including reasoning model {"\u2018"}thinking{"\u2019"}{" "}
                time - Lower is better
              </p>
            </div>

            {/* Functional Filter Controls */}
            <BenchmarkModelsFilterDropdown
              items={filterItems}
              selectedIds={selectedIds}
              onChangeSelection={setSelectedIds}
              totalCount={filterItems.length}
              defaultIds={defaultIds}
            />
          </div>

          {view === "response" && (
            <>
              {/* Legend & Watermark */}
              <div className="flex flex-wrap items-center justify-between text-[12px] text-neutral-500 mt-5 gap-y-2">
                <div className="flex flex-wrap items-center gap-4">
                  {legend.map((item) => (
                    <div key={item.label} className="flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full inline-block shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bar Chart */}
              <div className="relative mt-5 overflow-x-auto no-scrollbar">
                {activeResponseModels.length === 0 ? (
                  <div className="py-20 text-center text-sm text-neutral-400">
                    No models selected. Use the filter dropdown above to select models.
                  </div>
                ) : (
                  <div
                    className="pl-24 pr-8"
                    style={{ minWidth: `${Math.max(900, activeResponseModels.length * 75)}px` }}
                  >
                    <div
                      className="flex items-end justify-between gap-2.5 pt-4 pb-0 relative"
                      style={{ height: `${CHART_HEIGHT}px` }}
                    >
                      {activeResponseModels.map((item, idx) => {
                        const barHeightPx = Math.max(
                          4,
                          Math.round((item.total / maxTotal) * (CHART_HEIGHT - 38))
                        );
                        const outputH = Math.max(
                          1,
                          Math.round(((item.total - item.ttft) / item.total) * barHeightPx)
                        );
                        const thinkingH = Math.max(
                          0,
                          Math.round(((item.ttft - item.input) / item.total) * barHeightPx)
                        );
                        const inputH = Math.max(0, barHeightPx - outputH - thinkingH);
                        const showInnerLabel = thinkingH >= 11;

                        return (
                          <div
                            key={idx}
                            className="flex-1 flex flex-col items-center justify-end relative h-full"
                          >
                            <span className="text-[10.5px] font-mono leading-none mb-1.5 select-none text-neutral-600 font-bold">
                              {item.total.toFixed(1)}
                            </span>

                            <div
                              className="w-full rounded-t-[4px] origin-bottom relative overflow-hidden"
                              style={{ height: `${barHeightPx}px` }}
                            >
                              {showInnerLabel && (
                                <span
                                  className="absolute left-1/2 -translate-x-1/2 text-[8px] font-mono font-bold text-white leading-none whitespace-nowrap select-none"
                                  style={{ top: `${outputH + 3}px` }}
                                >
                                  {item.ttft.toFixed(1)}
                                </span>
                              )}
                              <div
                                style={{ height: `${outputH}px`, backgroundColor: item.color }}
                              />
                              <div
                                style={{
                                  height: `${thinkingH}px`,
                                  backgroundColor: `${item.color}B3`,
                                }}
                              />
                              <div
                                style={{
                                  height: `${inputH}px`,
                                  backgroundColor: `${item.color}55`,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Bottom baseline */}
                    <div className="w-full border-b border-neutral-200/60" />

                    {/* Creator Brand Logo Row */}
                    <div className="flex items-center justify-between gap-2.5 pt-3.5 pb-1">
                      {activeResponseModels.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex-1 flex justify-center items-center py-0.5"
                          title={`${item.name.replace(/\n/g, " ")} (${item.creator})`}
                        >
                          <div className="w-6 h-6 flex items-center justify-center">
                            <CreatorLogo creator={item.creator} size={19} />
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Angled Model Labels */}
                    <div className="flex justify-between gap-2.5 pt-1 pb-16 h-44">
                      {activeResponseModels.map((item, idx) => (
                        <div key={idx} className="flex-1 flex justify-center items-start relative">
                          <div
                            className="text-[10px] text-neutral-600 font-medium whitespace-nowrap origin-top-right -rotate-55 text-right select-none absolute right-1/2 top-1.5"
                            style={{ width: "160px" }}
                            title={item.name.replace(/\n/g, " ")}
                          >
                            {item.name.replace(/\n/g, " ")}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {view === "prompt" && (
            <>
              {/* Legend & Watermark */}
              <div className="flex flex-wrap items-center justify-between text-[12px] text-neutral-500 mt-5 gap-y-2">
                <div className="flex flex-wrap items-center gap-4">
                  {promptLegend.map((item) => (
                    <div key={item.label} className="flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full inline-block shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bar Chart */}
              <div className="relative mt-5 overflow-x-auto no-scrollbar">
                {activePromptModels.length === 0 ? (
                  <div className="py-20 text-center text-sm text-neutral-400">
                    No models selected. Use the filter dropdown above to select models.
                  </div>
                ) : (
                  <div
                    className="pl-24 pr-8"
                    style={{ minWidth: `${Math.max(900, activePromptModels.length * 75)}px` }}
                  >
                    <div
                      className="flex items-end justify-between gap-2.5 pt-4 pb-0 relative"
                      style={{ height: `${CHART_HEIGHT}px` }}
                    >
                      {activePromptModels.map((item, idx) => {
                        const barHeightPx = Math.max(
                          5,
                          Math.round((item.total / maxPromptTotal) * (CHART_HEIGHT - 38))
                        );
                        const heights = item.segments.map((s) =>
                          Math.max(1, Math.round((s / item.total) * barHeightPx))
                        );
                        heights[heights.length - 1] +=
                          barHeightPx - heights.reduce((a, b) => a + b, 0);

                        return (
                          <div
                            key={idx}
                            className="flex-1 flex flex-col items-center justify-end relative h-full"
                          >
                            <span className="text-[9px] font-mono leading-none mb-1 select-none text-neutral-600 font-bold">
                              {item.total.toFixed(1)}
                            </span>

                            <div
                              className="w-full rounded-t-[4px] origin-bottom relative overflow-hidden"
                              style={{ height: `${barHeightPx}px` }}
                            >
                              {item.segments.map((_, si) => (
                                <div
                                  key={si}
                                  style={{
                                    height: `${heights[si]}px`,
                                    backgroundColor: promptLegend[si].color,
                                  }}
                                />
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Bottom baseline */}
                    <div className="w-full border-b border-neutral-200/60" />

                    {/* Creator Brand Logo Row */}
                    <div className="flex items-center justify-between gap-2.5 pt-3.5 pb-1">
                      {activePromptModels.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex-1 flex justify-center items-center py-0.5"
                          title={`${item.name.replace(/\n/g, " ")} (${item.creator})`}
                        >
                          <div className="w-6 h-6 flex items-center justify-center">
                            <CreatorLogo creator={item.creator} size={19} />
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Angled Model Labels */}
                    <div className="flex justify-between gap-2.5 pt-1 pb-16 h-44">
                      {activePromptModels.map((item, idx) => (
                        <div key={idx} className="flex-1 flex justify-center items-start relative">
                          <div
                            className="text-[10px] text-neutral-600 font-medium whitespace-nowrap origin-top-right -rotate-55 text-right select-none absolute right-1/2 top-1.5"
                            style={{ width: "160px" }}
                            title={item.name.replace(/\n/g, " ")}
                          >
                            {item.name.replace(/\n/g, " ")}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {view === "time" && (
            <>
              {/* Series Legend */}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-5 text-[11.5px] text-neutral-600">
                {activeOverTimeModels.map((s) => (
                  <div key={s.name} className="flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full inline-block shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="whitespace-nowrap">{s.name.replace(/\n/g, " ")}</span>
                  </div>
                ))}
              </div>

              {/* Line Chart */}
              <div className="relative mt-4 overflow-x-auto no-scrollbar">
                <div className="min-w-[1480px] relative">
                  <svg
                    viewBox="0 0 1500 380"
                    className="w-full"
                    role="img"
                    aria-label="End-to-End Response Time Over Time"
                  >
                    {[0, 200, 400, 600, 800].map((v) => {
                      const y = 16 + (1 - v / 800) * 334;
                      return (
                        <g key={v}>
                          <line x1={56} x2={1464} y1={y} y2={y} stroke="#F2F2F2" strokeWidth={1} />
                          <text x={46} y={y + 4} textAnchor="end" fontSize={11} fill="#9CA3AF">
                            {v}
                          </text>
                        </g>
                      );
                    })}

                    {activeOverTimeModels.map((s) => {
                      const pts = s.points.map((v, d) => ({
                        x: 56 + (d / 6) * 1408,
                        y: 16 + (1 - v / 800) * 334,
                      }));
                      return (
                        <g key={s.name}>
                          <path
                            d={smoothLinePath(pts)}
                            fill="none"
                            stroke={s.color}
                            strokeWidth={1.2}
                            strokeOpacity={0.9}
                          />
                          {pts.map((p, i) => (
                            <circle key={i} cx={p.x} cy={p.y} r={2.1} fill={s.color} />
                          ))}
                        </g>
                      );
                    })}

                    {["Oct 11", "Oct 12", "Oct 13", "Oct 14", "Oct 15", "Oct 16", "Oct 17"].map(
                      (label, d) => (
                        <text
                          key={label}
                          x={56 + (d / 6) * 1408}
                          y={372}
                          textAnchor="middle"
                          fontSize={11}
                          fill="#737373"
                        >
                          {label}
                        </text>
                      )
                    )}
                  </svg>
                </div>
              </div>

              {/* Range Slider */}
              <div className="flex items-center gap-3 mt-3">
                <span className="text-[11px] text-neutral-500 shrink-0">Oct 11</span>
                <div className="relative flex-1 h-3.5 flex items-center">
                  <div className="w-full h-px bg-neutral-300" />
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border border-neutral-400 bg-white" />
                  <span className="absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border border-neutral-400 bg-white" />
                </div>
                <span className="text-[11px] text-neutral-500 shrink-0">Oct 17</span>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};

export const BenchmarkBarCard: React.FC<{
  config: MetricCardConfig;
}> = ({ config }) => {
  const { title, subtitle, accentColor, metricLabel } = config;
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    config.items.map((item) => item.name)
  );
  const dataItems = config.allItems ?? config.items;
  const items = dataItems.filter((item) => selectedIds.includes(item.name));
  const modelOptions =
    config.modelOptions ??
    dataItems.map((item) => ({
      id: item.name,
      name: item.name,
      creator: item.creator,
      color: item.color,
      badge: "Data",
    }));
  const dataNames = new Set(dataItems.map((item) => item.name));

  if (items.length === 0) {
    const titleId = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-title`;
    return (
      <section className="flex min-w-0 flex-col bg-white p-5 sm:p-6" aria-labelledby={titleId}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h2
            id={titleId}
            className="font-serif text-[24px] sm:text-[26px] font-normal text-neutral-900 tracking-tight leading-tight"
          >
            {title}
          </h2>
          <BenchmarkModelsFilterDropdown
            items={modelOptions}
            selectedIds={selectedIds}
            onChangeSelection={setSelectedIds}
            totalCount={modelOptions.length}
            shownCount={items.length}
            defaultIds={config.items.map((item) => item.name)}
          />
        </div>
        <p role="status" aria-live="polite" className="mt-3 text-[13px] text-neutral-600">
          No benchmark data is available for the selected models.
        </p>
      </section>
    );
  }

  // Chart dimensions & scaling (+10% size increase for maximum clarity)
  const CHART_HEIGHT = 245;
  const values = items.map((it) => it.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const isLowerBetter = metricLabel === "Lower is better";

  const gridColsStyle: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: `repeat(${items.length}, minmax(112px, 1fr))`,
    minWidth: `${Math.max(800, items.length * 112)}px`,
  };

  return (
    <section className="flex min-w-0 flex-col overflow-hidden bg-white p-5 sm:p-6">
      <div className="text-left">
        <div className="mb-1 flex items-center gap-2.5">
          <SaraLogoMark size={18} color={accentColor} className="shrink-0" />
          <h2 className="font-serif text-[24px] sm:text-[26px] font-normal text-neutral-900 tracking-tight leading-tight">
            {title}
          </h2>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-neutral-500">
          <p>{subtitle}</p>
          <span aria-hidden="true" className="text-neutral-300">
            ·
          </span>
          <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[10px] font-medium text-neutral-600">
            {metricLabel}
          </span>
        </div>
      </div>

      <div className="mt-4 flex justify-end">
        <BenchmarkModelsFilterDropdown
          items={modelOptions.map((option) => ({
            ...option,
            badge: dataNames.has(option.name) ? "Data" : "No data",
          }))}
          selectedIds={selectedIds}
          onChangeSelection={setSelectedIds}
          totalCount={modelOptions.length}
          shownCount={items.length}
          defaultIds={config.items.map((item) => item.name)}
        />
      </div>

      {/* Chart Canvas Area */}
      <div
        className="mt-6 w-full overflow-x-auto no-scrollbar"
        role="group"
        aria-label={`${title} chart and model labels`}
      >
        <div className="relative w-full">
          {/* Vertical Bars */}
          <div
            className="gap-2 sm:gap-2.5 pt-4 pb-1 relative w-full"
            style={{ height: `${CHART_HEIGHT}px`, ...gridColsStyle }}
          >
            {items.map((item, idx) => {
              const barColor = item.color || getCreatorColor(item.creator);

              // Height normalization
              let ratio = 0.5;
              if (maxVal === minVal) {
                ratio = 0.8;
              } else if (isLowerBetter) {
                ratio = (item.value - minVal) / (maxVal - minVal);
                ratio = 0.16 + ratio * 0.84;
              } else {
                ratio = (item.value - minVal * 0.7) / (maxVal - minVal * 0.7);
                ratio = Math.max(0.2, Math.min(1.0, ratio));
              }
              const barHeightPx = Math.max(48, Math.round(ratio * (CHART_HEIGHT - 48)));

              return (
                <div
                  key={idx}
                  className="flex flex-col items-center justify-end relative h-full"
                  role="img"
                  aria-label={`${item.name}, ${item.value}${metricLabel === "Lower is better" ? " US dollars per task" : ""}`}
                >
                  {/* Value text above bar */}
                  <span className="text-[10.5px] sm:text-[11px] font-mono leading-none mb-2 select-none text-neutral-600 font-medium truncate max-w-full text-center">
                    {item.label}
                  </span>

                  {/* Bar pill with rank number */}
                  <div
                    className="w-full rounded-t-sm flex items-start justify-center pt-1.5 origin-bottom relative"
                    style={{
                      height: `${barHeightPx}px`,
                      backgroundColor: barColor,
                    }}
                  >
                    {/* Inside rank number */}
                    <span className="text-[10px] sm:text-[10.5px] font-mono font-bold text-white/95 select-none relative z-10">
                      {idx + 1}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom baseline */}
          <div className="w-full border-b border-neutral-200" />

          {/* Creator Brand Logo Row */}
          <div className="gap-2 sm:gap-2.5 pt-3.5 w-full" style={gridColsStyle}>
            {items.map((item, idx) => (
              <div
                key={idx}
                className="flex justify-center items-center py-1"
                title={`${item.name.replace(/\n/g, " ")} (${item.creator})`}
              >
                <div className="w-5 h-5 sm:w-6 sm:h-6 flex items-center justify-center">
                  <CreatorLogo creator={item.creator} size={18} />
                </div>
              </div>
            ))}
          </div>

          {/* Clean Multiline Model Labels (Centered under each bar, zero collision) */}
          <div className="gap-2 sm:gap-2.5 pt-2.5 pb-2 w-full" style={gridColsStyle}>
            {items.map((item, idx) => (
              <div
                key={idx}
                className="flex flex-col items-center text-center px-1"
                title={item.name.replace(/\n/g, " ")}
              >
                <span className="text-[10px] leading-[1.3] text-neutral-700 font-medium whitespace-normal break-normal [overflow-wrap:normal] w-full select-none text-center block">
                  {item.name
                    .replace(/\n/g, " ")
                    .replace(/\s+/g, " ")
                    .replace(/\s+\(([^()]*)\)$/, " · $1")
                    .split(/(\s+)/)
                    .map((part, partIndex) =>
                      /^\s+$/.test(part) ? (
                        <React.Fragment key={partIndex}>{part}</React.Fragment>
                      ) : (
                        <span key={partIndex} className="whitespace-nowrap">
                          {part}
                        </span>
                      )
                    )}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <details className="mt-5 rounded-xl border border-neutral-200 bg-white px-4 py-3">
        <summary className="cursor-pointer text-[12px] font-medium text-neutral-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900">
          View chart data ({items.length} models with data)
        </summary>
        <div className="mt-3 overflow-x-auto no-scrollbar">
          <table className="w-full min-w-[480px] border-collapse text-left text-[12px] tabular-nums">
            <thead className="border-b border-neutral-200 text-neutral-500">
              <tr>
                <th scope="col" className="py-2 pr-4">
                  Rank
                </th>
                <th scope="col" className="py-2 pr-4">
                  Model
                </th>
                <th scope="col" className="py-2 pr-4">
                  Provider
                </th>
                <th scope="col" className="py-2 text-right">
                  {subtitle}
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => (
                <tr
                  key={`${item.creator}-${item.name}`}
                  className="border-b border-neutral-100 last:border-0"
                >
                  <td className="py-2 pr-4 text-neutral-500">{idx + 1}</td>
                  <th scope="row" className="py-2 pr-4 font-medium text-neutral-900">
                    {item.name.replace(/\n/g, " ")}
                  </th>
                  <td className="py-2 pr-4 text-neutral-600">
                    {CREATOR_METADATA[item.creator]?.name ?? item.creator}
                  </td>
                  <td className="py-2 text-right font-mono text-neutral-900">{item.label}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
};

// ─── Frequently Asked Questions (after the Indexes section) ──────────────────

const MODELS_FAQ_ITEMS: { q: string; a: string }[] = [
  {
    q: "Which is the most intelligent AI model?",
    a: "Claude Fable 5.2 (max) currently leads the Sara Analysis Intelligence Index with a score of 65.",
  },
  {
    q: "What are the top AI models?",
    a: "The leading models by Intelligence Index are Claude Fable 5.2 (max) (65), Claude Fable 5.2 (xhigh) (62), GPT-6.2 Astra (max) (62), Claude Fable 5.2 (high) (62), and GPT-6.2 Astra (xhigh) (62).",
  },
  {
    q: "Which is the fastest AI model?",
    a: "Celeris-1 is the fastest at 1,442.8 tokens per second, followed by K2 Horizon 375B A23B (1,009.4 t/s) and Mercury 2.5 (776 t/s).",
  },
  {
    q: "Which is the cheapest AI model?",
    a: "K2 Horizon 375B A23B, Command A+, and North Mini Code are the most affordable at $0.00 per 1M tokens (blended).",
  },
  {
    q: "Which AI model has the lowest latency?",
    a: "North Mini Code has the lowest time to first token at 0.46s, followed by Command A+ (0.50s) and Granite 4.2 3B (0.53s).",
  },
  {
    q: "Which is the best open weights AI model?",
    a: `MiMo-V2.6-Pro is the highest-ranked open weights model with an Intelligence Index score of 46. The current curated catalog contains ${BENCHMARK_MODELS.filter((model) => model.weightsType === "open-weights").length} open weights models out of ${BENCHMARK_MODELS.length} total models.`,
  },
  {
    q: "What are the top open weights AI models?",
    a: "The top open weights AI models by Intelligence Index are: 1. MiMo-V2.6-Pro (46), 2. GLM-5.3 (max) (45), and 3. Step 5 Preview (44).",
  },
  {
    q: "Which is the best reasoning model?",
    a: `Claude Fable 5.2 (max with fallback) leads among ${BENCHMARK_MODELS.filter((model) => model.isReasoningModel).length} reasoning models in the current curated catalog with an Intelligence Index score of 65. Reasoning models use extended thinking to work through complex problems before providing answers.`,
  },
  {
    q: "How are AI models compared on Sara Analysis?",
    a: "Models are compared across multiple dimensions including intelligence (quality), pricing, output speed (tokens per second), latency (time to first token), end-to-end response time, and context window size. Performance metrics are measured directly using standardized prompts across the curated model catalog.",
  },
  {
    q: "How do I compare a specific model against others?",
    a: "Click any model name or row in the charts to open its detailed metrics, or use the Head-to-Head Radar and the Optima Recommender to compare models side by side across intelligence, speed, price, and latency.",
  },
];

const ModelsOverviewFaq: React.FC = () => {
  const [openFaq, setOpenFaq] = useState<Record<number, boolean>>({});
  const toggleFaq = (idx: number) => {
    setOpenFaq((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <section className="w-full flex flex-col gap-6 py-2 px-1">
      <h2 className="font-serif text-[22px] sm:text-[24px] font-normal text-neutral-900 tracking-tight leading-tight">
        Frequently Asked Questions
      </h2>

      <div className="border-t border-neutral-200 divide-y divide-neutral-200/80">
        {MODELS_FAQ_ITEMS.map((item, idx) => {
          const isOpen = Boolean(openFaq[idx]);
          return (
            <div key={idx} className="py-3.5">
              <button
                type="button"
                onClick={() => toggleFaq(idx)}
                className="w-full flex items-center justify-between text-left text-xs sm:text-[13px] font-semibold text-neutral-900 hover:text-[#0047FF] transition-colors cursor-pointer"
              >
                <span>{item.q}</span>
                {isOpen ? (
                  <Minus size={14} className="text-neutral-500 shrink-0 ml-4" />
                ) : (
                  <Plus size={14} className="text-neutral-500 shrink-0 ml-4" />
                )}
              </button>
              {isOpen && (
                <p className="text-xs sm:text-[13px] text-neutral-600 leading-relaxed pt-2.5 pb-1 max-w-4xl">
                  {item.a}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

// ─── Main Models Overview View ────────────────────────────────────────────────

const CREATOR_FILTER_OPTIONS = [
  { id: "all", label: "All creators" },
  { id: "anthropic", label: "Anthropic" },
  { id: "openai", label: "OpenAI" },
  { id: "google", label: "Google" },
  { id: "deepseek", label: "DeepSeek" },
  { id: "meta", label: "Meta" },
] as const;

export type OverviewTabId = "language" | "image" | "video" | "transcribe";

const OVERVIEW_MODALITY_TABS: { id: OverviewTabId; label: string }[] = [
  { id: "language", label: "Language Models" },
  { id: "image", label: "Image" },
  { id: "video", label: "Video" },
  { id: "transcribe", label: "Transcribe & Speech" },
];

function getInitialModality(): OverviewTabId {
  try {
    const params = new URLSearchParams(window.location.search);
    const m = params.get("modality") as OverviewTabId;
    if (m && ["language", "image", "video", "transcribe"].includes(m)) {
      return m;
    }
  } catch {
    // Ignore location search errors in SSR/sandboxed environments
  }
  return "language";
}

const MODEL_TRADEOFF_CHART_WIDTH = 900;
const MODEL_TRADEOFF_CHART_HEIGHT = 360;
const MODEL_TRADEOFF_MARGIN = { top: 18, right: 28, bottom: 54, left: 62 };

function ModelTradeoffChart({ creatorFilter }: { creatorFilter: string }) {
  const [activePointId, setActivePointId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    BENCHMARK_MODELS.flatMap((model) => {
      const score = model.quality.intelligenceIndex;
      const cost = model.pricing.costPerTaskUsd;
      return score != null && cost != null && model.pricingAvailable !== false
        ? [{ model, score, cost }]
        : [];
    })
      .sort((a, b) => b.score - a.score)
      .slice(0, 30)
      .map(({ model }) => model.name)
  );
  const allPoints = useMemo(() => {
    return BENCHMARK_MODELS.flatMap((model) => {
      const score = model.quality.intelligenceIndex;
      const cost = model.pricing.costPerTaskUsd;
      if (
        score == null ||
        cost == null ||
        cost < 0 ||
        model.pricingAvailable === false ||
        (creatorFilter !== "all" && model.creator.toLowerCase() !== creatorFilter)
      ) {
        return [];
      }
      return [{ model, score, cost }];
    }).sort((a, b) => b.score - a.score);
  }, [creatorFilter]);
  const points = allPoints.filter(({ model }) => selectedIds.includes(model.name));
  const tradeoffFilterItems = CATALOG_MODEL_FILTER_ITEMS.map((item) => ({
    ...item,
    badge: allPoints.some(({ model }) => model.name === item.name) ? "Data" : "No data",
  }));

  if (points.length === 0) {
    return (
      <section className="mx-auto w-full max-w-5xl" aria-labelledby="model-tradeoff-title">
        <div className="mb-4">
          <h3
            id="model-tradeoff-title"
            className="font-serif text-[20px] sm:text-[22px] font-normal tracking-tight text-neutral-900"
          >
            Quality, at a glance
          </h3>
        </div>
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-neutral-200 bg-white px-5 py-6">
          <BenchmarkModelsFilterDropdown
            items={tradeoffFilterItems}
            selectedIds={selectedIds}
            onChangeSelection={setSelectedIds}
            totalCount={tradeoffFilterItems.length}
            shownCount={points.length}
          />
          <p role="status" aria-live="polite" className="text-[13px] text-neutral-600">
            No benchmark data is available for the selected models.
          </p>
        </div>
      </section>
    );
  }

  const plotWidth =
    MODEL_TRADEOFF_CHART_WIDTH - MODEL_TRADEOFF_MARGIN.left - MODEL_TRADEOFF_MARGIN.right;
  const plotHeight =
    MODEL_TRADEOFF_CHART_HEIGHT - MODEL_TRADEOFF_MARGIN.top - MODEL_TRADEOFF_MARGIN.bottom;
  const plottedCost = (cost: number) => Math.max(cost, 0.001);
  const minCost = Math.min(...points.map((point) => plottedCost(point.cost)));
  const maxCost = Math.max(...points.map((point) => plottedCost(point.cost)));
  const minLogCost = Math.log10(Math.max(minCost, 0.001));
  const maxLogCost = Math.log10(Math.max(maxCost, 0.002));
  const scores = points.map((point) => point.score);
  const minScore = Math.floor(Math.min(...scores) / 10) * 10;
  const maxScore = Math.ceil(Math.max(...scores) / 10) * 10;
  const xForCost = (cost: number) =>
    MODEL_TRADEOFF_MARGIN.left +
    ((Math.log10(plottedCost(cost)) - minLogCost) / Math.max(maxLogCost - minLogCost, 0.01)) *
      plotWidth;
  const yForScore = (score: number) =>
    MODEL_TRADEOFF_MARGIN.top +
    ((maxScore - score) / Math.max(maxScore - minScore, 1)) * plotHeight;
  const costTicks = [minCost, Math.sqrt(minCost * maxCost), maxCost];
  const activePoint = points.find(({ model }) => model.id === activePointId);
  const formatCostTick = (cost: number) =>
    cost < 0.01
      ? `$${Number(cost.toPrecision(2)).toString()}`
      : `$${cost < 1 ? cost.toFixed(2) : cost.toFixed(1)}`;

  // Exact ties receive a tiny visual fan around their shared value, with a stem back to
  // the true coordinate. Labels, focus details, and the data table keep canonical values.
  const pointGroups = new Map<string, typeof points>();
  for (const point of points) {
    const key = `${xForCost(point.cost).toFixed(2)}:${yForScore(point.score).toFixed(2)}`;
    pointGroups.set(key, [...(pointGroups.get(key) ?? []), point]);
  }
  const visiblePoints = points.map((point) => {
    const group = pointGroups.get(
      `${xForCost(point.cost).toFixed(2)}:${yForScore(point.score).toFixed(2)}`
    )!;
    const index = group.findIndex((candidate) => candidate.model.id === point.model.id);
    const angle = group.length > 1 ? (2 * Math.PI * index) / group.length : 0;
    const spread = group.length > 1 ? Math.min(6, 2.5 + group.length) : 0;
    return {
      ...point,
      x: xForCost(point.cost),
      y: yForScore(point.score),
      visibleX: xForCost(point.cost) + Math.cos(angle) * spread,
      visibleY: yForScore(point.score) + Math.sin(angle) * spread,
      isTied: group.length > 1,
    };
  });

  return (
    <section className="mx-auto w-full max-w-5xl" aria-labelledby="model-tradeoff-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3
            id="model-tradeoff-title"
            className="font-serif text-[20px] sm:text-[22px] font-normal tracking-tight text-neutral-900"
          >
            Quality, at a glance
          </h3>
          <p className="mt-1 text-[12px] text-neutral-500">
            Compare Sara Analysis Intelligence Index scores with benchmark task costs. Focus or
            hover a point for details.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="rounded-full bg-neutral-100 px-3 py-1.5 text-[10px] font-medium text-neutral-600">
            {points.length} plotted {points.length === 1 ? "model" : "models"}
          </span>
          <BenchmarkModelsFilterDropdown
            items={tradeoffFilterItems}
            selectedIds={selectedIds}
            onChangeSelection={setSelectedIds}
            totalCount={tradeoffFilterItems.length}
            shownCount={points.length}
          />
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white px-2 py-3 sm:px-4">
        <div className="w-full overflow-x-auto no-scrollbar">
          <svg
            viewBox={`0 0 ${MODEL_TRADEOFF_CHART_WIDTH} ${MODEL_TRADEOFF_CHART_HEIGHT}`}
            role="group"
            aria-label="Scatter plot of Sara Analysis Intelligence Index score and cost per task. Every point can be focused for details."
            className="block min-w-[640px] w-full"
          >
            <title>Quality, at a glance</title>
            <desc>
              Each point represents one model. Higher scores and lower task costs are preferable.
              Use Tab to inspect each point.
            </desc>
            {[0, 0.5, 1].map((step) => {
              const y = MODEL_TRADEOFF_MARGIN.top + step * plotHeight;
              const score = Math.round(maxScore - step * (maxScore - minScore));
              return (
                <g key={step}>
                  <line
                    x1={MODEL_TRADEOFF_MARGIN.left}
                    x2={MODEL_TRADEOFF_CHART_WIDTH - MODEL_TRADEOFF_MARGIN.right}
                    y1={y}
                    y2={y}
                    stroke="#E5E5E5"
                    strokeDasharray="3 5"
                  />
                  <text
                    x={MODEL_TRADEOFF_MARGIN.left - 12}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-neutral-500"
                    fontSize="11"
                  >
                    {score}
                  </text>
                </g>
              );
            })}
            {costTicks.map((cost, index) => {
              const x = xForCost(cost);
              return (
                <g key={`${cost}-${index}`}>
                  <line
                    x1={x}
                    x2={x}
                    y1={MODEL_TRADEOFF_MARGIN.top}
                    y2={MODEL_TRADEOFF_MARGIN.top + plotHeight}
                    stroke="#E5E5E5"
                    strokeDasharray="3 5"
                  />
                  <text
                    x={x}
                    y={MODEL_TRADEOFF_CHART_HEIGHT - 26}
                    textAnchor="middle"
                    className="fill-neutral-500"
                    fontSize="11"
                  >
                    {cost === 0.001 ? "≤$0.001" : formatCostTick(cost)}
                  </text>
                </g>
              );
            })}
            <line
              x1={MODEL_TRADEOFF_MARGIN.left}
              x2={MODEL_TRADEOFF_CHART_WIDTH - MODEL_TRADEOFF_MARGIN.right}
              y1={MODEL_TRADEOFF_MARGIN.top + plotHeight}
              y2={MODEL_TRADEOFF_MARGIN.top + plotHeight}
              stroke="#A3A3A3"
            />
            <line
              x1={MODEL_TRADEOFF_MARGIN.left}
              x2={MODEL_TRADEOFF_MARGIN.left}
              y1={MODEL_TRADEOFF_MARGIN.top}
              y2={MODEL_TRADEOFF_MARGIN.top + plotHeight}
              stroke="#A3A3A3"
            />
            <text
              x={MODEL_TRADEOFF_MARGIN.left + plotWidth / 2}
              y={MODEL_TRADEOFF_CHART_HEIGHT - 5}
              textAnchor="middle"
              className="fill-neutral-600"
              fontSize="11"
            >
              Estimated cost per task · USD · log scale · lower is better
            </text>
            <text
              transform={`translate(17 ${MODEL_TRADEOFF_MARGIN.top + plotHeight / 2}) rotate(-90)`}
              textAnchor="middle"
              className="fill-neutral-600"
              fontSize="11"
            >
              Intelligence score · higher is better
            </text>
            {visiblePoints.map(({ model, score, cost, x, y, visibleX, visibleY, isTied }) => {
              const color =
                CREATOR_METADATA[model.creator]?.accentColor ?? getCreatorColor(model.creator);
              return (
                <g key={model.id}>
                  {isTied && (
                    <line
                      x1={x}
                      y1={y}
                      x2={visibleX}
                      y2={visibleY}
                      stroke={color}
                      strokeOpacity="0.7"
                      strokeWidth="1"
                      aria-hidden="true"
                    />
                  )}
                  <circle
                    cx={visibleX}
                    cy={visibleY}
                    r={activePointId === model.id ? 7 : 5.5}
                    fill={color}
                    fillOpacity="0.9"
                    stroke="white"
                    strokeWidth="1.5"
                    role="img"
                    tabIndex={0}
                    aria-label={`${model.name}, ${model.creatorDisplayName}, Intelligence Index ${score}, $${cost.toFixed(4)} per task${isTied ? ", shares chart coordinates with other models" : ""}`}
                    className="cursor-pointer transition-[r,opacity] hover:opacity-100 focus:outline-none focus-visible:stroke-neutral-900 focus-visible:stroke-[2.5]"
                    onFocus={() => setActivePointId(model.id)}
                    onBlur={() => setActivePointId(null)}
                    onMouseEnter={() => setActivePointId(model.id)}
                    onMouseLeave={() => setActivePointId(null)}
                  >
                    <title>{`${model.name} · ${model.creatorDisplayName} · Intelligence ${score} · ${formatCostTick(cost)} per task${isTied ? " · tied coordinate" : ""}`}</title>
                  </circle>
                </g>
              );
            })}
            {activePoint && (
              <g
                role="status"
                aria-live="polite"
                pointerEvents="none"
                transform={`translate(${Math.min(Math.max(xForCost(activePoint.cost) - 110, 8), MODEL_TRADEOFF_CHART_WIDTH - 228)} ${Math.max(yForScore(activePoint.score) - 50, 8)})`}
              >
                <rect width="220" height="42" rx="8" fill="white" stroke="#D4D4D4" />
                <text x="11" y="17" className="fill-neutral-900" fontSize="11" fontWeight="600">
                  {activePoint.model.name.length > 26
                    ? `${activePoint.model.name.slice(0, 24)}…`
                    : activePoint.model.name}
                </text>
                <text x="11" y="33" className="fill-neutral-600" fontSize="10">
                  Index {activePoint.score} · {formatCostTick(activePoint.cost)} per task
                </text>
              </g>
            )}
          </svg>
        </div>
        <details className="mt-5 rounded-xl border border-neutral-200 bg-white px-4 py-3">
          <summary className="cursor-pointer text-[12px] font-medium text-neutral-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900">
            Browse all {points.length} plotted models
          </summary>
          <div className="mt-3 overflow-x-auto no-scrollbar">
            <table className="w-full min-w-[480px] border-collapse text-left text-[12px] tabular-nums">
              <thead className="border-b border-neutral-200 text-neutral-500">
                <tr>
                  <th scope="col" className="py-2 pr-4">
                    Model
                  </th>
                  <th scope="col" className="py-2 pr-4">
                    Provider
                  </th>
                  <th scope="col" className="py-2 pr-4 text-right">
                    Intelligence Index
                  </th>
                  <th scope="col" className="py-2 text-right">
                    Cost per task
                  </th>
                </tr>
              </thead>
              <tbody>
                {points.map(({ model, score, cost }) => (
                  <tr key={model.id} className="border-b border-neutral-100 last:border-0">
                    <th scope="row" className="py-2 pr-4 font-medium text-neutral-900">
                      {model.name}
                    </th>
                    <td className="py-2 pr-4 text-neutral-600">{model.creatorDisplayName}</td>
                    <td className="py-2 pr-4 text-right font-mono text-neutral-900">{score}</td>
                    <td className="py-2 text-right font-mono text-neutral-900">
                      ${cost.toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    </section>
  );
}

export const ModelsOverviewView: React.FC = () => {
  const [activeModality, setActiveModality] = useState<OverviewTabId>(getInitialModality);
  const [creatorFilter, setCreatorFilter] = useState<string>("all");

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (activeModality === "language") {
        url.searchParams.delete("modality");
      } else {
        url.searchParams.set("modality", activeModality);
      }
      window.history.replaceState({}, "", url.toString());
    } catch {
      // Ignore URL state replacement errors in restricted environments
    }
  }, [activeModality]);

  const filterConfig = useCallback(
    (config: MetricCardConfig): MetricCardConfig => {
      if (creatorFilter === "all") return config;
      const sourceItems = config.allItems ?? config.items;
      const filtered = sourceItems.filter((item) => item.creator.toLowerCase() === creatorFilter);
      return {
        ...config,
        items: filtered.slice(0, config.items.length),
        allItems: filtered,
        modelOptions: config.modelOptions?.map((option) => ({
          ...option,
          badge: filtered.some((item) => item.name === option.name) ? "Data" : "No data",
        })),
      };
    },
    [creatorFilter]
  );

  const filteredIntelligence = useMemo(
    () => filterConfig(LANGUAGE_MODELS_DATA.intelligence),
    [filterConfig]
  );
  const filteredSpeed = useMemo(() => filterConfig(LANGUAGE_MODELS_DATA.speed), [filterConfig]);
  const filteredCost = useMemo(() => filterConfig(LANGUAGE_MODELS_DATA.cost), [filterConfig]);

  // Image Models
  const filteredTextToImage = useMemo(
    () => filterConfig(IMAGE_MODELS_DATA.textToImage),
    [filterConfig]
  );
  const filteredTextToImageCost = useMemo(
    () => filterConfig(IMAGE_MODELS_DATA.textToImageCost),
    [filterConfig]
  );
  const filteredImageEditing = useMemo(
    () => filterConfig(IMAGE_MODELS_DATA.imageEditing),
    [filterConfig]
  );

  // Video Models
  const filteredTextToVideo = useMemo(
    () => filterConfig(VIDEO_MODELS_DATA.textToVideo),
    [filterConfig]
  );
  const filteredImageToVideo = useMemo(
    () => filterConfig(VIDEO_MODELS_DATA.imageToVideo),
    [filterConfig]
  );
  const filteredVideoEditing = useMemo(
    () => filterConfig(VIDEO_MODELS_DATA.videoEditing),
    [filterConfig]
  );

  // Speech / Transcribe Models
  const filteredSpeechToText = useMemo(
    () => filterConfig(SPEECH_MODELS_DATA.speechToText),
    [filterConfig]
  );
  const filteredTextToSpeech = useMemo(
    () => filterConfig(SPEECH_MODELS_DATA.textToSpeech),
    [filterConfig]
  );
  const filteredSpeechToSpeech = useMemo(
    () => filterConfig(SPEECH_MODELS_DATA.speechToSpeech),
    [filterConfig]
  );

  return (
    <div className="mx-auto flex w-full max-w-[1560px] flex-col items-center gap-8 px-2 pb-16 animate-in fade-in duration-150 sm:gap-10 sm:px-6">
      {/* Top Segmented Modality Selector (Language, Image, Video, Transcribe & Speech) */}
      <div className="flex w-full justify-center">
        <div className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-neutral-100 p-1 no-scrollbar select-none">
          {OVERVIEW_MODALITY_TABS.map((tab) => {
            const isActive = activeModality === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveModality(tab.id)}
                aria-pressed={isActive}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-[11px] font-medium transition-colors duration-150 cursor-pointer border-0 select-none ${
                  isActive
                    ? "bg-neutral-900 text-white shadow-xs"
                    : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-200/60"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Creator Filter Strip */}
      <div className="flex w-full flex-wrap items-center justify-between gap-3 pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="shrink-0 text-[11px] font-medium text-neutral-500">
            Filter by creator
          </span>
          <div className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-neutral-100 p-1 no-scrollbar select-none">
            {CREATOR_FILTER_OPTIONS.map((opt) => {
              const isActive = creatorFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCreatorFilter(opt.id)}
                  aria-pressed={isActive}
                  className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-medium transition-colors duration-150 cursor-pointer border-0 ${
                    isActive
                      ? "bg-neutral-900 text-white"
                      : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-200/60"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
        {creatorFilter !== "all" && (
          <button
            type="button"
            onClick={() => setCreatorFilter("all")}
            className="px-2.5 py-1 rounded-full text-[11px] font-medium text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer border-0"
          >
            Reset filter
          </button>
        )}
      </div>

      <div className="flex w-full flex-col gap-8 sm:gap-10">
        {activeModality === "language" && (
          <>
            {/* Intelligence */}
            <div className="mx-auto w-full max-w-5xl">
              <BenchmarkBarCard config={filteredIntelligence} />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            <ModelTradeoffChart creatorFilter={creatorFilter} />

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* Speed */}
            <div className="mx-auto w-full max-w-5xl">
              <BenchmarkBarCard config={filteredSpeed} />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* Cost per task */}
            <div className="mx-auto w-full max-w-5xl">
              <BenchmarkBarCard config={filteredCost} />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* 4. Sara Analysis Intelligence Index */}
            <div className="w-full max-w-[1560px] mx-auto flex justify-center">
              <IntelligenceIndexFullChart />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* 5. Task Metrics for the Intelligence Index: Down after intelligence */}
            <div className="w-full max-w-[1560px] mx-auto flex justify-center">
              <IntelligenceTaskMetricsFullChart />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* 6. Frontier Language Model Intelligence, Over Time */}
            <div className="w-full max-w-[1560px] mx-auto flex justify-center">
              <FrontierIntelligenceOverTimeChart />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* 7. Sara Analysis Coding Agent Indexes */}
            <div className="w-full max-w-[1560px] mx-auto flex justify-center">
              <CodingAgentIndexesFullChart />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* 8. Capability Indexes (Finance & Accounting, Strategy & Ops, Legal, Healthcare & Medical, Engineering, Economics) */}
            <div className="w-full">
              <CapabilityIndexesSection />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* 9. Token Use */}
            <div className="w-full">
              <TokenUseFullSection />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* 10. Cost */}
            <div className="w-full">
              <CostFullSection />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* 11. Context Window */}
            <div className="w-full">
              <ContextWindowFullSection />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* 12. End-to-End Response Time */}
            <div className="w-full">
              <ResponseTimeFullSection />
            </div>
          </>
        )}

        {activeModality === "image" && (
          <>
            {/* Text to image */}
            <div className="mx-auto w-full max-w-5xl">
              <BenchmarkBarCard config={filteredTextToImage} />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* Text to image cost */}
            <div className="mx-auto w-full max-w-5xl">
              <BenchmarkBarCard config={filteredTextToImageCost} />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* Image editing */}
            <div className="mx-auto w-full max-w-5xl">
              <BenchmarkBarCard config={filteredImageEditing} />
            </div>
          </>
        )}

        {activeModality === "video" && (
          <>
            {/* Text to video */}
            <div className="mx-auto w-full max-w-5xl">
              <BenchmarkBarCard config={filteredTextToVideo} />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* Image to video */}
            <div className="mx-auto w-full max-w-5xl">
              <BenchmarkBarCard config={filteredImageToVideo} />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* Video editing */}
            <div className="mx-auto w-full max-w-5xl">
              <BenchmarkBarCard config={filteredVideoEditing} />
            </div>
          </>
        )}

        {activeModality === "transcribe" && (
          <>
            {/* Speech to text */}
            <div className="mx-auto w-full max-w-5xl">
              <BenchmarkBarCard config={filteredSpeechToText} />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* Text to speech */}
            <div className="mx-auto w-full max-w-5xl">
              <BenchmarkBarCard config={filteredTextToSpeech} />
            </div>

            <div aria-hidden="true" className="w-full border-t border-neutral-200/70" />

            {/* Speech to speech */}
            <div className="mx-auto w-full max-w-5xl">
              <BenchmarkBarCard config={filteredSpeechToSpeech} />
            </div>
          </>
        )}
      </div>

      <ModelsOverviewFaq />
    </div>
  );
};

export { FrontierIntelligenceOverTimeChart } from "./FrontierIntelligenceOverTimeChart";
export { CodingAgentIndexesFullChart } from "./CodingAgentIndexesFullChart";
