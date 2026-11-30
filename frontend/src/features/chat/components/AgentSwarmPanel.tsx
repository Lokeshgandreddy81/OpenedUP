import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type {
  ChatSubagentNode,
  ChatSubagentReviewStatus,
  ChatSubagentStatus,
  ChatSwarmState,
} from "@charan-interiors/contracts";
import { AgentInspectorDrawer } from "./AgentInspectorDrawer";
import { ActivityTimeline } from "./ActivityTimeline";
import type { LiveChatActivity } from "./thinkingProgress";

interface AgentSwarmPanelProps {
  swarm: ChatSwarmState;
  elapsedSeconds?: number;
  defaultExpanded?: boolean;
  showCompletionDuration?: boolean;
  collapseAfterResponse?: boolean;
  inspectorAgentId?: string | null;
  inspectorSwarmId?: string | null;
  onInspectAgent?: (swarmId: string, agentId: string) => void;
  onCloseInspector?: () => void;
  onCancelAgent?: (swarmId: string, agentId: string) => Promise<boolean>;
  onResizeAgentPreview?: (event: React.PointerEvent<HTMLDivElement>) => void;
  showInlineAgentPreview?: boolean;
  activities?: LiveChatActivity[];
}

function MatrixIndicator() {
  return (
    <span
      className="subagent-matrix-indicator"
      data-testid="subagent-matrix-indicator"
      role="img"
      aria-label="Working"
    >
      {Array.from({ length: 9 }, (_, index) => (
        <span key={index} aria-hidden="true" style={{ animationDelay: `${index * 70}ms` }} />
      ))}
    </span>
  );
}

function statusLabel(status: ChatSubagentStatus, reviewStatus?: ChatSubagentReviewStatus) {
  if (reviewStatus === "pending") return "Reviewing";
  if (reviewStatus === "failed") return "Review failed";
  if (status === "running") return "Thinking";
  if (status === "idle") return "Ready for follow-up";
  if (status === "closed") return "Closed";
  if (status === "aborted") return "Aborted";
  if (status === "completed") return "Complete";
  if (status === "released") return "Released";
  if (status === "failed") return "Failed";
  if (status === "timed_out") return "Timed out";
  if (status === "cancelled") return "Stopped";
  return "Queued";
}

function archetypeLabel(archetype: NonNullable<ChatSubagentNode["archetype"]>) {
  return archetype.charAt(0).toUpperCase() + archetype.slice(1);
}

function coordinationAgentName(agentId: string, agents: ChatSubagentNode[]) {
  if (agentId === "coordinator") return "Coordinator";
  if (agentId === "Sara") return "Sara";
  return agents.find((agent) => agent.id === agentId || agent.name === agentId)?.name ?? agentId;
}

function CoordinationSummary({ swarm }: { swarm: ChatSwarmState }) {
  const decisions = swarm.digest?.agreedDecisions.map(({ topic, decision }) => `${topic}: ${decision}`) ?? [];
  const resolved = swarm.messages
    .filter((message) => (message.kind === "reconciliation" || message.kind === "handoff") && message.status === "completed")
    .slice(0, 4)
    .map((message) => message.kind === "reconciliation"
      ? `Sara’s follow-up to ${coordinationAgentName(message.to, swarm.agents)} completed.`
      : `Handoff from ${coordinationAgentName(message.from, swarm.agents)} to ${coordinationAgentName(message.to, swarm.agents)} completed.`);
  const caveats = swarm.digest?.unresolvedCaveats.slice(0, 4) ?? [];
  if (!decisions.length && !resolved.length && !caveats.length) return null;
  return (
    <section aria-label="Coordination summary" className="mt-3 max-w-2xl space-y-2 rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-xs text-neutral-700 dark:border-neutral-200 dark:bg-white dark:text-neutral-700">
      {decisions.length > 0 && <div><h3 className="font-medium text-neutral-900">Agreed constraints</h3><ul className="mt-1 list-disc space-y-1 pl-4">{decisions.map((decision) => <li key={decision}>{decision}</li>)}</ul></div>}
      {resolved.length > 0 && <div><h3 className="font-medium text-neutral-900">Resolved coordination</h3><ul className="mt-1 list-disc space-y-1 pl-4">{resolved.map((item) => <li key={item}>{item}</li>)}</ul></div>}
      {caveats.length > 0 && <div><h3 className="font-medium text-neutral-900">Caveats</h3><ul className="mt-1 list-disc space-y-1 pl-4">{caveats.map((item) => <li key={item}>{item}</li>)}</ul></div>}
    </section>
  );
}

export function AgentSwarmPanel({
  swarm,
  elapsedSeconds = 0,
  defaultExpanded = true,
  showCompletionDuration = true,
  collapseAfterResponse = false,
  inspectorAgentId: controlledInspectorAgentId,
  inspectorSwarmId: controlledInspectorSwarmId,
  onInspectAgent,
  onCloseInspector,
  onCancelAgent,
  onResizeAgentPreview,
  showInlineAgentPreview = true,
  activities,
}: AgentSwarmPanelProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded && swarm.phase !== "synthesizing");
  const [localInspectorAgentId, setLocalInspectorAgentId] = useState<string | null>(null);
  const inspectorTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (collapseAfterResponse || swarm.phase === "synthesizing") setIsExpanded(false);
  }, [collapseAfterResponse, swarm.phase]);

  const totalCount = swarm.agents.length;
  const countLabel = `${totalCount} ${totalCount === 1 ? "subagent" : "subagents"}`;
  const elapsed = Math.floor(elapsedSeconds);
  const completedCount = swarm.agents.filter((agent) => agent.status === "completed").length;
  const idleCount = swarm.agents.filter((agent) => agent.status === "idle").length;
  const failedCount = swarm.agents.filter(
    (agent) => agent.status === "failed" || agent.reviewStatus === "failed"
  ).length;
  const timedOutCount = swarm.agents.filter((agent) => agent.status === "timed_out").length;
  const cancelledCount = swarm.agents.filter((agent) => agent.status === "cancelled").length;
  const releasedCount = swarm.agents.filter((agent) => agent.status === "released").length;
  const abortedCount = swarm.agents.filter((agent) => agent.status === "aborted").length;
  const closedCount = swarm.agents.filter((agent) => agent.status === "closed").length;
  const handoffCount = swarm.messages.filter(
    (message) => message.kind === "handoff" || (message.kind === undefined && message.round > 1)
  ).length;
  const isDelegating = ["planning", "spawning"].includes(swarm.phase);
  const hasRunningAgents = swarm.agents.some((agent) => agent.status === "running");
  const coordinationMessages = swarm.messages.filter(
    (message) => message.round > 1 || ["update", "followup", "handoff", "reconciliation", "verification"].includes(message.kind ?? "")
  );

  const activeInspectorAgentId =
    controlledInspectorAgentId !== undefined
      ? controlledInspectorSwarmId === undefined || controlledInspectorSwarmId === swarm.swarmId
        ? controlledInspectorAgentId
        : null
      : localInspectorAgentId;
  const inspectedAgent = swarm.agents.find((agent) => agent.id === activeInspectorAgentId);
  const closeInspector = useCallback(() => {
    setLocalInspectorAgentId(null);
    onCloseInspector?.();
    window.requestAnimationFrame(() => inspectorTriggerRef.current?.focus());
  }, [onCloseInspector]);

  const completionLabel =
    swarm.phase === "completed"
      ? [
          showCompletionDuration ? `Thought for ${elapsed}s` : "",
          handoffCount > 0 ? `${handoffCount} ${handoffCount === 1 ? "handoff" : "handoffs"}` : "",
          failedCount > 0 ? `${failedCount} failed` : "",
          idleCount > 0 ? `${idleCount} ready for follow-up` : "",
          timedOutCount > 0 ? `${timedOutCount} timed out` : "",
          abortedCount > 0 ? `${abortedCount} aborted` : "",
          closedCount > 0 ? `${closedCount} closed` : "",
          releasedCount > 0 ? `${releasedCount} released` : "",
          cancelledCount > 0 ? `${cancelledCount} stopped` : "",
        ]
          .filter(Boolean)
          .join(" · ") || "Specialist work complete"
      : swarm.phase === "failed"
        ? `Failed${completedCount > 0 ? ` · ${completedCount} complete` : ""}`
        : swarm.phase === "cancelled"
          ? `Cancelled${completedCount > 0 ? ` · ${completedCount} complete` : ""}`
          : swarm.phase === "planning"
            ? "Mapping out the specialist plan"
            : swarm.phase === "spawning"
              ? `Launching ${totalCount} ${totalCount === 1 ? "specialist" : "specialists"}`
              : swarm.phase === "deliberating"
                ? "Reviewing findings"
                : swarm.phase === "handoffs"
                  ? "Waiting on specialist updates"
                  : swarm.phase === "verifying"
                    ? "Cross-checking findings for gaps"
                    : swarm.phase === "synthesizing"
                      ? "Bringing findings together"
                      : `Thinking ${elapsed}s`;

  return (
    <section aria-label="Agent activity" data-testid="chat-agent-swarm" className="w-full bg-transparent select-text">
      {totalCount === 0 ? (
        <>
          <p
            className="mb-2 inline-flex h-9 w-fit max-w-full items-center gap-2 rounded-[8px] bg-neutral-100 px-3 text-[13px] font-[530] text-neutral-800 dark:bg-neutral-100 dark:text-neutral-800"
            role="status"
            aria-live="polite"
            data-testid={isDelegating ? "chat-agent-delegating" : undefined}
            data-component={isDelegating ? "task-tool-delegating" : undefined}
          >
            {isDelegating && (
              <span
                aria-hidden="true"
                className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-700 motion-reduce:animate-none"
              />
            )}
            {isDelegating ? "Delegating subagents…" : completionLabel}
          </p>
          <ActivityTimeline activities={activities} />
        </>
      ) : (
        <>
          {swarm.planningFallback && (
            <p className="mb-2 text-xs text-neutral-500 dark:text-neutral-600" role="status">
              Built-in assignments · planner unavailable
            </p>
          )}
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-label={`${isExpanded ? "Hide" : "Show"} ${countLabel}`}
            onClick={() => setIsExpanded((previous) => !previous)}
            className="mb-2 inline-flex h-9 min-w-0 items-center gap-2 rounded-[8px] bg-neutral-100 px-3 text-[13px] font-medium text-neutral-800 shadow-2xs transition-colors hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 dark:bg-neutral-100 dark:text-neutral-800 dark:hover:bg-neutral-200 dark:focus-visible:ring-neutral-300"
          >
            <span className="truncate">{completionLabel}</span>
            {!hasRunningAgents && (
              <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-xs tabular-nums text-neutral-700 dark:bg-neutral-50 dark:text-neutral-700">
                {countLabel}
              </span>
            )}
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={`transition-transform ${isExpanded ? "rotate-180" : ""}`}
            />
          </button>
          <div className="chat-activity-collapse" data-open={isExpanded} aria-hidden={!isExpanded}>
            <div>
              <ul className="space-y-1.5 pt-2" aria-label="Subagents">
                {swarm.agents.map((agent) => {
                  const stateLabel = statusLabel(agent.status, agent.reviewStatus);
                  const activeToolEvent = swarm.toolEvents.find(
                    (event) => event.agentId === agent.id && event.status === "running"
                  );
                  const toolSummary = agent.toolSummary;
                  const stateColor =
                    agent.status === "failed" || agent.reviewStatus === "failed"
                      ? "text-red-600"
                      : "text-neutral-500";
                  return (
                    <li key={agent.id} className="min-w-0">
                      <button
                        type="button"
                        aria-label={`Open ${agent.name} preview`}
                        onClick={(event) => {
                          inspectorTriggerRef.current = event.currentTarget;
                          setLocalInspectorAgentId(agent.id);
                          onInspectAgent?.(swarm.swarmId, agent.id);
                        }}
                        data-testid="chat-agent-row"
                        data-agent-id={agent.id}
                        data-agent-status={agent.status}
                        data-review-status={agent.reviewStatus ?? "none"}
                        data-component="task-tool-card"
                        className="group flex w-full min-w-0 items-center gap-2 rounded-[8px] bg-neutral-100 px-3 py-2 text-left text-[13px] text-neutral-900 transition-colors hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200 dark:focus-visible:ring-neutral-300"
                      >
                        <div data-component="task-tool-surface" className="flex min-w-0 flex-1 items-center gap-2">
                          {agent.status === "running" && <MatrixIndicator />}
                          <span data-component="task-tool-title" className={`shrink-0 text-[13px] font-[530] capitalize text-neutral-900 ${agent.status === "running" ? "animate-pulse" : ""}`}>
                            {agent.archetype ? archetypeLabel(agent.archetype) : "General"}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-neutral-600">{agent.name}</span>
                          {activeToolEvent ? (
                            <span className="max-w-[34%] shrink truncate text-xs text-neutral-500" role="status">
                              {activeToolEvent.summary}
                            </span>
                          ) : toolSummary ? (
                            <span className="shrink-0 text-xs text-neutral-500" data-testid="chat-agent-tool-summary">
                              {toolSummary.calls} {toolSummary.calls === 1 ? "check" : "checks"} · {toolSummary.partialEvidence ? "partial evidence" : `${toolSummary.grounded} grounded`}
                            </span>
                          ) : null}
                          <span className={`shrink-0 text-xs ${stateColor}`}>{stateLabel}</span>
                        </div>
                        <div data-component="task-tool-action" className="flex shrink-0 items-center text-neutral-400 opacity-0 transition-opacity group-hover:opacity-100">
                          <ChevronRight size={14} aria-hidden="true" />
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <ActivityTimeline activities={activities} />
              {coordinationMessages.length > 0 && (
                <section aria-label="Agent coordination" className="mt-3 border-t border-neutral-200 pt-3">
                  <h3 className="mb-2 font-serif text-sm text-neutral-800">Coordination history</h3>
                  <ol className="space-y-1.5">
                    {coordinationMessages.map((message) => {
                      const from = message.from === "coordinator" ? "Coordinator" : message.from === "Sara" ? "Sara" : swarm.agents.find((agent) => agent.id === message.from || agent.name === message.from)?.name ?? message.from;
                      const to = message.to === "coordinator" ? "Coordinator" : message.to === "Sara" ? "Sara" : swarm.agents.find((agent) => agent.id === message.to || agent.name === message.to)?.name ?? message.to;
                      const kind = message.kind === "reconciliation" ? "Conflict resolution" : message.kind === "followup" ? "Follow-up" : message.kind === "verification" ? "Verification" : message.kind === "update" ? "Update" : message.kind === "decision" ? "Decision" : "Handoff";
                      const status = message.status === "failed" ? "Reply unavailable" : message.status === "sent" ? "Awaiting reply" : message.status === "completed" ? "Reply received" : "In progress";
                      return <li key={message.id} className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-neutral-600"><span className="font-medium">{kind}</span><span>{from} → {to}</span><span className="text-neutral-400">{status}</span></li>;
                    })}
                  </ol>
                </section>
              )}
              <CoordinationSummary swarm={swarm} />
            </div>
          </div>
        </>
      )}
      {showInlineAgentPreview && inspectedAgent && (
        <AgentInspectorDrawer
          swarm={swarm}
          agent={inspectedAgent}
          onClose={closeInspector}
          onCancelAgent={onCancelAgent}
          onResizeStart={onResizeAgentPreview}
        />
      )}
    </section>
  );
}
