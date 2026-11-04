import React, { useState, useMemo } from "react";
import type {
  GanttChartPayload,
  GanttProcessItem,
  GanttProcessRow,
} from "@charan-interiors/contracts";

interface GanttChartRendererProps {
  data: GanttChartPayload;
}

const PROCESS_COLORS: Record<string, { bg: string; text: string; badge: string }> = {
  P1: {
    bg: "bg-[#4285F4] hover:bg-[#3476E5]",
    text: "text-white",
    badge: "text-[#245EC7]",
  },
  P2: {
    bg: "bg-[#10A37F] hover:bg-[#0C8E6D]",
    text: "text-white",
    badge: "text-[#087A60]",
  },
  P3: {
    bg: "bg-[#FF9900] hover:bg-[#E88900]",
    text: "text-[#3D2A0A]",
    badge: "text-[#A75D00]",
  },
  P4: {
    bg: "bg-[#7C59F5] hover:bg-[#6A47E4]",
    text: "text-white",
    badge: "text-[#5B3CC4]",
  },
  P5: {
    bg: "bg-[#EB3568] hover:bg-[#D62D5C]",
    text: "text-white",
    badge: "text-[#BD2852]",
  },
};

function getProcessColor(id: string) {
  const norm = id.toUpperCase().trim();
  return (
    PROCESS_COLORS[norm] || {
      bg: "bg-[#0078D5] hover:bg-[#0069BC]",
      text: "text-white",
      badge: "text-[#005EAA]",
    }
  );
}

function parseNumericBurst(val: unknown): number {
  if (typeof val === "number" && !Number.isNaN(val)) return val;
  if (typeof val === "string") {
    const parsed = parseFloat(val);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 1;
}

export const GanttChartRenderer: React.FC<GanttChartRendererProps> = ({ data }) => {
  const [hoveredProcessId, setHoveredProcessId] = useState<string | null>(null);

  const {
    title = "CPU Scheduling Gantt Chart",
    algorithm = "FCFS (First-Come, First-Served)",
    timeUnit = "ms",
    processes: rawProcesses = [],
    metrics,
    table: providedTable,
  } = data;

  // Normalize processes so start, end, and duration are always valid numbers
  const normalizedProcesses = useMemo<GanttProcessItem[]>(() => {
    let currentTime = 0;
    return rawProcesses.map((p, idx) => {
      const raw = p as unknown as Record<string, unknown>;
      const id = String(p.id || raw.name || raw.process || `P${idx + 1}`);
      const rawBurst = p.duration ?? raw.burst ?? raw.burstTime ?? raw.burst_time;
      const burst =
        rawBurst !== undefined
          ? parseNumericBurst(rawBurst)
          : typeof p.end === "number" && typeof p.start === "number"
            ? p.end - p.start
            : 1;

      const start = typeof p.start === "number" && !Number.isNaN(p.start) ? p.start : currentTime;
      const end = typeof p.end === "number" && !Number.isNaN(p.end) ? p.end : start + burst;
      currentTime = end;

      return {
        id,
        label: p.label || id,
        start,
        end,
        duration: burst,
      };
    });
  }, [rawProcesses]);

  const maxTime =
    normalizedProcesses.length > 0 ? Math.max(...normalizedProcesses.map((p) => p.end)) : 0;

  const processRows: GanttProcessRow[] = useMemo(() => {
    if (providedTable && providedTable.length > 0) {
      return providedTable;
    }
    return normalizedProcesses.map((p) => {
      const burst = p.duration || p.end - p.start;
      const completion = p.end;
      const arrival = 0;
      const tat = completion - arrival;
      const wt = tat - burst;
      return {
        id: p.id,
        arrivalTime: arrival,
        burstTime: burst,
        completionTime: completion,
        turnaroundTime: tat,
        waitingTime: wt,
      };
    });
  }, [providedTable, normalizedProcesses]);

  const calculatedAvgWt =
    metrics?.averageWaitingTime ??
    (processRows.length > 0
      ? Math.round(
          (processRows.reduce((acc, r) => acc + r.waitingTime, 0) / processRows.length) * 100
        ) / 100
      : 0);

  const calculatedAvgTat =
    metrics?.averageTurnaroundTime ??
    (processRows.length > 0
      ? Math.round(
          (processRows.reduce((acc, r) => acc + r.turnaroundTime, 0) / processRows.length) * 100
        ) / 100
      : 0);

  return (
    <div className="w-full my-3.5 overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-white to-sky-50/40 shadow-[0_8px_28px_rgba(15,23,42,0.06)]">
      {/* Subtle toolbar */}
      <div className="flex items-center justify-between min-h-[2.5rem] px-3.5 py-1.5 border-b border-neutral-200 bg-gradient-to-r from-sky-50 via-white to-violet-50">
        <span className="text-[11px] font-medium text-neutral-700 normal-case tracking-tight">
          {title ? title.toLowerCase() : "cpu scheduling"}
        </span>
        <span className="text-[10.5px] font-medium text-neutral-400">{algorithm}</span>
      </div>

      <div className="p-3 sm:p-3.5 space-y-3">
        {/* Timeline Bar Surface */}
        <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-2xs">
          <div className="mb-2 flex items-center justify-between text-[11px] font-medium text-neutral-400">
            <span>timeline</span>
            <span>
              total: {maxTime} {timeUnit}
            </span>
          </div>

          {/* Gantt Bar Segments */}
          <div className="relative flex h-11 w-full overflow-hidden rounded-lg bg-neutral-100/70 p-0.5">
            {normalizedProcesses.map((proc: GanttProcessItem) => {
              const span = proc.end - proc.start;
              const widthPct = maxTime > 0 ? (span / maxTime) * 100 : 0;
              const colors = getProcessColor(proc.id);
              const isHovered = hoveredProcessId === proc.id;

              return (
                <div
                  key={`${proc.id}-${proc.start}`}
                  style={{ width: `${widthPct}%` }}
                  onMouseEnter={() => setHoveredProcessId(proc.id)}
                  onMouseLeave={() => setHoveredProcessId(null)}
                  className={`group relative flex h-full flex-col items-center justify-center border-r border-white/60 transition-colors cursor-pointer ${
                    colors.bg
                  } ${isHovered ? "ring-1 ring-neutral-400 ring-inset" : ""}`}
                >
                  <span className={`text-[11px] font-semibold ${colors.text}`}>
                    {proc.label || proc.id}
                  </span>
                  <span className="text-[9.5px] font-mono text-neutral-500">
                    {span} {timeUnit}
                  </span>

                  {/* Minimal tooltip */}
                  <div className="pointer-events-none absolute -top-7 z-20 hidden rounded bg-neutral-800/90 px-1.5 py-0.5 text-[9.5px] text-white shadow-xs group-hover:block whitespace-nowrap">
                    {proc.id}: {proc.start} → {proc.end} {timeUnit}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Time markers beneath the Gantt bar */}
          <div className="relative mt-1 flex w-full text-[10px] font-mono text-neutral-400 select-none">
            <span className="absolute left-0">0</span>
            {normalizedProcesses.map((proc) => {
              const leftPct = maxTime > 0 ? (proc.end / maxTime) * 100 : 0;
              return (
                <span
                  key={`marker-${proc.id}-${proc.end}`}
                  style={{
                    left: `${leftPct}%`,
                    transform: leftPct >= 98 ? "translateX(-100%)" : "translateX(-50%)",
                  }}
                  className="absolute font-medium text-neutral-600"
                >
                  {proc.end}
                </span>
              );
            })}
          </div>
        </div>

        {/* Lightweight KPI Cards */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-2xs">
            <span className="text-[10.5px] font-medium text-neutral-400 block">
              average waiting time (awt)
            </span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold font-mono tracking-tight text-neutral-900">
                {calculatedAvgWt}
              </span>
              <span className="text-[11px] text-neutral-400 font-mono">{timeUnit}</span>
            </div>
            <span className="text-[9.5px] text-neutral-400 block mt-0.5">
              ∑ wait ÷ {processRows.length} processes
            </span>
          </div>

          <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-2xs">
            <span className="text-[10.5px] font-medium text-neutral-400 block">
              average turnaround time (tat)
            </span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold font-mono tracking-tight text-neutral-900">
                {calculatedAvgTat}
              </span>
              <span className="text-[11px] text-neutral-400 font-mono">{timeUnit}</span>
            </div>
            <span className="text-[9.5px] text-neutral-400 block mt-0.5">
              ∑ completion ÷ {processRows.length} processes
            </span>
          </div>
        </div>

        {/* Breakdown Table Surface */}
        <div className="rounded-xl border border-slate-100 bg-white p-2.5 shadow-2xs overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-100 text-[10.5px] font-medium text-neutral-400">
                <th className="py-1.5 px-2 font-normal">process</th>
                <th className="py-1.5 px-2 font-normal">arrival</th>
                <th className="py-1.5 px-2 font-normal">burst</th>
                <th className="py-1.5 px-2 font-normal">completion</th>
                <th className="py-1.5 px-2 font-normal">tat</th>
                <th className="py-1.5 px-2 font-normal">wt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-50 font-mono text-[11px]">
              {processRows.map((row) => {
                const colors = getProcessColor(row.id);
                const isHovered = hoveredProcessId === row.id;

                return (
                  <tr
                    key={row.id}
                    onMouseEnter={() => setHoveredProcessId(row.id)}
                    onMouseLeave={() => setHoveredProcessId(null)}
                    className={`transition-colors ${isHovered ? "bg-neutral-50" : ""}`}
                  >
                    <td className="py-1.5 px-2">
                      <span
                        className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${colors.badge}`}
                      >
                        {row.id}
                      </span>
                    </td>
                    <td className="py-1.5 px-2 text-neutral-500">{row.arrivalTime ?? 0}</td>
                    <td className="py-1.5 px-2 font-semibold text-neutral-800">{row.burstTime}</td>
                    <td className="py-1.5 px-2 text-neutral-600">{row.completionTime}</td>
                    <td className="py-1.5 px-2 text-neutral-800">{row.turnaroundTime}</td>
                    <td className="py-1.5 px-2 text-neutral-800">{row.waitingTime}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="text-center text-[10px] text-neutral-400">
          tat = completion − arrival &bull; wt = tat − burst
        </div>
      </div>
    </div>
  );
};
