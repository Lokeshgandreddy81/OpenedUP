import React, { useState } from "react";
import type { GanttChartPayload, GanttProcessItem, GanttProcessRow } from "@charan-interiors/contracts";

interface GanttChartRendererProps {
  data: GanttChartPayload;
}

const PROCESS_COLORS: Record<string, { bg: string; text: string; badge: string }> = {
  P1: { bg: "bg-sky-50 hover:bg-sky-100/80", text: "text-sky-900", badge: "bg-sky-100 text-sky-800" },
  P2: { bg: "bg-emerald-50 hover:bg-emerald-100/80", text: "text-emerald-900", badge: "bg-emerald-100 text-emerald-800" },
  P3: { bg: "bg-amber-50 hover:bg-amber-100/80", text: "text-amber-900", badge: "bg-amber-100 text-amber-800" },
  P4: { bg: "bg-purple-50 hover:bg-purple-100/80", text: "text-purple-900", badge: "bg-purple-100 text-purple-800" },
  P5: { bg: "bg-rose-50 hover:bg-rose-100/80", text: "text-rose-900", badge: "bg-rose-100 text-rose-800" },
};

function getProcessColor(id: string) {
  const norm = id.toUpperCase().trim();
  return (
    PROCESS_COLORS[norm] || {
      bg: "bg-neutral-50 hover:bg-neutral-100",
      text: "text-neutral-900",
      badge: "bg-neutral-100 text-neutral-800",
    }
  );
}

export const GanttChartRenderer: React.FC<GanttChartRendererProps> = ({ data }) => {
  const [hoveredProcessId, setHoveredProcessId] = useState<string | null>(null);

  const {
    title = "CPU Scheduling Gantt Chart",
    algorithm = "FCFS (First-Come, First-Served)",
    timeUnit = "ms",
    processes = [],
    metrics,
    table,
  } = data;

  const maxTime =
    processes.length > 0
      ? Math.max(...processes.map((p) => p.end))
      : 0;

  const processRows: GanttProcessRow[] =
    table ||
    processes.map((p) => {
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
    <div className="w-full my-3.5 overflow-hidden rounded-2xl border-0 bg-[#f5f5f5] shadow-xs">
      {/* Subtle toolbar */}
      <div className="flex items-center justify-between min-h-[2.5rem] px-3.5 py-1.5 border-b border-neutral-200/60 bg-[#f5f5f5]">
        <span className="text-[11px] font-medium text-neutral-500 lowercase tracking-wide">
          {title ? title.toLowerCase() : "cpu scheduling"}
        </span>
        <span className="text-[10.5px] font-medium text-neutral-400">
          {algorithm}
        </span>
      </div>

      <div className="p-3 sm:p-3.5 space-y-3">
        {/* Timeline Bar Surface */}
        <div className="rounded-xl bg-white p-3 shadow-2xs">
          <div className="mb-2 flex items-center justify-between text-[11px] font-medium text-neutral-400">
            <span>timeline</span>
            <span>total: {maxTime} {timeUnit}</span>
          </div>

          {/* Gantt Bar Segments */}
          <div className="relative flex h-11 w-full overflow-hidden rounded-lg bg-neutral-100/70 p-0.5">
            {processes.map((proc: GanttProcessItem) => {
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
            {processes.map((proc) => {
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
          <div className="rounded-xl bg-white p-3 shadow-2xs">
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

          <div className="rounded-xl bg-white p-3 shadow-2xs">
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
        <div className="rounded-xl bg-white p-2.5 shadow-2xs overflow-x-auto">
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
                    className={`transition-colors ${
                      isHovered ? "bg-neutral-50" : ""
                    }`}
                  >
                    <td className="py-1.5 px-2">
                      <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${colors.badge}`}>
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
