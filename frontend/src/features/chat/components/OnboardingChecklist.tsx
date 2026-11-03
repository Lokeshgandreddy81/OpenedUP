import React, { useState, useEffect, useMemo } from "react";
import { CheckCircle2, Circle, Sparkles, ChevronDown, ChevronUp, X, ArrowRight } from "lucide-react";

export interface OnboardingChecklistProps {
  user: { uid: string; displayName?: string | null; email?: string | null } | null;
  hasSentMessage: boolean;
  onPrefillPrompt: (prompt: string) => void;
  onOpenSkills: () => void;
  onStartTour?: () => void;
}

const STORAGE_KEY_DISMISSED = "tosara_onboarding_checklist_dismissed";
const STORAGE_KEY_EXPANDED = "tosara_onboarding_checklist_expanded";
const STORAGE_KEY_EXPLORED_SKILLS = "tosara_onboarding_explored_skills";

export const OnboardingChecklist: React.FC<OnboardingChecklistProps> = ({
  user,
  hasSentMessage,
  onPrefillPrompt,
  onOpenSkills,
  onStartTour,
}) => {
  const [isDismissed, setIsDismissed] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_DISMISSED) === "true";
    } catch {
      return false;
    }
  });

  const [isExpanded, setIsExpanded] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_EXPANDED) !== "false";
    } catch {
      return true;
    }
  });

  const [hasExploredSkills, setHasExploredSkills] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_EXPLORED_SKILLS) === "true";
    } catch {
      return false;
    }
  });

  const isAccountConnected = Boolean(user);

  const completedCount = useMemo(() => {
    let count = 0;
    if (isAccountConnected) count += 1;
    if (hasSentMessage) count += 1;
    if (hasExploredSkills) count += 1;
    return count;
  }, [isAccountConnected, hasSentMessage, hasExploredSkills]);

  const allCompleted = completedCount === 3;

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      localStorage.setItem(STORAGE_KEY_DISMISSED, "true");
    } catch {
      /* ignore */
    }
  };

  const handleToggleExpand = () => {
    const next = !isExpanded;
    setIsExpanded(next);
    try {
      localStorage.setItem(STORAGE_KEY_EXPANDED, String(next));
    } catch {
      /* ignore */
    }
  };

  const handleExploreSkillsAction = () => {
    setHasExploredSkills(true);
    try {
      localStorage.setItem(STORAGE_KEY_EXPLORED_SKILLS, "true");
    } catch {
      /* ignore */
    }
    onOpenSkills();
  };

  if (isDismissed) return null;

  return (
    <aside
      aria-label="Getting started checklist"
      className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 select-none animate-in fade-in slide-in-from-bottom-2 duration-300"
    >
      {!isExpanded ? (
        /* Collapsed Floating Pill */
        <button
          type="button"
          onClick={handleToggleExpand}
          className="group inline-flex items-center gap-2.5 rounded-full bg-white/95 backdrop-blur-md px-3.5 py-2 text-[12px] font-medium text-neutral-800 border border-black/[0.08] shadow-[0_4px_16px_rgba(0,0,0,0.08),0_1px_3px_rgba(0,0,0,0.04)] hover:bg-white hover:border-black/[0.14] hover:shadow-[0_6px_20px_rgba(0,0,0,0.12)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-neutral-900 text-white shrink-0">
            <Sparkles size={11} />
          </span>
          <span>Getting Started</span>
          <span className="inline-flex items-center justify-center rounded-full bg-neutral-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-neutral-600 tabular-nums">
            {completedCount}/3
          </span>
          <ChevronUp
            size={13}
            className="text-neutral-400 transition-transform group-hover:-translate-y-0.5"
          />
        </button>
      ) : (
        /* Expanded Floating Card */
        <div className="w-[min(calc(100vw-2rem),330px)] rounded-2xl bg-white/95 backdrop-blur-md border border-black/[0.08] shadow-[0_12px_36px_rgba(0,0,0,0.10),0_2px_8px_rgba(0,0,0,0.04)] p-4 text-neutral-900 transition-all">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-neutral-900 text-white shrink-0 shadow-2xs">
                <Sparkles size={11} />
              </span>
              <span className="text-[13px] font-semibold text-neutral-950 tracking-tight">
                Getting Started
              </span>
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10.5px] font-semibold text-neutral-600 tabular-nums">
                {completedCount}/3
              </span>
            </div>
            <div className="flex items-center gap-1 text-neutral-400">
              <button
                type="button"
                onClick={handleToggleExpand}
                title="Collapse"
                aria-label="Collapse getting started card"
                className="h-6 w-6 rounded-md flex items-center justify-center hover:bg-neutral-100 hover:text-neutral-700 transition cursor-pointer border-0"
              >
                <ChevronDown size={14} />
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                title="Dismiss"
                aria-label="Dismiss getting started card"
                className="h-6 w-6 rounded-md flex items-center justify-center hover:bg-neutral-100 hover:text-neutral-700 transition cursor-pointer border-0"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Progress track */}
          <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-neutral-100">
            <div
              className="h-full bg-neutral-900 transition-all duration-500 ease-out rounded-full"
              style={{ width: `${(completedCount / 3) * 100}%` }}
            />
          </div>

          {/* Checklist Items */}
          <div className="mt-3 space-y-2.5">
            {/* 1. Account */}
            <div className="flex items-start gap-2.5">
              <div className="pt-0.5 shrink-0">
                {isAccountConnected ? (
                  <CheckCircle2 size={16} className="text-emerald-600 fill-emerald-50" />
                ) : (
                  <Circle size={16} className="text-neutral-300" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-[12.5px] font-medium leading-tight ${
                    isAccountConnected ? "text-neutral-500 line-through" : "text-neutral-900"
                  }`}
                >
                  Connect your account
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-500 truncate">
                  {isAccountConnected
                    ? `Signed in as ${user?.displayName || user?.email || "Sara User"}`
                    : "Sign in to save conversations & tasks"}
                </p>
              </div>
            </div>

            {/* 2. First Message */}
            <div className="flex items-start gap-2.5">
              <div className="pt-0.5 shrink-0">
                {hasSentMessage ? (
                  <CheckCircle2 size={16} className="text-emerald-600 fill-emerald-50" />
                ) : (
                  <Circle size={16} className="text-neutral-300" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-[12.5px] font-medium leading-tight ${
                    hasSentMessage ? "text-neutral-500 line-through" : "text-neutral-900"
                  }`}
                >
                  Send your first message
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-500">
                  Ask a question, analyze code, or summarize docs
                </p>
                {!hasSentMessage && (
                  <button
                    type="button"
                    onClick={() =>
                      onPrefillPrompt(
                        "Explain the core mental models of distributed systems in simple terms: "
                      )
                    }
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-neutral-900 hover:text-black cursor-pointer group border-0 bg-transparent p-0"
                  >
                    <span>Try a starter prompt</span>
                    <ArrowRight
                      size={11}
                      className="transition-transform group-hover:translate-x-0.5"
                    />
                  </button>
                )}
              </div>
            </div>

            {/* 3. Explore Skills */}
            <div className="flex items-start gap-2.5">
              <div className="pt-0.5 shrink-0">
                {hasExploredSkills ? (
                  <CheckCircle2 size={16} className="text-emerald-600 fill-emerald-50" />
                ) : (
                  <Circle size={16} className="text-neutral-300" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-[12.5px] font-medium leading-tight ${
                    hasExploredSkills ? "text-neutral-500 line-through" : "text-neutral-900"
                  }`}
                >
                  Explore Skills & Automations
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-500">
                  Unlock specialized background workflows and plugins
                </p>
                {!hasExploredSkills && (
                  <button
                    type="button"
                    onClick={handleExploreSkillsAction}
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-neutral-900 hover:text-black cursor-pointer group border-0 bg-transparent p-0"
                  >
                    <span>View Skills menu</span>
                    <ArrowRight
                      size={11}
                      className="transition-transform group-hover:translate-x-0.5"
                    />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Feature Tour Action */}
          {onStartTour && (
            <div className="mt-3.5 pt-3 border-t border-neutral-100">
              <button
                type="button"
                onClick={onStartTour}
                className="w-full py-1.5 px-3 rounded-xl bg-neutral-50 hover:bg-neutral-100 text-neutral-800 text-[12px] font-medium flex items-center justify-between transition-colors border border-neutral-200/60 cursor-pointer group"
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles size={12} className="text-neutral-600 group-hover:text-neutral-950 transition-colors" />
                  <span>Take feature tour</span>
                </span>
                <ArrowRight size={12} className="text-neutral-400 group-hover:text-neutral-950 group-hover:translate-x-0.5 transition-all" />
              </button>
            </div>
          )}

          {/* All complete footer */}
          {allCompleted && (
            <div className="mt-3.5 pt-2.5 border-t border-neutral-100 flex items-center justify-between">
              <span className="text-[11.5px] font-medium text-emerald-700">
                🎉 All setup steps complete!
              </span>
              <button
                type="button"
                onClick={handleDismiss}
                className="text-[11px] font-semibold text-neutral-600 hover:text-neutral-950 cursor-pointer border-0 bg-transparent"
              >
                Done
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
