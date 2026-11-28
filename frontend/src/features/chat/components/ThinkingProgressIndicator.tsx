import React, { useEffect, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { TosaraThinkingAnimation } from "./TosaraThinkingAnimation";
import { AgentSwarmPanel } from "./AgentSwarmPanel";
import { ActivityTimeline } from "./ActivityTimeline";
import type { LiveChatProgress } from "./thinkingProgress";

interface ThinkingProgressIndicatorProps {
  progress: LiveChatProgress;
  elapsedSeconds: number;
  label?: string;
  isArchived?: boolean;
  defaultExpanded?: boolean;
  collapseAfterResponse?: boolean;
}

export function ThinkingProgressIndicator({
  progress,
  elapsedSeconds,
  label = "Working on tasks",
  isArchived = false,
  defaultExpanded = true,
  collapseAfterResponse = false,
}: ThinkingProgressIndicatorProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  useEffect(() => {
    if (collapseAfterResponse) setIsExpanded(false);
  }, [collapseAfterResponse]);
  const statusLabel =
    progress.mode === "status" && progress.summary !== "Preparing your response"
      ? progress.summary
      : "Thinking";
  const displaySeconds = Math.floor(elapsedSeconds);
  const elapsed = `${String(Math.floor(displaySeconds / 60)).padStart(2, "0")}:${String(
    displaySeconds % 60
  ).padStart(2, "0")}`;

  if (progress.mode === "status") {
    return (
      <section className="chat-thinking-status min-w-0" aria-label="Assistant activity">
        <button
          type="button"
          onClick={() => setIsExpanded((open) => !open)}
          aria-expanded={isExpanded}
          className="inline-flex min-w-0 items-center gap-2.5 rounded-full py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <TosaraThinkingAnimation
            size={20}
            state={collapseAfterResponse ? "complete" : "thinking"}
            label={label}
          />
          <span className="min-w-0 truncate text-[13px] font-medium leading-5 text-neutral-950">
            {collapseAfterResponse
              ? `Thought for ${elapsedSeconds.toFixed(1)}s`
              : statusLabel || "Thinking"}
          </span>
          <span
            role="timer"
            aria-label={`Elapsed time ${Math.floor(displaySeconds / 60)} minutes ${displaySeconds % 60} seconds`}
            className="shrink-0 font-mono text-xs tabular-nums text-neutral-400"
          >
            {elapsed}
          </span>
          <ChevronDown
            size={13}
            aria-hidden="true"
            className={`transition-transform duration-200 motion-reduce:transition-none ${isExpanded ? "rotate-180" : ""}`}
          />
        </button>
        <div className="chat-activity-collapse" data-open={isExpanded} aria-hidden={!isExpanded}>
          <div>
            <ActivityTimeline activities={progress.activities} />
            {!progress.activities?.length && (
              <p className="ml-7 py-1 text-xs text-neutral-500">{statusLabel || "Thinking"}</p>
            )}
          </div>
        </div>
      </section>
    );
  }

  if (progress.mode === "swarm") {
    return (
      <AgentSwarmPanel
        swarm={progress.swarm}
        elapsedSeconds={elapsedSeconds}
        defaultExpanded={defaultExpanded}
        collapseAfterResponse={collapseAfterResponse}
        activities={progress.activities}
      />
    );
  }

  const completedCount = progress.tasks.filter((t) => t.status === "completed").length;
  const totalCount = progress.tasks.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const activeTask =
    progress.tasks.find((task) => task.status === "in_progress") ?? progress.tasks[completedCount];

  return (
    <section
      aria-label={isArchived ? "Task plan" : "Task progress"}
      data-testid="chat-task-progress"
      className={`w-full bg-transparent p-4 select-text sm:p-5 ${
        isArchived ? "" : "transition-all duration-200 animate-in fade-in slide-in-from-bottom-2"
      }`}
    >
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <TosaraThinkingAnimation
            size="compact"
            state={
              completedCount === totalCount && totalCount > 0
                ? "complete"
                : activeTask
                  ? "working"
                  : "planning"
            }
            label="Task activity"
          />
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="shrink-0 text-sm font-semibold text-neutral-950">
              {isArchived ? "Task plan" : "Tasks"}
            </span>
            {activeTask && !isArchived && (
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
          <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-700 tabular-nums">
            <span className="font-semibold text-neutral-950">{completedCount}</span>
            <span className="text-neutral-400">of</span>
            <span>{totalCount} steps</span>
          </span>
          {!isArchived && (
            <span
              role="timer"
              aria-label={`Elapsed time ${Math.floor(displaySeconds / 60)} minutes ${displaySeconds % 60} seconds`}
              className="font-mono text-[11px] tabular-nums text-neutral-400"
            >
              {elapsed}
            </span>
          )}
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:border-neutral-400 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700 cursor-pointer"
            aria-expanded={isExpanded}
            aria-label={isExpanded ? "Collapse tasks" : "Expand tasks"}
            title={isExpanded ? "Collapse tasks" : "Expand tasks"}
          >
            <ChevronDown
              size={13}
              aria-hidden="true"
              className={`transition-transform duration-200 motion-reduce:transition-none ${isExpanded ? "rotate-180" : ""}`}
            />
          </button>
        </div>
      </header>

      {/* Micro Progress Bar */}
      <div
        role="progressbar"
        aria-label="Task completion progress"
        aria-valuenow={progressPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100"
      >
        <div
          className="h-full rounded-full bg-neutral-900 transition-all duration-300 ease-out motion-reduce:transition-none"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Task List */}
      <div className="chat-activity-collapse" data-open={isExpanded} aria-hidden={!isExpanded}>
        <div>
          <ol
            className="mt-3 max-h-[min(44dvh,24rem)] space-y-1.5 overflow-y-auto pr-1"
            aria-live={isArchived ? "off" : "polite"}
          >
            {progress.tasks.map((task, index) => {
              const isCurrent = task.status === "in_progress";
              const isDone = task.status === "completed";

              return (
                <li
                  key={task.id}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`flex min-h-10 items-center gap-3 border-b border-neutral-100 px-2 py-2 transition-colors ${
                    isCurrent
                      ? "border-l-2 border-l-neutral-950 text-neutral-950 font-medium"
                      : isDone
                        ? "text-neutral-500 font-normal"
                        : "text-neutral-700 font-normal"
                  }`}
                >
                  {/* Status Indicator Icon */}
                  <div className="flex h-4 w-4 shrink-0 items-center justify-center">
                    {isDone ? (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full border border-neutral-900 bg-white text-neutral-950">
                        <Check size={11} strokeWidth={2.5} />
                      </span>
                    ) : isCurrent ? (
                      <span className="h-2 w-2 rounded-full bg-blue-600" aria-label="In progress" />
                    ) : (
                      <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-neutral-300 text-[9px] font-mono text-neutral-400 tabular-nums">
                        {index + 1}
                      </span>
                    )}
                  </div>

                  <span
                    className={`min-w-0 flex-1 text-sm leading-5 tracking-tight ${
                      isDone ? "line-through text-neutral-500 decoration-neutral-400" : ""
                    }`}
                  >
                    {task.title}
                  </span>

                  {isCurrent && (
                    <span className="shrink-0 rounded-full border border-neutral-200 bg-white px-2 py-1 text-[11px] font-medium text-neutral-700">
                      In progress
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
          <ActivityTimeline activities={progress.activities} />
        </div>
      </div>
    </section>
  );
}
