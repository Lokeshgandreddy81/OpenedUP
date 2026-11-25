import type { ComparisonWorkspaceCriterion } from "../../types/intelligentUi.js";

type FixtureOption = { key: string; header: string };

function fixture(
  options: FixtureOption[],
  criteria: ComparisonWorkspaceCriterion[] = [
    { id: "price", name: "Price", weight: 5, direction: "lower", unit: "USD" },
  ]
) {
  return {
    type: "comparison_table" as const,
    title: "Compare options",
    columns: criteria.map(({ id, name }) => ({ key: id, header: name })),
    rows: options.map((option) => ({
      criterion: option.key,
      ...Object.fromEntries(criteria.map(({ id }) => [id, "Not provided"])),
    })),
    criteria,
    cells: options.flatMap((option) =>
      criteria.map(({ id }) => ({
        optionId: option.key,
        criterionId: id,
        value: "Not provided",
      }))
    ),
    evidence: [] as Array<{
      id: string;
      claim: string;
      source: string;
      confidence: "high" | "medium" | "low" | "unsourced";
    }>,
  };
}

export const comparisonWorkspaceFixtures = {
  normal: {
    ...fixture(
      [
        { key: "alpha", header: "Alpha" },
        { key: "beta", header: "Beta" },
      ],
      [
        { id: "price", name: "Price", weight: 5, direction: "lower", unit: "USD" },
        { id: "quality", name: "Quality", weight: 1, direction: "higher" },
      ]
    ),
    evidence: [
      {
        id: "source-1",
        claim: "Alpha costs $20",
        source: "User supplied product sheet",
        confidence: "high" as const,
      },
    ],
    cells: [
      { optionId: "alpha", criterionId: "price", value: 20, score: 8, evidenceIds: ["source-1"] },
      { optionId: "alpha", criterionId: "quality", value: "High", score: 4 },
      { optionId: "beta", criterionId: "price", value: 30, score: 5 },
      { optionId: "beta", criterionId: "quality", value: "Excellent", score: 9 },
    ],
    recommendation: { optionId: "alpha", rationale: "It has the lower supplied price." },
  },
  twoOptions: fixture([
    { key: "a", header: "Option A" },
    { key: "b", header: "Option B" },
  ]),
  sixOptions: fixture(
    Array.from({ length: 6 }, (_, index) => ({
      key: `option-${index + 1}`,
      header: `Option ${index + 1}`,
    }))
  ),
  noEvidence: fixture([
    { key: "a", header: "Option A" },
    { key: "b", header: "Option B" },
  ]),
  longNames: fixture([
    { key: "a", header: `A detailed option name ${"with extra context ".repeat(12)}` },
    { key: "b", header: `Another long option label ${"for careful comparison ".repeat(10)}` },
  ]),
  rtl: fixture(
    [
      { key: "a", header: "الخيار الأول" },
      { key: "b", header: "الخيار الثاني" },
    ],
    [{ id: "cost", name: "التكلفة", weight: 5, direction: "lower" as const, unit: "ريال" }]
  ),
};
