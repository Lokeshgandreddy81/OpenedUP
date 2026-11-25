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
  rankComparisonOptions,
  ComparisonWorkspaceSkeleton,
} from "./ComparisonWorkspace.js";
import { ComparisonWorkspace } from "./ComparisonWorkspace.js";
import {
  ComparisonWorkspaceProvider,
  type ComparisonWorkspaceData,
} from "./comparisonWorkspaceState.js";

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
  const criteria: ComparisonWorkspaceCriterion[] = [
    { id: "price", name: "Price", weight: 0 },
  ];
  const cells: ComparisonWorkspaceCell[] = [
    { optionId: "first", criterionId: "price", value: 10, score: 9 },
    { optionId: "second", criterionId: "price", value: 12, score: 1 },
  ];

  const ranked = rankComparisonOptions(options, criteria, cells);
  assert.deepEqual(ranked.map(({ id }) => id), ["first", "second"]);
  assert.deepEqual(ranked.map(({ score }) => score), [null, null]);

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

test("comparison workspace skeleton exposes a labeled loading placeholder", () => {
  const markup = renderToStaticMarkup(createElement(ComparisonWorkspaceSkeleton));
  assert.match(markup, /data-testid="comparison-workspace-skeleton"/);
  assert.match(markup, /aria-label="Preparing comparison workspace"/);
});
