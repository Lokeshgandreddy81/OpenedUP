import React from "react";
import type { PresentationPlanConsistencyBlock } from "@charan-interiors/contracts";

const dimensionLabels: Record<
  PresentationPlanConsistencyBlock["checks"][number]["dimension"],
  string
> = {
  recommendation: "Recommendation",
  budget: "Budget",
  timeline: "Timeline",
  constraints: "Constraints",
  dependencies: "Dependencies",
};
const resultLabels: Record<PresentationPlanConsistencyBlock["checks"][number]["result"], string> = {
  aligned: "Aligned",
  conflict: "Conflict",
  not_assessed: "Not assessed",
};

export const PlanConsistencyBlockView: React.FC<{ block: PresentationPlanConsistencyBlock }> = ({
  block,
}) => (
  <section
    className="space-y-3 py-1"
    data-presentation-block="plan_consistency"
    aria-label={block.title}
  >
    <header className="flex flex-wrap items-baseline justify-between gap-2 px-4">
      <h3 className="font-serif text-[19px] leading-tight tracking-[-0.02em] text-neutral-950">
        {block.title}
      </h3>
      <span className="text-[11px] tabular-nums text-neutral-600">
        {block.checks.length} checks
      </span>
    </header>
    <ol
      className="m-0 list-none divide-y divide-neutral-200 border-y border-neutral-200 p-0"
      style={{ listStyle: "none" }}
    >
      {block.checks.map((check) => (
        <li key={check.id} className="space-y-2 px-4 py-3">
          <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-600">
              {dimensionLabels[check.dimension]}
            </h4>
            <span className="text-[11px] font-medium text-neutral-700">
              {resultLabels[check.result]}
            </span>
          </div>
          {check.facts.length > 0 && (
            <dl className="grid min-w-0 gap-x-4 gap-y-2 sm:grid-cols-2">
              {check.facts.map((fact, index) => (
                <div key={`${check.id}-${index}`} className="min-w-0">
                  <dt className="text-[11px] text-neutral-600">{fact.label}</dt>
                  <dd className="break-words text-[13px] leading-5 text-neutral-900">
                    {fact.value}
                  </dd>
                  {fact.basis && (
                    <dd className="mt-0.5 break-words text-[11px] leading-4 text-neutral-500">
                      {fact.basis}
                    </dd>
                  )}
                </div>
              ))}
            </dl>
          )}
          <p className="text-[12px] leading-5 text-neutral-700">{check.explanation}</p>
        </li>
      ))}
    </ol>
  </section>
);
