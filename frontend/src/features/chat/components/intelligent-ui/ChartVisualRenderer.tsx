import React, { useState, useId } from "react";
import type { ChartVisualPayload } from "@charan-interiors/contracts";

interface ChartVisualRendererProps {
  data: ChartVisualPayload;
}

// Vibrant, accessible palette with high contrast and distinct series colors
const PALETTE = [
  "#0047FF",
  "#00A878",
  "#F28C00",
  "#7047EB",
  "#E83E72",
  "#008FB8",
  "#D9482B",
  "#1C65D8",
  "#10B981",
  "#8B5CF6",
  "#F59E0B",
  "#EC4899",
];
const CATEGORY_PALETTE = PALETTE;
const WIDTH = 760;
const HEIGHT = 320;
const PLOT = { left: 76, right: 24, top: 38, bottom: 54 };

const colorFor = (color: string | undefined, index: number) =>
  color || PALETTE[index % PALETTE.length];
const finiteValues = (values: number[]) =>
  values.map((value) => (Number.isFinite(value) ? value : 0));

function formatPercentage(value: number, total: number): string {
  if (total <= 0 || value <= 0) return "0%";
  const pct = (value / total) * 100;
  if (pct >= 99.95 && pct < 100) return "99.9%";
  if (pct >= 0.005 && pct < 0.1) return `${pct.toFixed(2)}%`;
  if (pct > 0 && pct < 0.005) return "<0.01%";
  if (pct >= 0.1 && pct < 1) return `${pct.toFixed(2)}%`;
  if (pct >= 1 && pct < 10) return `${Number(pct.toFixed(1))}%`;
  return `${Math.round(pct)}%`;
}

function makeAxisScale(values: number[], includeZero = true) {
  const finite = values.filter(Number.isFinite);
  if (!finite.length) return { min: 0, max: 1, ticks: [0, 0.5, 1] };
  const rawMin = Math.min(...finite);
  const rawMax = Math.max(...finite);
  const spread = rawMax - rawMin;

  // Don't force zero on line/area charts if all values are positive and far from zero
  const shouldZero = includeZero && !(rawMin > 0 && spread > 0 && rawMin > spread * 1.5);
  const effMin = shouldZero ? Math.min(0, rawMin) : rawMin;
  const effMax = shouldZero ? Math.max(0, rawMax) : rawMax;
  const rawRange = effMax - effMin || Math.max(1, Math.abs(effMax));
  const roughStep = rawRange / 5;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep || 1));
  const normalized = roughStep / magnitude;
  const step = (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) * magnitude;
  const min = Math.floor(effMin / step) * step;
  const max = Math.max(min + step, Math.ceil(effMax / step) * step);
  const ticks: number[] = [];
  for (let value = min; value <= max + step * 0.001; value += step) ticks.push(value);
  return { min, max, ticks };
}

const formatAxisValue = (value: number) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);

// Catmull-Rom to Cubic Bezier smooth spline converter
function createSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  if (points.length === 2) {
    return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)} L ${points[1].x.toFixed(2)} ${points[1].y.toFixed(2)}`;
  }

  let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const tension = 0.2;
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;

    path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return path;
}

function getSlicePath({
  cx,
  cy,
  radius,
  innerRadius,
  startAngle,
  endAngle,
}: {
  cx: number;
  cy: number;
  radius: number;
  innerRadius: number;
  startAngle: number;
  endAngle: number;
}): string {
  const angleDelta = endAngle - startAngle;
  // If angle is full circle (or effectively 360 degrees)
  if (angleDelta >= Math.PI * 2 - 0.0001) {
    if (innerRadius <= 0) {
      // Full circle pie
      return `M ${cx} ${cy - radius} A ${radius} ${radius} 0 1 1 ${cx} ${cy + radius} A ${radius} ${radius} 0 1 1 ${cx} ${cy - radius} Z`;
    }
    // Full circle doughnut
    return `M ${cx} ${cy - radius} A ${radius} ${radius} 0 1 1 ${cx} ${cy + radius} A ${radius} ${radius} 0 1 1 ${cx} ${cy - radius} M ${cx} ${cy - innerRadius} A ${innerRadius} ${innerRadius} 0 1 0 ${cx} ${cy + innerRadius} A ${innerRadius} ${innerRadius} 0 1 0 ${cx} ${cy - innerRadius} Z`;
  }

  const largeArc = angleDelta > Math.PI ? 1 : 0;
  const startX = cx + radius * Math.cos(startAngle);
  const startY = cy + radius * Math.sin(startAngle);
  const endX = cx + radius * Math.cos(endAngle);
  const endY = cy + radius * Math.sin(endAngle);

  if (innerRadius <= 0) {
    return `M ${cx} ${cy} L ${startX.toFixed(2)} ${startY.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${endX.toFixed(2)} ${endY.toFixed(2)} Z`;
  }

  const innerStartX = cx + innerRadius * Math.cos(startAngle);
  const innerStartY = cy + innerRadius * Math.sin(startAngle);
  const innerEndX = cx + innerRadius * Math.cos(endAngle);
  const innerEndY = cy + innerRadius * Math.sin(endAngle);

  return `M ${startX.toFixed(2)} ${startY.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${endX.toFixed(2)} ${endY.toFixed(2)} L ${innerEndX.toFixed(2)} ${innerEndY.toFixed(2)} A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerStartX.toFixed(2)} ${innerStartY.toFixed(2)} Z`;
}

interface HoveredPoint {
  x: number;
  y: number;
  series: string;
  label: string;
  value: number;
  color: string;
}

interface PolarCategorySelection {
  chartKey: string;
  categoryKey: string;
}

export function resolvePolarSelectionIndex(
  selection: PolarCategorySelection | null,
  chartKey: string,
  categoryKeys: string[]
): number | null {
  if (!selection || selection.chartKey !== chartKey) return null;
  const index = categoryKeys.indexOf(selection.categoryKey);
  return index >= 0 ? index : null;
}

export function togglePolarCategorySelection(
  current: PolarCategorySelection | null,
  chartKey: string,
  categoryKey: string
): PolarCategorySelection | null {
  return current?.chartKey === chartKey && current.categoryKey === categoryKey
    ? null
    : { chartKey, categoryKey };
}

export function chartTooltipPosition(y: number, height: number): React.CSSProperties {
  const position = Math.min(1, Math.max(0, y / Math.max(height, 1)));
  const top = Math.min(86, Math.max(12, position * 100));
  const verticalTransform = position < 0.3 ? "translateY(0.65rem)" : "translateY(-110%)";

  return {
    left: "50%",
    top: `${top}%`,
    transform: `translateX(-50%) ${verticalTransform}`,
    boxSizing: "border-box",
    width: "max-content",
    minWidth: "min(12rem, calc(100vw - 2rem))",
    maxWidth: "min(18rem, calc(100vw - 2rem))",
  };
}

function extractPolarSlices(data: ChartVisualPayload) {
  // If multi-series where series each have 1 value (or multi-series pie chart)
  if (data.series.length > 1 && data.series.every((s) => s.values.length === 1)) {
    const values = data.series.map((s) => Math.max(0, finiteValues(s.values)[0] ?? 0));
    const labels =
      data.xAxisLabels && data.xAxisLabels.length === data.series.length
        ? data.xAxisLabels
        : data.series.map((s, i) => s.label || `Item ${i + 1}`);
    const colors = data.series.map((s, i) => colorFor(s.color, i));
    return { values, labels, colors };
  }

  // Single series or default series
  const series = data.series[0];
  const values = finiteValues(series?.values ?? []).map((value) => Math.max(0, value));
  const labels = data.xAxisLabels ?? values.map((_, index) => `Item ${index + 1}`);
  const colors = values.map((_, index) => colorFor(undefined, index));
  return { values, labels, colors };
}

function PolarChart({ data, doughnut = false }: { data: ChartVisualPayload; doughnut?: boolean }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [selectedSlice, setSelectedSlice] = useState<PolarCategorySelection | null>(null);
  const { values, labels, colors } = extractPolarSlices(data);
  const total = values.reduce((sum, value) => sum + value, 0);
  const chartTitle = data.title?.trim() || `${doughnut ? "Doughnut" : "Pie"} chart`;
  const labelOccurrences = new Map<string, number>();
  const categoryKeys = labels.map((label) => {
    const occurrence = labelOccurrences.get(label) ?? 0;
    labelOccurrences.set(label, occurrence + 1);
    return JSON.stringify([label, occurrence]);
  });
  const chartKey = JSON.stringify([chartTitle, [...categoryKeys].sort()]);
  const cx = 150;
  const cy = 150;
  const radius = 118;
  const innerRadius = doughnut ? 68 : 0;

  // Calculate slice angles with a minimum visual angle for non-zero items so tiny fractions remain visible and hoverable
  const nonZeroIndices = values
    .map((v, i) => (v > 0 ? i : -1))
    .filter((i) => i !== -1);
  const hasMultipleNonZero = nonZeroIndices.length > 1;
  const minVisualAngle = hasMultipleNonZero ? 0.026 : 0; // ~1.5 degrees minimum slice thickness

  const totalAngleBudget = Math.PI * 2;
  const rawAngles = values.map((v) => (total > 0 ? (v / total) * Math.PI * 2 : 0));
  const visualAngles = [...rawAngles];

  if (hasMultipleNonZero) {
    let reservedAngle = 0;
    let flexibleAngle = 0;
    values.forEach((v) => {
      if (v > 0) {
        const raw = (v / total) * Math.PI * 2;
        if (raw < minVisualAngle) {
          reservedAngle += minVisualAngle;
        } else {
          flexibleAngle += raw;
        }
      }
    });

    const scale =
      flexibleAngle > 0 ? (totalAngleBudget - reservedAngle) / flexibleAngle : 1;
    values.forEach((v, i) => {
      if (v > 0) {
        const raw = (v / total) * Math.PI * 2;
        visualAngles[i] = raw < minVisualAngle ? minVisualAngle : raw * scale;
      } else {
        visualAngles[i] = 0;
      }
    });
  }

  let currentAngle = -Math.PI / 2;
  const slices = values.map((value, index) => {
    const sliceAngle = total > 0 ? visualAngles[index] : 0;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sliceAngle;
    const midAngle = (startAngle + endAngle) / 2;
    const midX = cx + radius * 0.72 * Math.cos(midAngle);
    const midY = cy + radius * 0.72 * Math.sin(midAngle);

    const path =
      total <= 0 || value <= 0
        ? ""
        : getSlicePath({
            cx,
            cy,
            radius,
            innerRadius,
            startAngle,
            endAngle,
          });

    const result = {
      path,
      value,
      index,
      label: labels[index] ?? `Item ${index + 1}`,
      color: colors[index] ?? colorFor(undefined, index),
      formattedPercentage: formatPercentage(value, total),
      midX,
      midY,
    };
    currentAngle = endAngle;
    return result;
  });

  const selectedIndex = resolvePolarSelectionIndex(selectedSlice, chartKey, categoryKeys);
  const activeIndex = hoveredIndex ?? selectedIndex;
  const activeSlice = activeIndex !== null ? slices[activeIndex] : null;

  const toggleSlice = (index: number) => {
    const categoryKey = categoryKeys[index];
    if (!categoryKey) return;
    setSelectedSlice((current) => togglePolarCategorySelection(current, chartKey, categoryKey));
  };

  return (
    <div className="flex flex-col items-center gap-6 md:flex-row md:justify-center md:items-start">
      <div className="relative shrink-0">
        <svg
          viewBox="0 0 300 300"
          role="group"
          aria-label={chartTitle}
          className="h-64 w-64 max-w-full overflow-visible"
        >
          <title>{chartTitle}</title>
          <desc>
            {`${data.title || "Data"} distribution across ${values.length} categories. Interactive slices highlight details on focus or hover.`}
          </desc>

          {/* Empty state when all values are 0 */}
          {total <= 0 && (
            <g>
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="#F8FAFC"
                stroke="#E2E8F0"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <text
                x={cx}
                y={cy}
                textAnchor="middle"
                className="fill-neutral-400 text-xs font-medium"
              >
                No data available
              </text>
            </g>
          )}

          {/* Slices */}
          {slices.map((slice) => {
            if (!slice.path) return null;
            const isHovered = activeIndex === slice.index;
            return (
              <path
                key={slice.index}
                d={slice.path}
                fill={slice.color}
                stroke="#FFFFFF"
                strokeWidth={slices.filter((s) => s.value > 0).length > 1 ? "2.5" : "0"}
                strokeLinejoin="round"
                tabIndex={0}
                role="button"
                aria-pressed={selectedIndex === slice.index}
                aria-label={`${slice.label}: ${slice.value.toLocaleString()} (${slice.formattedPercentage})`}
                onClick={() => toggleSlice(slice.index)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    toggleSlice(slice.index);
                  }
                }}
                onMouseEnter={() => setHoveredIndex(slice.index)}
                onMouseLeave={() => setHoveredIndex(null)}
                onFocus={() => setHoveredIndex(slice.index)}
                onBlur={() => setHoveredIndex(null)}
                className="cursor-pointer transition-all duration-200 ease-out focus-visible:outline-none"
                style={{
                  transform: isHovered ? "scale(1.03)" : "scale(1)",
                  transformOrigin: `${cx}px ${cy}px`,
                  transformBox: "view-box",
                  willChange: "transform, opacity, filter",
                  filter: isHovered ? "drop-shadow(0 4px 10px rgba(0, 0, 0, 0.2))" : "none",
                  opacity: activeIndex !== null && !isHovered ? 0.65 : 1,
                }}
              />
            );
          })}

          {/* Doughnut center label */}
          {doughnut && (
            <>
              <circle cx={cx} cy={cy} r={innerRadius - 1} fill="white" />
              <text
                x={cx}
                y={cy - 2}
                textAnchor="middle"
                className="fill-neutral-900 text-2xl font-bold tracking-tight"
              >
                {activeSlice ? activeSlice.value.toLocaleString() : total.toLocaleString()}
              </text>
              <text
                x={cx}
                y={cy + 18}
                textAnchor="middle"
                className="fill-neutral-500 text-[11px] font-medium"
              >
                {activeSlice ? activeSlice.label : "total"}
              </text>
            </>
          )}
        </svg>

        {/* Floating Tooltip over Slice */}
        {activeSlice && (
          <div
            className="pointer-events-none absolute z-20 rounded-lg bg-neutral-950 px-3 py-2 text-xs text-white shadow-xl"
            style={chartTooltipPosition(activeSlice.midY, 300)}
          >
            <div className="flex min-w-0 items-start gap-1.5 font-semibold">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: activeSlice.color }}
              />
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere] leading-4">
                {activeSlice.label}
              </span>
            </div>
            <div className="mt-1 text-[11px] text-neutral-300">
              <span className="whitespace-nowrap font-semibold text-white tabular-nums">
                {activeSlice.value.toLocaleString()}
              </span>
              <span className="ml-1.5 whitespace-nowrap text-neutral-300 tabular-nums">
                ({activeSlice.formattedPercentage})
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Legend */}
      <div className="grid w-full min-w-0 max-w-none grid-cols-1 gap-y-1.5">
        {slices.map((slice) => {
          const isHovered = activeIndex === slice.index;
          return (
            <button
              type="button"
              key={`${slice.label}-${slice.index}`}
              aria-pressed={selectedIndex === slice.index}
              onClick={() => toggleSlice(slice.index)}
              onMouseEnter={() => setHoveredIndex(slice.index)}
              onMouseLeave={() => setHoveredIndex(null)}
              onFocus={() => setHoveredIndex(slice.index)}
              onBlur={() => setHoveredIndex(null)}
              className={`flex min-w-0 items-center gap-2 rounded-md border-0 px-2 py-1 text-left text-xs transition-colors cursor-pointer ${
                isHovered
                  ? "bg-neutral-100 font-medium text-neutral-900 shadow-sm"
                  : "text-neutral-700 hover:bg-neutral-50"
              }`}
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-sm transition-transform duration-150"
                style={{
                  backgroundColor: slice.color,
                  transform: isHovered ? "scale(1.25)" : "scale(1)",
                }}
              />
              <span className="min-w-0 max-w-36 flex-1 truncate" title={slice.label}>
                {slice.label}
              </span>
              <strong className="ml-auto shrink-0 whitespace-nowrap tabular-nums text-neutral-900">
                {slice.value.toLocaleString()}
              </strong>
              <span className="min-w-10 shrink-0 whitespace-nowrap text-right tabular-nums text-neutral-600">
                {slice.formattedPercentage}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CartesianChart({ data }: { data: ChartVisualPayload }) {
  const chartUid = useId().replace(/[:]/g, "_");
  const [hoveredPoint, setHoveredPoint] = useState<HoveredPoint | null>(null);
  const series = data.series.map((entry) => ({ ...entry, values: finiteValues(entry.values) }));
  const count = Math.max(0, ...series.map((entry) => entry.values.length));
  const labels = data.xAxisLabels ?? Array.from({ length: count }, (_, index) => `${index + 1}`);
  const xLabelInterval = Math.max(1, Math.ceil(labels.length / 10));
  const labelCharacterLimit = Math.max(
    8,
    Math.min(
      20,
      Math.floor((WIDTH - PLOT.left - PLOT.right) / Math.min(labels.length || 1, 10) / 7)
    )
  );
  const chartTitle = data.title?.trim() || `${data.chartType} chart`;
  const values = series.flatMap((entry) => entry.values);
  const chartDescription = series
    .map((entry) => {
      const min = Math.min(...entry.values);
      const max = Math.max(...entry.values);
      return `${entry.label}: ${entry.values.length} values, from ${formatAxisValue(min)} to ${formatAxisValue(max)}`;
    })
    .join(". ");

  const isLineOrArea = data.chartType === "line" || data.chartType === "area";
  const yScale = makeAxisScale(values, !isLineOrArea);
  const { min: minValue, max: maxValue } = yScale;
  const range = maxValue - minValue || 1;
  const plotWidth = WIDTH - PLOT.left - PLOT.right;
  const plotHeight = HEIGHT - PLOT.top - PLOT.bottom;

  const xForIndex = (index: number) =>
    data.chartType === "bar"
      ? PLOT.left + ((index + 0.5) / Math.max(count, 1)) * plotWidth
      : PLOT.left + (count <= 1 ? plotWidth / 2 : (index / (count - 1)) * plotWidth);
  const yForValue = (value: number) => PLOT.top + ((maxValue - value) / range) * plotHeight;
  const baseline = yForValue(Math.max(minValue, Math.min(maxValue, 0)));
  const barGroupWidth = plotWidth / Math.max(count, 1);
  const barWidth = Math.min(42, (barGroupWidth * 0.72) / Math.max(series.length, 1));
  const barColorFor = (
    entry: ChartVisualPayload["series"][number],
    seriesIndex: number,
    index: number
  ) =>
    series.length === 1
      ? CATEGORY_PALETTE[index % CATEGORY_PALETTE.length]
      : colorFor(entry.color, seriesIndex);
  const showBarValues = count <= 8 && series.length <= 3;
  const scatterXValues = series.flatMap(
    (entry) => entry.xValues ?? entry.values.map((_, index) => index)
  );
  const xScale = makeAxisScale(scatterXValues, false);
  const xForScatterValue = (value: number) =>
    PLOT.left + ((value - xScale.min) / (xScale.max - xScale.min || 1)) * plotWidth;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={chartTitle}
        className="h-auto max-h-[390px] w-full overflow-visible"
      >
        <title>{chartTitle}</title>
        <desc>{`${data.chartType} chart. ${chartDescription}. Data points can be focused to hear their category and value.`}</desc>

        <defs>
          {data.chartType === "area" &&
            series.map((entry, seriesIndex) => {
              const color = colorFor(entry.color, seriesIndex);
              return (
                <linearGradient
                  key={`area-grad-${chartUid}-${seriesIndex}`}
                  id={`area-grad-${chartUid}-${seriesIndex}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={color} stopOpacity="0.28" />
                  <stop offset="95%" stopColor={color} stopOpacity="0.02" />
                </linearGradient>
              );
            })}
        </defs>

        {/* Y Axis Grid Lines & Ticks */}
        {yScale.ticks.map((value) => {
          const y = yForValue(value);
          return (
            <g key={`y-${value}`}>
              <line
                x1={PLOT.left}
                x2={WIDTH - PLOT.right}
                y1={y}
                y2={y}
                stroke={value === 0 ? "#CBD5E1" : "#F1F5F9"}
                strokeWidth={value === 0 ? 1.25 : 1}
                strokeDasharray={value === 0 ? undefined : "4 5"}
              />
              <text
                x={PLOT.left - 10}
                y={y + 4}
                textAnchor="end"
                className="fill-neutral-500 text-[11px]"
              >
                {formatAxisValue(value)}
              </text>
            </g>
          );
        })}

        {/* Crosshair Guideline on Hover */}
        {hoveredPoint && (
          <line
            x1={hoveredPoint.x}
            x2={hoveredPoint.x}
            y1={PLOT.top}
            y2={HEIGHT - PLOT.bottom}
            stroke="#94A3B8"
            strokeWidth="1"
            strokeDasharray="3 3"
            opacity="0.45"
            pointerEvents="none"
          />
        )}

        {/* Bar Chart Rendering */}
        {data.chartType === "bar" &&
          series.flatMap((entry, seriesIndex) =>
            entry.values.map((value, index) => {
              const x = xForIndex(index) - (series.length * barWidth) / 2 + seriesIndex * barWidth;
              const y = yForValue(Math.max(0, value));
              const width = Math.max(2, barWidth - 3);
              const height = Math.max(0, Math.abs(baseline - yForValue(value)));
              return (
                <g key={`${seriesIndex}-${index}`}>
                  <rect
                    x={x}
                    y={value >= 0 ? y : baseline}
                    width={width}
                    height={height}
                    rx="0"
                    fill={barColorFor(entry, seriesIndex, index)}
                    className="cursor-crosshair transition-[filter] duration-150 hover:brightness-110 focus-visible:outline-none"
                    tabIndex={0}
                    role="img"
                    aria-label={`${entry.label}, ${labels[index] ?? `item ${index + 1}`}: ${formatAxisValue(value)}`}
                    onFocus={() =>
                      setHoveredPoint({
                        x: x + width / 2,
                        y: value >= 0 ? y : baseline + height,
                        series: entry.label,
                        label: labels[index] ?? `Item ${index + 1}`,
                        value,
                        color: barColorFor(entry, seriesIndex, index),
                      })
                    }
                    onBlur={() => setHoveredPoint(null)}
                    onMouseEnter={() =>
                      setHoveredPoint({
                        x: x + width / 2,
                        y: value >= 0 ? y : baseline + height,
                        series: entry.label,
                        label: labels[index] ?? `Item ${index + 1}`,
                        value,
                        color: barColorFor(entry, seriesIndex, index),
                      })
                    }
                    onMouseLeave={() => setHoveredPoint(null)}
                  >
                    <title>{`${entry.label} · ${labels[index] ?? index + 1}: ${value}`}</title>
                  </rect>
                  {showBarValues && (
                    <text
                      x={x + width / 2}
                      y={
                        value >= 0
                          ? Math.max(PLOT.top - 10, y - 7)
                          : Math.min(HEIGHT - PLOT.bottom + 14, baseline + height + 11)
                      }
                      textAnchor="middle"
                      className="pointer-events-none fill-neutral-700 text-[10px] font-semibold"
                    >
                      {formatAxisValue(value)}
                    </text>
                  )}
                </g>
              );
            })
          )}

        {/* Smooth Line and Area Chart Rendering */}
        {(data.chartType === "line" || data.chartType === "area") &&
          series.map((entry, seriesIndex) => {
            const coords = entry.values.map((value, index) => ({
              x: xForIndex(index),
              y: yForValue(value),
            }));
            const smoothLine = createSmoothPath(coords);
            const smoothArea = coords.length
              ? `${smoothLine} L ${coords[coords.length - 1].x.toFixed(2)} ${baseline.toFixed(2)} L ${coords[0].x.toFixed(2)} ${baseline.toFixed(2)} Z`
              : "";
            const color = colorFor(entry.color, seriesIndex);
            return (
              <g key={entry.label}>
                {data.chartType === "area" && (
                  <path
                    d={smoothArea}
                    fill={`url(#area-grad-${chartUid}-${seriesIndex})`}
                  />
                )}
                <path
                  d={smoothLine}
                  fill="none"
                  stroke={color}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {entry.values.map((value, index) => {
                  const isHovered =
                    hoveredPoint?.series === entry.label && hoveredPoint.label === labels[index];
                  return (
                    <circle
                      key={index}
                      cx={xForIndex(index)}
                      cy={yForValue(value)}
                      r={isHovered ? 6.5 : 4.5}
                      fill="white"
                      stroke={color}
                      strokeWidth={isHovered ? 3 : 2.5}
                      tabIndex={0}
                      role="img"
                      className="cursor-pointer transition-all duration-150"
                      aria-label={`${entry.label}, ${labels[index] ?? `item ${index + 1}`}: ${formatAxisValue(value)}`}
                      onFocus={() =>
                        setHoveredPoint({
                          x: xForIndex(index),
                          y: yForValue(value),
                          series: entry.label,
                          label: labels[index] ?? `Item ${index + 1}`,
                          value,
                          color,
                        })
                      }
                      onBlur={() => setHoveredPoint(null)}
                      onMouseEnter={() =>
                        setHoveredPoint({
                          x: xForIndex(index),
                          y: yForValue(value),
                          series: entry.label,
                          label: labels[index] ?? `Item ${index + 1}`,
                          value,
                          color,
                        })
                      }
                      onMouseLeave={() => setHoveredPoint(null)}
                    >
                      <title>{`${entry.label} · ${labels[index] ?? index + 1}: ${value}`}</title>
                    </circle>
                  );
                })}
              </g>
            );
          })}

        {/* Scatter Chart Rendering */}
        {data.chartType === "scatter" &&
          xScale.ticks.map((value) => {
            const x = xForScatterValue(value);
            return (
              <g key={`scatter-x-${value}`}>
                <line
                  x1={x}
                  x2={x}
                  y1={PLOT.top}
                  y2={HEIGHT - PLOT.bottom}
                  stroke="#F1F5F9"
                  strokeDasharray="4 5"
                />
                <text
                  x={x}
                  y={HEIGHT - 18}
                  textAnchor="middle"
                  className="fill-neutral-600 text-[11px]"
                >
                  {formatAxisValue(value)}
                </text>
              </g>
            );
          })}
        {data.chartType === "scatter" &&
          series.flatMap((entry, seriesIndex) =>
            entry.values.map((value, index) => {
              const rawX = entry.xValues?.[index] ?? index;
              const x = xForScatterValue(rawX);
              const y = yForValue(value);
              const color = colorFor(entry.color, seriesIndex);
              return (
                <circle
                  key={`${seriesIndex}-${index}`}
                  cx={x}
                  cy={y}
                  r="6"
                  fill={color}
                  fillOpacity="1"
                  stroke="white"
                  strokeWidth="2"
                  tabIndex={0}
                  role="img"
                  aria-label={`${entry.label}, x ${formatAxisValue(rawX)}, y ${formatAxisValue(value)}`}
                  onFocus={() =>
                    setHoveredPoint({
                      x,
                      y,
                      series: entry.label,
                      label: `x ${formatAxisValue(rawX)}`,
                      value,
                      color,
                    })
                  }
                  onBlur={() => setHoveredPoint(null)}
                  onMouseEnter={() =>
                    setHoveredPoint({
                      x,
                      y,
                      series: entry.label,
                      label: `x ${formatAxisValue(rawX)}`,
                      value,
                      color,
                    })
                  }
                  onMouseLeave={() => setHoveredPoint(null)}
                >
                  <title>{`${entry.label}: (${rawX}, ${value})`}</title>
                </circle>
              );
            })
          )}

        {/* X Axis Labels */}
        {data.chartType !== "scatter" &&
          labels.map((label, index) => {
            const isLast = index === labels.length - 1;
            const isRegularTick = index % xLabelInterval === 0;
            const tooCloseToLast = labels.length - 1 - index < xLabelInterval * 0.7;
            if (!isLast && (!isRegularTick || tooCloseToLast)) return null;
            return (
              <text
                key={`${label}-${index}`}
                x={xForIndex(index)}
                y={HEIGHT - 18}
                textAnchor="middle"
                className="fill-neutral-600 text-[11px]"
              >
                <title>{label}</title>
                {label.length > labelCharacterLimit
                  ? `${label.slice(0, labelCharacterLimit - 1)}…`
                  : label}
              </text>
            );
          })}
      </svg>

      {/* Floating Tooltip */}
      {hoveredPoint && (
        <div
          className="pointer-events-none absolute z-20 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs text-white shadow-xl"
          style={chartTooltipPosition(hoveredPoint.y, HEIGHT)}
        >
          <div className="flex min-w-0 items-start gap-1.5 font-semibold">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: hoveredPoint.color }}
            />
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere] leading-4">
              {hoveredPoint.series}
            </span>
          </div>
          <div className="mt-0.5 [overflow-wrap:anywhere] text-[11px] text-neutral-300">
            <span>{hoveredPoint.label}: </span>
            <span className="font-semibold text-white tabular-nums">
              {formatAxisValue(hoveredPoint.value)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function RadarChart({ data }: { data: ChartVisualPayload }) {
  const [hoveredPoint, setHoveredPoint] = useState<HoveredPoint | null>(null);
  const dimensions = Math.max(0, ...data.series.map((entry) => entry.values.length));
  const labels =
    data.xAxisLabels ?? Array.from({ length: dimensions }, (_, index) => `Metric ${index + 1}`);
  const series = data.series;
  const maximum = Math.max(1, ...series.flatMap((entry) => finiteValues(entry.values)));
  const cx = 190;
  const cy = 165;
  const radius = 112;
  const angleFor = (index: number) =>
    -Math.PI / 2 + (index / Math.max(labels.length, 1)) * Math.PI * 2;
  const point = (index: number, value: number, scale = 1) => ({
    x: cx + Math.cos(angleFor(index)) * radius * scale * (value / maximum),
    y: cy + Math.sin(angleFor(index)) * radius * scale * (value / maximum),
  });
  const gridPath = (scale: number) => {
    if (labels.length < 3) return "";
    return (
      labels
        .map((_, index) => {
          const position = point(index, maximum, scale);
          return `${index === 0 ? "M" : "L"} ${position.x.toFixed(2)} ${position.y.toFixed(2)}`;
        })
        .join(" ") + " Z"
    );
  };

  const chartTitle = data.title?.trim() || "Radar chart";

  return (
    <div className="relative">
      <svg
        viewBox="0 0 380 330"
        role="img"
        aria-label={chartTitle}
        className="h-auto max-h-[390px] min-h-64 w-full"
      >
        <title>{chartTitle}</title>
        <desc>{`Radar chart with ${labels.length} metrics across ${series.length} series. Focus or hover over data points for values.`}</desc>
        {[0.25, 0.5, 0.75, 1].map((scale) => (
          <path
            key={scale}
            d={gridPath(scale)}
            fill="none"
            stroke="#E2E8F0"
            strokeDasharray={scale === 1 ? undefined : "3 4"}
          />
        ))}
        {labels.map((label, index) => {
          const edge = point(index, maximum);
          const textPosition = {
            x: cx + Math.cos(angleFor(index)) * (radius + 22),
            y: cy + Math.sin(angleFor(index)) * (radius + 22) + 4,
          };
          return (
            <g key={`${label}-${index}`}>
              <line x1={cx} y1={cy} x2={edge.x} y2={edge.y} stroke="#E2E8F0" />
              <text
                x={textPosition.x}
                y={textPosition.y}
                textAnchor="middle"
                className="fill-neutral-600 text-[10px]"
              >
                <title>{label}</title>
                {label.length > 14 ? `${label.slice(0, 13)}…` : label}
              </text>
            </g>
          );
        })}
        {series.map((entry, seriesIndex) => {
          const positions = finiteValues(entry.values)
            .slice(0, labels.length)
            .map((value, index) => point(index, Math.max(0, value)));
          const points = positions.map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
          const color = colorFor(entry.color, seriesIndex);
          return (
            <g key={entry.label}>
              <polygon
                points={points}
                fill={color}
                fillOpacity="0.18"
                stroke={color}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              {positions.map(({ x, y }, index) => (
                <circle
                  key={index}
                  cx={x}
                  cy={y}
                  r="4.5"
                  fill={color}
                  stroke="white"
                  strokeWidth="2"
                  tabIndex={0}
                  role="img"
                  aria-label={`${entry.label}, ${labels[index] ?? `Metric ${index + 1}`}: ${formatAxisValue(entry.values[index] ?? 0)}`}
                  className="cursor-pointer transition-all duration-150 focus-visible:outline-none"
                  onFocus={() =>
                    setHoveredPoint({
                      x,
                      y,
                      series: entry.label,
                      label: labels[index] ?? `Metric ${index + 1}`,
                      value: entry.values[index] ?? 0,
                      color,
                    })
                  }
                  onBlur={() => setHoveredPoint(null)}
                  onMouseEnter={() =>
                    setHoveredPoint({
                      x,
                      y,
                      series: entry.label,
                      label: labels[index] ?? `Metric ${index + 1}`,
                      value: entry.values[index] ?? 0,
                      color,
                    })
                  }
                  onMouseLeave={() => setHoveredPoint(null)}
                >
                  <title>{`${entry.label} · ${labels[index]}: ${entry.values[index]}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
      </svg>
      {hoveredPoint && (
        <div
          className="pointer-events-none absolute z-20 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs text-white shadow-xl"
          style={chartTooltipPosition(hoveredPoint.y, 330)}
        >
          <div className="flex min-w-0 items-start gap-1.5 font-semibold">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: hoveredPoint.color }}
            />
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere] leading-4">
              {hoveredPoint.series}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-neutral-300">
            <span className="break-words">{hoveredPoint.label}: </span>
            <span className="font-semibold text-white tabular-nums">
              {formatAxisValue(hoveredPoint.value)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export const ChartVisualRenderer: React.FC<ChartVisualRendererProps> = ({ data }) => {
  const chartType = data.chartType;
  const categoryCount = Math.max(0, ...data.series.map((series) => series.values.length));
  const longestCategoryLabel = Math.max(
    0,
    ...(data.xAxisLabels ?? []).map((label) => label.length)
  );
  const needsCategoryScroll =
    chartType !== "scatter" &&
    chartType !== "pie" &&
    chartType !== "doughnut" &&
    (categoryCount > 8 || (categoryCount > 2 && longestCategoryLabel > 12));
  const chartMinWidth = Math.min(920, Math.max(560, categoryCount * 72));

  return (
    <figure className="chat-visual-column @container my-4 rounded-2xl border border-neutral-200/80 bg-white p-5 sm:p-6 shadow-2xs">
      <figcaption className="mb-2 px-1">
        <h3 className="font-serif text-[17px] font-normal tracking-tight text-neutral-900">
          {data.title || "Chart"}
        </h3>
      </figcaption>
      <div className="w-full">
        {chartType === "pie" || chartType === "doughnut" ? (
          <PolarChart data={data} doughnut={chartType === "doughnut"} />
        ) : chartType === "radar" ? (
          <div
            className="overflow-x-auto"
            role="region"
            aria-label={`Scrollable radar chart: ${data.title || "Chart"}`}
            tabIndex={0}
          >
            <div className="@max-sm:min-w-[420px]">
              <RadarChart data={data} />
            </div>
          </div>
        ) : (
          <div
            className={needsCategoryScroll ? "overflow-x-auto" : "w-full min-w-0"}
            role={needsCategoryScroll ? "region" : undefined}
            aria-label={needsCategoryScroll ? `Scrollable chart: ${data.title || "Chart"}` : undefined}
            tabIndex={needsCategoryScroll ? 0 : undefined}
          >
            <div
              className={needsCategoryScroll ? "min-w-[560px]" : "w-full min-w-0"}
              style={needsCategoryScroll ? { minWidth: `${chartMinWidth}px` } : undefined}
            >
              <CartesianChart data={data} />
            </div>
          </div>
        )}
      </div>

      {/* Series legend for multi-series cartesian/radar charts (suppressed for pie/doughnut which have their own legend) */}
      {chartType !== "pie" &&
        chartType !== "doughnut" &&
        !(chartType === "bar" && data.series.length === 1) && (
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 px-1">
            {data.series.map((entry, index) => (
              <span
                key={`${entry.label}-${index}`}
                className="inline-flex min-w-0 max-w-full items-start gap-2 text-xs font-medium text-neutral-600"
              >
                <span
                  className={`h-2.5 w-2.5 ${chartType === "bar" ? "rounded-xs" : "rounded-full"}`}
                  style={{ backgroundColor: colorFor(entry.color, index) }}
                />
                <span className="min-w-0 break-words">{entry.label}</span>
              </span>
            ))}
          </div>
        )}
    </figure>
  );
};
