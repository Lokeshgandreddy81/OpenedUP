import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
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
  showCompletionDuration?: boolean;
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
      className="grid h-4 w-4 shrink-0 grid-cols-4 gap-px"
      aria-label={label}
      title={label}
      role="img"
    >
      {Array.from({ length: 16 }, (_, index) => (
        <span
          key={index}
          className={`h-[2px] w-[2px] rounded-[0.5px] ${color} ${active ? "agent-swarm-cell-active motion-reduce:animate-none" : ""}`}
          style={active ? { animationDelay: `${index * 45}ms` } : undefined}
        />
      ))}
    </span>
  );
}

function AgentTrace({ agent, swarm }: { agent: ChatSubagentNode; swarm: ChatSwarmState }) {

  return (
    <div className="ml-5 max-w-2xl space-y-3 border-l border-neutral-200 py-1 pl-3 text-sm text-neutral-700">
      <p className="whitespace-pre-wrap">{agent.objective}</p>

      {agent.delegatedInstruction && (
        <section>
          <h4 className="font-medium text-neutral-900">Prompt sent</h4>
          <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap font-sans text-xs leading-5">
            {agent.delegatedInstruction}
          </pre>
          {swarm.delegatedContext?.map((message, index) => (
            <div key={`${message.role}-${index}`} className="mt-2">
              <div className="text-[11px] text-neutral-500">
                {message.role === "user" ? "User context" : "Sara context"}
              </div>
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap font-sans text-xs leading-5">
                {message.content}
              </pre>
            </div>
          ))}
        </section>
      )}

      {agent.summary && (
        <section aria-live={agent.status === "running" ? "polite" : undefined}>
          <h4 className="font-medium text-neutral-900">
            {agent.status === "completed" ? "Output" : "Current output"}
          </h4>
          <pre className="mt-1 max-h-80 overflow-auto whitespace-pre-wrap font-sans text-xs leading-5">
            {agent.summary}
          </pre>
        </section>
      )}

    </div>
  );
}

export function AgentSwarmPanel({
  swarm,
  elapsedSeconds = 0,
  defaultExpanded = true,
  showCompletionDuration = true,
}: AgentSwarmPanelProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const totalCount = swarm.agents.length;
  const countLabel = `${totalCount} ${totalCount === 1 ? "subagent" : "subagents"}`;
  const elapsed = Math.floor(elapsedSeconds);
  const completedCount = swarm.agents.filter((agent) => agent.status === "completed").length;
  const failedCount = swarm.agents.filter(
    (agent) => agent.status === "failed" || agent.reviewStatus === "failed"
  ).length;
  const cancelledCount = swarm.agents.filter((agent) => agent.status === "cancelled").length;
  const isActiveRun = ["planning", "spawning", "deliberating", "handoffs", "synthesizing"].includes(
    swarm.phase
  );
  const completionLabel =
    swarm.phase === "completed"
      ? [
          showCompletionDuration ? `Thought for ${elapsed}s` : "",
          failedCount > 0 ? `${failedCount} failed` : "",
          cancelledCount > 0 ? `${cancelledCount} stopped` : "",
        ]
          .filter(Boolean)
          .join(" · ")
      : swarm.phase === "failed"
        ? `Failed${completedCount > 0 ? ` · ${completedCount} complete` : ""}`
        : swarm.phase === "cancelled"
          ? `Cancelled${completedCount > 0 ? ` · ${completedCount} complete` : ""}`
          : swarm.phase === "planning"
            ? "Planning agents"
            : swarm.phase === "spawning"
              ? `Calling ${totalCount} ${totalCount === 1 ? "agent" : "agents"}`
              : swarm.phase === "deliberating"
                ? "Reviewing findings"
                : swarm.phase === "handoffs"
                  ? "Coordinating agents"
                  : swarm.phase === "synthesizing"
                    ? "Combining findings"
                    : `Thinking ${elapsed}s`;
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
          {swarm.planningFallback && (
            <p className="mb-2 text-xs text-neutral-500" role="status">
              Built-in assignments · planner unavailable
            </p>
          )}
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-label={`${isExpanded ? "Hide" : "Show"} ${countLabel}`}
            onClick={() => setIsExpanded((previous) => !previous)}
            className="mb-2 inline-flex items-center gap-2 text-sm text-neutral-500 transition-colors hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700"
          >
            <AgentState status="completed" active={false} />
            <span>{countLabel}</span>
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={`transition-transform ${isExpanded ? "rotate-180" : ""}`}
            />
          </button>
          {isExpanded && (
            <div className="space-y-1.5" aria-label="Subagents">
              {swarm.agents.map((agent) => (
                <details key={agent.id} className="space-y-1.5">
                  <summary
                    data-testid="chat-agent-row"
                    data-agent-status={agent.status}
                    data-review-status={agent.reviewStatus ?? "none"}
                    aria-label={`${agent.name}; ${statusLabel(agent.status, agent.reviewStatus)}`}
                    className="group flex w-fit max-w-full cursor-pointer list-none items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700"
                  >
                    <AgentState status={agent.status} reviewStatus={agent.reviewStatus} />
                    <span className="truncate">{agent.name}</span>
                    {(agent.status === "failed" || agent.reviewStatus === "failed") && (
                      <span className="shrink-0 text-xs text-red-600" role="status">
                        Failed
                      </span>
                    )}
                    {agent.status === "cancelled" && (
                      <span className="shrink-0 text-xs text-neutral-500" role="status">
                        Stopped
                      </span>
                    )}
                    <ChevronDown
                      size={13}
                      aria-hidden="true"
                      className="shrink-0 text-neutral-400 transition-transform group-open:rotate-180"
                    />
                  </summary>
                  <AgentTrace agent={agent} swarm={swarm} />
                </details>
              ))}
            </div>
          )}

          {isExpanded && isActiveRun && swarm.messages.length > 0 && (
            <section aria-label="Agent coordination" className="mt-3 max-w-2xl space-y-2">
              <h3 className="text-xs font-medium text-neutral-500">Coordination</h3>
              <ul className="space-y-2">
                {swarm.messages.map((message) => (
                  <li key={message.id} className="border-l border-neutral-200 pl-3">
                    <p className="text-xs text-neutral-500">
                      {message.from} → {message.to} · Round {message.round}
                      {message.status === "completed" ? " · completed" : ""}
                    </p>
                    <p className="text-sm text-neutral-800">{message.content}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {completionLabel && (
            <p className="mt-2 px-1 text-sm text-neutral-500" aria-live="polite">
              {completionLabel}
            </p>
          )}
        </>
      )}
    </section>
  );
}
