import React, { useState, useMemo } from "react";
import {
  deriveGanttSchedule,
  type GanttChartPayload,
  type GanttProcessItem,
  type GanttSchedule,
} from "@charan-interiors/contracts";

interface GanttChartRendererProps {
  data: GanttChartPayload;
  schedule?: GanttSchedule;
}

type NormalizedGanttProcess = GanttProcessItem & { arrivalTime: number };
type GanttTimelineBlock =
  | { kind: "process"; process: NormalizedGanttProcess }
  | { kind: "idle"; start: number; end: number };

interface ProcessColorInfo {
  bg: string;
  text: string;
  style?: React.CSSProperties;
}

const PROCESS_COLORS: Record<string, ProcessColorInfo> = {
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

function getProcessColor(id: string, customColor?: string): ProcessColorInfo {
  if (customColor) {
    return {
      bg: "",
      style: { backgroundColor: customColor },
      text: "text-white",
    };
  }
  const norm = id.toUpperCase().trim();
  return (
    PROCESS_COLORS[norm] || {
      bg: "bg-[#0369A1] hover:bg-[#075985]",
      style: undefined,
      text: "text-white",
    }
  );
}

export const GanttChartRenderer: React.FC<GanttChartRendererProps> = ({
  data,
  schedule: resolvedSchedule,
}) => {
  const [hoveredProcessId, setHoveredProcessId] = useState<string | null>(null);

  const { title, algorithm, timeUnit = "ms", processes } = data;
  const schedule = useMemo(
    () => resolvedSchedule ?? deriveGanttSchedule(data),
    [data, resolvedSchedule]
  );
  const normalizedProcesses = useMemo<NormalizedGanttProcess[]>(
    () => processes.map((process) => ({ ...process, arrivalTime: process.arrivalTime ?? 0 })),
    [processes]
  );

  const maxTime =
    normalizedProcesses.length > 0 ? Math.max(...normalizedProcesses.map((p) => p.end)) : 0;
  const processRows = schedule.rows;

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

  return (
    <section className="@container my-5 w-full rounded-2xl border border-neutral-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-5 text-neutral-800">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-serif text-[16px] font-normal tracking-tight text-neutral-900">
          {title || "CPU scheduling"}
        </h3>
        <span className="text-xs font-medium text-neutral-500">
          {algorithm || "CPU scheduling algorithm"}
        </span>
      </header>

      <div aria-label="Gantt chart timeline" className="w-full overflow-x-auto pb-1">
        <div
          className="w-full min-w-[340px]"
          style={{ minWidth: `${Math.max(340, normalizedProcesses.length * 52)}px` }}
        >
          <div className="mb-2 flex items-baseline justify-between text-xs font-medium text-neutral-500">
            <span>Execution timeline</span>
            <span className="font-mono tabular-nums">
              0–{maxTime} {timeUnit}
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
                    aria-label={`CPU idle: ${start} to ${end} ${timeUnit}`}
                    title={`CPU idle: ${start} → ${end} ${timeUnit}`}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    className="absolute inset-y-0 flex min-w-0 flex-col items-center justify-center overflow-hidden bg-neutral-200 px-1 text-center text-neutral-600 rounded-md"
                  >
                    <span className="w-full truncate text-xs font-semibold leading-5">Idle</span>
                    <span className="w-full truncate font-mono text-[10px] font-medium leading-4 tabular-nums">
                      {span} {timeUnit}
                    </span>
                  </div>
                );
              }

              const proc = block.process;
              const colors = getProcessColor(proc.id, proc.color);
              const isHovered = hoveredProcessId === proc.id;
              return (
                <div
                  key={`${proc.id}-${proc.start}-${proc.end}`}
                  role="listitem"
                  tabIndex={0}
                  aria-label={`${proc.label}: ${proc.start} to ${proc.end} ${timeUnit}`}
                  title={`${proc.id}: ${proc.start} → ${proc.end} ${timeUnit}`}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%`, ...colors.style }}
                  onMouseEnter={() => setHoveredProcessId(proc.id)}
                  onMouseLeave={() => setHoveredProcessId(null)}
                  onFocus={() => setHoveredProcessId(proc.id)}
                  onBlur={() => setHoveredProcessId(null)}
                  className={`group absolute inset-y-0 flex min-w-0 flex-col items-center justify-center overflow-hidden px-1 text-center rounded-md transition-[filter] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${colors.bg} ${isHovered ? "brightness-90" : ""}`}
                >
                  <span className={`w-full truncate text-xs font-bold leading-5 ${colors.text}`}>
                    {proc.label || proc.id}
                  </span>
                  <span className="w-full truncate font-mono text-[10px] font-medium leading-4 text-white/90 tabular-nums">
                    {span} {timeUnit}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="relative mt-2 h-5 select-none font-mono text-[11px] text-neutral-500 tabular-nums">
            <span className="absolute left-0">0</span>
            {[...new Set(normalizedProcesses.flatMap((proc) => [proc.start, proc.end]))]
              .filter((time) => time > 0)
              .sort((a, b) => a - b)
              .filter((time, idx, allTimes) => {
                if (idx === allTimes.length - 1) return true;
                const nextTime = allTimes[idx + 1];
                const currentPct = maxTime > 0 ? (time / maxTime) * 100 : 0;
                const nextPct = maxTime > 0 ? (nextTime / maxTime) * 100 : 0;
                return nextPct - currentPct >= 4.0;
              })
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
        </div>
        {schedule.warnings.length > 0 && (
          <p className="mt-2 text-xs font-medium text-neutral-700">
            Schedule details conflict. Burst, completion, turnaround, waiting, and average values
            shown here are derived from the plotted intervals and arrival times.
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:gap-6">
        <div className="min-w-0 rounded-2xl bg-neutral-50/80 border border-neutral-200/80 p-3.5 sm:p-4 shadow-2xs">
          <div className="text-xs font-medium text-neutral-500">
            <span className="@max-sm:hidden">Average waiting time</span>
            <span className="hidden @max-sm:inline">Avg. waiting</span>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-semibold tracking-tight text-neutral-900 tabular-nums">
              {schedule.averageWaitingTime}
            </span>
            <span className="text-xs text-neutral-500 font-medium">{timeUnit}</span>
          </div>
        </div>
        <div className="min-w-0 rounded-2xl bg-neutral-50/80 border border-neutral-200/80 p-3.5 sm:p-4 shadow-2xs">
          <div className="text-xs font-medium text-neutral-500">
            <span className="@max-sm:hidden">Average turnaround time</span>
            <span className="hidden @max-sm:inline">Avg. turnaround</span>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-semibold tracking-tight text-neutral-900 tabular-nums">
              {schedule.averageTurnaroundTime}
            </span>
            <span className="text-xs text-neutral-500 font-medium">{timeUnit}</span>
          </div>
        </div>
      </div>

      <div className="@max-sm:block @sm:hidden">
        <div className="space-y-5">
          {processRows.map((row) => {
            const colors = getProcessColor(row.id);
            return (
              <section key={row.id} aria-label={`${row.id} scheduling results`}>
                <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-neutral-900">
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
                      <dt className="text-[10px] font-medium text-neutral-500">{label}</dt>
                      <dd className="mt-0.5 font-mono text-sm font-medium text-neutral-800 tabular-nums">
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

      <div className="hidden w-full min-w-0 overflow-x-auto @sm:block">
        <table className="w-full min-w-[34rem] table-fixed border-collapse text-sm">
          <thead>
            <tr className="text-xs font-medium text-neutral-500">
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
              const matchedProc = normalizedProcesses.find((p) => p.id === row.id);
              const colors = getProcessColor(row.id, matchedProc?.color);
              const isHovered = hoveredProcessId === row.id;
              return (
                <tr
                  key={row.id}
                  tabIndex={0}
                  onMouseEnter={() => setHoveredProcessId(row.id)}
                  onMouseLeave={() => setHoveredProcessId(null)}
                  onFocus={() => setHoveredProcessId(row.id)}
                  onBlur={() => setHoveredProcessId(null)}
                  className={`h-10 transition-colors focus-visible:outline-none focus-visible:bg-neutral-50 ${isHovered ? "text-neutral-950 bg-neutral-50/60" : "text-neutral-700"}`}
                >
                  <td className="text-left font-sans font-semibold">
                    <span
                      className={`mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle ${colors.bg}`}
                      style={colors.style}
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

      <p className="text-xs text-neutral-500">
        Turnaround = completion − arrival <span aria-hidden="true">·</span> Waiting = turnaround −
        burst
      </p>
    </section>
  );
};
