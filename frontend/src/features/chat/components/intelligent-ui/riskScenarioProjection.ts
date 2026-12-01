import type { PresentationRiskScenarioBlock } from "@charan-interiors/contracts";

export function addCalendarDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const result = new Date(Date.UTC(year!, month! - 1, day! + days));
  return result.toISOString().slice(0, 10);
}

export function projectRiskScenario(
  block: PresentationRiskScenarioBlock,
  scenarioId: string
) {
  const scenario = block.scenarios.find((candidate) => candidate.id === scenarioId);
  if (!scenario) return null;
  const baselineBudget = block.baseline?.budget;
  const budgetTotal = baselineBudget && scenario.budgetDelta !== undefined
    ? baselineBudget.amount + scenario.budgetDelta
    : undefined;
  const finishDate = block.baseline?.finishDate && scenario.delayCalendarDays !== undefined
    ? addCalendarDays(block.baseline.finishDate, scenario.delayCalendarDays)
    : undefined;
  return { scenario, budgetTotal, currency: baselineBudget?.currency, finishDate };
}
