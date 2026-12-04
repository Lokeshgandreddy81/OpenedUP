import React from "react";
import type { PresentationConstraintTrackerBlock } from "@charan-interiors/contracts";

const qualitativeLabels = {
  met: "Reported met",
  at_risk: "Reported at risk",
  unmet: "Reported unmet",
  unknown: "Unknown",
} as const;

function constraintStatus(
  constraint: PresentationConstraintTrackerBlock["constraints"][number]
): string {
  if (constraint.type === "budget") {
    return constraint.plannedAmount > constraint.maximumAmount
      ? "Over stated budget limit"
      : "Within stated budget limit";
  }
  if (constraint.type === "deadline") {
    return constraint.plannedFinish > constraint.deadline
      ? "After stated deadline"
      : "On or before stated deadline";
  }
  return qualitativeLabels[constraint.status];
}

export const ConstraintTrackerBlockView: React.FC<{
  block: PresentationConstraintTrackerBlock;
}> = ({ block }) => (
  <section
    className="space-y-3 py-1"
    data-presentation-block="constraint_tracker"
    aria-label={block.title}
  >
    <header className="space-y-1">
      <h3 className="font-serif text-[18px] leading-tight text-neutral-950">{block.title}</h3>
      <p className="text-[12px] text-neutral-600">Reported limits and their stated plan values.</p>
    </header>
    <ul className="!list-none !p-0 divide-y divide-neutral-200">
      {block.constraints.map((constraint) => (
        <li
          key={constraint.id}
          aria-label={constraint.title}
          className="space-y-1.5 py-3 first:pt-1"
        >
          <div className="min-w-0 space-y-0.5">
            <h4 className="break-words text-[13px] font-medium text-neutral-900">
              {constraint.title}
            </h4>
            <p className="break-words text-[12px] font-medium text-neutral-800">
              {constraintStatus(constraint)}
            </p>
          </div>
          {constraint.type === "budget" && (
            <p className="text-[12px] leading-5 text-neutral-700">
              Planned:{" "}
              <span className="tabular-nums">
                {constraint.plannedAmount.toLocaleString()} {constraint.currency}
              </span>
              <span aria-hidden="true"> · </span>
              Limit:{" "}
              <span className="tabular-nums">
                {constraint.maximumAmount.toLocaleString()} {constraint.currency}
              </span>
            </p>
          )}
          {constraint.type === "deadline" && (
            <p className="text-[12px] leading-5 text-neutral-700">
              Planned finish:{" "}
              <time dateTime={constraint.plannedFinish} className="tabular-nums">
                {constraint.plannedFinish}
              </time>
              <span aria-hidden="true"> · </span>
              Deadline:{" "}
              <time dateTime={constraint.deadline} className="tabular-nums">
                {constraint.deadline}
              </time>
            </p>
          )}
          {constraint.type === "qualitative" && (
            <p className="text-[12px] leading-5 text-neutral-700">
              Status is shown as reported; no numeric comparison is available.
            </p>
          )}
          {constraint.basis && (
            <p className="break-words text-[12px] leading-5 text-neutral-600">
              Basis: {constraint.basis}
            </p>
          )}
        </li>
      ))}
    </ul>
  </section>
);
