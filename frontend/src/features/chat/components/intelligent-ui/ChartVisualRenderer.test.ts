import test from "node:test";
import assert from "node:assert/strict";
import type { ChartVisualPayload } from "@charan-interiors/contracts";
import {
  buildChartAriaDescription,
  buildChartDataTable,
  chartToMarkdownTable,
  chartTooltipPosition,
  computeCartesianIntrinsicWidth,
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
  const selected = togglePolarCategorySelection(null, "distribution", '["Latency",0]');

  assert.deepEqual(selected, { chartKey: "distribution", categoryKey: '["Latency",0]' });
  assert.equal(
    resolvePolarSelectionIndex(selected, "distribution", ['["Cost",0]', '["Latency",0]']),
    1
  );
  assert.equal(resolvePolarSelectionIndex(selected, "another-chart", ['["Latency",0]']), null);
  assert.equal(togglePolarCategorySelection(selected, "distribution", '["Latency",0]'), null);
});

const barChart: ChartVisualPayload = {
  type: "chart",
  chartType: "bar",
  title: "Quarterly revenue",
  xAxisLabels: ["Q1", "Q2"],
  series: [{ label: "Revenue", values: [10, 20] }],
};

test("accessible chart description names the validated series, range, and data table", () => {
  const description = buildChartAriaDescription(barChart);

  assert.match(description, /Quarterly revenue/);
  assert.match(description, /Bar chart with 1 series across 2 categories/);
  assert.match(description, /Revenue ranges from 10 to 20/);
  assert.match(description, /data table after the chart/i);
});

test("chart data table uses only the validated category labels and values", () => {
  const table = buildChartDataTable(barChart);

  assert.deepEqual(table.columns, ["Category", "Revenue"]);
  assert.deepEqual(table.rows, [
    { header: "Q1", cells: ["10"] },
    { header: "Q2", cells: ["20"] },
  ]);
  assert.match(table.caption, /Quarterly revenue/);
});

test("polar data table exposes exact values and shares", () => {
  const pieChart: ChartVisualPayload = {
    type: "chart",
    chartType: "pie",
    title: "Tier mix",
    xAxisLabels: ["Free", "Pro"],
    series: [{ label: "Accounts", values: [3, 1] }],
  };

  const table = buildChartDataTable(pieChart);

  assert.deepEqual(table.columns, ["Category", "Value", "Share"]);
  assert.deepEqual(table.rows, [
    { header: "Free", cells: ["3", "75%"] },
    { header: "Pro", cells: ["1", "25%"] },
  ]);
  assert.match(
    buildChartAriaDescription(pieChart),
    /Pie chart showing the distribution of 2 categories/
  );
});

test("scatter data table exposes the validated coordinates per series", () => {
  const scatterChart: ChartVisualPayload = {
    type: "chart",
    chartType: "scatter",
    title: "Latency vs load",
    series: [{ label: "Run A", values: [5, 8], xValues: [1, 2] }],
  };

  const table = buildChartDataTable(scatterChart);

  assert.deepEqual(table.columns, ["Series", "X", "Y"]);
  assert.deepEqual(table.rows, [
    { header: "Run A", cells: ["1", "5"] },
    { header: "Run A", cells: ["2", "8"] },
  ]);
});

test("intrinsic chart width keeps labels legible without clipping at narrow container widths", () => {
  const twoPoints: ChartVisualPayload = {
    ...barChart,
    xAxisLabels: ["A", "B"],
    series: [{ label: "Revenue", values: [1, 2] }],
  };
  const manyPoints: ChartVisualPayload = {
    ...barChart,
    xAxisLabels: Array.from({ length: 12 }, (_, index) => `Q${index + 1}`),
    series: [{ label: "Revenue", values: Array.from({ length: 12 }, (_, index) => index + 1) }],
  };
  const longLabels: ChartVisualPayload = {
    ...barChart,
    xAxisLabels: Array.from({ length: 9 }, (_, index) => `Long category label ${index + 1}`),
    series: [{ label: "Revenue", values: Array.from({ length: 9 }, (_, index) => index + 1) }],
  };

  assert.equal(computeCartesianIntrinsicWidth(twoPoints, true), 420);
  assert.equal(computeCartesianIntrinsicWidth(twoPoints, false), 760);
  assert.ok(computeCartesianIntrinsicWidth(manyPoints, false) >= 760);
  assert.ok(computeCartesianIntrinsicWidth(manyPoints, false) <= 920);
  assert.ok(computeCartesianIntrinsicWidth(longLabels, false) > 760);
  assert.ok(computeCartesianIntrinsicWidth(longLabels, false) <= 920);
});

test("chartToMarkdownTable formats validated chart data as a Markdown table", () => {
  const markdown = chartToMarkdownTable({
    type: "chart",
    chartType: "bar",
    title: "Weekly study hours",
    xAxisLabels: ["Mon", "Tue"],
    series: [{ label: "Hours", values: [2, 3.5] }],
  });
  assert.match(markdown, /# Weekly study hours/);
  assert.match(markdown, /\| Category \| Hours \|/);
  assert.match(markdown, /\| Mon \| 2 \|/);
  assert.match(markdown, /\| Tue \| 3\.5 \|/);
});
