import type { GanttChartPayload, GanttProcessRow } from "../types/intelligentUi.js";

export interface GanttSchedule {
  rows: GanttProcessRow[];
  averageWaitingTime: number;
  averageTurnaroundTime: number;
  warnings: string[];
}

const roundTwo = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export function deriveGanttSchedule(payload: GanttChartPayload): GanttSchedule {
  const warnings: string[] = [];
  const ordered = [...payload.processes].sort((a, b) => a.start - b.start || a.end - b.end);
  let latestEnd = 0;

  ordered.forEach((segment) => {
    if (segment.end < segment.start) {
      warnings.push(`${segment.id} has an end time earlier than its start time.`);
    }
    if (Math.abs(segment.duration - (segment.end - segment.start)) > 0.02) {
      warnings.push(`${segment.id} has a duration that differs from its plotted interval.`);
    }
    if (segment.start < latestEnd) {
      warnings.push(`${segment.id} overlaps another process on a single CPU.`);
    }
    latestEnd = Math.max(latestEnd, segment.end);
  });

  const tableRows = Array.isArray(payload.table) ? payload.table : [];
  const arrivalsById = new Map<string, number>();
  tableRows.forEach((row) => {
    if (Number.isFinite(row.arrivalTime) && !arrivalsById.has(row.id)) {
      arrivalsById.set(row.id, Math.max(0, row.arrivalTime ?? 0));
    }
  });

  const byProcess = new Map<string, typeof payload.processes>();
  payload.processes.forEach((segment) => {
    const segments = byProcess.get(segment.id) ?? [];
    segments.push(segment);
    byProcess.set(segment.id, segments);
  });

  const rows = [...byProcess.entries()].map(([id, segments]) => {
    const arrivalTime =
      arrivalsById.get(id) ??
      Math.min(...segments.map((segment) => Math.max(0, segment.arrivalTime ?? 0)));
    const burstTime = roundTwo(
      segments.reduce((sum, segment) => sum + Math.max(0, segment.end - segment.start), 0)
    );
    const completionTime = Math.max(...segments.map((segment) => segment.end));
    const turnaroundTime = roundTwo(completionTime - arrivalTime);
    const waitingTime = roundTwo(turnaroundTime - burstTime);
    if (segments.some((segment) => segment.start < arrivalTime)) {
      warnings.push(`${id} starts before its arrival time.`);
    }
    if (waitingTime < -0.02) warnings.push(`${id} has a negative derived waiting time.`);
    return { id, arrivalTime, burstTime, completionTime, turnaroundTime, waitingTime };
  });

  if (tableRows.length > 0 && tableRows.length !== rows.length) {
    warnings.push("The supplied process table does not match the plotted process intervals.");
  }
  tableRows.forEach((supplied) => {
    const calculated = rows.find((row) => row.id === supplied.id);
    if (!calculated) {
      warnings.push(`The table includes ${supplied.id}, which has no plotted interval.`);
      return;
    }
    const metrics: Array<[number, number]> = [
      [supplied.burstTime, calculated.burstTime],
      [supplied.completionTime, calculated.completionTime],
      [supplied.turnaroundTime, calculated.turnaroundTime],
      [supplied.waitingTime, calculated.waitingTime],
    ];
    if (metrics.some(([actual, expected]) => Math.abs(actual - expected) > 0.02)) {
      warnings.push(`${supplied.id} table values do not match the plotted schedule.`);
    }
  });

  const averageWaitingTime =
    rows.length > 0
      ? roundTwo(rows.reduce((sum, row) => sum + row.waitingTime, 0) / rows.length)
      : 0;
  const averageTurnaroundTime =
    rows.length > 0
      ? roundTwo(rows.reduce((sum, row) => sum + row.turnaroundTime, 0) / rows.length)
      : 0;
  const averageMetrics = [
    [payload.metrics?.averageWaitingTime, averageWaitingTime],
    [payload.metrics?.averageTurnaroundTime, averageTurnaroundTime],
  ] as const;
  if (
    averageMetrics.some(
      ([supplied, calculated]) => supplied !== undefined && Math.abs(supplied - calculated) > 0.02
    )
  ) {
    warnings.push("The supplied average metrics do not match the derived schedule values.");
  }

  return {
    rows,
    averageWaitingTime,
    averageTurnaroundTime,
    warnings: [...new Set(warnings)],
  };
}
