import type { ScheduledTaskInput } from "@charan-interiors/contracts";
import {
  parseCronExpression,
  type DaemonSchedulePersister,
  type ScheduleRecord,
} from "../domains/chat/application/subagentScheduleTools.js";
import { ScheduledTaskRepository } from "../domains/scheduled/repositories/scheduledTaskRepository.js";

function deriveRecurrenceFromCron(
  cronExpression: string
): Pick<ScheduledTaskInput, "frequency" | "time" | "timezone" | "dayOfWeek" | "dayOfMonth"> {
  const parsed = parseCronExpression(cronExpression);
  if (!parsed) {
    return { frequency: "daily", time: "09:00", timezone: "UTC" };
  }

  const hour = parsed.hours.size === 24 ? 9 : Math.min(...parsed.hours);
  const minute = parsed.minutes.size === 60 ? 0 : Math.min(...parsed.minutes);
  const time = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

  if (parsed.daysOfMonth.size === 1 && parsed.daysOfWeek.size === 7) {
    return {
      frequency: "monthly",
      time,
      timezone: "UTC",
      dayOfMonth: [...parsed.daysOfMonth][0]!,
    };
  }

  if (
    parsed.daysOfMonth.size === 31 &&
    parsed.daysOfWeek.size === 5 &&
    [1, 2, 3, 4, 5].every((d) => parsed.daysOfWeek.has(d)) &&
    !parsed.daysOfWeek.has(0) &&
    !parsed.daysOfWeek.has(6)
  ) {
    return { frequency: "weekdays", time, timezone: "UTC" };
  }

  if (parsed.daysOfMonth.size === 31 && parsed.daysOfWeek.size === 1) {
    return {
      frequency: "weekly",
      time,
      timezone: "UTC",
      dayOfWeek: [...parsed.daysOfWeek][0]!,
    };
  }

  return { frequency: "daily", time, timezone: "UTC" };
}

/**
 * Converts an in-conversation daemon cron `ScheduleRecord` into a persistent `ScheduledTaskInput`.
 */
export function cronScheduleToTaskInput(
  schedule: ScheduleRecord,
  modelId?: string
): ScheduledTaskInput {
  const recurrence = deriveRecurrenceFromCron(schedule.cronExpression ?? "0 9 * * *");
  const singleLineTitle = schedule.prompt.replace(/\s+/g, " ").trim().slice(0, 80);
  return {
    title: singleLineTitle || "Daemon schedule",
    prompt: schedule.prompt,
    icon: "⏱️",
    ...recurrence,
    isActive: true,
    model: modelId?.trim() || "gpt-5.2",
    effort: "Medium",
    notifications: "Important updates",
    startInNewChat: true,
  };
}

/**
 * Composition-layer adapter that bridges `schedule({ CronExpression, IsDaemon: true })`
 * to `ScheduledTaskRepository` so recurring daemon jobs survive past chat request disposal.
 */
export function createDaemonSchedulePersister(
  getRepo: () => Pick<ScheduledTaskRepository, "create"> = () => new ScheduledTaskRepository()
): DaemonSchedulePersister {
  return async (schedule, context) => {
    if (!schedule.isDaemon || schedule.kind !== "cron" || !context.userId) {
      return null;
    }
    const input = cronScheduleToTaskInput(schedule, context.modelId);
    const created = await getRepo().create(context.userId, input);
    return { taskId: created.id };
  };
}
