import React from "react";
import type { PresentationProjectHealthBlock } from "@charan-interiors/contracts";

const healthSignalLabels: Record<PresentationProjectHealthBlock["overallSignal"], string> = {
  no_reported_concern: "No reported concern",
  attention: "Needs attention",
  blocked: "Blocked",
  insufficient_information: "Insufficient information",
};
const healthSignalStyles: Record<PresentationProjectHealthBlock["overallSignal"], string> = {
  no_reported_concern: "bg-neutral-100 text-neutral-700",
  attention: "bg-amber-100 text-amber-900",
  blocked: "bg-rose-100 text-rose-900",
  insufficient_information: "bg-amber-100 text-amber-900",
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
const milestoneStatusStyles: Record<
  PresentationProjectHealthBlock["milestones"][number]["reportedStatus"],
  string
> = {
  planned: "border-neutral-200 bg-neutral-100 text-neutral-800",
  in_progress: "border-blue-200 bg-blue-100 text-blue-900",
  complete: "border-emerald-200 bg-emerald-100 text-emerald-900",
  blocked: "border-rose-200 bg-rose-100 text-rose-900",
  unknown: "border-amber-200 bg-amber-100 text-amber-900",
};

export const ProjectHealthBlockView: React.FC<{
  block: PresentationProjectHealthBlock;
}> = ({ block }) => (
  <section
    className="space-y-4 py-1"
    data-presentation-block="project-health"
    aria-label="Project health check"
  >
    <header className="flex flex-wrap items-center gap-2">
      <h3 className="font-serif text-[17px] leading-6 text-neutral-950">{block.title}</h3>
      <span
        className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${healthSignalStyles[block.overallSignal]}`}
      >
        {healthSignalLabels[block.overallSignal]}
      </span>
    </header>
    <p className="text-[13px] leading-5 text-neutral-700">{block.summary}</p>
    {block.milestones.length > 0 && (
      <section aria-label="Milestones">
        <h4 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
          Reported milestones
        </h4>
        <ul className="space-y-2">
          {block.milestones.map((milestone) => (
            <li key={milestone.id} className="min-w-0 rounded-xl bg-neutral-50 p-3">
              <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                <span className="min-w-0 break-words text-[13px] font-medium text-neutral-900">
                  {milestone.title}
                </span>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${milestoneStatusStyles[milestone.reportedStatus]}`}
                >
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
    {block.blockers.length > 0 && <HealthFindingList title="Reported blockers" items={block.blockers} />}
    {block.potentialRisks.length > 0 && (
      <section aria-label="Assessed potential risks">
        <h4 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
          Assessed potential risks
        </h4>
        <ul className="space-y-2">
          {block.potentialRisks.map((risk) => (
            <li key={risk.id} className="min-w-0 rounded-xl bg-amber-50/70 p-3">
              <p className="break-words text-[13px] font-medium text-neutral-900">{risk.title}</p>
              <p className="mt-1 break-words text-[12px] leading-5 text-neutral-700">
                Basis: {risk.basis}
              </p>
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
      <section className="rounded-xl bg-neutral-50 p-3" aria-label="Unknowns">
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
        <li key={item.id} className="min-w-0 rounded-xl bg-amber-50/70 p-3">
          <p className="break-words text-[13px] font-medium text-neutral-900">{item.title}</p>
          <p className="mt-1 break-words text-[12px] leading-5 text-neutral-700">
            Reported basis: {item.basis}
          </p>
        </li>
      ))}
    </ul>
  </section>
);
