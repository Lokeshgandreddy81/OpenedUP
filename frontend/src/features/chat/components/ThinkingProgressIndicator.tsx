import { useMemo, useState } from "react";
import { Check, Clock3, ListChecks } from "lucide-react";
import { TosaraThinkingAnimation } from "./TosaraThinkingAnimation";
import {
  getSimpleThinkingLabel,
  SIMPLE_THINKING_LABEL_INTERVAL_SECONDS,
  type LiveChatProgress,
} from "./thinkingProgress";

interface ThinkingProgressIndicatorProps {
  progress: LiveChatProgress;
  elapsedSeconds: number;
  label: string;
}

export function ThinkingProgressIndicator({
  progress,
  elapsedSeconds,
  label,
}: ThinkingProgressIndicatorProps) {
  const [labelSeed] = useState(() => Math.floor(Math.random() * 0x1_0000_0000));
  const labelCycleIndex = Math.floor(
    Math.max(0, elapsedSeconds - 1) / SIMPLE_THINKING_LABEL_INTERVAL_SECONDS
  );
  const rotatingLabel = useMemo(
    () =>
      getSimpleThinkingLabel(
        labelCycleIndex * SIMPLE_THINKING_LABEL_INTERVAL_SECONDS + 1,
        labelSeed
      ),
    [labelCycleIndex, labelSeed]
  );
  const statusLabel =
    progress.mode === "status" && progress.summary === "Preparing your response"
      ? rotatingLabel
      : progress.mode === "status"
        ? progress.summary
        : "Progress updates as each part is written";
  const elapsed = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, "0")}:${String(
    elapsedSeconds % 60
  ).padStart(2, "0")}`;

  if (progress.mode === "status") {
    return (
      <div className="chat-thinking-status chat-thinking-active inline-flex min-w-0 items-center gap-2.5 py-1 text-neutral-600">
        <TosaraThinkingAnimation size={24} color="#6750d8" label={label} />
        <span className="min-w-0 text-[13px] font-medium leading-5" aria-live="off">
          {statusLabel}
        </span>
        <span
          role="timer"
          aria-label={`Elapsed time ${Math.floor(elapsedSeconds / 60)} minutes ${elapsedSeconds % 60} seconds`}
          aria-live="off"
          className="shrink-0 text-xs tabular-nums text-neutral-400"
        >
          {elapsed}
        </span>
      </div>
    );
  }

  return (
    <section
      aria-label="Sara’s task list"
      className="chat-thinking-status chat-thinking-active max-h-[min(34dvh,22rem)] w-full overflow-y-auto py-2"
    >
      <header className="mb-2 flex items-center gap-2.5">
        <TosaraThinkingAnimation size={24} color="#6750d8" label={label} />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold leading-5 text-neutral-800">
            Sara is working
          </div>
          <div aria-live="off" className="text-xs leading-5 text-neutral-500">
            {statusLabel}
          </div>
        </div>
        <div
          role="timer"
          aria-label={`Elapsed time ${Math.floor(elapsedSeconds / 60)} minutes ${elapsedSeconds % 60} seconds`}
          aria-live="off"
          className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium tabular-nums text-neutral-600"
        >
          <Clock3 size={14} className="text-[#6750d8]" aria-hidden="true" />
          {elapsed}
        </div>
      </header>
      <ol className="space-y-1 pl-0.5" aria-live="polite" aria-atomic="false">
        {progress.tasks.map((task, index) => (
          <li
            key={task.id}
            aria-current={task.status === "in_progress" ? "step" : undefined}
            className={`flex min-h-8 items-center gap-2.5 px-1 text-[13px] leading-5 ${
              task.status === "in_progress"
                ? "font-medium text-neutral-900"
                : task.status === "completed"
                  ? "text-neutral-500"
                  : "text-neutral-400"
            }`}
          >
            <span
              aria-hidden="true"
              className={`grid size-[18px] shrink-0 place-items-center rounded-full ${
                task.status === "in_progress"
                  ? "bg-[#0047ff] text-white"
                  : task.status === "completed"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-neutral-100 text-neutral-400"
              }`}
            >
              {task.status === "completed" ? (
                <Check className="size-3" strokeWidth={2.5} />
              ) : task.status === "in_progress" ? (
                <ListChecks className="size-3" />
              ) : (
                <span className="text-[10px] font-semibold">{index + 1}</span>
              )}
            </span>
            <span>{task.title}</span>
            {task.status === "in_progress" && <span className="sr-only">In progress</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}
