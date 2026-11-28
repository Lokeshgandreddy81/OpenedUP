import React from "react";
import { Check, CircleDot, Clock3, Sparkles, Wrench, X } from "lucide-react";
import type { LiveChatActivity } from "./thinkingProgress";

const KIND_LABELS: Record<LiveChatActivity["kind"], string> = {
  wait: "Wait",
  agent: "Agent",
  tool: "Tool",
  thought: "Sara",
};

function ActivityIcon({ activity }: { activity: LiveChatActivity }) {
  if (activity.status === "completed") return <Check size={13} aria-hidden="true" />;
  if (activity.status === "failed") return <X size={13} aria-hidden="true" />;
  if (activity.kind === "wait") return <Clock3 size={13} aria-hidden="true" />;
  if (activity.kind === "agent") return <CircleDot size={13} aria-hidden="true" />;
  if (activity.kind === "tool") return <Wrench size={13} aria-hidden="true" />;
  return <Sparkles size={13} aria-hidden="true" />;
}

export function ActivityTimeline({ activities }: { activities?: LiveChatActivity[] }) {
  if (!activities?.length) return null;
  return (
    <ol
      aria-label="Live activity timeline"
      data-testid="chat-activity-timeline"
      className="ml-7 space-y-1 border-l border-neutral-200 pl-3 py-1"
    >
      {activities.map((activity) => (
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
      ))}
    </ol>
  );
}
