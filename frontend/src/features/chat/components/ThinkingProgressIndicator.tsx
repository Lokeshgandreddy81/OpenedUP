import React, { useMemo, useState } from "react";
import { Check, ChevronDown, ListTodo, Loader2 } from "lucide-react";
import { TosaraThinkingAnimation } from "./TosaraThinkingAnimation";
import {
  getSimpleThinkingLabel,
  SIMPLE_THINKING_LABEL_INTERVAL_SECONDS,
  type LiveChatProgress,
} from "./thinkingProgress";

interface ThinkingProgressIndicatorProps {
  progress: LiveChatProgress;
  elapsedSeconds: number;
  label?: string;
}

export function ThinkingProgressIndicator({
  progress,
  elapsedSeconds,
  label = "Working on tasks",
}: ThinkingProgressIndicatorProps) {
  const [isExpanded, setIsExpanded] = useState(true);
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
        : label || "Working through the planned steps";
  const displaySeconds = Math.floor(elapsedSeconds);
  const elapsed = `${String(Math.floor(displaySeconds / 60)).padStart(2, "0")}:${String(
    displaySeconds % 60
  ).padStart(2, "0")}`;

  if (progress.mode === "status") {
    return (
      <div className="chat-thinking-status chat-thinking-active inline-flex min-w-0 items-center gap-2.5 py-1 text-neutral-600">
        <TosaraThinkingAnimation size={18} color="#475569" label={label} />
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
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const activeTask = progress.tasks.find((t) => t.status === "in_progress") ?? progress.tasks[completedCount];

  return (
    <section
      aria-label="Task progress"
      className="w-full rounded-2xl border border-neutral-200/80 bg-white/95 backdrop-blur-md p-3.5 sm:p-4 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06),0_2px_6px_-1px_rgba(0,0,0,0.02)] transition-all duration-200 animate-in fade-in slide-in-from-bottom-2 select-text"
    >
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700">
            <ListTodo size={13} strokeWidth={2} />
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[13px] font-semibold text-neutral-900 shrink-0">
              Tasks
            </span>
            {activeTask && (
              <>
                <span className="text-neutral-300">·</span>
                <span className="truncate text-[12px] text-neutral-500 font-normal">
                  {activeTask.title}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-700 tabular-nums border border-neutral-200/60">
            <span className="font-semibold text-neutral-900">{completedCount}</span>
            <span className="text-neutral-400">/</span>
            <span>{totalCount}</span>
          </span>
          <span
            role="timer"
            aria-label={`Elapsed time ${Math.floor(displaySeconds / 60)} minutes ${displaySeconds % 60} seconds`}
            className="font-mono text-[11px] tabular-nums text-neutral-400"
          >
            {elapsed}
          </span>
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="flex h-5 w-5 items-center justify-center rounded-md text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors border-0 cursor-pointer"
            aria-label={isExpanded ? "Collapse tasks" : "Expand tasks"}
            title={isExpanded ? "Collapse tasks" : "Expand tasks"}
          >
            <ChevronDown
              size={13}
              className={`transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
            />
          </button>
        </div>
      </header>

      {/* Micro Progress Bar */}
      <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-neutral-100">
        <div
          className="h-full rounded-full bg-neutral-900 transition-all duration-300 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Task List */}
      {isExpanded && (
        <ol className="mt-2.5 space-y-1 max-h-[min(26dvh,14rem)] overflow-y-auto no-scrollbar" aria-live="polite">
          {progress.tasks.map((task, index) => {
            const isCurrent = task.status === "in_progress";
            const isDone = task.status === "completed";

            return (
              <li
                key={task.id}
                aria-current={isCurrent ? "step" : undefined}
                className={`flex min-h-7 items-center gap-2.5 px-2.5 py-1.5 rounded-xl transition-all duration-150 ${
                  isCurrent
                    ? "bg-neutral-50 text-neutral-950 font-medium border border-neutral-200/70 shadow-2xs"
                    : isDone
                      ? "text-neutral-400 font-normal hover:bg-neutral-50/50"
                      : "text-neutral-500 font-normal hover:bg-neutral-50/50"
                }`}
              >
                {/* Status Indicator Icon */}
                <div className="flex h-4 w-4 shrink-0 items-center justify-center">
                  {isDone ? (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-500/20">
                      <Check size={10} strokeWidth={2.5} />
                    </span>
                  ) : isCurrent ? (
                    <Loader2 size={13} className="animate-spin text-neutral-900" />
                  ) : (
                    <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-neutral-300 text-[9px] font-mono text-neutral-400 tabular-nums">
                      {index + 1}
                    </span>
                  )}
                </div>

                <span
                  className={`min-w-0 flex-1 text-[12.5px] leading-snug tracking-tight ${
                    isDone ? "line-through text-neutral-400 decoration-neutral-300" : ""
                  }`}
                >
                  {task.title}
                </span>

                {isCurrent && (
                  <span className="shrink-0 text-[10.5px] font-medium text-neutral-500 bg-neutral-200/60 px-1.5 py-0.5 rounded-md">
                    In progress
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
