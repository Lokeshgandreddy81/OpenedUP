import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BENCHMARK_MODELS, CREATOR_METADATA } from "../data/benchmarkModels";
import {
  BenchmarkModelsFilterDropdown,
  BenchmarkFilterModelItem,
} from "../ui/BenchmarkModelsFilterDropdown";
import { SaraLogoMark } from "../ui/SaraLogoMark";

// ─── Catalog-backed metrics ──────────────────────────────────────────────────

type CatalogMetricKey = "tokens" | "cost" | "context" | "taskTime" | "responseTime";

const metricValue = (
  model: (typeof BENCHMARK_MODELS)[number],
  key: CatalogMetricKey
): number | null => {
  const value =
    key === "cost"
      ? model.pricingAvailable === false
        ? null
        : model.pricing.costPerTaskUsd
      : key === "context"
        ? model.contextWindowTokens
        : key === "taskTime"
          ? model.performance.timePerTaskMinutes
          : key === "responseTime"
            ? model.performance.endToEnd500TokensSec
            : key === "tokens"
              ? model.intelligenceIndexTokenTotals?.outputTokens
              : null;
  return typeof value === "number" &&
    Number.isFinite(value) &&
    (key === "cost" ? value >= 0 : value > 0)
    ? value
    : null;
};

const formatMetricValue = (key: CatalogMetricKey, value: number): string => {
  if (key === "cost") return `$${value < 0.01 ? value.toPrecision(2) : value.toFixed(2)}`;
  if (key === "context")
    return `${new Intl.NumberFormat("en", { maximumFractionDigits: 1 }).format(value / 1_000_000)}M tokens`;
  if (key === "taskTime") return `${value.toFixed(1)} min`;
  if (key === "responseTime") return `${value.toFixed(1)} sec`;
  if (key === "tokens")
    return `${new Intl.NumberFormat("en", {
      notation: "compact",
      maximumFractionDigits: 2,
    }).format(value)} tokens`;
  return "No data";
};

interface CatalogMetricSectionProps {
  title: string;
  subtitle: string;
  metricKey: CatalogMetricKey;
  emptyMessage: string;
}

const CatalogMetricSection: React.FC<CatalogMetricSectionProps> = ({
  title,
  subtitle,
  metricKey,
  emptyMessage,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    BENCHMARK_MODELS.map((model) => model.id)
  );
  const [page, setPage] = useState(0);
  const pageSize = 8;

  const modelsWithData = useMemo(() => {
    const data = BENCHMARK_MODELS.flatMap((model) => {
      const value = metricValue(model, metricKey);
      return value == null
        ? []
        : [
            {
              id: model.id,
              name: model.name,
              creator: model.creator,
              color: CREATOR_METADATA[model.creator]?.accentColor || "#171717",
              value,
              label: formatMetricValue(metricKey, value),
              inputTokens: model.intelligenceIndexTokenTotals?.inputTokens,
            },
          ];
    });
    const ascending =
      metricKey === "cost" || metricKey === "taskTime" || metricKey === "responseTime";
    return data.sort((a, b) => (ascending ? a.value - b.value : b.value - a.value));
  }, [metricKey]);

  const filterItems = useMemo<BenchmarkFilterModelItem[]>(
    () =>
      BENCHMARK_MODELS.map((model) => ({
        id: model.id,
        name: model.name,
        creator: model.creator,
        color: CREATOR_METADATA[model.creator]?.accentColor,
        badge: metricValue(model, metricKey) == null ? "No data" : "Data",
      })),
    [metricKey]
  );

  const selectedData = useMemo(
    () => modelsWithData.filter((model) => selectedIds.includes(model.id)),
    [modelsWithData, selectedIds]
  );
  const pageCount = Math.max(1, Math.ceil(selectedData.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const pageItems = selectedData.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const maxValue = Math.max(1, ...selectedData.map((model) => model.value));

  useEffect(() => setPage(0), [selectedIds, metricKey]);

  return (
    <section className="w-full flex flex-col gap-5" aria-labelledby={`${metricKey}-metric-heading`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <SaraLogoMark size={16} color="#171717" className="shrink-0" />
            <h2
              id={`${metricKey}-metric-heading`}
              className="font-serif text-[30px] sm:text-[32px] leading-none text-neutral-900 tracking-tight"
            >
              {title}
            </h2>
          </div>
          <p className="mt-2 text-sm text-neutral-500">{subtitle}</p>
        </div>
        <BenchmarkModelsFilterDropdown
          items={filterItems}
          selectedIds={selectedIds}
          onChangeSelection={setSelectedIds}
          totalCount={BENCHMARK_MODELS.length}
          shownCount={selectedData.length}
          unitLabel="models"
        />
      </div>
      <p className="text-xs text-neutral-500 tabular-nums" aria-live="polite">
        {modelsWithData.length} of {BENCHMARK_MODELS.length} catalog models have data ·{" "}
        {selectedData.length} selected results
      </p>
      {metricKey === "tokens" && (
        <p className="-mt-3 text-xs text-neutral-500">
          Cumulative Intelligence Index totals from published{" "}
          <a
            href="https://artificialanalysis.ai/models"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-neutral-800"
          >
            Artificial Analysis model profiles
          </a>
          . Cached-input totals are not published here.
        </p>
      )}

      {selectedData.length === 0 ? (
        <div
          role="status"
          className="rounded-2xl bg-neutral-50 px-5 py-12 text-center text-sm text-neutral-600"
        >
          {selectedIds.length === 0
            ? "No models selected. Choose models from the filter to view available results."
            : emptyMessage}
        </div>
      ) : (
        <>
          <div
            className="grid grid-cols-2 sm:grid-cols-4 gap-3"
            role="list"
            aria-label={`${title} results`}
          >
            {pageItems.map((item) => (
              <div
                key={item.id}
                role="listitem"
                className="flex min-w-0 flex-col rounded-xl bg-neutral-50 p-3"
              >
                <div className="flex h-40 items-end justify-center border-b border-neutral-200 px-2">
                  <div
                    role="img"
                    aria-label={`${item.name}: ${item.label}`}
                    className="w-full max-w-12 rounded-t-md"
                    style={{
                      height: `${Math.max(4, (item.value / maxValue) * 100)}%`,
                      backgroundColor: item.color,
                    }}
                  />
                </div>
                <p className="mt-2 text-center font-mono text-sm tabular-nums text-neutral-900">
                  {item.label}
                </p>
                {metricKey === "tokens" && item.inputTokens != null && (
                  <p className="mt-1 text-center text-[11px] tabular-nums text-neutral-500">
                    Input {formatMetricValue("tokens", item.inputTokens)}
                  </p>
                )}
                <p className="mt-1 min-h-10 break-words text-center text-xs font-medium text-neutral-700">
                  {item.name}
                </p>
                <p className="text-center text-[11px] text-neutral-500">
                  {CREATOR_METADATA[item.creator]?.name ?? item.creator}
                </p>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 text-xs text-neutral-500">
            <span className="tabular-nums" aria-live="polite">
              Showing {safePage * pageSize + 1}–
              {Math.min((safePage + 1) * pageSize, selectedData.length)} of {selectedData.length}{" "}
              selected models with data
            </span>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                aria-label={`Previous ${title} results`}
                disabled={safePage === 0}
                onClick={() => setPage(safePage - 1)}
                className="rounded-full p-2 text-neutral-700 hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="tabular-nums">
                {safePage + 1} / {pageCount}
              </span>
              <button
                type="button"
                aria-label={`Next ${title} results`}
                disabled={safePage >= pageCount - 1}
                onClick={() => setPage(safePage + 1)}
                className="rounded-full p-2 text-neutral-700 hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <details className="rounded-xl border border-neutral-200 bg-white px-4 py-3">
            <summary className="cursor-pointer text-xs font-medium text-neutral-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900">
              View all {selectedData.length} selected results
            </summary>
            <div className="mt-3 max-h-80 overflow-y-auto no-scrollbar">
              <table className="w-full border-collapse text-left text-xs tabular-nums">
                <thead className="sticky top-0 border-b border-neutral-200 bg-white text-neutral-500">
                  <tr>
                    <th scope="col" className="py-2 pr-3">
                      Model
                    </th>
                    <th scope="col" className="py-2 pr-3">
                      Provider
                    </th>
                    <th scope="col" className="py-2 text-right">
                      {metricKey === "tokens" ? "Output tokens" : title}
                    </th>
                    {metricKey === "tokens" && (
                      <th scope="col" className="py-2 pl-3 text-right">
                        Input tokens
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {selectedData.map((item) => (
                    <tr key={item.id} className="border-b border-neutral-100 last:border-0">
                      <th scope="row" className="py-2 pr-3 font-medium text-neutral-900">
                        {item.name}
                      </th>
                      <td className="py-2 pr-3 text-neutral-600">
                        {CREATOR_METADATA[item.creator]?.name ?? item.creator}
                      </td>
                      <td className="py-2 text-right font-mono text-neutral-900">{item.label}</td>
                      {metricKey === "tokens" && (
                        <td className="py-2 pl-3 text-right font-mono text-neutral-900">
                          {item.inputTokens == null
                            ? "—"
                            : formatMetricValue("tokens", item.inputTokens)}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
};

export default CatalogMetricSection;
