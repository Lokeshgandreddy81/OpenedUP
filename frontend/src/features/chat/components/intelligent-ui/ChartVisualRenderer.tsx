import React, { useState } from "react";
import type { ChartVisualPayload } from "@charan-interiors/contracts";

interface ChartVisualRendererProps {
  data: ChartVisualPayload;
}

// The Benchmarks UI uses saturated creator colors. Keep chart series equally bold
// so multi-series charts remain easy to tell apart at a glance.
const PALETTE = [
  "#0047FF",
  "#00A878",
  "#F28C00",
  "#7047EB",
  "#E83E72",
  "#008FB8",
  "#D9482B",
  "#1C65D8",
];
const CATEGORY_PALETTE = PALETTE;
const WIDTH = 760;
const HEIGHT = 320;
const PLOT = { left: 76, right: 24, top: 38, bottom: 54 };

const colorFor = (color: string | undefined, index: number) =>
  color || PALETTE[index % PALETTE.length];
const finiteValues = (values: number[]) =>
  values.map((value) => (Number.isFinite(value) ? value : 0));

function makeAxisScale(values: number[], includeZero = true) {
  const finite = values.filter(Number.isFinite);
  const rawMin = finite.length ? Math.min(...finite, ...(includeZero ? [0] : [])) : 0;
  const rawMax = finite.length ? Math.max(...finite, ...(includeZero ? [0] : [])) : 1;
  const rawRange = rawMax - rawMin || Math.max(1, Math.abs(rawMax));
  const roughStep = rawRange / 5;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const normalized = roughStep / magnitude;
  const step = (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) * magnitude;
  const min = Math.floor(rawMin / step) * step;
  const max = Math.max(step, Math.ceil(rawMax / step) * step);
  const ticks: number[] = [];
  for (let value = min; value <= max + step * 0.001; value += step) ticks.push(value);
  return { min, max, ticks };
}

const formatAxisValue = (value: number) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);

interface HoveredPoint {
  x: number;
  y: number;
  series: string;
  label: string;
  value: number;
  color: string;
}

function PolarChart({ data, doughnut = false }: { data: ChartVisualPayload; doughnut?: boolean }) {
  const series = data.series[0];
  const values = finiteValues(series?.values ?? []).map((value) => Math.max(0, value));
  const labels = data.xAxisLabels ?? values.map((_, index) => `Item ${index + 1}`);
  const total = values.reduce((sum, value) => sum + value, 0);
  const chartTitle = data.title?.trim() || `${doughnut ? "Doughnut" : "Pie"} chart`;
  const cx = 150;
  const cy = 150;
  const radius = 118;
  let angle = -Math.PI / 2;
  const slices = values.map((value, index) => {
    const nextAngle = angle + (total > 0 ? (value / total) * Math.PI * 2 : 0);
    const largeArc = nextAngle - angle > Math.PI ? 1 : 0;
    const start = { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
    const end = { x: cx + radius * Math.cos(nextAngle), y: cy + radius * Math.sin(nextAngle) };
    const path =
      total <= 0
        ? ""
        : `M ${cx} ${cy} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
    const result = { path, value, index, color: colorFor(undefined, index) };
    angle = nextAngle;
    return result;
  });

  return (
    <div className="flex flex-col items-center gap-5 md:flex-row md:justify-center">
      <svg
        viewBox="0 0 300 300"
        role="group"
        aria-label={chartTitle}
        className="h-64 w-64 max-w-full overflow-visible"
      >
        <title>{chartTitle}</title>
        <desc>
          {`${series?.label ?? "Values"} distribution across ${values.length} categories. The legend lists each value and its share of the total.`}
        </desc>
        {slices.map((slice) => (
          <path
            key={slice.index}
            d={slice.path}
            fill={slice.color}
            stroke="white"
            strokeWidth="3"
          />
        ))}
        {doughnut && (
          <>
            <circle cx={cx} cy={cy} r="67" fill="white" />
            <text
              x={cx}
              y={cy - 3}
              textAnchor="middle"
              className="fill-neutral-900 text-2xl font-bold"
            >
              {total.toLocaleString()}
            </text>
            <text x={cx} y={cy + 18} textAnchor="middle" className="fill-neutral-500 text-[11px]">
              total
            </text>
          </>
        )}
      </svg>
      <div className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
        {values.map((value, index) => (
          <div
            key={`${labels[index]}-${index}`}
            className="flex min-w-32 items-center gap-2 text-xs text-neutral-700"
          >
            <span
              className="h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: colorFor(undefined, index) }}
            />
            <span className="max-w-36 truncate" title={labels[index]}>
              {labels[index]}
            </span>
            <strong className="ml-auto tabular-nums text-neutral-900">
              {value.toLocaleString()}
            </strong>
            <span className="min-w-10 text-right tabular-nums text-neutral-400">
              {total > 0 ? `${Math.round((value / total) * 100)}%` : "0%"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function CartesianChart({ data }: { data: ChartVisualPayload }) {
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
  const yScale = makeAxisScale(values);
  const { min: minValue, max: maxValue } = yScale;
  const range = maxValue - minValue || 1;
  const plotWidth = WIDTH - PLOT.left - PLOT.right;
  const plotHeight = HEIGHT - PLOT.top - PLOT.bottom;
  const xForIndex = (index: number) =>
    data.chartType === "bar"
      ? PLOT.left + ((index + 0.5) / Math.max(count, 1)) * plotWidth
      : PLOT.left + (count <= 1 ? plotWidth / 2 : (index / (count - 1)) * plotWidth);
  const yForValue = (value: number) => PLOT.top + ((maxValue - value) / range) * plotHeight;
  const baseline = yForValue(0);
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
        {yScale.ticks.map((value) => {
          const y = yForValue(value);
          return (
            <g key={`y-${value}`}>
              <line
                x1={PLOT.left}
                x2={WIDTH - PLOT.right}
                y1={y}
                y2={y}
                stroke={value === 0 ? "#CBD5E1" : "#E5E7EB"}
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
        {data.chartType === "bar" &&
          series.flatMap((entry, seriesIndex) =>
            entry.values.map((value, index) => {
              const x = xForIndex(index) - (series.length * barWidth) / 2 + seriesIndex * barWidth;
              const y = yForValue(Math.max(0, value));
              const width = Math.max(2, barWidth - 3);
              return (
                <g key={`${seriesIndex}-${index}`}>
                  <rect
                    x={x}
                    y={y}
                    width={width}
                    height={Math.max(0, Math.abs(baseline - yForValue(value)))}
                    rx="5"
                    fill={barColorFor(entry, seriesIndex, index)}
                    className="cursor-crosshair transition-[filter] duration-150 hover:brightness-110 focus-visible:outline-none"
                    tabIndex={0}
                    role="img"
                    aria-label={`${entry.label}, ${labels[index] ?? `item ${index + 1}`}: ${formatAxisValue(value)}`}
                    onFocus={() =>
                      setHoveredPoint({
                        x: x + width / 2,
                        y,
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
                        y,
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
                      y={Math.max(PLOT.top - 10, y - 7)}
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
        {(data.chartType === "line" || data.chartType === "area") &&
          series.map((entry, seriesIndex) => {
            const points = entry.values.map(
              (value, index) => `${xForIndex(index)},${yForValue(value)}`
            );
            const linePath = points.length ? `M ${points.join(" L ")}` : "";
            const areaPath = points.length
              ? `${linePath} L ${xForIndex(entry.values.length - 1)},${baseline} L ${xForIndex(0)},${baseline} Z`
              : "";
            const color = colorFor(entry.color, seriesIndex);
            return (
              <g key={entry.label}>
                {data.chartType === "area" && <path d={areaPath} fill={color} fillOpacity="0.15" />}
                <path
                  d={linePath}
                  fill="none"
                  stroke={color}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {entry.values.map((value, index) => (
                  <circle
                    key={index}
                    cx={xForIndex(index)}
                    cy={yForValue(value)}
                    r={
                      hoveredPoint?.series === entry.label && hoveredPoint.label === labels[index]
                        ? 6.5
                        : 5
                    }
                    fill="white"
                    stroke={color}
                    strokeWidth="3"
                    tabIndex={0}
                    role="img"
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
                ))}
              </g>
            );
          })}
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
                  stroke="#E5E7EB"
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
        {data.chartType !== "scatter" &&
          labels.map((label, index) => {
            if (index % xLabelInterval !== 0 && index !== labels.length - 1) return null;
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
      {hoveredPoint && (
        <div
          className="pointer-events-none absolute z-10 max-w-[min(68%,18rem)] -translate-x-1/2 -translate-y-[115%] break-words text-[11px] font-semibold leading-4 text-neutral-900 [text-shadow:0_1px_2px_white,0_1px_4px_white]"
          style={{
            left: `${Math.min(84, Math.max(16, (hoveredPoint.x / WIDTH) * 100))}%`,
            top: `${Math.max(19, (hoveredPoint.y / HEIGHT) * 100)}%`,
          }}
        >
          <span
            className="mr-1.5 inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: hoveredPoint.color }}
          />
          <span>
            {hoveredPoint.series} · {hoveredPoint.label}: {formatAxisValue(hoveredPoint.value)}
          </span>
        </div>
      )}
    </div>
  );
}

function RadarChart({ data }: { data: ChartVisualPayload }) {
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
  const gridPath = (scale: number) =>
    labels
      .map((_, index) => {
        const position = point(index, maximum, scale);
        return `${index === 0 ? "M" : "L"} ${position.x} ${position.y}`;
      })
      .join(" ") + " Z";

  return (
    <svg
      viewBox="0 0 380 330"
      role="img"
      aria-label={data.title?.trim() || "Radar chart"}
      className="h-auto max-h-[390px] min-h-64 w-full"
    >
      {[0.25, 0.5, 0.75, 1].map((scale) => (
        <path
          key={scale}
          d={gridPath(scale)}
          fill="none"
          stroke="#DDE4EE"
          strokeDasharray={scale === 1 ? undefined : "3 4"}
        />
      ))}
      {labels.map((label, index) => {
        const edge = point(index, maximum);
        const text = {
          x: cx + Math.cos(angleFor(index)) * (radius + 22),
          y: cy + Math.sin(angleFor(index)) * (radius + 22) + 4,
        };
        return (
          <g key={`${label}-${index}`}>
            <line x1={cx} y1={cy} x2={edge.x} y2={edge.y} stroke="#E5E7EB" />
            <text
              x={text.x}
              y={text.y}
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
        const points = positions.map(({ x, y }) => `${x},${y}`).join(" ");
        const color = colorFor(entry.color, seriesIndex);
        return (
          <g key={entry.label}>
            <polygon
              points={points}
              fill={color}
              fillOpacity="0.15"
              stroke={color}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {positions.map(({ x, y }, index) => (
              <circle key={index} cx={x} cy={y} r="4" fill={color} stroke="white" strokeWidth="2">
                <title>{`${entry.label} · ${labels[index]}: ${entry.values[index]}`}</title>
              </circle>
            ))}
          </g>
        );
      })}
    </svg>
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
    (categoryCount > 8 || (categoryCount > 2 && longestCategoryLabel > 12));
  const chartMinWidth = Math.min(920, Math.max(560, categoryCount * 72));
  return (
    <figure className="chat-visual-column @container my-4">
      <figcaption className="mb-2 px-1">
        <h3 className="text-[15px] font-semibold tracking-tight text-neutral-900">
          {data.title || "Chart"}
        </h3>
      </figcaption>
      <div className="w-full">
        {chartType === "pie" || chartType === "doughnut" ? (
          <PolarChart data={data} doughnut={chartType === "doughnut"} />
        ) : chartType === "radar" ? (
          <div className="overflow-x-auto">
            <div className="@max-sm:min-w-[420px]">
              <RadarChart data={data} />
            </div>
          </div>
        ) : (
          <div className={needsCategoryScroll ? "overflow-x-auto" : "w-full min-w-0"}>
            <div
              className={needsCategoryScroll ? "min-w-[560px]" : "w-full min-w-0"}
              style={needsCategoryScroll ? { minWidth: `${chartMinWidth}px` } : undefined}
            >
              <CartesianChart data={data} />
            </div>
          </div>
        )}
      </div>
      {!(chartType === "bar" && data.series.length === 1) && (
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 px-1">
          {data.series.map((entry, index) => (
            <span
              key={entry.label}
              className="inline-flex items-center gap-2 text-xs font-medium text-neutral-600"
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: colorFor(entry.color, index) }}
              />
              {entry.label}
            </span>
          ))}
        </div>
      )}
    </figure>
  );
};
