import React, { useState, useMemo, useEffect, useRef } from "react";
import { Plus, X, Zap, Clock, Check, Trophy, ChevronDown, Search } from "lucide-react";
import { AIModelBenchmark } from "../types";
import { CreatorLogo } from "../ui/CreatorLogo";
import { getCreatorColor } from "../ui/creatorBranding";

export interface ModelComparatorProps {
  models: AIModelBenchmark[];
  initialModelIds?: string[];
  onCompareChange?: (modelIds: string[]) => void;
}

// Colors for up to 5 comparison slots
const SLOT_LABELS = ["A", "B", "C", "D", "E"] as const;
type SlotKey = (typeof SLOT_LABELS)[number];

/**
 * Format context window into human readable tokens (200K, 1M, etc.)
 */
function formatContextTokens(tokens: number): string {
  if (tokens >= 1_000_000) {
    const m = tokens / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M tokens`;
  }
  return `${Math.round(tokens / 1_000)}K tokens`;
}

export const ModelComparator: React.FC<ModelComparatorProps> = ({
  models,
  initialModelIds,
  onCompareChange,
}) => {
  // Determine smart initial selections
  const defaultModelA = useMemo(() => {
    if (initialModelIds?.[0]) {
      const found = models.find((m) => m.id === initialModelIds[0]);
      if (found) return found;
    }
    // Default to Claude Opus 5.5, Claude Sonnet 5.5, or highest intelligence model
    return (
      models.find((m) => m.id === "claude-opus-5-5-max-with-fallback") ||
      models.find((m) => m.id === "claude-sonnet-5-5-max-with-fallback") ||
      models[0]
    );
  }, [models, initialModelIds]);

  const defaultModelB = useMemo(() => {
    if (initialModelIds?.[1]) {
      const found = models.find((m) => m.id === initialModelIds[1]);
      if (found) return found;
    }
    // Default to GPT-6 Astra, GPT-6.1 Sol, or DeepSeek V4.1
    return (
      models.find((m) => m.id === "gpt-6-astra-max") ||
      models.find((m) => m.id === "gpt-6-1-sol-max") ||
      models.find((m) => m.id === "deepseek-v4-1-flash-max") ||
      models[1] ||
      models[0]
    );
  }, [models, initialModelIds]);

  // Array-based model state: [Model A, Model B, Model C, ...]
  const [selectedModels, setSelectedModels] = useState<AIModelBenchmark[]>(() => {
    const list: AIModelBenchmark[] = [];
    const seenIds = new Set<string>();

    if (initialModelIds && initialModelIds.length >= 2) {
      for (const id of initialModelIds.slice(0, 5)) {
        const found = models.find((m) => m.id === id);
        if (found && !seenIds.has(found.id)) {
          list.push(found);
          seenIds.add(found.id);
        }
      }
    }

    if (list.length < 2) {
      for (const fallback of [defaultModelA, defaultModelB, ...models]) {
        if (list.length >= 2) break;
        if (fallback && !seenIds.has(fallback.id)) {
          list.push(fallback);
          seenIds.add(fallback.id);
        }
      }
    }
    return list;
  });

  // Track previous notified IDs to avoid redundant callbacks to parent
  const prevNotifiedIdsRef = useRef<string>("");

  useEffect(() => {
    const currentKey = selectedModels.map((m) => m.id).join(",");
    if (currentKey !== prevNotifiedIdsRef.current) {
      prevNotifiedIdsRef.current = currentKey;
      onCompareChange?.(selectedModels.map((m) => m.id));
    }
  }, [selectedModels, onCompareChange]);

  // Synchronize when incoming initialModelIds changes externally
  const incomingIdsKey = initialModelIds?.slice(0, 5).join(",") ?? "";
  const prevIncomingIdsKeyRef = useRef<string>(incomingIdsKey);

  useEffect(() => {
    if (!initialModelIds || initialModelIds.length < 2) return;
    const currentKey = selectedModels.map((m) => m.id).join(",");
    if (incomingIdsKey === currentKey) {
      prevIncomingIdsKeyRef.current = incomingIdsKey;
      return;
    }
    if (incomingIdsKey === prevIncomingIdsKeyRef.current) {
      return;
    }
    prevIncomingIdsKeyRef.current = incomingIdsKey;

    const next: AIModelBenchmark[] = [];
    const seenIds = new Set<string>();
    for (const id of initialModelIds.slice(0, 5)) {
      const found = models.find((model) => model.id === id);
      if (found && !seenIds.has(found.id)) {
        next.push(found);
        seenIds.add(found.id);
      }
    }
    if (next.length >= 2) {
      setSelectedModels(next);
    }
  }, [incomingIdsKey, initialModelIds, models, selectedModels]);

  const [copied, setCopied] = useState(false);

  const handleCopyLink = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", "compare");
      url.searchParams.set("models", selectedModels.map((m) => m.id).join(","));
      navigator.clipboard.writeText(url.toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  };

  const MAX_MODELS = 5;
  const canAddModel = selectedModels.length < MAX_MODELS;

  // Remove any model as long as at least 2 models remain
  const removeModel = (idx: number) => {
    setSelectedModels((prev) => {
      if (prev.length <= 2) return prev;
      return prev.filter((_, i) => i !== idx);
    });
  };

  // Update model at index
  const updateModel = (idx: number, model: AIModelBenchmark) => {
    setSelectedModels((prev) => prev.map((m, i) => (i === idx ? model : m)));
  };

  const openReplacePicker = (targetIdx: number) => {
    setPickerTargetOriginalIdx(targetIdx);
    setPickerAddMode(false);
    setPickerSearchQuery("");
    setIsPickerOpen(true);
  };

  const openAddPicker = () => {
    setPickerTargetOriginalIdx(null);
    setPickerAddMode(true);
    setPickerSearchQuery("");
    setIsPickerOpen(true);
  };

  const closePicker = () => {
    setIsPickerOpen(false);
  };

  const handlePickerSelect = (m: AIModelBenchmark) => {
    if (pickerAddMode) {
      if (selectedModels.some((s) => s.id === m.id)) return;
      if (!canAddModel) return;
      setSelectedModels((prev) => [...prev, m]);
      setIsPickerOpen(false);
    } else if (pickerTargetOriginalIdx !== null) {
      updateModel(pickerTargetOriginalIdx, m);
      setIsPickerOpen(false);
    }
  };

  // Model Picker Modal states
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerTargetOriginalIdx, setPickerTargetOriginalIdx] = useState<number | null>(null);
  const [pickerAddMode, setPickerAddMode] = useState(false);
  const [pickerSearchQuery, setPickerSearchQuery] = useState("");
  const [pickerSort, setPickerSort] = useState<"index" | "price" | "speed">("index");
  const [isSortOpen, setIsSortOpen] = useState(false);

  useEffect(() => {
    if (!isPickerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setIsPickerOpen(false);
        setIsSortOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPickerOpen]);

  // Keep every selected model paired with its matrix slot for rendering and winner checks.
  const activeModels = useMemo(() => {
    return selectedModels.map((model, i) => ({
      slot: SLOT_LABELS[i] as SlotKey,
      model,
    }));
  }, [selectedModels]);

  // Filtered + sorted models for picker modal
  const filteredPickerModels = useMemo(() => {
    const q = pickerSearchQuery.trim().toLowerCase();
    const list = q
      ? models.filter(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.creatorDisplayName.toLowerCase().includes(q) ||
            m.id.toLowerCase().includes(q)
        )
      : [...models];
    if (pickerSort === "index")
      list.sort(
        (a, b) => (b.quality.intelligenceIndex ?? -1) - (a.quality.intelligenceIndex ?? -1)
      );
    else if (pickerSort === "price")
      list.sort((a, b) => a.pricing.blendedPricePer1M - b.pricing.blendedPricePer1M);
    else if (pickerSort === "speed")
      list.sort(
        (a, b) =>
          b.performance.outputSpeedTokensPerSec.median -
          a.performance.outputSpeedTokensPerSec.median
      );
    return list;
  }, [models, pickerSearchQuery, pickerSort]);

  // Winner comparison calculation helper
  const calculateWinner = (
    values: { slot: SlotKey; val: number | null }[],
    direction: "higher" | "lower"
  ) => {
    const sortedValues = values
      .filter((value): value is { slot: SlotKey; val: number } => value.val !== null)
      .sort((a, b) => (direction === "higher" ? b.val - a.val : a.val - b.val));

    const winner = sortedValues[0];
    const runnerUp = sortedValues[1];
    if (!winner || !runnerUp) {
      return { winnerSlot: winner?.slot, winnerVal: winner?.val ?? 0, deltaLabel: "", isTie: true };
    }

    let deltaLabel = "";
    if (runnerUp.val !== 0) {
      if (direction === "higher") {
        const pct = ((winner.val - runnerUp.val) / runnerUp.val) * 100;
        deltaLabel = `+${pct.toFixed(1)}%`;
      } else {
        const pct = ((runnerUp.val - winner.val) / runnerUp.val) * 100;
        deltaLabel = `-${pct.toFixed(1)}%`;
      }
    }

    return {
      winnerSlot: winner.slot,
      winnerVal: winner.val,
      deltaLabel,
      isTie: Math.abs(winner.val - runnerUp.val) < 0.001,
    };
  };

  return (
    <div className="w-full bg-white flex flex-col font-sans select-none overflow-x-hidden min-w-0">
      {/* ========================================================
          1. MODEL SELECTION DOCK (senior UIUX redesign)
          ======================================================== */}
      <div className="w-full px-4 sm:px-6 pt-6 sm:pt-8 pb-6">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1">
              <h2 className="font-serif text-[26px] sm:text-[32px] font-normal text-neutral-900 tracking-tight leading-tight">
                Model Comparator
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="h-8 px-3 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-[11px] font-medium transition-colors cursor-pointer border-0"
              >
                {copied ? "Link copied" : "Copy link"}
              </button>
              {selectedModels.length > 2 && (
                <button
                  type="button"
                  onClick={() => setSelectedModels((prev) => prev.slice(0, 2))}
                  className="h-8 px-3 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-[11px] font-medium transition-colors cursor-pointer border-0"
                  title="Keep only the first two models"
                >
                  Clear extras
                </button>
              )}
              {canAddModel && (
                <button
                  type="button"
                  onClick={openAddPicker}
                  className="h-8 px-3.5 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white text-[11px] font-medium transition-colors cursor-pointer border-0"
                >
                  Add model
                </button>
              )}
            </div>
          </div>
          <div className="text-center">
            <p className="text-[12px] text-slate-700 font-semibold whitespace-nowrap">
              Select up to {MAX_MODELS} models to compare side-by-side
            </p>
          </div>

          {/* Primary models: grid layout perfectly matching comparison columns */}
          <div className="w-full overflow-x-auto no-scrollbar pb-2">
            <div
              className="grid gap-3 sm:gap-5 max-w-4xl mx-auto mt-4 sm:mt-6"
              style={{
                gridTemplateColumns: `repeat(${selectedModels.length}, minmax(${selectedModels.length > 2 ? "140px" : "120px"}, 1fr))`,
              }}
            >
              {activeModels.map(({ model, slot }, idx) => {
                const canRemove = selectedModels.length > 2;
                return (
                  <div
                    key={`${slot}-${model.id}`}
                    className="group relative flex flex-col items-center justify-center gap-3 p-6 rounded-2xl bg-neutral-100/70 border-0 transition-colors hover:bg-neutral-100 aspect-square select-none"
                  >
                    <CreatorLogo creator={model.creator} size={48} />
                    <span className="absolute top-2.5 left-3 text-[10px] font-bold text-neutral-400">
                      {slot}
                    </span>

                    {canRemove && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeModel(idx);
                        }}
                        aria-label={`Remove ${model.name} from comparison`}
                        className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full flex items-center justify-center text-neutral-400 hover:text-neutral-900 hover:bg-neutral-200/80 transition-colors cursor-pointer opacity-0 group-hover:opacity-100 focus-visible:opacity-100 border-0"
                        title="Remove this model"
                      >
                        <X size={12} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openReplacePicker(idx)}
                      className="w-full text-center cursor-pointer relative border-0"
                      title="Click to change model"
                    >
                      <div className="font-semibold text-neutral-900 hover:text-neutral-600 transition-colors text-[14px] leading-tight">
                        {model.name}
                      </div>
                      <div className="text-[10.5px] text-neutral-500 flex flex-col items-center gap-0.5 mt-2 tabular-nums">
                        <span className="font-medium text-neutral-700">
                          Idx {model.quality.intelligenceIndex?.toFixed(1) ?? "—"}
                        </span>
                        <span>${model.pricing.blendedPricePer1M.toFixed(2)}/1M</span>
                        <span>
                          {Math.round(model.performance.outputSpeedTokensPerSec.median)} t/s
                        </span>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {canAddModel && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={openAddPicker}
                className="h-8 px-4 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white text-[11px] font-medium transition-colors cursor-pointer border-0 flex items-center gap-1.5"
              >
                <Plus size={13} />
                <span>Add a model</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Model Picker Modal */}
      {isPickerOpen && (
        <>
          <div
            className="fixed inset-0 z-[60] bg-neutral-950/40 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={closePicker}
          />
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 pointer-events-none">
            <div
              role="dialog"
              aria-modal="true"
              aria-label={pickerAddMode ? "Add a model to compare" : "Change model"}
              data-benchmark-modal="open"
              className="pointer-events-auto w-[94vw] sm:w-[80vw] md:w-[70vw] h-auto max-w-[720px] max-h-[85vh] rounded-3xl border-0 bg-white shadow-[0_30px_90px_-20px_rgba(0,0,0,0.3)] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal header */}
              <div className="relative px-6 py-4 border-b border-neutral-100 text-center">
                <h3 className="text-base font-medium text-neutral-900 tracking-tight">
                  {pickerAddMode ? "Add a model to compare" : "Change model"}
                </h3>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  {pickerAddMode
                    ? `Select an unused model (${selectedModels.length}/${MAX_MODELS} used)`
                    : "Pick a replacement for the selected slot"}
                </p>
                <button
                  type="button"
                  onClick={closePicker}
                  aria-label="Close model picker"
                  title="Close"
                  className="absolute right-4 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-neutral-800 hover:bg-neutral-100 transition-colors cursor-pointer border-0"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Search + sort */}
              <div className="px-6 py-3 border-b border-neutral-100 flex items-center gap-2.5">
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsSortOpen((v) => !v)}
                    className="h-8 px-3 text-[11px] font-medium rounded-full bg-neutral-100 text-neutral-800 border-0 cursor-pointer outline-none flex items-center justify-center gap-1.5 hover:bg-neutral-200/60 transition-colors"
                  >
                    {pickerSort === "index"
                      ? "Intelligence"
                      : pickerSort === "price"
                        ? "Price"
                        : "Speed"}
                    <ChevronDown size={12} strokeWidth={1.75} />
                  </button>
                  {isSortOpen && (
                    <>
                      <div className="fixed inset-0 z-[61]" onClick={() => setIsSortOpen(false)} />
                      <div className="absolute left-0 top-full mt-1.5 z-[62] min-w-[120px] rounded-2xl border-0 bg-white shadow-[0_14px_36px_rgba(15,23,42,0.12)] overflow-hidden p-1">
                        {(["index", "price", "speed"] as const).map((key) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              setPickerSort(key);
                              setIsSortOpen(false);
                            }}
                            className={`w-full text-left px-3 py-1.5 rounded-xl text-[11px] font-medium cursor-pointer transition-colors border-0 ${
                              pickerSort === key
                                ? "bg-neutral-100 text-neutral-900"
                                : "text-neutral-600 hover:bg-neutral-50"
                            }`}
                          >
                            {key === "index" ? "Intelligence" : key === "price" ? "Price" : "Speed"}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
                <div className="relative flex-1">
                  <Search
                    size={13}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={pickerSearchQuery}
                    onChange={(e) => setPickerSearchQuery(e.target.value)}
                    placeholder="Search by name, creator, or id…"
                    autoFocus
                    className="w-full h-8 pl-8 pr-3 text-[11px] rounded-full bg-neutral-100 text-neutral-800 border-0 outline-none placeholder:text-neutral-400 transition-colors"
                  />
                </div>
                <span className="text-[11px] text-neutral-400 tabular-nums shrink-0 hidden sm:inline">
                  {filteredPickerModels.length} models
                </span>
              </div>

              {/* Model list */}
              <div className="max-h-[calc(85vh-140px)] overflow-y-auto p-4 sm:p-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {filteredPickerModels.map((m) => {
                    const isSelected = selectedModels.some((s) => s.id === m.id);
                    const disabled = pickerAddMode && (isSelected || !canAddModel);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={disabled && !isSelected}
                        onClick={() => {
                          if (pickerAddMode && isSelected) return;
                          handlePickerSelect(m);
                        }}
                        title={`${m.name} · ${m.creatorDisplayName}`}
                        className={`relative flex min-h-[148px] w-full flex-col items-center justify-center gap-1.5 p-3.5 rounded-2xl text-[10px] transition-colors border-0 cursor-pointer ${
                          isSelected
                            ? "bg-neutral-200/80 text-neutral-900"
                            : "bg-neutral-100/70 hover:bg-neutral-100 text-neutral-700"
                        } ${disabled && !isSelected ? "opacity-40 cursor-not-allowed" : ""}`}
                      >
                        <CreatorLogo creator={m.creator} size={20} />
                        <div className="w-full text-center min-w-0">
                          <div className="font-semibold text-neutral-900 text-[11px] leading-snug line-clamp-2 break-words">
                            {m.name}
                          </div>
                          <div className="text-[9px] text-neutral-400 truncate">
                            {m.creatorDisplayName}
                          </div>
                        </div>
                        <div className="flex flex-col items-center gap-0.5 tabular-nums text-[9.5px]">
                          <div className="font-semibold text-neutral-800">
                            {m.quality.intelligenceIndex?.toFixed(1) ?? "—"}{" "}
                            <span className="text-neutral-400 font-normal">Idx</span>
                          </div>
                          <div className="font-medium text-neutral-600">
                            ${m.pricing.blendedPricePer1M.toFixed(2)}{" "}
                            <span className="text-neutral-400 font-normal">/1M</span>
                          </div>
                          <div className="font-medium text-neutral-600">
                            {Math.round(m.performance.outputSpeedTokensPerSec.median)}{" "}
                            <span className="text-neutral-400 font-normal">t/s</span>
                          </div>
                        </div>
                        {isSelected && (
                          <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-neutral-900 text-white flex items-center justify-center border-0">
                            <Check size={11} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {filteredPickerModels.length === 0 && (
                    <div className="col-span-full py-12 text-center text-[11px] text-neutral-400">
                      No models match your search.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Radar section removed */}
      {/* ========================================================
          3. SIDE-BY-SIDE SPEC & PERFORMANCE COMPARISON MATRIX
          ======================================================== */}
      <div className="w-full p-6 max-w-[1800px] mx-auto space-y-12">
        <div className="text-center">
          <h3 className="text-[14.6px] font-bold text-slate-900 text-[14.4px] tracking-tight">
            Detailed Benchmark & Specification Matrix
          </h3>
          <p className="text-[12px] text-slate-500 mt-0.5">
            Side-by-side comparison with automated winner detection and percentage deltas.
          </p>
        </div>

        {/* Matrix Container */}
        <div className="w-full overflow-x-auto no-scrollbar rounded-2xl">
          <div
            className="min-w-[560px] sm:min-w-0 rounded-2xl border border-transparent bg-white overflow-hidden shadow-xs"
            style={{ "--cols": activeModels.length + 1 } as React.CSSProperties}
          >
            {/* Table Header: Models & Slots */}
            <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] bg-transparent border-b border-transparent text-[12px] font-bold text-slate-800 p-3.5">
              <div className={`text-slate-500 uppercase tracking-wider text-[13px] font-bold`}>
                Benchmark
              </div>

              {activeModels.map(({ slot, model }) => (
                <div key={slot} className="flex items-center justify-center gap-2">
                  <span
                    className="truncate px-2 py-1 rounded text-white text-[11px] font-bold"
                    style={{ backgroundColor: getCreatorColor(model.creator) }}
                  >
                    {model.name}
                  </span>
                </div>
              ))}
            </div>

            {/* ====================================================
              GROUP 1: INTELLIGENCE & QUALITY BENCHMARKS
              ==================================================== */}
            <div className="border-b border-transparent">
              <div className="px-4 py-2 bg-transparent text-[11px] font-bold text-slate-900 text-[14.4px] uppercase tracking-wider flex items-center justify-center gap-1.5">
                <span></span>
              </div>

              {/* Row: Sara Analysis Intelligence Index */}
              {(() => {
                const res = calculateWinner(
                  activeModels.map(({ slot, model }) => ({
                    slot,
                    val: model.quality.intelligenceIndex,
                  })),
                  "higher"
                );
                return (
                  <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] p-3 text-[12px] border-b border-transparent hover:bg-slate-50/60 transition-colors items-center">
                    <div className={`font-bold text-slate-900 text-[14.4px]`}>
                      Intelligence Index
                      <div className="text-[10px] text-slate-400 font-normal">
                        Sara Analysis composite (0-100)
                      </div>
                    </div>
                    {activeModels.map(({ slot, model }) => {
                      const isWinner = res.winnerSlot === slot && !res.isTie;
                      return (
                        <div
                          key={slot}
                          className={` flex items-center justify-center gap-2 tabular-nums font-bold text-[14px] ${
                            isWinner ? "text-slate-900" : "text-slate-800"
                          }`}
                        >
                          <span>{model.quality.intelligenceIndex?.toFixed(1) ?? "—"}</span>
                          {isWinner && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-slate-900 border border-transparent">
                              <Trophy size={10} />
                              <span>{res.deltaLabel}</span>
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Row: MMLU-Pro */}
              {(() => {
                const res = calculateWinner(
                  activeModels.map(({ slot, model }) => ({ slot, val: model.quality.mmluPro })),
                  "higher"
                );
                return (
                  <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] p-3 text-[12px] border-b border-transparent hover:bg-slate-50/60 transition-colors items-center">
                    <div className={`font-bold text-slate-700 text-[14.4px]`}>
                      MMLU-Pro
                      <div className="text-[10px] text-slate-400 font-normal">
                        Multi-task reasoning accuracy (%)
                      </div>
                    </div>
                    {activeModels.map(({ slot, model }) => {
                      const isWinner = res.winnerSlot === slot && !res.isTie;
                      return (
                        <div
                          key={slot}
                          className={` flex items-center justify-center gap-2 tabular-nums font-bold ${
                            isWinner ? "text-slate-900 font-bold" : "text-slate-700"
                          }`}
                        >
                          <span>
                            {model.quality.mmluPro == null
                              ? "—"
                              : `${model.quality.mmluPro.toFixed(1)}%`}
                          </span>
                          {isWinner && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-slate-900 border border-transparent">
                              {res.deltaLabel}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Row: GPQA Diamond */}
              {(() => {
                const res = calculateWinner(
                  activeModels.map(({ slot, model }) => ({ slot, val: model.quality.gpqaDiamond })),
                  "higher"
                );
                return (
                  <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] p-3 text-[12px] border-b border-transparent hover:bg-slate-50/60 transition-colors items-center">
                    <div className={`font-bold text-slate-700 text-[14.4px]`}>
                      GPQA Diamond
                      <div className="text-[10px] text-slate-400 font-normal">
                        Graduate-level QA without web (%)
                      </div>
                    </div>
                    {activeModels.map(({ slot, model }) => {
                      const isWinner = res.winnerSlot === slot && !res.isTie;
                      return (
                        <div
                          key={slot}
                          className={` flex items-center justify-center gap-2 tabular-nums font-bold ${
                            isWinner ? "text-slate-900 font-bold" : "text-slate-700"
                          }`}
                        >
                          <span>
                            {model.quality.gpqaDiamond == null
                              ? "—"
                              : `${model.quality.gpqaDiamond.toFixed(1)}%`}
                          </span>
                          {isWinner && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-slate-900 border border-transparent">
                              {res.deltaLabel}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Row: SWE-bench Verified */}
              {(() => {
                const res = calculateWinner(
                  activeModels.map(({ slot, model }) => ({
                    slot,
                    val: model.quality.sweBenchVerified,
                  })),
                  "higher"
                );
                return (
                  <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] p-3 text-[12px] border-b border-transparent hover:bg-slate-50/60 transition-colors items-center">
                    <div className={`font-bold text-slate-700 text-[14.4px]`}>
                      SWE-bench Verified
                      <div className="text-[10px] text-slate-400 font-normal">
                        Real-world coding issues resolve (%)
                      </div>
                    </div>
                    {activeModels.map(({ slot, model }) => {
                      const isWinner = res.winnerSlot === slot && !res.isTie;
                      return (
                        <div
                          key={slot}
                          className={` flex items-center justify-center gap-2 tabular-nums font-bold ${
                            isWinner ? "text-slate-900 font-bold" : "text-slate-700"
                          }`}
                        >
                          <span>
                            {model.quality.sweBenchVerified == null
                              ? "—"
                              : `${model.quality.sweBenchVerified.toFixed(1)}%`}
                          </span>
                          {isWinner && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-slate-900 border border-transparent">
                              {res.deltaLabel}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Row: MATH-500 */}
              {(() => {
                const res = calculateWinner(
                  activeModels.map(({ slot, model }) => ({ slot, val: model.quality.math500 })),
                  "higher"
                );
                return (
                  <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] p-3 text-[12px] hover:bg-slate-50/60 transition-colors items-center">
                    <div className={`font-bold text-slate-700 text-[14.4px]`}>
                      MATH-500
                      <div className="text-[10px] text-slate-400 font-normal">
                        Competition mathematics accuracy (%)
                      </div>
                    </div>
                    {activeModels.map(({ slot, model }) => {
                      const isWinner = res.winnerSlot === slot && !res.isTie;
                      return (
                        <div
                          key={slot}
                          className={` flex items-center justify-center gap-2 tabular-nums font-bold ${
                            isWinner ? "text-slate-900 font-bold" : "text-slate-700"
                          }`}
                        >
                          <span>
                            {model.quality.math500 == null
                              ? "—"
                              : `${model.quality.math500.toFixed(1)}%`}
                          </span>
                          {isWinner && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-slate-900 border border-transparent">
                              {res.deltaLabel}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>

          <div
            className="rounded-2xl border border-transparent bg-white overflow-hidden shadow-xs"
            style={{ "--cols": activeModels.length + 1 } as React.CSSProperties}
          >
            {/* Table Header: Models & Slots */}
            <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] bg-transparent border-b border-transparent text-[12px] font-bold text-slate-800 p-3.5">
              <div className={`text-slate-500 uppercase tracking-wider text-[13px] font-bold`}>
                Benchmark
              </div>

              {activeModels.map(({ slot, model }) => (
                <div key={slot} className="flex items-center justify-center gap-2">
                  <span
                    className="truncate px-2 py-1 rounded text-white text-[11px] font-bold"
                    style={{ backgroundColor: getCreatorColor(model.creator) }}
                  >
                    {model.name}
                  </span>
                </div>
              ))}
            </div>
            {/* ====================================================
              GROUP 2: SPEED & LATENCY BENCHMARKS
              ==================================================== */}
            <div className="border-b border-transparent">
              <div className="px-4 py-2 bg-transparent text-[11px] font-bold text-slate-900 text-[14.4px] uppercase tracking-wider flex items-center justify-center gap-1.5">
                <span>Throughput & Latency Performance</span>
              </div>

              {/* Row: Output Speed (Median) */}
              {(() => {
                const res = calculateWinner(
                  activeModels.map(({ slot, model }) => ({
                    slot,
                    val: model.performance.outputSpeedTokensPerSec.median,
                  })),
                  "higher"
                );
                return (
                  <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] p-3 text-[12px] border-b border-transparent hover:bg-slate-50/60 transition-colors items-center">
                    <div className={`font-bold text-slate-900 text-[14.4px]`}>
                      Output Speed (Median)
                      <div className="text-[10px] text-slate-400 font-normal">
                        Tokens generated per second
                      </div>
                    </div>
                    {activeModels.map(({ slot, model }) => {
                      const isWinner = res.winnerSlot === slot && !res.isTie;
                      return (
                        <div
                          key={slot}
                          className={` flex items-center justify-center gap-2 tabular-nums font-bold text-[14px] ${
                            isWinner ? "text-slate-900" : "text-slate-800"
                          }`}
                        >
                          <span>
                            {Math.round(model.performance.outputSpeedTokensPerSec.median)} t/s
                          </span>
                          {isWinner && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-slate-900 border border-transparent">
                              <Zap size={10} />
                              <span>{res.deltaLabel}</span>
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Row: TTFT Latency (seconds) */}
              {(() => {
                const res = calculateWinner(
                  activeModels.map(({ slot, model }) => ({
                    slot,
                    val: model.performance.ttftSeconds.median,
                  })),
                  "lower"
                );
                return (
                  <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] p-3 text-[12px] border-b border-transparent hover:bg-slate-50/60 transition-colors items-center">
                    <div className={`font-bold text-slate-900 text-[14.4px]`}>
                      Time to First Token (TTFT)
                      <div className="text-[10px] text-slate-400 font-normal">
                        Median streaming response latency
                      </div>
                    </div>
                    {activeModels.map(({ slot, model }) => {
                      const isWinner = res.winnerSlot === slot && !res.isTie;
                      return (
                        <div
                          key={slot}
                          className={` flex items-center justify-center gap-2 tabular-nums font-bold text-[14px] ${
                            isWinner ? "text-slate-900" : "text-slate-800"
                          }`}
                        >
                          <span>{model.performance.ttftSeconds.median.toFixed(2)}s</span>
                          {isWinner && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-slate-900 border border-transparent">
                              <Clock size={10} />
                              <span>{res.deltaLabel}</span>
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Row: 500-Token End-to-End Latency */}
              {(() => {
                const res = calculateWinner(
                  activeModels.map(({ slot, model }) => ({
                    slot,
                    val:
                      model.performance.endToEnd500TokensSec > 0
                        ? model.performance.endToEnd500TokensSec
                        : null,
                  })),
                  "lower"
                );
                return (
                  <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] p-3 text-[12px] hover:bg-slate-50/60 transition-colors items-center">
                    <div className={`font-bold text-slate-700 text-[14.4px]`}>
                      500-Token Completion
                      <div className="text-[10px] text-slate-400 font-normal">
                        End-to-end duration for 500 tokens
                      </div>
                    </div>
                    {activeModels.map(({ slot, model }) => {
                      const isWinner = res.winnerSlot === slot && !res.isTie;
                      return (
                        <div
                          key={slot}
                          className={` flex items-center justify-center gap-2 tabular-nums font-bold ${
                            isWinner ? "text-slate-900 font-bold" : "text-slate-700"
                          }`}
                        >
                          <span>
                            {model.performance.endToEnd500TokensSec > 0
                              ? `${model.performance.endToEnd500TokensSec.toFixed(2)}s`
                              : "—"}
                          </span>
                          {isWinner && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-slate-900 border border-transparent">
                              {res.deltaLabel}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>

          <div
            className="rounded-2xl border border-transparent bg-white overflow-hidden shadow-xs"
            style={{ "--cols": activeModels.length + 1 } as React.CSSProperties}
          >
            {/* Table Header: Models & Slots */}
            <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] bg-transparent border-b border-transparent text-[12px] font-bold text-slate-800 p-3.5">
              <div className={`text-slate-500 uppercase tracking-wider text-[13px] font-bold`}>
                Benchmark
              </div>

              {activeModels.map(({ slot, model }) => (
                <div key={slot} className="flex items-center justify-center gap-2">
                  <span
                    className="truncate px-2 py-1 rounded text-white text-[11px] font-bold"
                    style={{ backgroundColor: getCreatorColor(model.creator) }}
                  >
                    {model.name}
                  </span>
                </div>
              ))}
            </div>
            {/* ====================================================
              GROUP 3: PRICING & TOKEN ECONOMICS
              ==================================================== */}
            <div className="border-b border-transparent">
              <div className="px-4 py-2 bg-transparent text-[11px] font-bold text-slate-900 text-[14.4px] uppercase tracking-wider flex items-center justify-center gap-1.5">
                <span>Token Pricing & Economics</span>
              </div>

              {/* Row: Blended Price per 1M */}
              {(() => {
                const res = calculateWinner(
                  activeModels.map(({ slot, model }) => ({
                    slot,
                    val: model.pricing.blendedPricePer1M,
                  })),
                  "lower"
                );
                return (
                  <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] p-3 text-[12px] border-b border-transparent hover:bg-slate-50/60 transition-colors items-center">
                    <div className={`font-bold text-slate-900 text-[14.4px]`}>
                      Blended Price / 1M
                      <div className="text-[10px] text-slate-400 font-normal">
                        Standard 3:1 input/output token ratio
                      </div>
                    </div>
                    {activeModels.map(({ slot, model }) => {
                      const isWinner = res.winnerSlot === slot && !res.isTie;
                      return (
                        <div
                          key={slot}
                          className={` flex items-center justify-center gap-2 tabular-nums font-bold text-[14px] ${
                            isWinner ? "text-slate-900" : "text-slate-800"
                          }`}
                        >
                          <span>${model.pricing.blendedPricePer1M.toFixed(2)}</span>
                          {isWinner && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-slate-900 border border-transparent">
                              <span>{res.deltaLabel} cheaper</span>
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Row: Input Token Price */}
              {(() => {
                const res = calculateWinner(
                  activeModels.map(({ slot, model }) => ({
                    slot,
                    val: model.pricing.inputPricePer1M,
                  })),
                  "lower"
                );
                return (
                  <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] p-3 text-[12px] border-b border-transparent hover:bg-slate-50/60 transition-colors items-center">
                    <div className={`font-bold text-slate-700 text-[14.4px]`}>
                      Input Price / 1M
                      <div className="text-[10px] text-slate-400 font-normal">
                        Prompt token execution cost
                      </div>
                    </div>
                    {activeModels.map(({ slot, model }) => {
                      const isWinner = res.winnerSlot === slot && !res.isTie;
                      return (
                        <div
                          key={slot}
                          className={` flex items-center justify-center gap-2 tabular-nums font-bold ${
                            isWinner ? "text-slate-900 font-bold" : "text-slate-700"
                          }`}
                        >
                          <span>${model.pricing.inputPricePer1M.toFixed(2)}</span>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Row: Output Token Price */}
              {(() => {
                const res = calculateWinner(
                  activeModels.map(({ slot, model }) => ({
                    slot,
                    val: model.pricing.outputPricePer1M,
                  })),
                  "lower"
                );
                return (
                  <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] p-3 text-[12px] hover:bg-slate-50/60 transition-colors items-center">
                    <div className={`font-bold text-slate-700 text-[14.4px]`}>
                      Output Price / 1M
                      <div className="text-[10px] text-slate-400 font-normal">
                        Completion generation cost
                      </div>
                    </div>
                    {activeModels.map(({ slot, model }) => {
                      const isWinner = res.winnerSlot === slot && !res.isTie;
                      return (
                        <div
                          key={slot}
                          className={` flex items-center justify-center gap-2 tabular-nums font-bold ${
                            isWinner ? "text-slate-900 font-bold" : "text-slate-700"
                          }`}
                        >
                          <span>${model.pricing.outputPricePer1M.toFixed(2)}</span>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            {/* ====================================================
              GROUP 4: ARCHITECTURE & TECHNICAL SPECIFICATIONS
              ==================================================== */}
            <div>
              <div className="px-4 py-2 bg-transparent text-[11px] font-bold text-slate-900 text-[14.4px] uppercase tracking-wider flex items-center justify-center gap-1.5">
                <span>Technical Specifications</span>
              </div>

              {/* Row: Context Window */}
              {(() => {
                const res = calculateWinner(
                  activeModels.map(({ slot, model }) => ({ slot, val: model.contextWindowTokens })),
                  "higher"
                );
                return (
                  <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] p-3 text-[12px] border-b border-transparent hover:bg-slate-50/60 transition-colors items-center">
                    <div className={`font-bold text-slate-900 text-[14.4px]`}>
                      Context Window
                      <div className="text-[10px] text-slate-400 font-normal">
                        Max input capacity
                      </div>
                    </div>
                    {activeModels.map(({ slot, model }) => {
                      const isWinner = res.winnerSlot === slot && !res.isTie;
                      return (
                        <div
                          key={slot}
                          className={` flex items-center justify-center gap-2 tabular-nums font-bold ${
                            isWinner ? "text-slate-900 font-bold" : "text-slate-700"
                          }`}
                        >
                          <span>{formatContextTokens(model.contextWindowTokens)}</span>
                          {isWinner && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-slate-900 border border-transparent">
                              {res.deltaLabel}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Row: License / Weights */}
              <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] p-3 text-[12px] border-b border-transparent hover:bg-slate-50/60 transition-colors items-center">
                <div className={`font-bold text-slate-700 text-[14.4px]`}>
                  License Model
                  <div className="text-[10px] text-slate-400 font-normal">Weights distribution</div>
                </div>
                {activeModels.map(({ slot, model }) => (
                  <div key={slot} className={` flex items-center justify-center gap-1.5`}>
                    {model.weightsType === "open-weights" ? (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-slate-900 border border-transparent">
                        Open Weights
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 border border-transparent">
                        Proprietary
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {/* Row: Parameters */}
              <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] p-3 text-[12px] border-b border-transparent hover:bg-slate-50/60 transition-colors items-center">
                <div className={`font-bold text-slate-700 text-[14.4px]`}>
                  Parameters
                  <div className="text-[10px] text-slate-400 font-normal">
                    Disclosed model weights
                  </div>
                </div>
                {activeModels.map(({ slot, model }) => (
                  <div
                    key={slot}
                    className={`flex items-center justify-center text-slate-700 font-medium tabular-nums`}
                  >
                    {model.totalParametersB ? `${model.totalParametersB}B params` : "Undisclosed"}
                    {model.activeParametersB && (
                      <span className="text-[10px] text-slate-400 ml-1">
                        ({model.activeParametersB}B active MoE)
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {/* Row: Release Date */}
              <div className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] p-3 text-[12px] hover:bg-slate-50/60 transition-colors items-center">
                <div className={`font-bold text-slate-700 text-[14.4px]`}>
                  Release Date
                  <div className="text-[10px] text-slate-400 font-normal">Launch timeline</div>
                </div>
                {activeModels.map(({ slot, model }) => (
                  <div
                    key={slot}
                    className={`flex items-center justify-center text-slate-700 font-medium tabular-nums`}
                  >
                    {model.releaseDate}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
