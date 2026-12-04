import React from "react";
import type { PresentationDecisionBriefBlock } from "@charan-interiors/contracts";

const supportLabels: Record<PresentationDecisionBriefBlock["evidence"][number]["support"], string> =
  {
    strong: "Strong support",
    moderate: "Moderate support",
    limited: "Limited support",
  };

export const DecisionBriefBlockView: React.FC<{ block: PresentationDecisionBriefBlock }> = ({
  block,
}) => (
  <section
    className="space-y-4 py-1"
    data-presentation-block="decision_brief"
    aria-label={block.title}
  >
    <h3 className="px-4 font-serif text-[19px] leading-tight tracking-[-0.02em] text-neutral-950">
      {block.title}
    </h3>
    <section
      className="space-y-1 border-y border-neutral-200 px-4 py-3"
      aria-label="Recommendation"
    >
      <h4 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-neutral-600">
        Recommendation
      </h4>
      <p className="text-[14px] leading-6 text-neutral-900">{block.recommendation}</p>
    </section>
    <section className="space-y-2 px-4" aria-label="Options">
      <h4 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-neutral-600">
        Options
      </h4>
      <ol
        className="m-0 list-none divide-y divide-neutral-200 border-y border-neutral-200 p-0"
        style={{ listStyle: "none" }}
      >
        {block.options.map((option) => (
          <li key={option.id} className="space-y-1.5 py-3">
            <h5 className="text-[14px] font-semibold leading-5 text-neutral-900">{option.title}</h5>
            <p className="text-[13px] leading-5 text-neutral-700">{option.summary}</p>
            <ul className="m-0 list-none space-y-1 p-0" style={{ listStyle: "none" }}>
              {option.tradeoffs.map((tradeoff, index) => (
                <li
                  key={`${option.id}-${index}`}
                  className="text-[12px] leading-5 text-neutral-600"
                >
                  {tradeoff}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
    <section className="space-y-2 px-4" aria-label="Evidence">
      <h4 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-neutral-600">
        Evidence
      </h4>
      {block.evidence.length ? (
        <ul
          className="m-0 list-none divide-y divide-neutral-200 border-y border-neutral-200 p-0"
          style={{ listStyle: "none" }}
        >
          {block.evidence.map((item, index) => (
            <li key={`${item.source}-${index}`} className="space-y-1 py-2.5">
              <p className="text-[13px] leading-5 text-neutral-800">{item.statement}</p>
              <p className="text-[11px] leading-4 text-neutral-600">
                {supportLabels[item.support]} · {item.source}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[12px] leading-5 text-neutral-600">No evidence was supplied.</p>
      )}
    </section>
    <section className="space-y-1 px-4" aria-label="Open questions">
      <h4 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-neutral-600">
        Open questions
      </h4>
      {block.openQuestions.length ? (
        <ul className="m-0 list-none space-y-1 p-0" style={{ listStyle: "none" }}>
          {block.openQuestions.map((question, index) => (
            <li key={index} className="text-[12px] leading-5 text-neutral-700">
              {question}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[12px] leading-5 text-neutral-600">No open questions were supplied.</p>
      )}
    </section>
    <section className="space-y-1 border-t border-neutral-200 px-4 pt-3" aria-label="Next step">
      <h4 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-neutral-600">
        Next step
      </h4>
      <p className="text-[13px] leading-5 text-neutral-800">{block.nextStep}</p>
    </section>
  </section>
);
