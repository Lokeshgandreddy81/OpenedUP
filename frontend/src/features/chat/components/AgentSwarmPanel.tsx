import React, { useState } from "react";
import type {
  ChatSubagentNode,
  ChatSubagentReviewStatus,
  ChatSubagentStatus,
  ChatSwarmState,
} from "@charan-interiors/contracts";

interface AgentSwarmPanelProps {
  swarm: ChatSwarmState;
  elapsedSeconds?: number;
  defaultExpanded?: boolean;
}

function agentIsActive(agent: ChatSubagentNode) {
  return agent.status === "running" || agent.reviewStatus === "pending";
}

function statusLabel(status: ChatSubagentStatus, reviewStatus?: ChatSubagentReviewStatus) {
  if (reviewStatus === "pending") return "Reviewing";
  if (reviewStatus === "failed") return "Review failed";
  if (status === "running") return "Working";
  if (status === "completed") return "Complete";
  if (status === "failed") return "Failed";
  if (status === "cancelled") return "Stopped";
  return "Queued";
}

function AgentState({
  status,
  reviewStatus,
  active = status === "running" || reviewStatus === "pending",
}: {
  status: ChatSubagentStatus;
  reviewStatus?: ChatSubagentReviewStatus;
  active?: boolean;
}) {
  const color =
    status === "failed" || reviewStatus === "failed"
      ? "bg-red-500"
      : status === "queued"
        ? "bg-neutral-400"
        : status === "cancelled"
          ? "bg-neutral-300"
          : active
            ? "bg-neutral-700"
            : "bg-neutral-500";
  const label = statusLabel(status, reviewStatus);

  return (
    <span
      className="grid h-5 w-5 shrink-0 grid-cols-4 gap-[2px]"
      aria-label={label}
      title={label}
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
  const completedCount = swarm.agents.filter((agent) => agent.status === "completed").length;
  const failedCount = swarm.agents.filter(
    (agent) => agent.status === "failed" || agent.reviewStatus === "failed"
  ).length;
  const cancelledCount = swarm.agents.filter((agent) => agent.status === "cancelled").length;
  const completionLabel =
    swarm.phase === "completed"
      ? `Thought for ${elapsed}s${failedCount > 0 ? ` · ${failedCount} failed` : ""}${cancelledCount > 0 ? ` · ${cancelledCount} stopped` : ""}`
      : swarm.phase === "failed"
        ? `Failed${completedCount > 0 ? ` · ${completedCount} complete` : ""}`
        : swarm.phase === "cancelled"
          ? `Cancelled${completedCount > 0 ? ` · ${completedCount} complete` : ""}`
          : totalCount === 0
            ? swarm.phase === "planning"
              ? "Planning agents"
              : swarm.phase === "spawning"
                ? "Starting agents"
                : swarm.phase === "deliberating"
                  ? "Reviewing findings"
                  : swarm.phase === "handoffs"
                    ? "Coordinating agents"
                    : "Combining findings"
            : `Thinking ${elapsed}s`;
  const activeAgent = swarm.agents.find(agentIsActive);
  const failedAgent = swarm.agents.find(
    (agent) => agent.status === "failed" || agent.reviewStatus === "failed"
  );
  const queuedAgent = swarm.agents.find((agent) => agent.status === "queued");
  const cancelledAgent = swarm.agents.find((agent) => agent.status === "cancelled");
  const groupAgent = activeAgent ?? failedAgent ?? queuedAgent ?? cancelledAgent;

  return (
    <section
      aria-label="Agent activity"
      data-testid="chat-agent-swarm"
      className="w-full bg-transparent select-text"
    >
      {totalCount === 0 ? (
        <p className="px-1 py-2 text-sm text-neutral-500" aria-live="polite">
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
                  data-agent-status={agent.status}
                  data-review-status={agent.reviewStatus ?? "none"}
                  aria-label={`${agent.name}, ${statusLabel(agent.status, agent.reviewStatus)}`}
                  className="flex w-fit max-w-full items-center gap-3 rounded-xl bg-neutral-100 px-4 py-4 text-base text-neutral-900"
                >
                  <AgentState status={agent.status} reviewStatus={agent.reviewStatus} />
                  <span className="shrink-0 text-neutral-500">General</span>
                  <span className="truncate">{agent.name}</span>
                  {(agent.status === "failed" || agent.reviewStatus === "failed") && (
                    <span className="shrink-0 text-sm text-red-600" role="status">
                      Failed
                    </span>
                  )}
                  {agent.status === "cancelled" && (
                    <span className="shrink-0 text-sm text-neutral-500" role="status">
                      Stopped
                    </span>
                  )}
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
            <AgentState
              status={groupAgent?.status ?? "completed"}
              reviewStatus={groupAgent?.reviewStatus}
              active={Boolean(activeAgent)}
            />
            {totalCount} subagents
          </button>
        </>
      )}
    </section>
  );
}
