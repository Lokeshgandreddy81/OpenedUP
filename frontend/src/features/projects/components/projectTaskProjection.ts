import type { ProjectTask } from "./projectTypes";

export interface ProjectTaskProjection {
  projectedFinishDate: string;
  remainingCalendarDays: number;
}

export function toLocalCalendarDate(date: Date): string {
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function dateFromCalendarValue(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/**
 * Projects a serial calendar-day finish from the project start date.
 * Completed work is excluded; delayed tasks add their explicit delay days.
 */
export function projectTaskFinishDate(
  startDate: string | undefined,
  tasks: readonly ProjectTask[]
): ProjectTaskProjection | null {
  if (!startDate) return null;
  const start = dateFromCalendarValue(startDate);
  if (!start) return null;

  const remainingCalendarDays = tasks.reduce((total, task) => {
    if (task.status === "complete") return total;
    return total + task.estimatedDays + (task.status === "delayed" ? (task.delayDays ?? 0) : 0);
  }, 0);
  const finish = new Date(start.getTime() + remainingCalendarDays * 86_400_000);
  if (finish.getUTCFullYear() > 9999) return null;

  const projectedFinishDate = [
    String(finish.getUTCFullYear()).padStart(4, "0"),
    String(finish.getUTCMonth() + 1).padStart(2, "0"),
    String(finish.getUTCDate()).padStart(2, "0"),
  ].join("-");

  return { projectedFinishDate, remainingCalendarDays };
}
