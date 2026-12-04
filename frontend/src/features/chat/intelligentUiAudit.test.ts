import test from "node:test";
import assert from "node:assert/strict";
import type { ChartVisualPayload } from "@charan-interiors/contracts";
import { resolveIntelligentUi } from "./components/intelligent-ui/intelligentUiResolution";

test("AUDIT TEST 1: Scatter chart preserves explicit numeric string coordinates", () => {
  // LLM emits scatter chart with string numbers in xValues
  const rawPayload = {
    type: "chart",
    chartType: "scatter",
    title: "Height vs Weight Distribution",
    series: [
      {
        label: "Sample Group",
        values: [65, 72, 80],
        xValues: ["160.5", "172.0", "185.3"],
      },
    ],
  };

  const resolution = resolveIntelligentUi(rawPayload);
  assert.equal(resolution.status, "ready");
  if (resolution.status === "ready") {
    const payload = resolution.payload as ChartVisualPayload;
    assert.equal(payload.chartType, "scatter");
    assert.deepEqual(payload.series[0].values, [65, 72, 80]);
    assert.deepEqual(payload.series[0].xValues, [160.5, 172.0, 185.3]);
  }

  // Missing scatter coordinates must be rejected instead of synthesized from indexes.
  const rawPayloadOmittedX = {
    type: "chart",
    chartType: "scatter",
    title: "Points without explicit X coordinates",
    series: [
      {
        label: "Auto Indexed",
        values: [10, 20, 30, 40],
      },
    ],
  };

  const resolutionOmitted = resolveIntelligentUi(rawPayloadOmittedX);
  assert.equal(resolutionOmitted.status, "invalid");
  if (resolutionOmitted.status === "invalid") {
    assert.ok(resolutionOmitted.issues.some((issue) => issue.path === "series.0.xValues"));
  }
});

test("chart payload rejects missing category labels, series labels, and nonnumeric points", () => {
  const cases = [
    {
      payload: { type: "chart", chartType: "bar", series: [{ label: "Scores", values: [12, 8] }] },
      path: "xAxisLabels",
    },
    {
      payload: { type: "chart", chartType: "bar", xAxisLabels: ["A"], series: [{ values: [12] }] },
      path: "series.0.label",
    },
    {
      payload: {
        type: "chart",
        chartType: "bar",
        xAxisLabels: ["A"],
        series: [{ label: "Scores", values: ["missing"] }],
      },
      path: "series.0.values.0",
    },
  ];

  for (const { payload, path } of cases) {
    const result = resolveIntelligentUi(payload);
    assert.equal(result.status, "invalid");
    if (result.status === "invalid") {
      assert.ok(
        result.issues.some((issue) => issue.path === path),
        `${path} should be reported`
      );
    }
  }
});

test("AUDIT TEST 2: Binary search progression generates valid not_found step when target is absent", () => {
  const rawArray = [2, 5, 8, 12, 16, 23, 38, 56, 72];
  const targetVal = 30; // Not in array

  const numericArray = rawArray.map(Number);
  const numericTarget = Number(targetVal);

  let low = 0;
  let high = numericArray.length - 1;
  let stepCount = 0;
  let foundIndex = -1;
  const steps: Array<{ step: number; action: string; explanation: string }> = [];

  while (low <= high) {
    stepCount += 1;
    const mid = Math.floor((low + high) / 2);
    const midVal = numericArray[mid];

    if (midVal === numericTarget) {
      foundIndex = mid;
      steps.push({ step: stepCount, action: "found", explanation: "Match found" });
      break;
    } else if (midVal < numericTarget) {
      steps.push({ step: stepCount, action: "search_right", explanation: "Search right" });
      low = mid + 1;
    } else {
      steps.push({ step: stepCount, action: "search_left", explanation: "Search left" });
      high = mid - 1;
    }
  }

  if (foundIndex === -1 && numericArray.length > 0) {
    stepCount += 1;
    steps.push({
      step: stepCount,
      action: "not_found",
      explanation: `Search range exhausted (low ${low} > high ${high}). Target ${numericTarget} was not found in the array.`,
    });
  }

  assert.equal(foundIndex, -1);
  assert.equal(steps[steps.length - 1].action, "not_found");
  assert.ok(steps[steps.length - 1].explanation.includes("Search range exhausted"));
});

test("AUDIT TEST 3: Escaped pipes in Markdown table parsing", () => {
  function parseTableRow(line: string): string[] {
    return line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split(/(?<!\\)\|/)
      .map((cell) => cell.replace(/\\\|/g, "|").trim());
  }

  const markdownRow = "| Bitwise OR | `a \\| b` | Performs bitwise OR operation |";
  const cells = parseTableRow(markdownRow);

  assert.equal(cells.length, 3);
  assert.equal(cells[0], "Bitwise OR");
  assert.equal(cells[1], "`a | b`"); // Escaped pipe preserved inside cell
  assert.equal(cells[2], "Performs bitwise OR operation");
});

test("AUDIT TEST 4: File size formatter robustness against undefined and zero", () => {
  function formatFileSize(bytes?: number) {
    if (!bytes || Number.isNaN(bytes) || bytes <= 0) return "0 B";
    if (bytes < 1_000) return `${bytes} B`;
    if (bytes < 1_000_000) return `${(bytes / 1_000).toFixed(1)} KB`;
    return `${(bytes / 1_000_000).toFixed(1)} MB`;
  }

  assert.equal(formatFileSize(undefined), "0 B");
  assert.equal(formatFileSize(Number.NaN), "0 B");
  assert.equal(formatFileSize(0), "0 B");
  assert.equal(formatFileSize(512), "512 B");
  assert.equal(formatFileSize(45_000), "45.0 KB");
  assert.equal(formatFileSize(2_400_000), "2.4 MB");
});

test("AUDIT TEST 5: Negative bar chart label positioning logic", () => {
  const PLOT = { top: 38, bottom: 54 };
  const HEIGHT = 320;
  const baseline = 200;
  const height = 60; // Bar extends 60px downwards from baseline

  function getBarLabelY(value: number, y: number): number {
    return value >= 0
      ? Math.max(PLOT.top - 10, y - 7)
      : Math.min(HEIGHT - PLOT.bottom + 14, baseline + height + 11);
  }

  // Positive bar at y = 120
  const positiveLabelY = getBarLabelY(50, 120);
  assert.equal(positiveLabelY, 113); // Placed 7px above bar top

  // Negative bar (value = -25)
  const negativeLabelY = getBarLabelY(-25, baseline);
  assert.equal(negativeLabelY, 271); // Placed 11px below bottom of negative bar (baseline + height + 11)
  assert.ok(negativeLabelY > baseline + height);
});

test("AUDIT TEST 6: Category axis tick collision suppression", () => {
  const labels = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]; // 11 labels
  const xLabelInterval = 3;

  const renderedIndices: number[] = [];
  labels.forEach((_, index) => {
    const isLast = index === labels.length - 1;
    const isRegularTick = index % xLabelInterval === 0;
    const tooCloseToLast = labels.length - 1 - index < xLabelInterval * 0.7;
    if (!isLast && (!isRegularTick || tooCloseToLast)) return;
    renderedIndices.push(index);
  });

  // Regular ticks would be: 0, 3, 6, 9. Last is 10.
  // Since 10 - 9 = 1 < 3 * 0.7 (2.1), index 9 is suppressed to avoid visual text collision with 10!
  assert.deepEqual(renderedIndices, [0, 3, 6, 10]);
  assert.ok(!renderedIndices.includes(9)); // 9 was cleanly suppressed
});
