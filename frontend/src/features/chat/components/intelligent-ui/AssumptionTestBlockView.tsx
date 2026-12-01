import React from "react";
import type { PresentationAssumptionTestBlock } from "@charan-interiors/contracts";

export const AssumptionTestBlockView: React.FC<{ block: PresentationAssumptionTestBlock }> = ({
  block,
}) => (
  <section
    className="min-w-0 space-y-4 py-1 sm:p-5"
    data-presentation-block="assumption_test"
    aria-label={block.title}
  >
    <header className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-600">
          Assumption test
        </span>
        <span className="text-[11px] text-neutral-600">
          Suggested timebox: {block.timebox}
        </span>
      </div>
      <h3 className="break-words font-serif text-[20px] leading-tight text-neutral-950">
        {block.title}
      </h3>
    </header>

    <div className="min-w-0 space-y-2">
      <h4 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
        Assumption
      </h4>
      <p className="break-words text-[14px] leading-6 text-neutral-900">{block.assumption}</p>
      <p className="break-words border-l-2 border-neutral-300 pl-3 text-[12px] leading-5 text-neutral-600">
        Basis: {block.basis}
      </p>
    </div>

    <div className="min-w-0">
      <h4 className="text-[13px] font-semibold text-neutral-900">Proposed experiment</h4>
      <p className="mt-1 break-words text-[13px] leading-5 text-neutral-700">
        {block.experiment}
      </p>
      <ol
        className="mt-3 grid min-w-0 gap-1"
        style={{ listStyleType: "none" }}
      >
        {block.steps.map((step, index) => (
          <li key={step.id} className="min-w-0 py-0.5">
            <h5 className="break-words text-[13px] font-semibold text-neutral-900">
              <span className="mr-1.5 font-normal tabular-nums text-neutral-500">{index + 1}.</span>
              {step.title}
            </h5>
            <p className="mt-1 break-words text-[12.5px] leading-5 text-neutral-600">{step.body}</p>
          </li>
        ))}
      </ol>
    </div>

    <p className="min-w-0 break-words text-[12.5px] leading-5 text-neutral-600">
      <span className="font-semibold text-neutral-800">Observe and record: </span>
      {block.observation}
    </p>

    <div className="min-w-0 space-y-2">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-500">
        Proposed before the experiment
      </p>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <CriteriaList title="Success criteria" items={block.successCriteria} />
        <CriteriaList title="Contrary evidence" items={block.contraryEvidence} />
      </div>
    </div>

    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <CriteriaList title="Guardrails" items={block.guardrails} />
      <div className="min-w-0 p-3.5">
        <h4 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
          Next decision
        </h4>
        <p className="mt-1 break-words text-[13px] leading-5 text-neutral-700">{block.nextDecision}</p>
      </div>
    </div>
  </section>
);

const CriteriaList: React.FC<{
  title: string;
  items: string[];
}> = ({ title, items }) => (
  <div className="min-w-0 p-3.5">
    <h4 className="break-words text-[12px] font-semibold uppercase tracking-[0.08em] text-neutral-700">
      {title}
    </h4>
    <ul className="mt-2 list-disc space-y-1 pl-4 text-[12.5px] leading-5 text-neutral-700">
      {items.map((item, index) => (
        <li key={`${index}-${item}`} className="break-words">
          {item}
        </li>
      ))}
    </ul>
  </div>
);
