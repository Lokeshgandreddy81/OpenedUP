import test from "node:test";
import assert from "node:assert/strict";
import {
  computeMermaidMinWidth,
  MERMAID_MIN_WIDTH_CAP_PX,
  MERMAID_SCROLL_THRESHOLD_PX,
  parseMermaidViewBox,
} from "./mermaidSizing.js";

test("narrow diagrams keep the full column width without a scroll floor", () => {
  assert.equal(computeMermaidMinWidth(640), 0);
  assert.equal(computeMermaidMinWidth(MERMAID_SCROLL_THRESHOLD_PX), 0);
});

test("wide diagrams keep a legible floor so labels do not shrink away", () => {
  assert.equal(computeMermaidMinWidth(1600), 1040);
  assert.equal(computeMermaidMinWidth(MERMAID_SCROLL_THRESHOLD_PX + 1), 586);
});

test("the scroll floor is capped and ignores invalid widths", () => {
  assert.equal(computeMermaidMinWidth(4000), MERMAID_MIN_WIDTH_CAP_PX);
  assert.equal(computeMermaidMinWidth(Number.NaN), 0);
  assert.equal(computeMermaidMinWidth(Number.POSITIVE_INFINITY), 0);
});

test("viewBox parsing reads the rendered diagram size", () => {
  assert.deepEqual(parseMermaidViewBox('<svg viewBox="-10 -20 1600 900" width="100%"></svg>'), {
    width: 1600,
    height: 900,
  });
  assert.equal(parseMermaidViewBox("<svg></svg>"), null);
  assert.equal(parseMermaidViewBox('<svg viewBox="0 0 0 900"></svg>'), null);
});
