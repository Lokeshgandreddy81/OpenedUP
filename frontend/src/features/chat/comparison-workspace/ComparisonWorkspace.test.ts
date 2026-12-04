import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type {
  ComparisonWorkspaceCell,
  ComparisonWorkspaceCriterion,
  ComparisonWorkspaceEvidence,
} from "@charan-interiors/contracts";
import {
  cellHasSourcedEvidence,
  cellNeedsUnsourcedBadge,
  buildComparisonChartPayload,
  createUniqueComparisonId,
  getRecommendationEvidence,
  summarizeRecommendationEvidence,
  nextSortOptionIndex,
  parseValidCellScore,
  rankComparisonOptions,
  workspaceToComparisonPayload,
  workspaceToMarkdownSummary,
  ComparisonWorkspaceSkeleton,
} from "./ComparisonWorkspace.js";
import { ComparisonWorkspace } from "./ComparisonWorkspace.js";
import {
  ComparisonWorkspaceProvider,
  type ComparisonWorkspaceData,
} from "./comparisonWorkspaceState.js";

test("comparison chart uses complete numeric scores and omits incomplete criteria", () => {
  const options = [
    { id: "a", name: "Option A", values: {} },
    { id: "b", name: "Option B", values: {} },
  ];
  const criteria: ComparisonWorkspaceCriterion[] = [
    { id: "cost", name: "Cost" },
    { id: "quality", name: "Quality" },
  ];
  const chart = buildComparisonChartPayload(options, criteria, [
    { optionId: "a", criterionId: "cost", value: 10, score: 8 },
    { optionId: "b", criterionId: "cost", value: 12, score: 6 },
    { optionId: "a", criterionId: "quality", value: "High", score: 9 },
  ]);

  assert.equal(chart?.chartType, "bar");
  assert.deepEqual(chart?.xAxisLabels, ["Option A", "Option B"]);
  assert.deepEqual(chart?.series, [{ label: "Cost", values: [8, 6] }]);
  assert.equal(buildComparisonChartPayload(options, criteria, []), null);
});

test("weighted ranking uses the score times weight average and puts unscored options last", () => {
  const criteria: ComparisonWorkspaceCriterion[] = [
    { id: "quality", name: "Quality", weight: 2 },
    { id: "cost", name: "Cost", weight: 1 },
  ];
  const cells: ComparisonWorkspaceCell[] = [
    { optionId: "a", criterionId: "quality", value: "High", score: 8 },
    { optionId: "a", criterionId: "cost", value: 20, score: 4 },
    { optionId: "b", criterionId: "quality", value: "Medium", score: 4 },
    { optionId: "b", criterionId: "cost", value: 10, score: 10 },
  ];

  const ranked = rankComparisonOptions(
    [
      { id: "unscored", name: "Unscored", values: {} },
      { id: "b", name: "B", values: {} },
      { id: "a", name: "A", values: {} },
    ],
    criteria,
    cells
  );

  assert.equal(ranked[0]?.id, "a");
  assert.equal(ranked[0]?.score, 20 / 3);
  assert.equal(ranked[1]?.score, 6);
  assert.equal(ranked[2]?.score, null);
});

test("ties preserve option order and zero total weight has no winner", () => {
  const options = [
    { id: "first", name: "First", values: {} },
    { id: "second", name: "Second", values: {} },
  ];
  const criteria: ComparisonWorkspaceCriterion[] = [{ id: "price", name: "Price", weight: 0 }];
  const cells: ComparisonWorkspaceCell[] = [
    { optionId: "first", criterionId: "price", value: 10, score: 9 },
    { optionId: "second", criterionId: "price", value: 12, score: 1 },
  ];

  const ranked = rankComparisonOptions(options, criteria, cells);
  assert.deepEqual(
    ranked.map(({ id }) => id),
    ["first", "second"]
  );
  assert.deepEqual(
    ranked.map(({ score }) => score),
    [null, null]
  );

  const markup = renderToStaticMarkup(
    createElement(ComparisonWorkspaceProvider, {
      initialData: { options, criteria, cells, evidence: [] },
      children: createElement(ComparisonWorkspace),
    })
  );
  assert.equal((markup.match(/<span class="mt-1 inline-flex/g) ?? []).length, 0);
});

test("every scored cell without linked sourced evidence needs the unsourced badge", () => {
  const evidence: ComparisonWorkspaceEvidence[] = [
    { id: "source", claim: "Claim", source: "User supplied notes", confidence: "low" },
    { id: "estimate", claim: "Estimate", source: "Estimate", confidence: "unsourced" },
  ];
  const sourced: ComparisonWorkspaceCell = {
    optionId: "a",
    criterionId: "price",
    value: 10,
    score: 8,
    evidenceIds: ["source"],
  };
  const unsourced: ComparisonWorkspaceCell = {
    optionId: "b",
    criterionId: "price",
    value: 12,
    score: 6,
    evidenceIds: ["estimate"],
  };
  const missingEvidence: ComparisonWorkspaceCell = {
    optionId: "c",
    criterionId: "price",
    value: 14,
    score: 4,
  };

  for (const cell of [sourced, unsourced, missingEvidence]) {
    const hasEvidence = cellHasSourcedEvidence(cell, evidence);
    const showsUnsourcedBadge = cellNeedsUnsourcedBadge(cell, evidence);
    assert.equal(hasEvidence || showsUnsourcedBadge, true);
  }
  assert.equal(cellHasSourcedEvidence(sourced, evidence), true);
  assert.equal(cellNeedsUnsourcedBadge(sourced, evidence), false);
  assert.equal(cellHasSourcedEvidence(unsourced, evidence), false);
  assert.equal(cellNeedsUnsourcedBadge(unsourced, evidence), true);
  assert.equal(cellHasSourcedEvidence(missingEvidence, evidence), false);
  assert.equal(cellNeedsUnsourcedBadge(missingEvidence, evidence), true);
});

test("a scored cell without evidenceIds renders the Unsourced, estimate badge", () => {
  const initialData: ComparisonWorkspaceData = {
    options: [
      { id: "a", name: "Option A", values: { price: 10 } },
      { id: "b", name: "Option B", values: { price: 12 } },
    ],
    criteria: [{ id: "price", name: "Price", weight: 1 }],
    cells: [{ optionId: "a", criterionId: "price", value: 10, score: 8 }],
    evidence: [],
  };
  const markup = renderToStaticMarkup(
    createElement(ComparisonWorkspaceProvider, {
      initialData,
      children: createElement(ComparisonWorkspace),
    })
  );
  assert.match(markup, /Unsourced, estimate/);
});

test("tool-backed evidence renders a source chip while unsupported scores stay labeled estimates", () => {
  const sourceUrl = new URL("https://www.tosara.in").toString();
  const initialData: ComparisonWorkspaceData = {
    options: [
      { id: "a", name: "Option A", values: { price: 10 } },
      { id: "b", name: "Option B", values: { price: 12 } },
    ],
    criteria: [{ id: "price", name: "Price", weight: 1 }],
    cells: [
      { optionId: "a", criterionId: "price", value: 10, score: 8, evidenceIds: ["search-1"] },
      { optionId: "b", criterionId: "price", value: 12, score: 6 },
    ],
    evidence: [
      {
        id: "search-1",
        claim: "A tool supplied this source snippet.",
        source: "Project site",
        url: sourceUrl,
        confidence: "high",
      },
    ],
  };
  const markup = renderToStaticMarkup(
    createElement(ComparisonWorkspaceProvider, {
      initialData,
      children: createElement(ComparisonWorkspace),
    })
  );
  assert.match(markup, new RegExp(`href="${sourceUrl.replaceAll("/", "\\/")}"`));
  assert.match(markup, /Project site/);
  assert.match(markup, /Unsourced, estimate/);
});

test("recommendation evidence panel shows linked confidence and makes missing support explicit", () => {
  const sourceUrl = "https://example.com/source";
  const supported: ComparisonWorkspaceData = {
    options: [
      { id: "preferred", name: "Preferred option", values: { fit: "Strong" } },
      { id: "other", name: "Other option", values: { fit: "Mixed" } },
    ],
    criteria: [{ id: "fit", name: "Fit" }],
    cells: [
      { optionId: "preferred", criterionId: "fit", value: "Strong", evidenceIds: ["source"] },
      { optionId: "other", criterionId: "fit", value: "Mixed" },
    ],
    evidence: [
      {
        id: "source",
        claim: "The supplied comparison notes list the required feature.",
        source: "Comparison notes",
        url: sourceUrl,
        confidence: "medium",
      },
      {
        id: "unrelated",
        claim: "This evidence supports the other option.",
        source: "Other notes",
        confidence: "high",
      },
    ],
    recommendation: { optionId: "preferred", rationale: "It meets the stated requirement." },
  };
  const markup = renderToStaticMarkup(
    createElement(ComparisonWorkspaceProvider, {
      initialData: supported,
      children: createElement(ComparisonWorkspace),
    })
  );
  assert.deepEqual(
    getRecommendationEvidence(supported).map(({ id }) => id),
    ["source"]
  );
  assert.match(markup, /Recommendation evidence and confidence/);
  assert.match(markup, /It meets the stated requirement/);
  assert.match(markup, /<h4[^>]*>Preferred option<\/h4>/);
  assert.doesNotMatch(markup, /<h4[^>]*>preferred<\/h4>/);
  assert.match(markup, /High confidence|Medium confidence/);
  assert.match(markup, /Medium confidence/);
  assert.match(markup, new RegExp(`href="${sourceUrl.replaceAll("/", "\\/")}"`));
  assert.doesNotMatch(markup, /This evidence supports the other option/);

  const missing: ComparisonWorkspaceData = {
    ...supported,
    cells: supported.cells.map((cell) => ({ ...cell, evidenceIds: [] })),
  };
  const missingMarkup = renderToStaticMarkup(
    createElement(ComparisonWorkspaceProvider, {
      initialData: missing,
      children: createElement(ComparisonWorkspace),
    })
  );
  assert.match(missingMarkup, /No evidence is linked to this recommendation yet/);
  assert.match(missingMarkup, /Confidence is not established/);
});

test("evidence map groups high, lower-confidence, and unsourced evidence with criterion gaps", () => {
  const summary = summarizeRecommendationEvidence(
    [
      { id: "high", claim: "Supported", source: "Source A", confidence: "high" },
      { id: "medium", claim: "Partial", source: "Source B", confidence: "medium" },
      { id: "low", claim: "Weak", source: "Source C", confidence: "low" },
      { id: "none", claim: "Estimate", source: "Estimate", confidence: "unsourced" },
    ],
    ["Quality", "Delivery"]
  );

  assert.deepEqual(summary, { supported: 1, uncertain: 2, missing: 3 });
});

test("comparison workspace skeleton exposes a labeled loading placeholder", () => {
  const markup = renderToStaticMarkup(createElement(ComparisonWorkspaceSkeleton));
  assert.match(markup, /data-testid="comparison-workspace-skeleton"/);
  assert.match(markup, /aria-label="Preparing comparison workspace"/);
});

test("workspace controls expose accessible labels, announced slider values, live status, and visible focus", () => {
  const initialData: ComparisonWorkspaceData = {
    title: "Studio desks",
    options: [
      { id: "oak", name: "Oak Desk", values: { price: 400 } },
      { id: "walnut", name: "Walnut Desk", values: { price: 650 } },
    ],
    criteria: [{ id: "price", name: "Price", weight: 5, unit: "USD" }],
    cells: [
      { optionId: "oak", criterionId: "price", value: 400, score: 8, evidenceIds: ["src-1"] },
      { optionId: "walnut", criterionId: "price", value: 650, score: 6 },
    ],
    evidence: [
      {
        id: "src-1",
        claim: "Oak desk price",
        source: "Catalog",
        url: "https://example.com/oak",
        confidence: "high",
      },
    ],
  };

  const markup = renderToStaticMarkup(
    createElement(ComparisonWorkspaceProvider, {
      initialData,
      children: createElement(ComparisonWorkspace),
    })
  );

  // Heading association & live region
  assert.match(markup, /aria-labelledby="/);
  assert.match(markup, /role="status" aria-live="polite" aria-atomic="true"/);

  // Slider label, output, and announced value
  assert.match(markup, /aria-label="Price weight"/);
  assert.match(markup, /aria-valuetext="5\.0 out of 10"/);

  // Sort trigger ARIA attributes
  assert.match(markup, /aria-label="Sort options"/);
  assert.match(markup, /aria-haspopup="listbox"/);
  assert.match(markup, /aria-expanded="false"/);

  // Undo/Redo & Add/Remove controls
  assert.match(markup, /Add option/);
  assert.match(markup, /Add criterion/);
  assert.match(markup, /aria-label="Remove Price criterion"/);
  assert.match(markup, /aria-label="Remove Oak Desk option"/);
  assert.match(markup, /aria-label="Remove Walnut Desk option"/);

  // Visible focus and 375px wrapping classes
  assert.match(markup, /focus-visible:ring-2/);
  assert.match(markup, /flex-wrap/);
});

test("remove buttons are disabled when only one option or criterion remains", () => {
  const singleData: ComparisonWorkspaceData = {
    options: [{ id: "only-opt", name: "Only Option", values: { price: 100 } }],
    criteria: [{ id: "price", name: "Price", weight: 5 }],
    cells: [{ optionId: "only-opt", criterionId: "price", value: 100, score: 8 }],
    evidence: [],
  };

  const markup = renderToStaticMarkup(
    createElement(ComparisonWorkspaceProvider, {
      initialData: singleData,
      children: createElement(ComparisonWorkspace),
    })
  );

  assert.match(markup, /aria-label="Remove Price criterion"[^>]*disabled=""/);
  assert.match(markup, /aria-label="Remove Only Option option"[^>]*disabled=""/);
});

test("nextSortOptionIndex handles keyboard navigation wrapping and bounds", () => {
  assert.equal(nextSortOptionIndex(0, "ArrowDown", 5), 1);
  assert.equal(nextSortOptionIndex(4, "ArrowDown", 5), 0);
  assert.equal(nextSortOptionIndex(0, "ArrowUp", 5), 4);
  assert.equal(nextSortOptionIndex(2, "Home", 5), 0);
  assert.equal(nextSortOptionIndex(2, "End", 5), 4);
  assert.equal(nextSortOptionIndex(0, "Enter", 5), null);
  assert.equal(nextSortOptionIndex(0, "ArrowDown", 0), null);
});

test("createUniqueComparisonId generates slugified collision-free identifiers", () => {
  assert.equal(createUniqueComparisonId("Support & SLA", []), "support-sla");
  assert.equal(createUniqueComparisonId("Price", ["price"]), "price-2");
  assert.equal(createUniqueComparisonId("Price", ["price", "price-2"]), "price-3");
  assert.equal(createUniqueComparisonId("   ", []), "item");
});

test("inline cell score controls expose accessible edit triggers and validate 0-10 scores", () => {
  assert.equal(parseValidCellScore("8.5"), 8.5);
  assert.equal(parseValidCellScore("0"), 0);
  assert.equal(parseValidCellScore("10"), 10);
  assert.equal(parseValidCellScore("-1"), null);
  assert.equal(parseValidCellScore("10.5"), null);
  assert.equal(parseValidCellScore(""), null);

  const initialData: ComparisonWorkspaceData = {
    options: [
      { id: "a", name: "Option A", values: { price: 10 } },
      { id: "b", name: "Option B", values: { price: 20 } },
    ],
    criteria: [{ id: "price", name: "Price", weight: 1 }],
    cells: [
      { optionId: "a", criterionId: "price", value: 10, score: 8 },
      { optionId: "b", criterionId: "price", value: 20, score: 6 },
    ],
    evidence: [],
  };
  const markup = renderToStaticMarkup(
    createElement(ComparisonWorkspaceProvider, {
      initialData,
      children: createElement(ComparisonWorkspace),
    })
  );
  assert.match(markup, /aria-label="Edit Option A Price score, currently 8 out of 10"/);
  assert.match(markup, /Score 8\/10/);
});

test("workspace snapshot serialization preserves user-refined weights, scores, and ranking", () => {
  const refinedData: ComparisonWorkspaceData = {
    title: "Laptops",
    options: [
      { id: "a", name: "Alpha", values: { price: 1000 } },
      { id: "b", name: "Beta", values: { price: 800 } },
    ],
    criteria: [{ id: "price", name: "Price", weight: 9, unit: "USD" }],
    cells: [
      { optionId: "a", criterionId: "price", value: 1000, score: 5 },
      { optionId: "b", criterionId: "price", value: 800, score: 9 },
    ],
    evidence: [],
  };

  const payload = workspaceToComparisonPayload(refinedData);
  assert.equal(payload.type, "comparison_table");
  assert.equal(payload.title, "Laptops");
  assert.equal(payload.rows[0]?.criterion, "Beta");
  assert.equal(payload.recommendation?.optionId, "Beta");
  assert.equal(payload.criteria?.[0]?.weight, 9);

  const markdown = workspaceToMarkdownSummary(refinedData);
  assert.match(markdown, /# Laptops/);
  assert.match(markdown, /Best match: \*\*Beta\*\* \(9\.0\/10\)/);
  assert.match(markdown, /Weights: Price 9\.0\/10/);

  const markupWithSave = renderToStaticMarkup(
    createElement(ComparisonWorkspaceProvider, {
      initialData: refinedData,
      children: createElement(ComparisonWorkspace, {
        onSaveSnapshot: () => {},
        onAskFollowUp: () => {},
      }),
    })
  );
  assert.match(markupWithSave, /Copy summary/);
  assert.match(markupWithSave, /Save snapshot/);
  assert.match(markupWithSave, /aria-label="Ask Sara to verify Alpha Price estimate"/);
});
