import test from "node:test";
import assert from "node:assert/strict";
import {
  chartTooltipPosition,
  resolvePolarSelectionIndex,
  togglePolarCategorySelection,
} from "./ChartVisualRenderer";

test("chart hover tooltips stay within the chart and flip below points near the top", () => {
  const top = chartTooltipPosition(0, 320);
  const middle = chartTooltipPosition(160, 320);
  const bottom = chartTooltipPosition(320, 320);

  assert.equal(top.left, "50%");
  assert.equal(top.top, "12%");
  assert.equal(top.boxSizing, "border-box");
  assert.equal(top.width, "max-content");
  assert.equal(top.minWidth, "min(12rem, calc(100vw - 2rem))");
  assert.equal(top.maxWidth, "min(18rem, calc(100vw - 2rem))");
  assert.match(top.transform ?? "", /translateY\(0\.65rem\)/);
  assert.equal(middle.top, "50%");
  assert.match(middle.transform ?? "", /translateY\(-110%\)/);
  assert.equal(bottom.top, "86%");
  assert.match(bottom.transform ?? "", /translateY\(-110%\)/);
});

test("polar chart selection follows category identity across reordering and resets for a different chart", () => {
  const selected = togglePolarCategorySelection(null, "distribution", "[\"Latency\",0]");

  assert.deepEqual(selected, { chartKey: "distribution", categoryKey: "[\"Latency\",0]" });
  assert.equal(resolvePolarSelectionIndex(selected, "distribution", ["[\"Cost\",0]", "[\"Latency\",0]"]), 1);
  assert.equal(resolvePolarSelectionIndex(selected, "another-chart", ["[\"Latency\",0]"]), null);
  assert.equal(togglePolarCategorySelection(selected, "distribution", "[\"Latency\",0]"), null);
});
