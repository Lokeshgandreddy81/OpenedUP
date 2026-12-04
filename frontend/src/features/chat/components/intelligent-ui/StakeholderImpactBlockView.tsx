import React from "react";
import type { PresentationStakeholderImpactBlock } from "@charan-interiors/contracts";

export const StakeholderImpactBlockView: React.FC<{
  block: PresentationStakeholderImpactBlock;
}> = ({ block }) => (
  <section
    className="space-y-3 py-1"
    data-presentation-block="stakeholder_impact"
    aria-label={block.title}
  >
    <header className="flex flex-wrap items-baseline justify-between gap-2 px-4">
      <h3 className="font-serif text-[19px] leading-tight tracking-[-0.02em] text-neutral-950">
        {block.title}
      </h3>
      <span className="text-[11px] tabular-nums text-neutral-600">
        {block.stakeholders.length} stakeholders
      </span>
    </header>
    <ul
      className="m-0 list-none divide-y divide-neutral-200 border-y border-neutral-200 p-0"
      style={{ listStyle: "none" }}
    >
      {block.stakeholders.map((stakeholder) => {
        const relatedImpacts = block.impacts.filter(
          (impact) => impact.stakeholderId === stakeholder.id
        );
        return (
          <li key={stakeholder.id} className="space-y-2 px-4 py-3">
            <div>
              <h4 className="text-[14px] font-semibold leading-5 text-neutral-900">
                {stakeholder.name}
              </h4>
              {(stakeholder.role || stakeholder.team) && (
                <div className="mt-0.5 flex flex-col text-[12px] leading-5 text-neutral-600 sm:flex-row sm:gap-2">
                  {stakeholder.role && <span>{stakeholder.role}</span>}
                  {stakeholder.team && <span>{stakeholder.team}</span>}
                </div>
              )}
            </div>
            {relatedImpacts.length ? (
              <ul
                className="m-0 list-none space-y-2 border-l border-neutral-300 pl-3"
                style={{ listStyle: "none" }}
              >
                {relatedImpacts.map((item) => (
                  <li key={item.id} className="space-y-0.5">
                    <p className="text-[11px] font-medium text-neutral-600">{item.decision}</p>
                    <p className="text-[13px] leading-5 text-neutral-800">{item.impact}</p>
                    {item.basis && (
                      <p className="text-[11px] leading-4 text-neutral-500">Basis: {item.basis}</p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[12px] leading-5 text-neutral-500">No impact detail supplied.</p>
            )}
          </li>
        );
      })}
    </ul>
  </section>
);
