import React, { useMemo, useState } from "react";
import type { PresentationProjectHealthBlock } from "@charan-interiors/contracts";

const healthSignalLabels: Record<PresentationProjectHealthBlock["overallSignal"], string> = {
  no_reported_concern: "No reported concern",
  attention: "Needs attention",
  blocked: "Blocked",
  insufficient_information: "Insufficient information",
};
const milestoneStatusLabels: Record<
  PresentationProjectHealthBlock["milestones"][number]["reportedStatus"],
  string
> = {
  planned: "Planned",
  in_progress: "In progress",
  complete: "Complete",
  blocked: "Blocked",
  unknown: "Unknown",
};
export const ProjectHealthBlockView: React.FC<{
  block: PresentationProjectHealthBlock;
}> = ({ block }) => {
  const [riskSort, setRiskSort] = useState<"source" | "likelihood" | "impact" | "urgency">(
    "source"
  );
  const sortedRisks = useMemo(() => {
    if (riskSort === "source") return block.potentialRisks;
    const rank = { low: 1, medium: 2, high: 3 } as const;
    return block.potentialRisks
      .map((risk, index) => ({ risk, index }))
      .sort((a, b) => {
        const aValue = a.risk[riskSort];
        const bValue = b.risk[riskSort];
        const difference = (bValue ? rank[bValue] : 0) - (aValue ? rank[aValue] : 0);
        return difference || a.index - b.index;
      })
      .map(({ risk }) => risk);
  }, [block.potentialRisks, riskSort]);

  return (
    <section
      className="space-y-4 py-1 pb-14 sm:pb-1"
      data-presentation-block="project-health"
      aria-label="Project health check"
    >
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="font-serif text-[17px] leading-6 text-neutral-950">{block.title}</h3>
        <span className="text-[12px] font-medium text-neutral-600">
          {healthSignalLabels[block.overallSignal]}
        </span>
      </header>
      <p className="text-[13px] leading-5 text-neutral-700">{block.summary}</p>
      <section aria-label="Health overview" className="grid grid-cols-3 gap-2">
        <HealthCount label="Milestones" count={block.milestones.length} />
        <HealthCount label="Blockers" count={block.blockers.length} />
        <HealthCount label="Risks" count={block.potentialRisks.length} />
      </section>
      {block.milestones.length > 0 && (
        <section aria-label="Milestones">
          <h4 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
            Reported milestones
          </h4>
          <ul className="space-y-2">
            {block.milestones.map((milestone) => (
              <li key={milestone.id} className="min-w-0 rounded-xl p-3">
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                  <span className="min-w-0 break-words text-[13px] font-medium text-neutral-900">
                    {milestone.title}
                  </span>
                  <span className="shrink-0 text-[11px] font-medium text-neutral-600">
                    {milestoneStatusLabels[milestone.reportedStatus]}
                  </span>
                </div>
                {(milestone.targetDateText || milestone.note) && (
                  <p className="mt-1 break-words text-[12px] leading-5 text-neutral-600">
                    {[milestone.targetDateText, milestone.note].filter(Boolean).join(" · ")}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {block.blockers.length > 0 && (
        <HealthFindingList title="Reported blockers" items={block.blockers} />
      )}
      {block.potentialRisks.length > 0 && (
        <section aria-label="Assessed potential risks">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
              Assessed potential risks
            </h4>
            <label className="flex items-center gap-2 text-[11px] text-neutral-600">
              <span>Sort by</span>
              <select
                aria-label="Sort risks by"
                className="min-h-9 rounded-none border-0 border-b border-neutral-300 bg-transparent px-1 text-[12px] text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7698fd]"
                value={riskSort}
                onChange={(event) => setRiskSort(event.target.value as typeof riskSort)}
              >
                <option value="source">As reported</option>
                <option value="likelihood">Likelihood</option>
                <option value="impact">Impact</option>
                <option value="urgency">Urgency</option>
              </select>
            </label>
          </div>
          <ul className="space-y-2">
            {sortedRisks.map((risk) => (
              <li key={risk.id} className="min-w-0 rounded-xl p-3">
                <p className="break-words text-[13px] font-medium text-neutral-900">{risk.title}</p>
                <p className="mt-1 break-words text-[12px] leading-5 text-neutral-700">
                  Basis: {risk.basis}
                </p>
                <div
                  className="mt-2 grid grid-cols-1 gap-1.5 sm:flex sm:flex-wrap"
                  aria-label={`Reported dimensions for ${risk.title}`}
                >
                  <RiskDimension label="Likelihood" value={risk.likelihood} />
                  <RiskDimension label="Impact" value={risk.impact} />
                  <RiskDimension label="Urgency" value={risk.urgency} />
                </div>
                {risk.mitigation && (
                  <p className="mt-1 break-words text-[12px] leading-5 text-neutral-700">
                    Possible mitigation: {risk.mitigation}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {block.unknowns.length > 0 && (
        <section className="rounded-xl p-3" aria-label="Unknowns">
          <h4 className="mb-1 text-[12px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
            Still unknown
          </h4>
          <ul className="space-y-1">
            {block.unknowns.map((unknown, index) => (
              <li
                key={`${unknown}-${index}`}
                className="break-words text-[12px] leading-5 text-neutral-700"
              >
                {unknown}
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
};

const HealthCount: React.FC<{ label: string; count: number }> = ({ label, count }) => (
  <div className="min-w-0 px-1 py-2 text-center sm:px-3">
    <p className="font-serif text-[19px] leading-5 tabular-nums text-neutral-950">{count}</p>
    <p className="mt-1 whitespace-nowrap text-[8px] font-medium uppercase tracking-[-0.02em] text-neutral-500 sm:text-[11px] sm:tracking-[0.08em]">
      {label}
    </p>
  </div>
);

const RiskDimension: React.FC<{ label: string; value?: "low" | "medium" | "high" }> = ({
  label,
  value,
}) => (
  <span className="text-[11px] text-neutral-600">
    {label}:{" "}
    <span className="font-medium capitalize text-neutral-800">{value ?? "Not reported"}</span>
  </span>
);

const HealthFindingList: React.FC<{
  title: string;
  items: Array<{ id: string; title: string; basis: string }>;
}> = ({ title, items }) => (
  <section aria-label={title}>
    <h4 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
      {title}
    </h4>
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.id} className="min-w-0 rounded-xl p-3">
          <p className="break-words text-[13px] font-medium text-neutral-900">{item.title}</p>
          <p className="mt-1 break-words text-[12px] leading-5 text-neutral-700">
            Reported basis: {item.basis}
          </p>
        </li>
      ))}
    </ul>
  </section>
);
