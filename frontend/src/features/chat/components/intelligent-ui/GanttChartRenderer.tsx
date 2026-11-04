import React, { useState } from "react";
import type { GanttChartPayload, GanttProcessItem, GanttProcessRow } from "@charan-interiors/contracts";
import { Clock, Cpu, BarChart2, Info } from "lucide-react";

interface GanttChartRendererProps {
  data: GanttChartPayload;
}

const PROCESS_COLORS: Record<string, { bg: string; border: string; text: string; badge: string }> = {
  P1: { bg: "bg-blue-500/15", border: "border-blue-500/40", text: "text-blue-900", badge: "bg-blue-600 text-white" },
  P2: { bg: "bg-emerald-500/15", border: "border-emerald-500/40", text: "text-emerald-900", badge: "bg-emerald-600 text-white" },
  P3: { bg: "bg-amber-500/15", border: "border-amber-500/40", text: "text-amber-900", badge: "bg-amber-600 text-white" },
  P4: { bg: "bg-purple-500/15", border: "border-purple-500/40", text: "text-purple-900", badge: "bg-purple-600 text-white" },
  P5: { bg: "bg-rose-500/15", border: "border-rose-500/40", text: "text-rose-900", badge: "bg-rose-600 text-white" },
};

function getProcessColor(id: string) {
  const norm = id.toUpperCase().trim();
  return (
    PROCESS_COLORS[norm] || {
      bg: "bg-neutral-100",
      border: "border-neutral-300",
      text: "text-neutral-900",
      badge: "bg-neutral-800 text-white",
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

  // Derive total execution time from process spans if not provided
  const maxTime =
    processes.length > 0
      ? Math.max(...processes.map((p) => p.end))
      : 0;

  // Build automatic fallback table if none provided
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

  // Calculate metrics if missing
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
    <div className="my-5 overflow-hidden rounded-2xl border border-neutral-200/90 bg-white shadow-xs">
      {/* Header */}
      <div className="border-b border-neutral-100 bg-neutral-50/80 px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu size={16} className="text-neutral-700" />
            <h3 className="text-[14px] font-semibold text-neutral-900">{title}</h3>
          </div>
          <span className="inline-flex items-center rounded-full bg-neutral-200/80 px-2.5 py-0.5 text-[11px] font-medium text-neutral-800">
            {algorithm}
          </span>
        </div>
      </div>

      <div className="p-5">
        {/* Proportional Gantt Timeline Bar */}
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between text-[11.5px] font-medium text-neutral-500">
            <span>Execution Timeline</span>
            <span>Total: {maxTime} {timeUnit}</span>
          </div>

          {/* Gantt Bar Segments */}
          <div className="relative flex h-14 w-full overflow-hidden rounded-xl border border-neutral-300 bg-neutral-100/60 p-1">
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
                  className={`group relative flex h-full flex-col items-center justify-center border-r border-white/50 transition-all duration-150 cursor-pointer ${
                    colors.bg
                  } ${isHovered ? "ring-2 ring-neutral-900 ring-inset brightness-95" : ""}`}
                >
                  <span className={`text-xs font-bold ${colors.text}`}>
                    {proc.label || proc.id}
                  </span>
                  <span className="text-[10px] font-mono text-neutral-600">
                    {span} {timeUnit}
                  </span>

                  {/* Tooltip */}
                  <div className="pointer-events-none absolute -top-9 z-20 hidden rounded-md bg-neutral-900 px-2 py-1 text-[10px] font-medium text-white shadow-md group-hover:block whitespace-nowrap">
                    {proc.id}: {proc.start} → {proc.end} {timeUnit} ({span} {timeUnit} burst)
                  </div>
                </div>
              );
            })}
          </div>

          {/* Time markers beneath the Gantt bar */}
          <div className="relative mt-1.5 flex w-full text-[11px] font-mono text-neutral-500 select-none">
            {/* Start 0 marker */}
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
                  className="absolute font-semibold text-neutral-800"
                >
                  {proc.end}
                </span>
              );
            })}
          </div>
        </div>

        {/* High-Level Analytical KPI Cards */}
        <div className="mb-6 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
          <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3.5">
            <div className="flex items-center gap-1.5 text-blue-800 text-[11.5px] font-medium">
              <Clock size={13} />
              <span>Average Waiting Time (AWT)</span>
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-blue-950 font-mono">
                {calculatedAvgWt}
              </span>
              <span className="text-xs text-blue-700">{timeUnit}</span>
            </div>
            <p className="mt-1 text-[11px] text-blue-700/80">
              Sum of wait times ÷ {processRows.length} processes
            </p>
          </div>

          <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
            <div className="flex items-center gap-1.5 text-emerald-800 text-[11.5px] font-medium">
              <BarChart2 size={13} />
              <span>Average Turnaround Time (TAT)</span>
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-emerald-950 font-mono">
                {calculatedAvgTat}
              </span>
              <span className="text-xs text-emerald-700">{timeUnit}</span>
            </div>
            <p className="mt-1 text-[11px] text-emerald-700/80">
              Sum of completion times ÷ {processRows.length} processes
            </p>
          </div>
        </div>

        {/* Process Scheduling Breakdown Table */}
        <div className="overflow-hidden rounded-xl border border-neutral-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-[11px] font-semibold text-neutral-600">
                <th className="py-2.5 px-3">Process</th>
                <th className="py-2.5 px-3">Arrival</th>
                <th className="py-2.5 px-3">Burst Time</th>
                <th className="py-2.5 px-3">Completion</th>
                <th className="py-2.5 px-3">Turnaround (TAT)</th>
                <th className="py-2.5 px-3">Waiting (WT)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 font-mono text-[12px]">
              {processRows.map((row) => {
                const colors = getProcessColor(row.id);
                const isHovered = hoveredProcessId === row.id;

                return (
                  <tr
                    key={row.id}
                    onMouseEnter={() => setHoveredProcessId(row.id)}
                    onMouseLeave={() => setHoveredProcessId(null)}
                    className={`transition-colors ${
                      isHovered ? "bg-neutral-100/80 font-medium" : "hover:bg-neutral-50/60"
                    }`}
                  >
                    <td className="py-2.5 px-3">
                      <span className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${colors.badge}`}>
                        {row.id}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-neutral-600">{row.arrivalTime ?? 0} {timeUnit}</td>
                    <td className="py-2.5 px-3 font-semibold text-neutral-900">{row.burstTime} {timeUnit}</td>
                    <td className="py-2.5 px-3 text-neutral-700">{row.completionTime} {timeUnit}</td>
                    <td className="py-2.5 px-3 text-emerald-700 font-semibold">{row.turnaroundTime} {timeUnit}</td>
                    <td className="py-2.5 px-3 text-blue-700 font-semibold">{row.waitingTime} {timeUnit}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Formula Explanatory Footer */}
        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-neutral-500">
          <Info size={12} className="text-neutral-400 shrink-0" />
          <span>Turnaround Time = Completion − Arrival | Waiting Time = Turnaround − Burst</span>
        </div>
      </div>
    </div>
  );
};
