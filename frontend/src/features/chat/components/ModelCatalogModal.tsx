import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Search, X } from "lucide-react";
import {
  getChatModels,
  getModelMeta,
  PROVIDER_CATALOG,
  type ProviderId,
} from "@charan-interiors/contracts";
import type { DiscoveredProviderModel } from "../../customize/publicApi";
import type { AiModelId, AiModelOption } from "./chatTypes";
import { useModalFocusTrap } from "../hooks/useModalFocusTrap";

function formatCatalogTokenLimit(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(1).replace(/\.?0+$/, "")}M`;
  }
  if (tokens >= 1_000) return `${Math.round(tokens / 1_000)}K`;
  return tokens.toLocaleString();
}

export function describeModelCapabilities(metadata: ReturnType<typeof getModelMeta>): string {
  return [
    metadata.inputModalities?.includes("image") ? "Images" : "Text only",
    metadata.contextWindowTokens
      ? `${formatCatalogTokenLimit(metadata.contextWindowTokens)} context`
      : undefined,
    metadata.supportsReasoning ? "Reasoning" : undefined,
    metadata.supportsTools ? "Provider tools" : undefined,
  ]
    .filter(Boolean)
    .join(" · ");
}

const CATALOG_MODELS: AiModelOption[] = getChatModels();

interface ModelCatalogModalProps {
  selectedModel: AiModelId;
  selectedCustomModel?: string;
  selectedCustomProvider?: ProviderId;
  hasKey: (provider: ProviderId) => boolean;
  hasAccessToFreeModels?: boolean;
  discoveredModelsByProvider?: Partial<Record<ProviderId, DiscoveredProviderModel[]>>;
  googleModelAvailability: Record<string, boolean> | null;
  isCheckingGoogleModels: boolean;
  modalRef: React.RefObject<HTMLElement | null>;
  closeButtonRef: React.RefObject<HTMLButtonElement | null>;
  onSelectModel: (modelId: AiModelId) => void;
  onSelectDiscoveredModel?: (providerId: ProviderId, upstreamModelId: string) => void;
  onClose: () => void;
}

type CatalogFilter = "all" | "connected" | "free";

interface ProviderSection {
  id: string;
  label: string;
  connected: boolean;
  isFree?: boolean;
  providerId?: ProviderId;
  models: AiModelOption[];
  discoveredModels: DiscoveredProviderModel[];
}

/**
 * Searchable, provider-grouped model catalog matching OpenCode's catalog hierarchy
 * and the composer model dropdown's availability metadata.
 */
export function buildModelCatalogSections({
  hasKey,
  hasAccessToFreeModels,
  discoveredModelsByProvider,
  query,
  filter,
}: {
  hasKey: (provider: ProviderId) => boolean;
  hasAccessToFreeModels?: boolean;
  discoveredModelsByProvider?: Partial<Record<ProviderId, DiscoveredProviderModel[]>>;
  query: string;
  filter: CatalogFilter;
}): ProviderSection[] {
  const freeReady = hasAccessToFreeModels ?? hasKey("custom");
  const normalizedQuery = query.trim().toLowerCase();
  const matchesQuery = (model: AiModelOption, providerLabel: string) => {
    if (!normalizedQuery) return true;
    const meta = getModelMeta(model.id);
    const haystack = [model.name, model.id, providerLabel, describeModelCapabilities(meta)]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  };
  const matchesDiscoveredQuery = (item: DiscoveredProviderModel, providerLabel: string) => {
    if (!normalizedQuery) return true;
    return [item.id, item.name, providerLabel].join(" ").toLowerCase().includes(normalizedQuery);
  };

  const sections: ProviderSection[] = [];
  const freeModels = CATALOG_MODELS.filter((model) => getModelMeta(model.id).isFree).filter(
    (model) => matchesQuery(model, "Free OpenRouter")
  );
  if (
    freeModels.length > 0 &&
    (filter === "all" || filter === "free" || (filter === "connected" && freeReady))
  ) {
    sections.push({
      id: "free",
      label: freeReady ? "Free" : "OpenRouter Free ($0/M)",
      connected: freeReady,
      isFree: true,
      models: freeModels,
      discoveredModels: [],
    });
  }

  if (filter === "free") {
    return sections;
  }

  const nonFreeModels = CATALOG_MODELS.filter(
    (model) => !getModelMeta(model.id).isFree && model.id !== "custom-model"
  );
  const providerOrder = [...new Set(nonFreeModels.map((model) => getModelMeta(model.id).provider))];
  const sortedProviders = providerOrder.sort((a, b) => {
    const aConn = hasKey(a) ? 0 : 1;
    const bConn = hasKey(b) ? 0 : 1;
    return aConn - bConn;
  });

  for (const providerId of sortedProviders) {
    const connected = hasKey(providerId);
    if (filter === "connected" && !connected) continue;
    const providerLabel = PROVIDER_CATALOG[providerId]?.name ?? providerId;
    const models = nonFreeModels.filter(
      (model) =>
        getModelMeta(model.id).provider === providerId && matchesQuery(model, providerLabel)
    );
    const catalogUpstreamIds = new Set(
      models.map((model) => getModelMeta(model.id).upstreamModelId)
    );
    const discoveredModels = connected
      ? (discoveredModelsByProvider?.[providerId] ?? []).filter(
          (item) => !catalogUpstreamIds.has(item.id) && matchesDiscoveredQuery(item, providerLabel)
        )
      : [];
    if (models.length === 0 && discoveredModels.length === 0) continue;
    sections.push({
      id: providerId,
      label: providerLabel,
      connected,
      providerId,
      models,
      discoveredModels,
    });
  }

  return sections;
}

export function ModelCatalogModal({
  selectedModel,
  selectedCustomModel,
  selectedCustomProvider,
  hasKey,
  hasAccessToFreeModels,
  discoveredModelsByProvider,
  googleModelAvailability,
  isCheckingGoogleModels,
  modalRef,
  closeButtonRef,
  onSelectModel,
  onSelectDiscoveredModel,
  onClose,
}: ModelCatalogModalProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CatalogFilter>("all");
  const hasGoogleKey = hasKey("google");
  useModalFocusTrap(true, modalRef, onClose);

  const sections = useMemo(
    () =>
      buildModelCatalogSections({
        hasKey,
        hasAccessToFreeModels,
        discoveredModelsByProvider,
        query,
        filter,
      }),
    [discoveredModelsByProvider, filter, hasAccessToFreeModels, hasKey, query]
  );

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="model-catalog-title"
        tabIndex={-1}
        className="flex max-h-[min(80vh,720px)] w-full max-w-2xl flex-col overflow-hidden rounded-[12px] border-0 bg-[var(--surface-base,#ffffff)] shadow-[0_0_0_0.5px_rgba(0,0,0,0.12),0_16px_40px_rgba(0,0,0,0.14)] animate-in zoom-in-95 duration-150"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="shrink-0 border-b border-[var(--border-weak,rgba(0,0,0,0.08))] px-5 pt-4 pb-3 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <h2
              id="model-catalog-title"
              className="font-serif text-lg font-normal tracking-tight text-[var(--text-strong,#161616)]"
            >
              Models
            </h2>
            <button
              ref={closeButtonRef}
              type="button"
              aria-label="Close model catalog"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-[6px] border-0 text-[var(--text-muted,#808080)] transition-colors hover:bg-[var(--surface-inset,#f2f2f2)] hover:text-[var(--text-strong,#161616)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-weak,rgba(0,0,0,0.16))] cursor-pointer"
            >
              <X size={17} />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted,#808080)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search models or providers…"
                aria-label="Search models or providers"
                className="h-9 w-full rounded-[8px] border-[0.5px] border-[var(--border-weak,rgba(0,0,0,0.12))] bg-[var(--surface-raised,#fafafa)] pl-8 pr-3 text-[13px] text-[var(--text-strong,#161616)] placeholder:text-[var(--text-muted,#808080)] outline-none transition-colors focus:border-black/25 focus:bg-[var(--surface-base,#ffffff)]"
              />
            </div>
            <div className="inline-flex items-center gap-1 rounded-[8px] bg-[var(--surface-inset,#f2f2f2)] p-1">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "connected", label: "Connected" },
                  { id: "free", label: "Free" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-[6px] border-0 px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer ${
                    filter === tab.id
                      ? "bg-[var(--surface-base,#ffffff)] text-[var(--text-strong,#161616)] shadow-xs"
                      : "bg-transparent text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 cool-scrollbar sm:px-6">
          {sections.length === 0 ? (
            <div className="py-12 text-center text-sm text-neutral-500">
              No models match &ldquo;{query.trim()}&rdquo;.
            </div>
          ) : (
            <div className="space-y-4">
              {sections.map((section) => (
                <section key={section.id} aria-label={`${section.label} models`}>
                  <div className="flex items-center justify-between gap-2 px-2.5 pb-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      {section.label}
                    </span>
                    {section.providerId === "google" && hasGoogleKey ? (
                      <span className="text-[10.5px] font-medium text-neutral-500">
                        {isCheckingGoogleModels
                          ? "Checking model listing…"
                          : googleModelAvailability
                            ? "Catalog checked"
                            : "Check model listing in Providers"}
                      </span>
                    ) : (
                      <span
                        className={`text-[10.5px] font-medium ${
                          section.connected ? "text-emerald-700" : "text-neutral-400"
                        }`}
                      >
                        {section.connected
                          ? section.isFree
                            ? "Ready"
                            : "Connected"
                          : "Key required"}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1">
                    {section.models.map((model) => {
                      const isSelected = model.id === selectedModel;
                      const googleModelNotListed =
                        section.providerId === "google" &&
                        googleModelAvailability?.[model.id] === false;
                      return (
                        <button
                          key={model.id}
                          type="button"
                          onClick={() => onSelectModel(model.id)}
                          disabled={googleModelNotListed}
                          aria-label={
                            googleModelNotListed
                              ? `${model.name}, not listed for this Google key`
                              : model.name
                          }
                          className={`flex w-full items-center justify-between gap-3 rounded-[6px] border-0 px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-weak,rgba(0,0,0,0.16))] ${
                            isSelected
                              ? "bg-[var(--surface-inset,#f2f2f2)] text-[var(--text-strong,#161616)] font-medium"
                              : "text-[var(--text-strong,#161616)] hover:bg-[var(--surface-raised,#fafafa)]"
                          } ${
                            googleModelNotListed
                              ? "cursor-not-allowed opacity-55 hover:bg-transparent"
                              : "cursor-pointer"
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-semibold leading-snug text-neutral-950">
                              {model.name}
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] font-normal text-neutral-500">
                              {googleModelNotListed
                                ? "Not listed for this Google key"
                                : describeModelCapabilities(getModelMeta(model.id))}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-2">
                            {googleModelAvailability?.[model.id] === true &&
                              section.providerId === "google" && (
                                <span className="text-[10.5px] font-medium text-emerald-700">
                                  Listed
                                </span>
                              )}
                            {isSelected && !googleModelNotListed && (
                              <Check size={15} className="shrink-0 text-neutral-950" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                    {onSelectDiscoveredModel &&
                      section.providerId &&
                      section.discoveredModels.map((item) => {
                        const isLiveSelected =
                          selectedModel === "custom-model" &&
                          selectedCustomProvider === section.providerId &&
                          selectedCustomModel === item.id;
                        return (
                          <button
                            key={`live:${section.providerId}:${item.id}`}
                            type="button"
                            onClick={() => onSelectDiscoveredModel(section.providerId!, item.id)}
                            className={`flex w-full items-center justify-between gap-3 rounded-[6px] border-0 px-2.5 py-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-weak,rgba(0,0,0,0.16))] ${
                              isLiveSelected
                                ? "bg-[var(--surface-inset,#f2f2f2)] text-[var(--text-strong,#161616)] font-medium"
                                : "text-[var(--text-strong,#161616)] hover:bg-[var(--surface-raised,#fafafa)]"
                            }`}
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-[12.5px] font-medium text-neutral-900">
                                {item.name}
                              </span>
                              <span className="mt-0.5 block truncate font-mono text-[10.5px] text-neutral-400">
                                {item.id}
                              </span>
                            </span>
                            <span className="flex shrink-0 items-center gap-2">
                              <span className="text-[10px] font-medium text-emerald-700">Live</span>
                              {isLiveSelected && (
                                <Check size={15} className="shrink-0 text-neutral-950" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : modalContent;
}
