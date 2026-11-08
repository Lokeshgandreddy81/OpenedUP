import React, { useEffect, useState, useRef } from "react";
import { ArrowLeft, BarChart3, Layers, Code2, GitCompare } from "lucide-react";
import type { AIModelBenchmark, BenchmarkCategory } from "./types";
import { BENCHMARK_MODELS, getModelById } from "./data/benchmarkModels";
import { ModelComparator } from "./comparator/ModelComparator";
import { ModelDetailModal } from "./modal/ModelDetailModal";
import { CodingAgentsView } from "./coding/CodingAgentsView";
import { resolveCodingAgentToModelId } from "./data/codingAgentBenchmarks";
import { LLMLeaderboardView } from "./leaderboard/LLMLeaderboardView";
import { ModelsOverviewView } from "./overview/ModelsOverviewView";
import { BenchmarkCatalogView } from "./catalog/BenchmarkCatalogView";
import { BenchmarksIntroModal } from "./BenchmarksIntroModal";
import { useFeatureIntroModal } from "../../../app/hooks/useFeatureIntroModal";

export interface BenchmarksViewProps {
  isOpen: boolean;
  onClose?: () => void;
  isEmbedded?: boolean;
  hideBackButton?: boolean;
}

const VALID_BENCHMARK_TABS: BenchmarkCategory[] = [
  "overview",
  "benchmarks",
  "coding-agents",
  "leaderboard",
  "compare",
];

function getInitialBenchmarkTab(): BenchmarkCategory {
  try {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab") as BenchmarkCategory;
    if (tabParam && VALID_BENCHMARK_TABS.includes(tabParam)) {
      return tabParam;
    }
  } catch {
    // fallback
  }
  return "overview";
}

function getInitialCompareModels(): string[] {
  try {
    const params = new URLSearchParams(window.location.search);
    const modelsParam = params.get("models");
    if (modelsParam) {
      const ids = modelsParam
        .split(",")
        .map((id) => id.trim())
        .filter((id) => BENCHMARK_MODELS.some((m) => m.id === id));
      if (ids.length >= 2) return ids.slice(0, 5);
    }
  } catch {
    // fallback
  }
  return ["claude-opus-5-5-max-with-fallback", "gpt-6-astra-max", "deepseek-v4-1-flash-max"];
}

export const BenchmarksView: React.FC<BenchmarksViewProps> = ({
  isOpen,
  onClose,
  isEmbedded = false,
  hideBackButton = false,
}) => {
  const [activeTab, setActiveTab] = useState<BenchmarkCategory>(getInitialBenchmarkTab);
  const [selectedModel, setSelectedModel] = useState<AIModelBenchmark | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { isOpen: isIntroOpen, closeIntro: handleCloseIntro } = useFeatureIntroModal("benchmarks");

  const [compareModelIds, setCompareModelIds] = useState<string[]>(getInitialCompareModels);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const handleCompareChange = (newIds: string[]) => {
    setCompareModelIds((prev) => {
      if (prev.length === newIds.length && prev.every((id, i) => id === newIds[i])) {
        return prev;
      }
      return newIds;
    });
  };

  // Sync tab and compare models with URL query parameter
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (activeTab === "overview") {
        url.searchParams.delete("tab");
        url.searchParams.delete("models");
      } else {
        url.searchParams.set("tab", activeTab);
        if (activeTab === "compare" && compareModelIds.length > 0) {
          url.searchParams.set("models", compareModelIds.join(","));
        } else {
          url.searchParams.delete("models");
        }
      }
      window.history.replaceState({}, "", url.toString());
    } catch {
      // ignore in environments without browser history
    }
  }, [activeTab, compareModelIds]);

  // Handle browser back/forward buttons
  useEffect(() => {
    const handlePopState = () => {
      setActiveTab(getInitialBenchmarkTab());
      setCompareModelIds(getInitialCompareModels());
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Global Keyboard Navigation (Esc to close, / to search)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.querySelector('[data-benchmark-modal="open"]')) return;
        if (isIntroOpen) {
          handleCloseIntro();
        } else if (isModalOpen) {
          setIsModalOpen(false);
        } else if (!isEmbedded && onClose) {
          onClose();
        }
      } else if (e.key === "/" && !isModalOpen && !isIntroOpen) {
        const target = e.target as HTMLElement;
        if (target.tagName !== "INPUT" && target.tagName !== "TEXTAREA") {
          e.preventDefault();
          searchInputRef.current?.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isModalOpen, isEmbedded, onClose, isIntroOpen, handleCloseIntro]);

  // Model selection handler
  const handleSelectModel = (model: AIModelBenchmark) => {
    setSelectedModel(model);
    setIsModalOpen(true);
  };

  // Start a two-model comparison with a stable baseline and the chosen target.
  const handleCompareSingle = (model: AIModelBenchmark) => {
    setCompareModelIds((prev) => {
      const baseline = [
        prev.find((id) => id !== model.id),
        "claude-opus-5-5-max-with-fallback",
        "gpt-6-astra-max",
        "deepseek-v4-1-flash-max",
      ].find((id): id is string => Boolean(id && id !== model.id));
      return [baseline ?? model.id, model.id];
    });
    setActiveTab("compare");
  };

  if (!isOpen) return null;

  const categories: {
    id: BenchmarkCategory;
    label: string;
    icon: React.FC<{ size?: number; className?: string }>;
    badge?: string;
  }[] = [
    { id: "overview", label: "Models", icon: BarChart3 },
    { id: "benchmarks", label: "Benchmarks", icon: BarChart3 },
    { id: "coding-agents", label: "Coding Agents", icon: Code2, badge: "Index v1.5" },
    {
      id: "leaderboard",
      label: "LLM Leaderboard",
      icon: Layers,
      badge: `${BENCHMARK_MODELS.length}`,
    },
    { id: "compare", label: "Compare", icon: GitCompare },
  ];

  const isLeaderboardSection = ["leaderboard", "compare"].includes(activeTab);

  return (
    <div
      {...(!isEmbedded ? { role: "dialog", "aria-modal": true } : {})}
      aria-label="Sara Analysis Benchmarks"
      className={
        isEmbedded
          ? "flex-1 w-full h-full min-w-0 bg-white flex flex-col font-sans select-none overflow-hidden text-neutral-900"
          : "fixed inset-0 z-50 bg-white flex flex-col font-sans select-none overflow-hidden text-neutral-900 animate-in fade-in duration-150"
      }
    >
      {/* ========================================================
          TOP NAVIGATION HEADER (Sara Analysis Official Bar)
          ======================================================== */}
      <header className="w-full h-14 bg-white border-b border-transparent px-4 md:px-6 relative flex items-center justify-between shrink-0 z-20">
        {/* Left: Back to document (hidden when embedded or hideBackButton) */}
        {!isEmbedded && !hideBackButton && onClose ? (
          <div className="flex items-center z-10">
            <button
              type="button"
              onClick={onClose}
              title="Back to Document (Esc)"
              aria-label="Back to document"
              className="text-neutral-500 hover:text-neutral-900 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft size={18} strokeWidth={1.75} />
            </button>
          </div>
        ) : (
          <div className="w-6 shrink-0" />
        )}

        {/* Center: Main Navigation Tabs (Desktop) */}
        <nav
          aria-label="Benchmark Views"
          className="hidden lg:flex items-center gap-0.5 text-[12.5px] font-medium text-neutral-700 absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2"
        >
          {/* Models */}
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
              activeTab === "overview"
                ? "font-semibold text-neutral-900 bg-neutral-100"
                : "hover:text-neutral-900 hover:bg-neutral-50"
            }`}
          >
            Models
          </button>

          {/* Benchmarks */}
          <button
            type="button"
            onClick={() => setActiveTab("benchmarks")}
            className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
              activeTab === "benchmarks"
                ? "font-semibold text-neutral-900 bg-neutral-100"
                : "hover:text-neutral-900 hover:bg-neutral-50"
            }`}
          >
            Benchmarks
          </button>

          {/* Coding Agents */}
          <button
            type="button"
            onClick={() => setActiveTab("coding-agents")}
            className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
              activeTab === "coding-agents"
                ? "font-semibold text-neutral-900 bg-neutral-100"
                : "hover:text-neutral-900 hover:bg-neutral-50"
            }`}
          >
            Coding Agents
          </button>

          {/* Leaderboard */}
          <button
            type="button"
            onClick={() => setActiveTab("leaderboard")}
            className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
              activeTab === "leaderboard"
                ? "font-semibold text-neutral-900 bg-neutral-100"
                : "hover:text-neutral-900 hover:bg-neutral-50"
            }`}
          >
            Leaderboard
          </button>

          {/* Compare */}
          <button
            type="button"
            onClick={() => setActiveTab("compare")}
            className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
              activeTab === "compare"
                ? "font-semibold text-neutral-900 bg-neutral-100"
                : "hover:text-neutral-900 hover:bg-neutral-50"
            }`}
          >
            Compare
          </button>
        </nav>
      </header>

      {/* Mobile Responsive Pill Bar */}
      <div className="flex h-12 md:hidden items-center px-3 bg-white border-b border-neutral-100 gap-2 overflow-x-auto no-scrollbar shrink-0">
        {categories.map((cat) => {
          const Icon = cat.icon;
          const isActive = activeTab === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveTab(cat.id)}
              className={`px-3.5 py-1.5 min-h-[36px] rounded-full text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-all shrink-0 cursor-pointer ${
                isActive
                  ? "bg-black text-white font-semibold shadow-2xs"
                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200/80"
              }`}
            >
              <Icon size={12} />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Stage: Secondary Benchmarks Sidebar (Codex-style 240px) + Main Viewport */}
      <div className="flex-1 min-h-0 flex flex-row overflow-hidden">
        {/* Dedicated Secondary Sidebar for Benchmarks on Desktop */}
        <aside
          aria-label="Benchmarks navigation"
          className="hidden md:flex flex-col w-60 shrink-0 border-r border-neutral-200/80 bg-neutral-50/50 h-full select-none"
        >
          {/* Header row: "Benchmarks" title + Model count */}
          <div className="h-13 px-4 flex items-center justify-between border-b border-neutral-200/60 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <BarChart3 size={16} strokeWidth={1.75} className="text-neutral-700 shrink-0" />
              <h2 className="text-[13px] font-semibold text-neutral-900 tracking-tight truncate">
                Benchmarks
              </h2>
            </div>
            <span className="text-[11px] font-medium text-neutral-500 bg-neutral-200/60 px-2 py-0.5 rounded-full tabular-nums">
              {BENCHMARK_MODELS.length}
            </span>
          </div>

          {/* Navigation Items */}
          <nav className="p-2 flex flex-col gap-0.5 overflow-y-auto no-scrollbar flex-1">
            <div className="px-2.5 pt-2 pb-1 text-[10px] font-semibold tracking-wider text-neutral-400 uppercase">
              Views
            </div>
            {categories.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeTab === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveTab(cat.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] leading-5 transition-colors cursor-pointer border-0 text-left ${
                    isActive
                      ? "bg-white text-neutral-950 font-semibold shadow-xs ring-1 ring-neutral-200/70"
                      : "text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100/70 font-normal"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      size={15}
                      className={isActive ? "text-neutral-950" : "text-neutral-500"}
                    />
                    <span className="truncate">{cat.label}</span>
                  </div>
                  {cat.badge && (
                    <span
                      className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full tabular-nums ${
                        isActive
                          ? "bg-neutral-100 text-neutral-900 font-semibold"
                          : "bg-neutral-200/60 text-neutral-500"
                      }`}
                    >
                      {cat.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Footer note */}
          <div className="p-3 border-t border-neutral-200/60 shrink-0 text-[11px] text-neutral-400">
            <span>Verified AI Benchmarks</span>
          </div>
        </aside>

        {/* Main Viewport Content Area */}
        <main className="flex-1 min-w-0 h-full overflow-y-auto no-scrollbar relative p-3 sm:p-4 md:p-8 flex flex-col gap-6 sm:gap-10 bg-white">
        {/* VIEW: BENCHMARKS (evaluation catalog with score charts) */}
        {activeTab === "benchmarks" && <BenchmarkCatalogView onSelectModel={handleSelectModel} />}

        {/* VIEW: MODELS (Overview charts) */}
        {activeTab === "overview" && <ModelsOverviewView />}

        {/* VIEW: CODING AGENTS (Sara Analysis Coding Agent Index) */}
        {activeTab === "coding-agents" && (
          <CodingAgentsView
            onSelectModel={(modelId) => {
              const m = getModelById(modelId) || getModelById(resolveCodingAgentToModelId(modelId));
              if (m) handleSelectModel(m);
            }}
            onBackToOverview={() => setActiveTab("overview")}
          />
        )}

        {/* LEADERBOARD SECTIONS (LLM, Head-to-Head Compare) */}
        {isLeaderboardSection && (
          <div
            className={`flex flex-col gap-6 w-full ${
              activeTab === "leaderboard"
                ? ""
                : activeTab === "compare"
                  ? "w-full max-w-7xl mx-auto"
                  : "max-w-7xl mx-auto"
            }`}
          >
            {/* Active Leaderboard View Body */}
            {activeTab === "leaderboard" && (
              <LLMLeaderboardView
                models={BENCHMARK_MODELS}
                selectedModelId={selectedModel?.id}
                onSelectModel={(model) => {
                  setSelectedModel(model);
                  setActiveTab("overview");
                }}
                onNavigateToModels={(model) => {
                  setSelectedModel(model);
                  setActiveTab("overview");
                }}
                onCompareSingle={handleCompareSingle}
                searchInputRef={searchInputRef}
              />
            )}

            {activeTab === "compare" && (
              <ModelComparator
                models={BENCHMARK_MODELS}
                initialModelIds={compareModelIds}
                onCompareChange={handleCompareChange}
              />
            )}
          </div>
        )}
      </main>
      </div>

      {/* Model Detail Inspector Modal / Drawer */}
      <ModelDetailModal
        model={selectedModel}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCompare={handleCompareSingle}
      />

      {/* First-Time Welcome Intro Modal */}
      <BenchmarksIntroModal isOpen={isOpen && isIntroOpen} onClose={handleCloseIntro} />
    </div>
  );
};
