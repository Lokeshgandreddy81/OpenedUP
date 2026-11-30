import React from "react";
import type { PresentationAssumptionTestBlock } from "@charan-interiors/contracts";

export const AssumptionTestBlockView: React.FC<{ block: PresentationAssumptionTestBlock }> = ({
  block,
}) => (
  <section
    className="min-w-0 space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5"
    data-presentation-block="assumption_test"
    aria-label={block.title}
  >
    <header className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-brand-purple/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-brand-purple">
          Assumption test
        </span>
        <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] text-neutral-600">
          Suggested timebox: {block.timebox}
        </span>
      </div>
      <h3 className="break-words font-serif text-[20px] leading-tight text-neutral-950">
        {block.title}
      </h3>
    </header>

    <div className="min-w-0 space-y-2 rounded-xl bg-neutral-50 p-3.5">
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
      <ol className="mt-3 grid min-w-0 gap-2">
        {block.steps.map((step, index) => (
          <li key={step.id} className="flex min-w-0 gap-3 rounded-xl bg-neutral-100/80 p-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-[11px] font-semibold tabular-nums text-white">
              {index + 1}
            </span>
            <div className="min-w-0 break-words">
              <h5 className="text-[13px] font-semibold text-neutral-900">{step.title}</h5>
              <p className="mt-1 text-[12.5px] leading-5 text-neutral-600">{step.body}</p>
            </div>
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
        <CriteriaList title="Success criteria" items={block.successCriteria} tone="green" />
        <CriteriaList title="Contrary evidence" items={block.contraryEvidence} tone="amber" />
      </div>
    </div>

    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <CriteriaList title="Guardrails" items={block.guardrails} tone="neutral" />
      <div className="min-w-0 rounded-xl border border-neutral-200 p-3.5">
        <h4 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
          Next decision
        </h4>
        <p className="mt-1 break-words text-[13px] leading-5 text-neutral-700">{block.nextDecision}</p>
      </div>
    </div>
  </section>
);

const toneClasses = {
  green: "border-emerald-200 bg-emerald-50/60",
  amber: "border-amber-200 bg-amber-50/60",
  neutral: "border-neutral-200 bg-neutral-50",
} as const;

const CriteriaList: React.FC<{
  title: string;
  items: string[];
  tone: keyof typeof toneClasses;
}> = ({ title, items, tone }) => (
  <div className={`min-w-0 rounded-xl border p-3.5 ${toneClasses[tone]}`}>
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
