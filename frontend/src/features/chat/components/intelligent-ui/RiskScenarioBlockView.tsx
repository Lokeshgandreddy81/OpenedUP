import React from "react";
import type { PresentationRiskScenarioBlock } from "@charan-interiors/contracts";
import { projectRiskScenario } from "./riskScenarioProjection";

const likelihoodLabels = { low: "Low", medium: "Medium", high: "High" } as const;

export const RiskScenarioBlockView: React.FC<{ block: PresentationRiskScenarioBlock }> = ({
  block,
}) => {
  const [selectedId, setSelectedId] = React.useState(block.scenarios[0]?.id ?? "");
  const effectiveSelectedId = block.scenarios.some((s) => s.id === selectedId)
    ? selectedId
    : (block.scenarios[0]?.id ?? "");
  const projection = projectRiskScenario(block, effectiveSelectedId);
  if (!projection) return null;

  return (
    <section
      className="space-y-3 py-1"
      data-presentation-block="risk-scenario"
      aria-label={block.title}
    >
      <header className="space-y-1">
        <h3 className="font-serif text-[18px] leading-tight text-neutral-950">{block.title}</h3>
        <p className="text-[13px] font-medium text-neutral-900">Risk: {block.risk.title}</p>
        <p className="text-[12px] leading-5 text-neutral-700">Basis: {block.risk.basis}</p>
        {block.risk.likelihood && (
          <p className="text-[12px] text-neutral-600">
            Reported likelihood: {likelihoodLabels[block.risk.likelihood]}
          </p>
        )}
      </header>
      <label className="grid max-w-full gap-1 text-[12px] font-medium text-neutral-700">
        Scenario
        <select
          aria-label="Risk scenario"
          value={effectiveSelectedId}
          onChange={(event) => setSelectedId(event.target.value)}
          className="min-h-11 w-full min-w-0 rounded-none border-0 border-b border-neutral-300 bg-transparent px-1 text-sm text-neutral-900"
        >
          {block.scenarios.map((scenario) => (
            <option key={scenario.id} value={scenario.id}>
              {scenario.title}
            </option>
          ))}
        </select>
      </label>
      <section
        aria-label={`${projection.scenario.title} projected impacts`}
        className="grid min-w-0 gap-x-6 gap-y-4 border-t border-neutral-200 pt-3 sm:grid-cols-2"
      >
        <ImpactGroup title="Baseline">
          {block.baseline?.budget && (
            <ImpactValue
              label="Budget"
              value={`${block.baseline.budget.amount.toLocaleString()} ${block.baseline.budget.currency}`}
            />
          )}
          {block.baseline?.finishDate && (
            <ImpactValue
              label="Finish"
              value={block.baseline.finishDate}
              date={block.baseline.finishDate}
            />
          )}
          {block.baseline?.outcome && (
            <ImpactValue label="Outcome" value={block.baseline.outcome} />
          )}
          {!block.baseline && (
            <p className="text-[12px] text-neutral-600">No baseline was supplied.</p>
          )}
        </ImpactGroup>
        <ImpactGroup title={projection.scenario.title}>
          {projection.budgetTotal !== undefined && (
            <ImpactValue
              label="Budget"
              value={`${projection.budgetTotal.toLocaleString()} ${projection.currency}`}
              strong
            />
          )}
          {projection.scenario.budgetDelta !== undefined && (
            <ImpactValue
              label="Budget change"
              value={`${projection.scenario.budgetDelta > 0 ? "+" : ""}${projection.scenario.budgetDelta.toLocaleString()} ${projection.currency ?? "currency not supplied"}`}
            />
          )}
          {projection.finishDate && (
            <ImpactValue
              label="Finish"
              value={projection.finishDate}
              date={projection.finishDate}
              strong
            />
          )}
          {projection.scenario.delayCalendarDays !== undefined && (
            <ImpactValue
              label="Schedule change"
              value={`${projection.scenario.delayCalendarDays} calendar days`}
            />
          )}
          {projection.scenario.outcome && (
            <ImpactValue label="Outcome" value={projection.scenario.outcome} />
          )}
          {projection.budgetTotal === undefined &&
            projection.finishDate === undefined &&
            !projection.scenario.outcome && (
              <p className="text-[12px] text-neutral-600">
                Impacts cannot be projected because required baseline values were not supplied.
              </p>
            )}
        </ImpactGroup>
        {projection.scenario.assumptions && projection.scenario.assumptions.length > 0 && (
          <div className="sm:col-span-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-600">
              Assumptions
            </h4>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-[12px] leading-5 text-neutral-700">
              {projection.scenario.assumptions.map((assumption, index) => (
                <li key={`${projection.scenario.id}-${index}`}>{assumption}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
      <p className="text-[11px] text-neutral-600">
        Scenario impacts are conditional estimates from the supplied inputs; likelihood is not
        converted to a probability.
      </p>
    </section>
  );
};

const ImpactGroup: React.FC<React.PropsWithChildren<{ title: string }>> = ({ title, children }) => (
  <section className="min-w-0 space-y-1.5" aria-label={title}>
    <h4 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-700">
      {title}
    </h4>
    <div className="space-y-1.5">{children}</div>
  </section>
);

const ImpactValue: React.FC<{ label: string; value: string; date?: string; strong?: boolean }> = ({
  label,
  value,
  date,
  strong,
}) => (
  <p
    className={`break-words text-[12px] leading-5 ${strong ? "font-medium text-neutral-950" : "text-neutral-700"}`}
  >
    <span className="text-neutral-600">{label}: </span>
    {date ? (
      <time dateTime={date} className="tabular-nums">
        {value}
      </time>
    ) : (
      value
    )}
  </p>
);
