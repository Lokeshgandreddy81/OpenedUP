import test from "node:test";
import assert from "node:assert/strict";
import { chartTooltipPosition } from "./ChartVisualRenderer";

test("chart hover tooltips stay within the chart and flip below points near the top", () => {
  const top = chartTooltipPosition(0, 320);
  const middle = chartTooltipPosition(160, 320);
  const bottom = chartTooltipPosition(320, 320);

  assert.equal(top.left, "50%");
  assert.equal(top.top, "12%");
  assert.match(top.transform ?? "", /translateY\(0\.65rem\)/);
  assert.equal(middle.top, "50%");
  assert.match(middle.transform ?? "", /translateY\(-110%\)/);
  assert.equal(bottom.top, "86%");
  assert.match(bottom.transform ?? "", /translateY\(-110%\)/);
});
