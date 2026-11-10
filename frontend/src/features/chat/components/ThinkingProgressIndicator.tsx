import React, { useMemo, useState } from "react";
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
    Math.max(0, elapsedSeconds) / SIMPLE_THINKING_LABEL_INTERVAL_SECONDS
  );
  const rotatingLabel = useMemo(
    () =>
      getSimpleThinkingLabel(
        labelCycleIndex * SIMPLE_THINKING_LABEL_INTERVAL_SECONDS,
        labelSeed
      ),
    [labelCycleIndex, labelSeed]
  );
  const statusLabel =
    progress.mode === "status" && progress.summary === "Preparing your response"
      ? rotatingLabel
      : progress.mode === "status"
        ? progress.summary
        : "Working through the planned steps";
  const displaySeconds = Math.floor(elapsedSeconds);
  const elapsed = `${String(Math.floor(displaySeconds / 60)).padStart(2, "0")}:${String(
    displaySeconds % 60
  ).padStart(2, "0")}`;

  if (progress.mode === "status") {
    return (
      <div className="chat-thinking-status chat-thinking-active inline-flex min-w-0 items-center gap-2.5 py-1 text-neutral-600">
        <TosaraThinkingAnimation size={24} color="#171717" label={label} />
        <span className="min-w-0 text-[13px] font-medium leading-5 tracking-tight text-neutral-800" aria-live="off">
          {statusLabel}
        </span>
        <span
          role="timer"
          aria-label={`Elapsed time ${Math.floor(displaySeconds / 60)} minutes ${displaySeconds % 60} seconds`}
          aria-live="off"
          className="shrink-0 font-mono text-xs tabular-nums text-neutral-400"
        >
          {elapsed}
        </span>
      </div>
    );
  }

  const completedCount = progress.tasks.filter((t) => t.status === "completed").length;
  const totalCount = progress.tasks.length;

  return (
    <section
      aria-label="Sara’s task list"
      className="chat-thinking-status chat-thinking-active w-full max-h-[min(28dvh,18rem)] overflow-y-auto no-scrollbar py-2 text-neutral-900 border-0 bg-transparent select-text font-sans"
    >
      <header className="flex items-center justify-between gap-3 mb-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <TosaraThinkingAnimation size={18} color="#171717" label={label} />
          <div aria-live="off" className="truncate text-[13px] font-medium leading-5 tracking-tight text-neutral-800">
            {statusLabel}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-medium text-neutral-700 tabular-nums border border-neutral-200/80">
            {completedCount}/{totalCount}
          </span>
          <div
            role="timer"
            aria-label={`Elapsed time ${Math.floor(displaySeconds / 60)} minutes ${displaySeconds % 60} seconds`}
            aria-live="off"
            className="font-mono text-xs tabular-nums text-neutral-400"
          >
            {elapsed}
          </div>
        </div>
      </header>

      <ol className="space-y-0.5" aria-live="polite" aria-atomic="false">
        {progress.tasks.map((task, index) => {
          const isCurrent = task.status === "in_progress";
          const isDone = task.status === "completed";

          return (
            <li
              key={task.id}
              aria-current={isCurrent ? "step" : undefined}
              className={`flex min-h-7 items-center gap-2.5 px-2 py-1 rounded-xl transition-colors duration-150 ${
                isCurrent
                  ? "bg-neutral-50 text-neutral-950 font-medium"
                  : isDone
                    ? "text-neutral-500 font-normal"
                    : "text-neutral-400 font-normal"
              }`}
            >
              {/* Premium Status Icon */}
              <div className="flex h-5 w-5 shrink-0 items-center justify-center">
                {isDone ? (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 transition-transform">
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      className="h-2.5 w-2.5 stroke-current stroke-[2.2] stroke-linecap-round stroke-linejoin-round"
                      aria-hidden="true"
                    >
                      <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
                    </svg>
                  </span>
                ) : isCurrent ? (
                  <TosaraThinkingAnimation size={15} color="#6750d8" label="In progress" />
                ) : (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full border border-neutral-300/80 text-[9.5px] font-medium text-neutral-400 tabular-nums">
                    {index + 1}
                  </span>
                )}
              </div>

              <span
                className={`min-w-0 flex-1 text-[13px] leading-5 tracking-tight ${
                  isDone ? "line-through decoration-neutral-300/80 decoration-[1px]" : ""
                }`}
              >
                {task.title}
              </span>
              {isCurrent && <span className="sr-only">In progress</span>}
              {isDone && <span className="sr-only">Completed</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
