import React, { useEffect, useState } from "react";
import { X, Sparkles, Zap, Gauge, Coins, Server, Layers, Clock, ArrowUpRight } from "lucide-react";
import type { AIModelBenchmark } from "../types";
import { getProvidersForModel } from "../data/benchmarkProviders";
import { SaraLogoMark } from "../ui/SaraLogoMark";
import { BenchmarkScoreChart } from "./BenchmarkScoreChart";

export interface ModelDetailModalProps {
  model: AIModelBenchmark | null;
  isOpen: boolean;
  onClose: () => void;
  onCompare?: (model: AIModelBenchmark) => void;
  onNavigateToProviders?: (modelId: string) => void;
}

type ModalTab = "overview" | "benchmarks" | "performance" | "pricing" | "providers";

export const ModelDetailModal: React.FC<ModelDetailModalProps> = ({
  model,
  isOpen,
  onClose,
  onCompare,
  onNavigateToProviders,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>("overview");

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Reset tab when model changes
  useEffect(() => {
    setActiveTab("overview");
  }, [model?.id]);

  if (!isOpen || !model) return null;

  const providers = getProvidersForModel(model.id);
  const benchmarkItems = [
    {
      label: "SWE-bench Verified (Software Engineering)",
      value: model.quality.sweBenchVerified,
      max: 100,
      unit: "%",
    },
    {
      label: "GPQA Diamond (PhD-level Science & Math)",
      value: model.quality.gpqaDiamond,
      max: 100,
      unit: "%",
    },
    {
      label: "MMLU-Pro (Multi-discipline Reasoning)",
      value: model.quality.mmluPro,
      max: 100,
      unit: "%",
    },
    {
      label: "Terminal-Bench 4.0 (Terminal & Agentic Coding)",
      value: model.quality.terminalBench40,
      max: 100,
      unit: "%",
    },
    {
      label: "FrontierCode 1.1 (Repository Engineering)",
      value: model.quality.frontierCode11,
      max: 100,
      unit: "%",
    },
    {
      label: "AA-Briefcase v1.1 (Agentic Knowledge Work)",
      value: model.quality.briefcaseV11,
      max: 100,
      unit: "%",
    },
    {
      label: "GDPval-AA v2.1 (Real-world Work Tasks)",
      value: model.quality.gdpvalAa,
      max: 100,
      unit: "%",
    },
    {
      label: "AutomationBench-AA (SaaS Workflow Automation)",
      value: model.quality.automationBenchAa,
      max: 100,
      unit: "%",
    },
    {
      label: "AA-AnalystAgent (Quantitative & Document Analysis)",
      value: model.quality.analystAgentAa,
      max: 100,
      unit: "%",
    },
    {
      label: "ITBench-AA (Kubernetes Incident Root Cause)",
      value: model.quality.itBenchAa,
      max: 100,
      unit: "%",
    },
    {
      label: "Humanity's Last Exam (Complex Knowledge)",
      value: model.quality.humanitiesLastExam,
      max: 100,
      unit: "%",
    },
    { label: "MATH 500 (Competition Math)", value: model.quality.math500, max: 100, unit: "%" },
    {
      label: "Omniscience (Factuality & Accuracy)",
      value: model.quality.omniscienceAccuracy,
      max: 100,
      unit: "%",
    },
    {
      label: "Non-Hallucination Rate",
      value: model.quality.omniscienceNonHallucination,
      max: 100,
      unit: "%",
    },
    {
      label: "LMSYS Chatbot Arena Elo",
      value: model.quality.chatbotArenaElo,
      max: 1600,
      unit: "Elo",
    },
  ].filter(
    (item): item is typeof item & { value: number } =>
      typeof item.value === "number" && Number.isFinite(item.value) && item.value >= 0
  );

  const tabs: {
    id: ModalTab;
    label: string;
    icon: React.FC<{ size?: number; className?: string }>;
  }[] = [
    { id: "overview", label: "Overview", icon: Layers },
    { id: "benchmarks", label: "Benchmarks", icon: Sparkles },
    { id: "performance", label: "Speed & Latency", icon: Zap },
    { id: "pricing", label: "Pricing & Tokens", icon: Coins },
    { id: "providers", label: `Providers (${providers.length})`, icon: Server },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${model.name} details`}
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-neutral-950/55 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="flex h-[min(860px,calc(100dvh-1rem))] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-neutral-300 bg-white text-neutral-900 shadow-2xl sm:h-[min(860px,calc(100dvh-2rem))] md:h-[min(860px,calc(100dvh-3rem))]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-neutral-200 bg-white px-4 py-4 sm:px-6 sm:py-5">
          <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-neutral-100 border border-neutral-200 flex items-center justify-center shrink-0 text-neutral-800">
              <SaraLogoMark size={26} color="#171717" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="break-words font-serif text-xl font-normal leading-tight tracking-tight text-neutral-950 sm:text-2xl">
                {model.name}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-[11px] font-medium text-neutral-700">
                  {model.creatorDisplayName}
                </span>
                {model.weightsType === "open-weights" ? (
                  <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-[11px] font-medium text-neutral-700">
                    Open Weights
                  </span>
                ) : model.weightsType === "commercial-restricted" ? (
                  <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-[11px] font-medium text-neutral-700">
                    Restricted License
                  </span>
                ) : (
                  <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-[11px] font-medium text-neutral-700">
                    Proprietary
                  </span>
                )}
              </div>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-600 line-clamp-2">
                {model.summary}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onCompare && (
              <button
                type="button"
                onClick={() => {
                  onCompare(model);
                  onClose();
                }}
                className="h-10 rounded-full border border-neutral-900 bg-neutral-900 px-5 text-sm font-medium text-white transition-colors hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/25"
              >
                Compare
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40"
            >
              <X size={17} strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Tab Strip */}
        <div
          role="tablist"
          aria-label="Model detail tabs"
          className="flex min-h-[60px] shrink-0 items-center gap-2 overflow-x-auto border-b border-neutral-200 bg-neutral-50/70 px-4 sm:px-6"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-10 shrink-0 rounded-full border px-4 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/25 inline-flex items-center gap-2 whitespace-nowrap ${
                  isActive
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400 hover:text-neutral-900"
                }`}
              >
                <Icon size={16} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 text-sm tabular-nums sm:px-6 sm:py-6">
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* Top Quick Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-neutral-50/80 border border-neutral-200/80">
                  <span className="text-[10px] uppercase font-semibold text-neutral-400">
                    Intelligence Index
                  </span>
                  <div className="text-xl font-bold text-neutral-900 mt-1 tabular-nums">
                    {model.quality.intelligenceIndex ?? "—"}
                    <span className="text-xs text-neutral-400 font-normal"> / 100</span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-neutral-50/80 border border-neutral-200/80">
                  <span className="text-[10px] uppercase font-semibold text-neutral-400">
                    Output Speed
                  </span>
                  <div className="text-xl font-bold text-neutral-900 mt-1 tabular-nums">
                    {model.performance.outputSpeedTokensPerSec.median}
                    <span className="text-xs text-neutral-400 font-normal"> tok/s</span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-neutral-50/80 border border-neutral-200/80">
                  <span className="text-[10px] uppercase font-semibold text-neutral-400">
                    Latency (TTFT)
                  </span>
                  <div className="text-xl font-bold text-neutral-900 mt-1 tabular-nums">
                    {model.performance.ttftSeconds.median}
                    <span className="text-xs text-neutral-400 font-normal"> s</span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-neutral-50/80 border border-neutral-200/80">
                  <span className="text-[10px] uppercase font-semibold text-neutral-400">
                    Blended Cost
                  </span>
                  <div className="text-xl font-bold text-neutral-900 mt-1 tabular-nums">
                    ${model.pricing.blendedPricePer1M.toFixed(2)}
                    <span className="text-xs text-neutral-400 font-normal"> / 1M</span>
                  </div>
                  {model.pricing.sourceBlendedPricePer1M != null &&
                    model.pricing.sourceBlendedPriceBasis && (
                      <div className="text-[10px] text-neutral-500 mt-1">
                        Reference blend: ${model.pricing.sourceBlendedPricePer1M.toFixed(2)} / 1M ·{" "}
                        {model.pricing.sourceBlendedPriceBasis}
                      </div>
                    )}
                </div>
              </div>

              {/* Technical Specifications */}
              <div>
                <h3 className="font-serif text-lg font-normal text-neutral-950 tracking-tight mb-3">
                  Technical Specifications
                </h3>
                <div className="rounded-xl border border-neutral-200 divide-y divide-neutral-100">
                  <div className="px-4 py-2.5 flex justify-between">
                    <span className="text-neutral-500">Context Window</span>
                    <span className="font-semibold text-neutral-900 tabular-nums">
                      {model.contextWindowTokens.toLocaleString()} tokens
                    </span>
                  </div>
                  <div className="px-4 py-2.5 flex justify-between">
                    <span className="text-neutral-500">Max Output Length</span>
                    <span className="font-semibold text-neutral-900 tabular-nums">
                      {model.maxOutputTokens.toLocaleString()} tokens
                    </span>
                  </div>
                  {model.totalParametersB && (
                    <div className="px-4 py-2.5 flex justify-between">
                      <span className="text-neutral-500">Total Parameters</span>
                      <span className="font-semibold text-neutral-900 tabular-nums">
                        {model.totalParametersB}B parameters
                      </span>
                    </div>
                  )}
                  {model.activeParametersB && (
                    <div className="px-4 py-2.5 flex justify-between">
                      <span className="text-neutral-500">Active Parameters (Inference)</span>
                      <span className="font-semibold text-neutral-900 tabular-nums">
                        {model.activeParametersB}B active parameters
                      </span>
                    </div>
                  )}
                  <div className="px-4 py-2.5 flex justify-between">
                    <span className="text-neutral-500">Supported Modalities</span>
                    <span className="font-medium text-neutral-900 capitalize">
                      {model.modalities.join(", ")}
                    </span>
                  </div>
                  <div className="px-4 py-2.5 flex justify-between">
                    <span className="text-neutral-500">Release Date</span>
                    <span className="font-medium text-neutral-900">{model.releaseDate}</span>
                  </div>
                </div>
              </div>

              {/* Tags */}
              <div>
                <h3 className="font-serif text-lg font-normal text-neutral-950 tracking-tight mb-2">
                  Tags & Categories
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {model.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-700"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "benchmarks" && (
            <div className="space-y-4">
              <div className="p-3.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-700 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className="text-neutral-700" />
                  <span className="font-semibold text-neutral-900">
                    Sara Analysis Intelligence Index
                  </span>
                </div>
                <span className="text-base font-bold text-neutral-950 tabular-nums">
                  {model.quality.intelligenceIndex ?? "—"} / 100
                </span>
              </div>

              <BenchmarkScoreChart items={benchmarkItems} />
            </div>
          )}

          {activeTab === "performance" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
                  <div className="flex items-center gap-1.5 text-neutral-500 mb-1">
                    <Zap size={14} />
                    <span className="text-[11px] font-semibold uppercase">Median Speed</span>
                  </div>
                  <div className="text-2xl font-bold text-neutral-900 tabular-nums">
                    {model.performance.outputSpeedTokensPerSec.median}
                    <span className="text-xs text-neutral-400 font-normal"> tok/s</span>
                  </div>
                  {model.performance.outputSpeedTokensPerSec.p90 && (
                    <div className="text-[11px] text-neutral-500 mt-1">
                      p90: {model.performance.outputSpeedTokensPerSec.p90} tok/s
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
                  <div className="flex items-center gap-1.5 text-neutral-500 mb-1">
                    <Gauge size={14} />
                    <span className="text-[11px] font-semibold uppercase">Latency (TTFT)</span>
                  </div>
                  <div className="text-2xl font-bold text-neutral-900 tabular-nums">
                    {model.performance.ttftSeconds.median}
                    <span className="text-xs text-neutral-400 font-normal"> s</span>
                  </div>
                  {model.performance.ttftSeconds.p90 && (
                    <div className="text-[11px] text-neutral-500 mt-1">
                      p90: {model.performance.ttftSeconds.p90} s
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
                  <div className="flex items-center gap-1.5 text-neutral-500 mb-1">
                    <Clock size={14} />
                    <span className="text-[11px] font-semibold uppercase">500-Token Time</span>
                  </div>
                  <div className="text-2xl font-bold text-neutral-900 tabular-nums">
                    {model.performance.endToEnd500TokensSec > 0
                      ? model.performance.endToEnd500TokensSec
                      : "—"}
                    <span className="text-xs text-neutral-400 font-normal"> s</span>
                  </div>
                  <div className="text-[11px] text-neutral-500 mt-1">End-to-end response</div>
                </div>
              </div>

              {model.isReasoningModel && model.performance.reasoningDurationMedianSec && (
                <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50">
                  <div className="flex items-center gap-2 text-neutral-800 font-semibold mb-1">
                    <Sparkles size={15} />
                    <span>Thinking Duration</span>
                  </div>
                  <p className="text-neutral-600 text-xs">
                    This model spends an average of{" "}
                    <span className="font-semibold text-neutral-900">
                      {model.performance.reasoningDurationMedianSec}s
                    </span>{" "}
                    in extended reasoning deliberation before providing an answer.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === "pricing" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5">
                  <span className="text-[10px] uppercase font-semibold text-neutral-400">
                    Input (Standard)
                  </span>
                  <div className="text-lg font-bold text-neutral-900 mt-0.5 tabular-nums">
                    ${model.pricing.inputPricePer1M.toFixed(2)}
                  </div>
                  <span className="text-[10px] text-neutral-500">per 1M tokens</span>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5">
                  <span className="text-[10px] uppercase font-semibold text-neutral-400">
                    Output (Generation)
                  </span>
                  <div className="text-lg font-bold text-neutral-900 mt-0.5 tabular-nums">
                    ${model.pricing.outputPricePer1M.toFixed(2)}
                  </div>
                  <span className="text-[10px] text-neutral-500">per 1M tokens</span>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5">
                  <span className="text-[10px] uppercase font-semibold text-neutral-400">
                    Cache Hit Read
                  </span>
                  <div className="text-lg font-bold text-neutral-900 mt-0.5 tabular-nums">
                    ${model.pricing.cacheHitPricePer1M.toFixed(2)}
                  </div>
                  <span className="text-[10px] text-neutral-500">per 1M tokens</span>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5">
                  <span className="text-[10px] uppercase font-semibold text-neutral-400">
                    Blended 3:1 Price
                  </span>
                  <div className="text-lg font-bold text-neutral-900 mt-0.5 tabular-nums">
                    ${model.pricing.blendedPricePer1M.toFixed(2)}
                  </div>
                  <span className="text-[10px] text-neutral-500">per 1M tokens</span>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-neutral-200 bg-white">
                <h4 className="font-semibold text-neutral-900 mb-1">Cost per Intelligence Task</h4>
                <p className="text-neutral-500 text-xs mb-3">
                  Weighted average cost to complete a full Intelligence Index task suite.
                </p>
                <div className="text-2xl font-bold text-neutral-900 tabular-nums">
                  ${model.pricing.costPerTaskUsd.toFixed(4)} USD
                </div>
              </div>
            </div>
          )}

          {activeTab === "providers" && (
            <div className="space-y-3">
              {providers.length === 0 ? (
                <div className="p-8 text-center text-neutral-500">
                  No third-party inference providers registered for this model (first-party only).
                </div>
              ) : (
                providers.map((match) => (
                  <div
                    key={match.provider.id}
                    className="p-4 rounded-xl border border-neutral-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-neutral-300 transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-neutral-900 text-sm">
                          {match.provider.name}
                        </span>
                        <span className="px-2.5 py-1 rounded-full border border-neutral-200 bg-neutral-100 text-neutral-700 text-[10px] font-medium">
                          {match.provider.hardwareType}
                        </span>
                      </div>
                      <div className="text-xs text-neutral-500 mt-1 flex items-center gap-3">
                        <span>Uptime: {match.support.uptimePercent}%</span>
                        <span>•</span>
                        <span>Latency: {match.support.medianTtft}s</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-right">
                      <div>
                        <div className="text-sm font-bold text-neutral-900 tabular-nums">
                          {match.support.medianTps} tok/s
                        </div>
                        <div className="text-[11px] text-neutral-500">
                          ${match.support.blendedPricePer1M.toFixed(2)} / 1M
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}

              {providers.length > 0 && onNavigateToProviders && (
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateToProviders(model.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <span>Open in Provider Leaderboard</span>
                    <ArrowUpRight size={13} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-col items-start justify-between gap-3 border-t border-neutral-200 bg-neutral-50 px-4 py-4 text-xs text-neutral-600 sm:flex-row sm:items-center sm:px-6">
          <span className="leading-relaxed">
            Sara Intelligence Index is a composite. Reference performance and pricing:{" "}
            <a
              href="https://artificialanalysis.ai/models"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-neutral-700 underline decoration-neutral-300 underline-offset-2 hover:text-neutral-950"
            >
              Artificial Analysis
            </a>
            <span className="text-neutral-300"> · </span>
            Scores are identified by evaluation
          </span>
          <button
            type="button"
            onClick={onClose}
            className="h-10 shrink-0 rounded-full border border-neutral-900 bg-neutral-900 px-5 font-medium text-white transition-colors hover:bg-neutral-800"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
