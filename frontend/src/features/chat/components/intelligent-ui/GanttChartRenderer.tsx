import React, { useState, useMemo } from "react";
import type {
  GanttChartPayload,
  GanttProcessItem,
  GanttProcessRow,
} from "@charan-interiors/contracts";

interface GanttChartRendererProps {
  data: GanttChartPayload;
}

type NormalizedGanttProcess = GanttProcessItem & { arrivalTime: number };
type GanttTimelineBlock =
  | { kind: "process"; process: NormalizedGanttProcess }
  | { kind: "idle"; start: number; end: number };

const PROCESS_COLORS: Record<string, { bg: string; text: string }> = {
  P1: {
    bg: "bg-[#1D4ED8] hover:bg-[#1E40AF]",
    text: "text-white",
  },
  P2: {
    bg: "bg-[#047857] hover:bg-[#065F46]",
    text: "text-white",
  },
  P3: {
    bg: "bg-[#B45309] hover:bg-[#92400E]",
    text: "text-white",
  },
  P4: {
    bg: "bg-[#6D28D9] hover:bg-[#5B21B6]",
    text: "text-white",
  },
  P5: {
    bg: "bg-[#BE185D] hover:bg-[#9D174D]",
    text: "text-white",
  },
};

function getProcessColor(id: string) {
  const norm = id.toUpperCase().trim();
  return (
    PROCESS_COLORS[norm] || {
      bg: "bg-[#0369A1] hover:bg-[#075985]",
      text: "text-white",
    }
  );
}

function parseNumericBurst(val: unknown): number {
  if (typeof val === "number" && Number.isFinite(val) && val >= 0) return val;
  if (typeof val === "string") {
    const parsed = parseFloat(val);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return 1;
}

function finiteNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number.parseFloat(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function displayText(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

export const GanttChartRenderer: React.FC<GanttChartRendererProps> = ({ data }) => {
  const [hoveredProcessId, setHoveredProcessId] = useState<string | null>(null);

  const {
    title = "CPU Scheduling Gantt Chart",
    algorithm = "FCFS (First-Come, First-Served)",
    timeUnit = "ms",
    processes: rawProcesses = [],
    table: providedTable,
  } = data;

  const displayTitle = displayText(title, "CPU scheduling");
  const displayAlgorithm = displayText(algorithm, "CPU scheduling algorithm");
  const displayTimeUnit = displayText(timeUnit, "ms");

  // Normalize processes so start, end, and duration are always valid numbers
  const normalizedProcesses = useMemo<NormalizedGanttProcess[]>(() => {
    let currentTime = 0;
    const items = Array.isArray(rawProcesses) ? rawProcesses : [];
    return items.flatMap((item, idx) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return [];
      const raw = item as unknown as Record<string, unknown>;
      const id = displayText(raw.id ?? raw.name ?? raw.process ?? raw.processId, `P${idx + 1}`);
      const arrivalTime = Math.max(
        0,
        finiteNumber(raw.arrivalTime ?? raw.arrival_time ?? raw.arrival) ?? 0
      );
      const requestedStart = finiteNumber(raw.start ?? raw.startTime ?? raw.start_time);
      const explicitStart =
        requestedStart !== undefined && requestedStart >= 0 ? requestedStart : undefined;
      const explicitEnd = finiteNumber(raw.end ?? raw.completionTime ?? raw.completion_time);
      const rawBurst = raw.duration ?? raw.burst ?? raw.burstTime ?? raw.burst_time;
      const burst =
        rawBurst !== undefined
          ? parseNumericBurst(rawBurst)
          : explicitEnd !== undefined && explicitStart !== undefined
            ? Math.max(0, explicitEnd - explicitStart)
            : 1;

      const start = explicitStart ?? Math.max(currentTime, arrivalTime);
      const end = explicitEnd !== undefined && explicitEnd >= start ? explicitEnd : start + burst;
      currentTime = Math.max(currentTime, end);

      return [
        {
          id,
          label: displayText(raw.label, id),
          arrivalTime,
          start,
          end,
          duration: Math.max(0, end - start),
        },
      ];
    });
  }, [rawProcesses]);

  const maxTime =
    normalizedProcesses.length > 0 ? Math.max(...normalizedProcesses.map((p) => p.end)) : 0;

  const timelineBlocks = useMemo<GanttTimelineBlock[]>(() => {
    const ordered = [...normalizedProcesses].sort((a, b) => a.start - b.start || a.end - b.end);
    let cursor = 0;
    return ordered.flatMap((process): GanttTimelineBlock[] => {
      const gap =
        process.start > cursor
          ? [{ kind: "idle" as const, start: cursor, end: process.start }]
          : [];
      cursor = Math.max(cursor, process.end);
      return [...gap, { kind: "process", process }];
    });
  }, [normalizedProcesses]);

  const hasOverlappingSegments = useMemo(() => {
    const ordered = [...normalizedProcesses].sort((a, b) => a.start - b.start || a.end - b.end);
    let latestEnd = 0;
    return ordered.some((process) => {
      const overlaps = process.start < latestEnd;
      latestEnd = Math.max(latestEnd, process.end);
      return overlaps;
    });
  }, [normalizedProcesses]);

  const processRows: GanttProcessRow[] = useMemo(() => {
    const tableRows = Array.isArray(providedTable) ? providedTable : [];
    const arrivalsById = new Map<string, number>();
    tableRows.forEach((item, index) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return;
      const raw = item as unknown as Record<string, unknown>;
      const fallback = normalizedProcesses[index];
      const id = displayText(
        raw.id ?? raw.processId ?? raw.process ?? raw.name,
        fallback?.id ?? ""
      );
      const arrival = finiteNumber(raw.arrivalTime ?? raw.arrival_time ?? raw.arrival);
      if (id && arrival !== undefined && !arrivalsById.has(id)) {
        arrivalsById.set(id, Math.max(0, arrival));
      }
    });

    const byProcess = new Map<string, NormalizedGanttProcess[]>();
    normalizedProcesses.forEach((process) => {
      const segments = byProcess.get(process.id) ?? [];
      segments.push(process);
      byProcess.set(process.id, segments);
    });

    return [...byProcess.entries()].map(([id, segments]) => {
      const arrivalTime =
        arrivalsById.get(id) ?? Math.min(...segments.map((segment) => segment.arrivalTime));
      const burstTime = segments.reduce((sum, segment) => sum + segment.end - segment.start, 0);
      const completionTime = Math.max(...segments.map((segment) => segment.end));
      const turnaroundTime = completionTime - arrivalTime;
      const waitingTime = turnaroundTime - burstTime;
      return { id, arrivalTime, burstTime, completionTime, turnaroundTime, waitingTime };
    });
  }, [providedTable, normalizedProcesses]);

  const calculatedAvgWt =
    processRows.length > 0
      ? Math.round(
          (processRows.reduce((acc, row) => acc + row.waitingTime, 0) / processRows.length) * 100
        ) / 100
      : 0;

  const calculatedAvgTat =
    processRows.length > 0
      ? Math.round(
          (processRows.reduce((acc, row) => acc + row.turnaroundTime, 0) / processRows.length) * 100
        ) / 100
      : 0;

  const hasInconsistentTable = useMemo(() => {
    const rows = Array.isArray(providedTable) ? providedTable : [];
    const tableMismatch = rows.some((item, index) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return false;
      const raw = item as unknown as Record<string, unknown>;
      const fallback = normalizedProcesses[index];
      const id = displayText(
        raw.id ?? raw.processId ?? raw.process ?? raw.name,
        fallback?.id ?? ""
      );
      const calculated = processRows.find((row) => row.id === id);
      if (!calculated) return true;

      const comparisons: Array<[unknown, number]> = [
        [raw.burstTime ?? raw.burst_time ?? raw.burst, calculated.burstTime],
        [raw.completionTime ?? raw.completion_time ?? raw.completion, calculated.completionTime],
        [raw.turnaroundTime ?? raw.turnaround_time ?? raw.tat, calculated.turnaroundTime],
        [raw.waitingTime ?? raw.waiting_time ?? raw.wait, calculated.waitingTime],
      ];
      return comparisons.some(([supplied, expected]) => {
        const value = finiteNumber(supplied);
        return value !== undefined && Math.abs(value - expected) > 0.02;
      });
    });
    const waitingMetric = finiteNumber(data.metrics?.averageWaitingTime);
    const turnaroundMetric = finiteNumber(data.metrics?.averageTurnaroundTime);
    return (
      tableMismatch ||
      (waitingMetric !== undefined && Math.abs(waitingMetric - calculatedAvgWt) > 0.02) ||
      (turnaroundMetric !== undefined && Math.abs(turnaroundMetric - calculatedAvgTat) > 0.02)
    );
  }, [
    data.metrics,
    providedTable,
    normalizedProcesses,
    processRows,
    calculatedAvgWt,
    calculatedAvgTat,
  ]);
  const startsBeforeArrival = normalizedProcesses.some((process) => {
    const row = processRows.find((item) => item.id === process.id);
    return row !== undefined && process.start < (row.arrivalTime ?? 0);
  });

  return (
    <section className="@container my-5 w-full space-y-5 text-slate-800">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-sm font-semibold tracking-tight text-slate-900">{displayTitle}</h3>
        <span className="text-xs font-medium text-slate-500">{displayAlgorithm}</span>
      </header>

      <div aria-label="Gantt chart timeline">
        <div className="mb-2 flex items-baseline justify-between text-xs font-medium text-slate-500">
          <span>Execution timeline</span>
          <span className="font-mono tabular-nums">
            0–{maxTime} {displayTimeUnit}
          </span>
        </div>

        <div
          className="relative h-[4.25rem] w-full"
          role="list"
          aria-label="Process execution intervals"
        >
          {timelineBlocks.map((block) => {
            const start = block.kind === "idle" ? block.start : block.process.start;
            const end = block.kind === "idle" ? block.end : block.process.end;
            const span = Math.max(0, end - start);
            const leftPct = maxTime > 0 ? (start / maxTime) * 100 : 0;
            const widthPct = maxTime > 0 ? (span / maxTime) * 100 : 0;
            if (block.kind === "idle") {
              return (
                <div
                  key={`idle-${start}-${end}`}
                  role="listitem"
                  aria-label={`CPU idle: ${start} to ${end} ${displayTimeUnit}`}
                  title={`CPU idle: ${start} → ${end} ${displayTimeUnit}`}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  className="absolute inset-y-0 flex min-w-0 flex-col items-center justify-center overflow-hidden bg-slate-200 px-1 text-center text-slate-600"
                >
                  <span className="w-full truncate text-xs font-semibold leading-5">Idle</span>
                  <span className="w-full truncate font-mono text-[10px] font-medium leading-4 tabular-nums">
                    {span} {displayTimeUnit}
                  </span>
                </div>
              );
            }

            const proc = block.process;
            const colors = getProcessColor(proc.id);
            const isHovered = hoveredProcessId === proc.id;
            return (
              <div
                key={`${proc.id}-${proc.start}-${proc.end}`}
                role="listitem"
                aria-label={`${proc.label}: ${proc.start} to ${proc.end} ${displayTimeUnit}`}
                title={`${proc.id}: ${proc.start} → ${proc.end} ${displayTimeUnit}`}
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                onMouseEnter={() => setHoveredProcessId(proc.id)}
                onMouseLeave={() => setHoveredProcessId(null)}
                className={`group absolute inset-y-0 flex min-w-0 flex-col items-center justify-center overflow-hidden px-1 text-center transition-[filter] ${colors.bg} ${isHovered ? "brightness-90" : ""}`}
              >
                <span className={`w-full truncate text-xs font-bold leading-5 ${colors.text}`}>
                  {proc.label || proc.id}
                </span>
                <span className="w-full truncate font-mono text-[10px] font-medium leading-4 text-white/90 tabular-nums">
                  {span} {displayTimeUnit}
                </span>
              </div>
            );
          })}
        </div>

        <div className="relative mt-2 h-5 select-none font-mono text-[11px] text-slate-500 tabular-nums">
          <span className="absolute left-0">0</span>
          {[...new Set(normalizedProcesses.flatMap((proc) => [proc.start, proc.end]))]
            .filter((time) => time > 0)
            .sort((a, b) => a - b)
            .map((time) => {
              const leftPct = maxTime > 0 ? (time / maxTime) * 100 : 0;
              return (
                <span
                  key={`marker-${time}`}
                  style={{
                    left: `${leftPct}%`,
                    transform: leftPct >= 98 ? "translateX(-100%)" : "translateX(-50%)",
                  }}
                  className="absolute"
                >
                  {time}
                </span>
              );
            })}
        </div>
        {(hasOverlappingSegments ||
          hasInconsistentTable ||
          startsBeforeArrival ||
          processRows.some((row) => row.waitingTime < 0)) && (
          <p className="mt-2 text-xs font-medium text-amber-700">
            The supplied schedule details conflict. Burst, completion, turnaround, waiting, and
            average values are derived from the plotted intervals and arrival times; review the
            generated data before relying on the result.
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500">
            <span className="@max-sm:hidden">Average waiting time</span>
            <span className="hidden @max-sm:inline">Avg. waiting</span>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {calculatedAvgWt}
            </span>
            <span className="text-xs text-slate-500">{displayTimeUnit}</span>
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500">
            <span className="@max-sm:hidden">Average turnaround time</span>
            <span className="hidden @max-sm:inline">Avg. turnaround</span>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {calculatedAvgTat}
            </span>
            <span className="text-xs text-slate-500">{displayTimeUnit}</span>
          </div>
        </div>
      </div>

      <div className="@max-sm:block @sm:hidden">
        <div className="space-y-5">
          {processRows.map((row) => {
            const colors = getProcessColor(row.id);
            return (
              <section key={row.id} aria-label={`${row.id} scheduling results`}>
                <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <span className={`inline-block h-2.5 w-2.5 rounded-full ${colors.bg}`} />
                  {row.id}
                </h4>
                <dl className="grid grid-cols-3 gap-x-3 gap-y-2">
                  {[
                    ["Arrival", row.arrivalTime ?? 0],
                    ["Burst", row.burstTime],
                    ["Completion", row.completionTime],
                    ["Turnaround", row.turnaroundTime],
                    ["Waiting", row.waitingTime],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-[10px] font-medium text-slate-500">{label}</dt>
                      <dd className="mt-0.5 font-mono text-sm font-medium text-slate-800 tabular-nums">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            );
          })}
        </div>
      </div>

      <div className="hidden overflow-x-auto @sm:block">
        <table className="w-full min-w-[34rem] table-fixed border-collapse text-sm">
          <thead>
            <tr className="text-xs font-medium text-slate-500">
              <th className="w-[22%] pb-2 text-left font-medium">Process</th>
              <th className="pb-2 text-right font-medium">Arrival</th>
              <th className="pb-2 text-right font-medium">Burst</th>
              <th className="pb-2 text-right font-medium">Completion</th>
              <th className="pb-2 text-right font-medium">Turnaround</th>
              <th className="pb-2 text-right font-medium">Waiting</th>
            </tr>
          </thead>
          <tbody className="font-mono text-[13px] tabular-nums">
            {processRows.map((row) => {
              const colors = getProcessColor(row.id);
              const isHovered = hoveredProcessId === row.id;
              return (
                <tr
                  key={row.id}
                  onMouseEnter={() => setHoveredProcessId(row.id)}
                  onMouseLeave={() => setHoveredProcessId(null)}
                  className={`h-10 transition-colors ${isHovered ? "text-slate-950" : "text-slate-700"}`}
                >
                  <td className="text-left font-sans font-semibold">
                    <span
                      className={`mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle ${colors.bg}`}
                    />
                    <span className="align-middle">{row.id}</span>
                  </td>
                  <td className="text-right">{row.arrivalTime ?? 0}</td>
                  <td className="text-right font-semibold">{row.burstTime}</td>
                  <td className="text-right">{row.completionTime}</td>
                  <td className="text-right">{row.turnaroundTime}</td>
                  <td className="text-right">{row.waitingTime}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-slate-500">
        Turnaround = completion − arrival <span aria-hidden="true">·</span> Waiting = turnaround −
        burst
      </p>
    </section>
  );
};
