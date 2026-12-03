import React, { useState } from "react";
import { Check, ChevronDown, Circle, Loader2, X } from "lucide-react";
import type { PinnedPlanView } from "../state/pinnedPlanBanner";

interface PinnedPlanBannerProps {
  plan: PinnedPlanView;
}

export const PinnedPlanBanner: React.FC<PinnedPlanBannerProps> = ({ plan }) => {
  const [expanded, setExpanded] = useState(false);
  const seconds = Math.max(0, Math.floor(plan.elapsedSeconds));
  const timer = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(
    seconds % 60
  ).padStart(2, "0")}`;

  return (
    <div
      data-testid="pinned-plan-banner"
      role="status"
      aria-live="polite"
      className="relative z-20 shrink-0 border-b border-neutral-200/80 bg-white/95 backdrop-blur-sm"
    >
      <div className="chat-content-column py-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span
              className="inline-block h-2 w-2 shrink-0 animate-pulse rounded-full bg-neutral-900"
              aria-hidden="true"
            />
            <span className="truncate text-[13px] font-medium text-neutral-900">
              {plan.focusPhrase}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {plan.totalCount > 0 && (
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-700 tabular-nums">
                {plan.completedCount}/{plan.totalCount} steps
              </span>
            )}
            <span className="font-mono text-[11px] text-neutral-400 tabular-nums">{timer}</span>
            {plan.steps.length > 0 && (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                aria-expanded={expanded}
                aria-label={expanded ? "Hide step checklist" : "Show step checklist"}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 border-0 bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
              >
                <ChevronDown
                  size={13}
                  className={`transition-transform ${expanded ? "rotate-180" : ""}`}
                />
              </button>
            )}
          </div>
        </div>
        {expanded && plan.steps.length > 0 && (
          <ol className="mt-2 space-y-1 border-t border-neutral-100 pt-2">
            {plan.steps.map((step) => (
              <li key={step.id} className="flex items-center gap-2 text-xs text-neutral-700">
                {step.status === "done" ? (
                  <Check size={12} className="shrink-0 text-emerald-600" />
                ) : step.status === "in_progress" ? (
                  <Loader2 size={12} className="shrink-0 animate-spin text-neutral-900" />
                ) : step.status === "failed" ? (
                  <X size={12} className="shrink-0 text-red-600" />
                ) : (
                  <Circle size={11} className="shrink-0 text-neutral-300" />
                )}
                <span
                  className={
                    step.status === "done"
                      ? "text-neutral-400 line-through"
                      : step.status === "in_progress"
                        ? "font-medium text-neutral-900"
                        : "text-neutral-600"
                  }
                >
                  {step.title}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
};
