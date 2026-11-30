import React, { useEffect, useState } from "react";
import { X, Sparkles, Zap, Coins, Server, Layers, ArrowUpRight, BarChart3 } from "lucide-react";
import type { AIModelBenchmark } from "../types";
import { getProvidersForModel } from "../data/benchmarkProviders";
import { CreatorLogo } from "../ui/CreatorLogo";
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
      label: "Terminal-Bench 4.1 (updated verifiers)",
      value: model.quality.terminalBench41 ?? null,
      max: 100,
      unit: "%",
    },
    {
      label: "FrontierCode-AA 2.0 (Repository Engineering)",
      value: model.quality.frontierCode20,
      max: 100,
      decimalPlaces: 1,
      unit: "%",
    },
    {
      label: "AA-Briefcase v1.1 (Agentic Knowledge Work)",
      value: model.quality.briefcaseV11,
      max: 2000,
      unit: "Elo",
    },
    {
      label: "GDPval-AA v2.1 (Real-world Work Tasks)",
      value: model.quality.gdpvalAa,
      max: 2000,
      unit: "Elo",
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
      label: "Harvey LAB-AA v1.1 (Hallucination-Gated Legal Work)",
      value: model.quality.harveyLabAa,
      max: 100,
      unit: "%",
    },
    {
      label: "GDP.pdf (Professional Document Reasoning, All-pass)",
      value: model.quality.gdpPdfAllPass,
      max: 100,
      unit: "%",
      decimalPlaces: 1,
    },
    {
      label: "HLE-Diamond (Refined Expert Reasoning & Knowledge)",
      value: model.quality.hleDiamond,
      max: 100,
      unit: "%",
      decimalPlaces: 1,
    },
    {
      label: "Terminal-Bench-Science 0.1 (Scientific Research Workflows)",
      value: model.quality.terminalBenchScience01,
      max: 100,
      unit: "%",
      decimalPlaces: 1,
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
    { id: "benchmarks", label: "Benchmarks", icon: BarChart3 },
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
          <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-neutral-100 border border-neutral-200 flex items-center justify-center shrink-0 text-neutral-800">
              <CreatorLogo creator={model.creator} size={30} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="break-words font-serif text-xl font-normal leading-tight tracking-tight text-neutral-950 sm:text-2xl">
                  {model.name}
                </h2>
                <span className="text-xs font-medium text-neutral-500">
                  {model.weightsType === "open-weights"
                    ? "Open weights"
                    : model.weightsType === "commercial-restricted"
                      ? "Restricted license"
                      : "Proprietary"}
                </span>
                <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap text-xs text-neutral-500">
                  <span>Index</span>
                  <span className="font-semibold text-neutral-800 tabular-nums">
                    {model.quality.intelligenceIndex ?? "—"}
                    <span className="ml-0.5 font-normal text-neutral-500">/100</span>
                  </span>
                </span>
              </div>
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
          className="flex min-h-[52px] shrink-0 items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-neutral-200 bg-neutral-50/70 px-4 sm:px-6"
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
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/25 sm:flex-1 sm:justify-center ${
                  isActive
                    ? "border-neutral-700 bg-neutral-700 text-white"
                    : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400 hover:text-neutral-900"
                }`}
              >
                <Icon size={14} />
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
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="p-4 rounded-2xl bg-neutral-50/80 border border-neutral-200/80">
                  <span className="text-[10px] uppercase font-semibold text-neutral-400">
                    Output Speed
                  </span>
                  <div className="text-xl font-bold text-neutral-900 mt-1 tabular-nums">
                    {model.performance.outputSpeedTokensPerSec?.median ?? "—"}
                    {model.performance.outputSpeedTokensPerSec && (
                      <span className="text-xs text-neutral-400 font-normal"> tok/s</span>
                    )}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-neutral-50/80 border border-neutral-200/80">
                  <span className="text-[10px] uppercase font-semibold text-neutral-400">
                    {model.performance.timeToFirstAnswerTokenSeconds != null
                      ? "Time to First Answer Token"
                      : "Latency (TTFT)"}
                  </span>
                  <div className="text-xl font-bold text-neutral-900 mt-1 tabular-nums">
                    {model.performance.timeToFirstAnswerTokenSeconds ??
                      model.performance.ttftSeconds?.median ??
                      "—"}
                    {(model.performance.timeToFirstAnswerTokenSeconds != null ||
                      model.performance.ttftSeconds?.median != null) && (
                      <span className="text-xs text-neutral-400 font-normal"> s</span>
                    )}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-neutral-50/80 border border-neutral-200/80">
                  <span className="text-[10px] uppercase font-semibold text-neutral-400">
                    Time per Task
                  </span>
                  <div className="text-xl font-bold text-neutral-900 mt-1 tabular-nums">
                    {model.performance.timePerTaskMinutes == null
                      ? "—"
                      : `${model.performance.timePerTaskMinutes.toFixed(1)} min`}
                  </div>
                  <span className="text-[10px] text-neutral-500">Intelligence Index tasks</span>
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
              <div className="pt-3">
                <h3 className="mb-4 text-center font-serif text-lg font-normal tracking-tight text-neutral-950">
                  Technical Specifications
                </h3>
                <dl className="grid grid-cols-1 gap-2.5">
                  <div className="flex min-h-14 items-center justify-between gap-3 rounded-xl bg-neutral-50/50 px-4 py-3">
                    <dt className="text-xs font-medium text-neutral-500">Context Window</dt>
                    <dd className="text-right font-semibold text-neutral-900 tabular-nums">
                      {model.contextWindowTokens.toLocaleString()} tokens
                    </dd>
                  </div>
                  <div className="flex min-h-14 items-center justify-between gap-3 rounded-xl bg-neutral-50/50 px-4 py-3">
                    <dt className="text-xs font-medium text-neutral-500">Max Output Length</dt>
                    <dd className="text-right font-semibold text-neutral-900 tabular-nums">
                      {model.maxOutputTokens == null
                        ? "—"
                        : `${model.maxOutputTokens.toLocaleString()} tokens`}
                    </dd>
                  </div>
                  {model.totalParametersB && (
                    <div className="flex min-h-14 items-center justify-between gap-3 rounded-xl bg-neutral-50/50 px-4 py-3">
                      <dt className="text-xs font-medium text-neutral-500">Total Parameters</dt>
                      <dd className="text-right font-semibold text-neutral-900 tabular-nums">
                        {model.totalParametersB}B parameters
                      </dd>
                    </div>
                  )}
                  {model.activeParametersB && (
                    <div className="flex min-h-14 items-center justify-between gap-3 rounded-xl bg-neutral-50/50 px-4 py-3">
                      <dt className="max-w-[52%] text-xs font-medium text-neutral-500">
                        Active Parameters (Inference)
                      </dt>
                      <dd className="text-right font-semibold text-neutral-900 tabular-nums">
                        {model.activeParametersB}B active parameters
                      </dd>
                    </div>
                  )}
                  <div className="flex min-h-14 items-center justify-between gap-3 rounded-xl bg-neutral-50/50 px-4 py-3">
                    <dt className="text-xs font-medium text-neutral-500">Supported Modalities</dt>
                    <dd className="text-right font-medium capitalize text-neutral-900">
                      {model.modalities.join(", ")}
                    </dd>
                  </div>
                  <div className="flex min-h-14 items-center justify-between gap-3 rounded-xl bg-neutral-50/50 px-4 py-3">
                    <dt className="text-xs font-medium text-neutral-500">Release Date</dt>
                    <dd className="text-right font-medium text-neutral-900">{model.releaseDate}</dd>
                  </div>
                </dl>
              </div>
            </div>
          )}

          {activeTab === "benchmarks" && (
            <div className="space-y-4">
              <BenchmarkScoreChart
                items={benchmarkItems}
                intelligenceIndex={model.quality.intelligenceIndex}
              />
            </div>
          )}

          {activeTab === "performance" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div className="rounded-2xl bg-neutral-50/80 p-4">
                  <div className="mb-1 text-[11px] font-semibold uppercase text-neutral-500">
                    Time per Task
                  </div>
                  <div className="text-2xl font-bold text-neutral-900 tabular-nums">
                    {model.performance.timePerTaskMinutes == null
                      ? "—"
                      : model.performance.timePerTaskMinutes.toFixed(1)}
                    {model.performance.timePerTaskMinutes != null && (
                      <span className="text-xs text-neutral-400 font-normal"> min</span>
                    )}
                  </div>
                  <div className="text-[11px] text-neutral-500 mt-1">
                    Sara Analysis Intelligence Index
                  </div>
                </div>

                <div className="rounded-2xl bg-neutral-50/80 p-4">
                  <div className="mb-1 text-[11px] font-semibold uppercase text-neutral-500">
                    Median Speed
                  </div>
                  <div className="text-2xl font-bold text-neutral-900 tabular-nums">
                    {model.performance.outputSpeedTokensPerSec?.median ?? "—"}
                    {model.performance.outputSpeedTokensPerSec && (
                      <span className="text-xs text-neutral-400 font-normal"> tok/s</span>
                    )}
                  </div>
                  {model.performance.outputSpeedTokensPerSec?.p90 && (
                    <div className="text-[11px] text-neutral-500 mt-1">
                      p90: {model.performance.outputSpeedTokensPerSec?.p90} tok/s
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-neutral-50/80 p-4">
                  <div className="mb-1 text-[11px] font-semibold uppercase text-neutral-500">
                    Latency (TTFT)
                  </div>
                  <div className="text-2xl font-bold text-neutral-900 tabular-nums">
                    {model.performance.ttftSeconds?.median ?? "—"}
                    {model.performance.ttftSeconds?.median != null && (
                      <span className="text-xs text-neutral-400 font-normal"> s</span>
                    )}
                  </div>
                  {model.performance.ttftSeconds?.p90 && (
                    <div className="text-[11px] text-neutral-500 mt-1">
                      p90: {model.performance.ttftSeconds.p90} s
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-neutral-50/80 p-4">
                  <div className="mb-1 text-[11px] font-semibold uppercase text-neutral-500">
                    Time to First Answer Token
                  </div>
                  <div className="text-2xl font-bold text-neutral-900 tabular-nums">
                    {model.performance.timeToFirstAnswerTokenSeconds == null
                      ? "—"
                      : model.performance.timeToFirstAnswerTokenSeconds.toFixed(2)}
                    {model.performance.timeToFirstAnswerTokenSeconds != null && (
                      <span className="text-xs text-neutral-400 font-normal"> s</span>
                    )}
                  </div>
                  <div className="text-[11px] text-neutral-500 mt-1">Includes reasoning time</div>
                </div>

                <div className="rounded-2xl bg-neutral-50/80 p-4">
                  <div className="mb-1 text-[11px] font-semibold uppercase text-neutral-500">
                    500-Token Time
                  </div>
                  <div className="text-2xl font-bold text-neutral-900 tabular-nums">
                    {model.performance.endToEnd500TokensSec != null &&
                    model.performance.endToEnd500TokensSec > 0
                      ? model.performance.endToEnd500TokensSec
                      : "—"}
                    <span className="text-xs text-neutral-400 font-normal"> s</span>
                  </div>
                  <div className="text-[11px] text-neutral-500 mt-1">End-to-end response</div>
                </div>
              </div>

              {model.isReasoningModel && model.performance.reasoningDurationMedianSec && (
                <div className="rounded-xl bg-neutral-50/80 px-4 py-3">
                  <div className="mb-1 font-semibold text-neutral-900">Thinking Duration</div>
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
                <div className="rounded-2xl bg-neutral-50/80 p-3.5">
                  <span className="text-[10px] uppercase font-semibold text-neutral-400">
                    Input (Standard)
                  </span>
                  <div className="text-lg font-bold text-neutral-900 mt-0.5 tabular-nums">
                    ${model.pricing.inputPricePer1M.toFixed(2)}
                  </div>
                  <span className="text-[10px] text-neutral-500">per 1M tokens</span>
                </div>

                <div className="rounded-2xl bg-neutral-50/80 p-3.5">
                  <span className="text-[10px] uppercase font-semibold text-neutral-400">
                    Output (Generation)
                  </span>
                  <div className="text-lg font-bold text-neutral-900 mt-0.5 tabular-nums">
                    ${model.pricing.outputPricePer1M.toFixed(2)}
                  </div>
                  <span className="text-[10px] text-neutral-500">per 1M tokens</span>
                </div>

                <div className="rounded-2xl bg-neutral-50/80 p-3.5">
                  <span className="text-[10px] uppercase font-semibold text-neutral-400">
                    Cache Hit Read
                  </span>
                  <div className="text-lg font-bold text-neutral-900 mt-0.5 tabular-nums">
                    ${model.pricing.cacheHitPricePer1M.toFixed(2)}
                  </div>
                  <span className="text-[10px] text-neutral-500">per 1M tokens</span>
                </div>

                <div className="rounded-2xl bg-neutral-50/80 p-3.5">
                  <span className="text-[10px] uppercase font-semibold text-neutral-400">
                    Blended 3:1 Price
                  </span>
                  <div className="text-lg font-bold text-neutral-900 mt-0.5 tabular-nums">
                    ${model.pricing.blendedPricePer1M.toFixed(2)}
                  </div>
                  <span className="text-[10px] text-neutral-500">per 1M tokens</span>
                </div>
              </div>

              <div className="rounded-xl bg-neutral-50/80 p-4">
                <h4 className="font-semibold text-neutral-900 mb-1">Cost per Intelligence Task</h4>
                <p className="text-neutral-500 text-xs mb-3">
                  Weighted average cost to complete a full Intelligence Index task suite.
                </p>
                <div className="text-2xl font-bold text-neutral-900 tabular-nums">
                  {model.pricing.costPerTaskUsd == null
                    ? "Unavailable"
                    : `$${model.pricing.costPerTaskUsd.toFixed(4)} USD`}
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
                    className="flex flex-col justify-between gap-3 rounded-xl bg-neutral-50/70 p-4 transition-colors hover:bg-neutral-100/70 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-neutral-900 text-sm">
                          {match.provider.name}
                        </span>
                        <span className="rounded-full bg-neutral-200/70 px-2.5 py-1 text-[10px] font-medium text-neutral-700">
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
        <div className="flex shrink-0 justify-center bg-white px-4 py-4">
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
