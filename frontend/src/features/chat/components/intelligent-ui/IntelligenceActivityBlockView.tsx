import React from "react";
import type { PresentationIntelligenceActivityBlock } from "@charan-interiors/contracts";

const categoryLabels: Record<
  PresentationIntelligenceActivityBlock["entries"][number]["category"],
  string
> = {
  analysis: "Analysis",
  assumption_change: "Assumption changed",
  recommendation: "Recommendation",
};

export const IntelligenceActivityBlockView: React.FC<{
  block: PresentationIntelligenceActivityBlock;
}> = ({ block }) => (
  <section
    className="space-y-3 py-1"
    data-presentation-block="intelligence_activity"
    aria-label={block.title}
  >
    <header className="flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="font-serif text-[19px] leading-tight tracking-[-0.02em] text-neutral-950">
        {block.title}
      </h3>
      <span className="text-[11px] tabular-nums text-neutral-600">
        {block.entries.length} updates
      </span>
    </header>
    <ol className="divide-y divide-neutral-200 border-y border-neutral-200">
      {block.entries.map((entry) => (
        <li key={entry.id} className="min-w-0 py-3 first:pt-3 last:pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-neutral-600">
              {categoryLabels[entry.category]}
            </span>
            {entry.dateText && (
              <time className="text-[11px] tabular-nums text-neutral-500">
                {entry.dateText}
              </time>
            )}
          </div>
          <p className="mt-2 break-words text-[13px] leading-5 text-neutral-800">
            {entry.summary}
          </p>
        </li>
      ))}
    </ol>
  </section>
);
