import React, { useEffect, useState } from "react";
import { CalendarClock, Check, X } from "lucide-react";
import { createScheduledTask } from "../../scheduled/services/scheduledTasksApi";
import type { TaskFrequency } from "../../scheduled/components/scheduledTypes";

interface QuickScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string | null;
  initialPrompt?: string;
  selectedModel: string;
  onOpenScheduledTab?: () => void;
}

export const QuickScheduleModal: React.FC<QuickScheduleModalProps> = ({
  isOpen,
  onClose,
  userId,
  initialPrompt = "",
  selectedModel,
  onOpenScheduledTab,
}) => {
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState(initialPrompt);
  const [frequency, setFrequency] = useState<TaskFrequency>("daily");
  const [time, setTime] = useState("09:00");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setPrompt(initialPrompt);
    const derivedTitle = initialPrompt.trim().slice(0, 48) || "Scheduled chat run";
    setTitle(derivedTitle);
    setSaving(false);
    setSaved(false);
    setError("");
  }, [isOpen, initialPrompt]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      setError("Sign in to save a recurring schedule.");
      return;
    }
    const cleanPrompt = prompt.trim();
    const cleanTitle = title.trim() || cleanPrompt.slice(0, 48) || "Scheduled prompt";
    if (!cleanPrompt) {
      setError("Enter a prompt for this scheduled run.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const safeModel = selectedModel === "custom-model" ? "gpt-6-astra" : selectedModel;
      await createScheduledTask(userId, {
        title: cleanTitle,
        prompt: cleanPrompt,
        icon: "Clock",
        frequency,
        time,
        timezone,
        ...(frequency === "weekly" ? { dayOfWeek: new Date().getDay() } : {}),
        ...(frequency === "monthly" ? { dayOfMonth: new Date().getDate() } : {}),
        isActive: true,
        model: safeModel,
        effort: "Medium",
        notifications: "Important updates",
        startInNewChat: true,
      });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create scheduled task.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-schedule-title"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/25 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl text-neutral-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarClock size={18} className="text-neutral-700" />
            <h2 id="quick-schedule-title" className="font-serif text-xl font-medium text-neutral-950">
              Schedule prompt
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close schedule modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 border-0 bg-transparent"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="font-medium text-neutral-700">Name</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Daily architecture digest"
              className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-xs text-neutral-900 focus:border-neutral-400 focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-medium text-neutral-700">Prompt</span>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="What should Sara run automatically?"
              className="w-full resize-none rounded-xl border border-neutral-200 px-3 py-2 text-xs text-neutral-900 focus:border-neutral-400 focus:outline-none"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="font-medium text-neutral-700">Cadence</span>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as TaskFrequency)}
                className="w-full rounded-xl border border-neutral-200 bg-white px-2.5 py-2 text-xs text-neutral-900 focus:border-neutral-400 focus:outline-none"
              >
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-neutral-700">Time</span>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 px-2.5 py-2 text-xs text-neutral-900 tabular-nums focus:border-neutral-400 focus:outline-none"
              />
            </label>
          </div>
          {error && (
            <p className="text-xs font-medium text-red-700" role="alert">
              {error}
            </p>
          )}
          {saved && (
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700" role="status">
              <Check size={13} />
              <span>Scheduled run created.</span>
            </p>
          )}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-neutral-100">
            {onOpenScheduledTab ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenScheduledTab();
                }}
                className="text-xs font-medium text-neutral-600 hover:text-neutral-900 border-0 bg-transparent p-0"
              >
                Open Scheduled tab
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving || saved}
                className="rounded-full bg-neutral-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50 border-0"
              >
                {saving ? "Saving…" : saved ? "Scheduled" : "Create schedule"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
