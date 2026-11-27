import React, { useState } from "react";
import type { ChatSwarmState, ChatSubagentStatus } from "@charan-interiors/contracts";

interface AgentSwarmPanelProps {
  swarm: ChatSwarmState;
  elapsedSeconds?: number;
  defaultExpanded?: boolean;
}

function AgentState({ status }: { status: ChatSubagentStatus }) {
  const active = status === "running";
  const color =
    status === "failed" ? "bg-red-500" : status === "queued" ? "bg-neutral-300" : "bg-neutral-500";

  return (
    <span
      className="grid h-5 w-5 shrink-0 grid-cols-4 gap-[2px]"
      aria-label={status}
      title={status}
      role="img"
    >
      {Array.from({ length: 16 }, (_, index) => (
        <span
          key={index}
          className={`h-[3px] w-[3px] rounded-[0.5px] ${color} ${active ? "agent-swarm-cell-active motion-reduce:animate-none" : ""}`}
          style={active ? { animationDelay: `${index * 45}ms` } : undefined}
        />
      ))}
    </span>
  );
}

export function AgentSwarmPanel({
  swarm,
  elapsedSeconds = 0,
  defaultExpanded = true,
}: AgentSwarmPanelProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const totalCount = swarm.agents.length;
  const elapsed = Math.floor(elapsedSeconds);
  const completionLabel =
    swarm.phase === "completed"
      ? `Thought for ${elapsed}s`
      : swarm.phase === "failed"
        ? "Failed"
        : swarm.phase === "cancelled"
          ? "Cancelled"
          : `Thinking ${elapsed}s`;
  const groupStatus: ChatSubagentStatus =
    swarm.agents.find((agent) => agent.status === "running")?.status ??
    swarm.agents.find((agent) => agent.status === "failed")?.status ??
    swarm.agents.find((agent) => agent.status === "queued")?.status ??
    swarm.agents.find((agent) => agent.status === "cancelled")?.status ??
    "completed";

  return (
    <section
      aria-label="Agent activity"
      data-testid="chat-agent-swarm"
      className="w-full bg-transparent select-text"
    >
      {totalCount === 0 ? (
        <p
          className="flex items-center gap-2 px-1 py-2 text-sm text-neutral-500"
          aria-live="polite"
        >
          <span className="relative inline-flex h-2 w-2 shrink-0" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-neutral-500 opacity-50 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-neutral-500" />
          </span>
          {completionLabel}
        </p>
      ) : (
        <>
          {isExpanded && (
            <div className="space-y-1.5" aria-label="Subagents">
              {swarm.agents.map((agent) => (
                <div
                  key={agent.id}
                  data-testid="chat-agent-row"
                  className="flex w-fit max-w-full items-center gap-3 rounded-xl bg-neutral-100 px-4 py-4 text-base text-neutral-900"
                >
                  <AgentState status={agent.status} />
                  <span className="shrink-0 text-neutral-500">General</span>
                  <span className="truncate">{agent.name}</span>
                </div>
              ))}
            </div>
          )}

          <p className="mt-3 px-1 text-sm text-neutral-500" aria-live="polite">
            {completionLabel}
          </p>

          <button
            type="button"
            aria-expanded={isExpanded}
            aria-label={`${isExpanded ? "Hide" : "Show"} ${totalCount} subagents`}
            onClick={() => setIsExpanded((previous) => !previous)}
            className="mt-3 inline-flex items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 text-base text-neutral-900 transition-colors hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700"
          >
            <AgentState status={groupStatus} />
            {totalCount} subagents
          </button>
        </>
      )}
    </section>
  );
}
