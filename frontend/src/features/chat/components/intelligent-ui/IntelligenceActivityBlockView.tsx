import React from "react";
import type { PresentationIntelligenceActivityBlock } from "@charan-interiors/contracts";

const categoryLabels: Record<
  PresentationIntelligenceActivityBlock["entries"][number]["category"],
  string
> = {
  analysis: "Analysis",
  assumption_change: "Assumption changed",
  recommendation: "Recommendation",
  plan_change: "Plan changed",
};

export const IntelligenceActivityBlockView: React.FC<{
  block: PresentationIntelligenceActivityBlock;
}> = ({ block }) => (
  <section
    className="space-y-3 py-1"
    data-presentation-block="intelligence_activity"
    aria-label={block.title}
  >
    <header className="flex flex-wrap items-baseline justify-between gap-2 px-4">
      <h3 className="font-serif text-[19px] leading-tight tracking-[-0.02em] text-neutral-950">
        {block.title}
      </h3>
      <span className="text-[11px] tabular-nums text-neutral-600">
        {block.entries.length} updates
      </span>
    </header>
    <ol className="divide-y divide-neutral-200 border-y border-neutral-200 px-4">
      {block.entries.map((entry) => (
        <li key={entry.id} className="min-w-0 py-3 first:pt-3 last:pb-3">
          <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-neutral-600">
              {categoryLabels[entry.category]}
            </span>
            {entry.dateText && (
              <time className="text-[11px] tabular-nums text-neutral-500">{entry.dateText}</time>
            )}
          </div>
          <p className="mt-2 break-words text-[13px] leading-5 text-neutral-800">{entry.summary}</p>
          {entry.change && (
            <div className="mt-2 space-y-1 border-l border-neutral-300 pl-3 text-[12px] leading-5 text-neutral-700">
              <p className="font-medium text-neutral-900">{entry.change.label}</p>
              <p>
                <span className="text-neutral-600">Before: </span>
                {entry.change.before}
              </p>
              <p>
                <span className="text-neutral-600">After: </span>
                {entry.change.after}
              </p>
              {entry.change.reason && (
                <p>
                  <span className="text-neutral-600">Why: </span>
                  {entry.change.reason}
                </p>
              )}
            </div>
          )}
        </li>
      ))}
    </ol>
  </section>
);
