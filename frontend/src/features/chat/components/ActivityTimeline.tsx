import React, { useState } from "react";
import { Check, ChevronDown, Clock3, Sparkles, Wrench, X } from "lucide-react";
import type { LiveChatActivity } from "./thinkingProgress";

const KIND_LABELS: Record<LiveChatActivity["kind"], string> = {
  wait: "Wait",
  agent: "Agent",
  tool: "Tool",
  thought: "Sara",
};

export type GroupedActivityItem =
  | { type: "single"; activity: LiveChatActivity }
  | { type: "tool_group"; id: string; items: LiveChatActivity[] };

export function groupConsecutiveToolActivities(
  activities: readonly LiveChatActivity[]
): GroupedActivityItem[] {
  const result: GroupedActivityItem[] = [];
  let i = 0;
  while (i < activities.length) {
    const current = activities[i]!;
    if (current.kind === "tool") {
      const group: LiveChatActivity[] = [current];
      let j = i + 1;
      while (j < activities.length && activities[j]!.kind === "tool") {
        group.push(activities[j]!);
        j += 1;
      }
      if (group.length >= 2) {
        result.push({ type: "tool_group", id: `tool-group-${current.id}`, items: group });
      } else {
        result.push({ type: "single", activity: current });
      }
      i = j;
    } else {
      result.push({ type: "single", activity: current });
      i += 1;
    }
  }
  return result;
}

function ActivityIcon({ activity }: { activity: LiveChatActivity }) {
  if (activity.status === "completed") return <Check size={13} aria-hidden="true" />;
  if (activity.status === "failed") return <X size={13} aria-hidden="true" />;
  if (activity.kind === "wait") return <Clock3 size={13} aria-hidden="true" />;
  if (activity.kind === "agent") return null;
  if (activity.kind === "tool") return <Wrench size={13} aria-hidden="true" />;
  return <Sparkles size={13} aria-hidden="true" />;
}

export function ActivityTimeline({ activities }: { activities?: LiveChatActivity[] }) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  if (!activities?.length) return null;

  const grouped = groupConsecutiveToolActivities(activities);

  return (
    <ol
      aria-label="Live activity timeline"
      data-testid="chat-activity-timeline"
      className="ml-7 space-y-1 border-l border-neutral-200 pl-3 py-1"
    >
      {grouped.map((entry) => {
        if (entry.type === "single") {
          const { activity } = entry;
          return (
            <li
              key={activity.id}
              data-activity-kind={activity.kind}
              data-activity-status={activity.status ?? ""}
              className="flex min-w-0 items-start gap-2 py-1 text-xs text-neutral-600"
              role={activity.status === "active" ? "status" : undefined}
              aria-live={activity.status === "active" ? "polite" : undefined}
            >
              <span
                className={`mt-0.5 shrink-0 ${activity.status === "failed" ? "text-red-600" : activity.status === "completed" ? "text-emerald-600" : "text-blue-600"}`}
              >
                <ActivityIcon activity={activity} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="mr-1.5 rounded-full bg-neutral-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-neutral-500">
                  {KIND_LABELS[activity.kind]}
                </span>
                {activity.summary}
              </span>
            </li>
          );
        }

        const isOpen = Boolean(openGroups[entry.id]);
        const hasActive = entry.items.some((item) => item.status === "active");
        const hasFailed = entry.items.some((item) => item.status === "failed");
        const latestItem = entry.items[entry.items.length - 1];

        return (
          <li key={entry.id} className="py-1 text-xs text-neutral-600">
            <button
              type="button"
              onClick={() =>
                setOpenGroups((prev) => ({ ...prev, [entry.id]: !prev[entry.id] }))
              }
              aria-expanded={isOpen}
              className="flex w-full min-w-0 items-center gap-2 rounded-lg px-1 py-0.5 text-left hover:bg-neutral-100/80 border-0 bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
            >
              <span
                className={`shrink-0 ${hasFailed ? "text-red-600" : hasActive ? "text-blue-600" : "text-emerald-600"}`}
              >
                <Wrench size={13} aria-hidden="true" />
              </span>
              <span className="rounded-full bg-neutral-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-neutral-500 tabular-nums">
                Tools ({entry.items.length})
              </span>
              <span className="min-w-0 flex-1 truncate text-neutral-600">
                {latestItem?.summary}
              </span>
              <ChevronDown
                size={12}
                className={`shrink-0 text-neutral-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
              />
            </button>
            {isOpen && (
              <ul className="mt-1 ml-4 space-y-1 border-l border-neutral-200 pl-2.5">
                {entry.items.map((item) => (
                  <li key={item.id} className="flex items-start gap-1.5 py-0.5 text-[11px] text-neutral-500">
                    <span className="mt-0.5 shrink-0">
                      <ActivityIcon activity={item} />
                    </span>
                    <span className="min-w-0 flex-1">{item.summary}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
