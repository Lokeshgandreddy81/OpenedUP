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

  return (
    <section className="chat-thinking-status chat-thinking-active mb-4 w-full max-w-[min(100%,36rem)] rounded-2xl bg-gradient-to-br from-violet-50/90 via-white to-indigo-50/70 px-4 py-3.5">
      <header className="flex items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white/90 text-[#6750d8] shadow-[0_1px_4px_rgba(43,34,83,0.08)]">
          <TosaraThinkingAnimation size="inline" color="#6750d8" label={label} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold leading-5 text-neutral-800">
            {progress.mode === "tasks" ? "Sara’s task list" : "Sara is working"}
          </div>
          <div aria-live="off" className="text-[11px] leading-4 text-neutral-500">
            {statusLabel}
          </div>
        </div>
        <div
          role="timer"
          aria-label={`Elapsed time ${Math.floor(elapsedSeconds / 60)} minutes ${elapsedSeconds % 60} seconds`}
          aria-live="off"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1.5 text-[11px] font-medium tabular-nums text-neutral-600"
        >
          <Clock3 size={12} className="text-[#6750d8]" aria-hidden="true" />
          {elapsed}
        </div>
      </header>

      {progress.mode === "tasks" && (
        <ol
          className="mt-3 space-y-0.5"
          aria-label="Sara’s task list"
          aria-live="polite"
          aria-atomic="false"
        >
          {progress.tasks.map((task, index) => (
            <li
              key={task.id}
              aria-current={task.status === "in_progress" ? "step" : undefined}
              className={`flex min-h-8 items-center gap-2.5 rounded-lg px-2 text-[12px] leading-5 ${
                task.status === "in_progress"
                  ? "bg-white/80 font-medium text-neutral-800"
                  : task.status === "completed"
                    ? "text-neutral-500"
                    : "text-neutral-400"
              }`}
            >
              <span
                aria-hidden="true"
                className={`grid size-[18px] shrink-0 place-items-center rounded-full ${
                  task.status === "in_progress"
                    ? "bg-[#6750d8] text-white shadow-[0_1px_5px_rgba(103,80,216,0.28)]"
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
      )}
    </section>
  );
}
