import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import type {
  ChatSubagentNode,
  ChatSubagentReviewStatus,
  ChatSubagentStatus,
  ChatSwarmState,
} from "@charan-interiors/contracts";
import { AssistantResponse } from "./AssistantResponse";
import { ActivityTimeline } from "./ActivityTimeline";
import { AgentInspectorDrawer } from "./AgentInspectorDrawer";
import type { LiveChatActivity } from "./thinkingProgress";

interface AgentSwarmPanelProps {
  swarm: ChatSwarmState;
  elapsedSeconds?: number;
  defaultExpanded?: boolean;
  showCompletionDuration?: boolean;
  collapseAfterResponse?: boolean;
  activities?: LiveChatActivity[];
  inspectorAgentId?: string | null;
  inspectorSwarmId?: string | null;
  onInspectAgent?: (swarmId: string, agentId: string) => void;
  onCloseInspector?: () => void;
  onCancelAgent?: (swarmId: string, agentId: string) => Promise<boolean>;
}

function agentIsActive(agent: ChatSubagentNode) {
  return agent.status === "running" || agent.reviewStatus === "pending";
}

function statusLabel(status: ChatSubagentStatus, reviewStatus?: ChatSubagentReviewStatus) {
  if (reviewStatus === "pending") return "Reviewing";
  if (reviewStatus === "failed") return "Review failed";
  if (status === "running") return "Working";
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

function AgentState({
  status,
  reviewStatus,
}: {
  status: ChatSubagentStatus;
  reviewStatus?: ChatSubagentReviewStatus;
}) {
  const isFailure = status === "failed" || status === "timed_out" || reviewStatus === "failed";
  if (!isFailure) return null;
  const color = status === "timed_out" ? "bg-amber-500" : "bg-red-500";
  const label = statusLabel(status, reviewStatus);

  return (
    <span
      className={`h-2 w-2 shrink-0 rounded-full ${color}`}
      aria-label={label}
      title={label}
      role="img"
    />
  );
}

function AgentTrace({ agent }: { agent: ChatSubagentNode }) {
  const result = agent.specialistResult;
  const hasStructuredResult = Boolean(result && result.parseStatus !== "prose_fallback");
  return (
    <div className="ml-5 max-w-2xl space-y-3 py-1 pl-3 text-sm text-neutral-700 dark:text-neutral-300">
      <p className="whitespace-pre-wrap">{agent.objective}</p>
      {agent.doNotCover && agent.doNotCover.length > 0 && (
        <section>
          <h4 className="font-medium text-neutral-900 dark:text-neutral-100">Scope boundaries</h4>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {agent.doNotCover.map((boundary) => (
              <li key={boundary}>{boundary}</li>
            ))}
          </ul>
        </section>
      )}
      {agent.handoffFrom && agent.handoffFrom.length > 0 && (
        <section>
          <h4 className="font-medium text-neutral-900 dark:text-neutral-100">Handoff lineage</h4>
          <ul className="mt-1 list-disc space-y-1 pl-5 font-mono text-xs">
            {agent.handoffFrom.slice(0, 4).map((agentId) => (
              <li key={agentId}>{agentId}</li>
            ))}
          </ul>
        </section>
      )}
      {agent.decisionAxis && (
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Decision axis · {agent.decisionAxis.question} (
          {agent.decisionAxis.allowedPositions.join(" · ")})
        </p>
      )}
      {hasStructuredResult && result ? (
        <section
          aria-live={agent.status === "running" ? "polite" : undefined}
          className="space-y-3"
        >
          <div>
          <h4 className="font-medium text-neutral-900 dark:text-neutral-100">Conclusion</h4>
            <p className="mt-1 whitespace-pre-wrap">{result.conclusion || result.headline}</p>
          </div>
          {result.keyPoints.length > 0 && (
            <section>
              <h4 className="font-medium text-neutral-900 dark:text-neutral-100">Key findings</h4>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {result.keyPoints.map((point, index) => (
                  <li key={`${index}-${point.claim}`}>
                    {point.claim}{" "}
                    <span className="text-xs text-neutral-500 dark:text-neutral-400">
                      {point.basis} · {point.confidence}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {result.assumptions.length > 0 && (
            <section>
          <h4 className="font-medium text-neutral-900 dark:text-neutral-100">Assumptions</h4>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {result.assumptions.map((assumption) => (
                  <li key={assumption}>{assumption}</li>
                ))}
              </ul>
            </section>
          )}
          {result.gaps.length > 0 && (
            <section>
          <h4 className="font-medium text-neutral-900 dark:text-neutral-100">Gaps</h4>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {result.gaps.map((gap) => (
                  <li key={gap}>{gap}</li>
                ))}
              </ul>
            </section>
          )}
        </section>
      ) : (
        result?.parseStatus === "prose_fallback" ? (
        <p className="text-xs text-neutral-500 dark:text-neutral-400">Structured findings unavailable.</p>
        ) : agent.summary ? (
          <section aria-live={agent.status === "running" ? "polite" : undefined}>
            <h4 className="font-medium text-neutral-900 dark:text-neutral-100">
              {agent.status === "completed" || agent.status === "idle"
                ? "Output"
                : agent.status === "timed_out"
                  ? "Timed out"
                  : "Current output"}
            </h4>
            <div className="agent-trace-output mt-1 max-h-[min(70vh,42rem)] overflow-auto bg-white px-3 py-2.5 dark:bg-neutral-950">
              <AssistantResponse
                content={agent.summary}
                isStreaming={agent.status === "running"}
                showSpeechPlayback={false}
              />
            </div>
          </section>
        ) : null
      )}
    </div>
  );
}

function coordinationStatusLabel(
  status: "sent" | "completed" | "failed" | undefined,
  round: number
) {
  if (status === "failed") return "Reply unavailable";
  if (status === "sent") return "Awaiting reply";
  if (status === "completed" && round === 2) return "Reply received";
  return null;
}

function coordinationAgentName(agentId: string, agents: ChatSubagentNode[]) {
  if (agentId === "coordinator") return "Coordinator";
  if (agentId === "Sara") return "Sara";
  return agents.find((agent) => agent.id === agentId || agent.name === agentId)?.name ?? agentId;
}

function coordinationRoundLabel(round: number) {
  if (round === 1) return "Updates to Sara";
  if (round === 2) return "Peer review";
  if (round === 3) return "Follow-up";
  if (round === 4) return "Verification issues";
  return `Round ${round}`;
}

function CoordinationSummary({ swarm }: { swarm: ChatSwarmState }) {
  const decisions = swarm.digest?.agreedDecisions.length
    ? swarm.digest.agreedDecisions.map((item) => `${item.topic}: ${item.decision}`)
    : [];
  const resolved = swarm.messages
    .filter(
      (message) =>
        (message.kind === "reconciliation" || message.kind === "handoff") &&
        message.status === "completed"
    )
    .map((message) =>
      message.kind === "reconciliation"
        ? `Sara’s follow-up to ${coordinationAgentName(message.to, swarm.agents)} completed.`
        : `Handoff from ${coordinationAgentName(message.from, swarm.agents)} to ${coordinationAgentName(message.to, swarm.agents)} completed.`
    )
    .slice(0, 4);
  const liveAxisPositions = new Map<string, Map<string, string[]>>();
  for (const agent of swarm.agents) {
    const axis = agent.specialistResult?.axisPosition;
    if (!axis) continue;
    const positions = liveAxisPositions.get(axis.axisId) ?? new Map<string, string[]>();
    const names = positions.get(axis.position) ?? [];
    names.push(agent.name);
    positions.set(axis.position, names);
    liveAxisPositions.set(axis.axisId, positions);
  }
  const liveDivergences = [...liveAxisPositions.entries()]
    .filter(([, positions]) => positions.size > 1)
    .map(
      ([axisId, positions]) =>
        `${axisId}: ${[...positions.entries()].map(([position, names]) => `${names.join(", ")} favor ${position}`).join("; ")}`
    );
  const liveCaveats = swarm.agents
    .flatMap((agent) => {
      const result = agent.specialistResult;
      if (!result) return [];
      if (result.hasBlockingGap)
        return [
          `${agent.archetype === "critic" ? "Critic · " : ""}${agent.name}: ${result.gaps[0] ?? result.conclusion}`,
        ];
      if (agent.archetype === "critic" && result.gaps.length > 0)
        return [`Critic · ${agent.name}: ${result.gaps[0]}`];
      if (result.confidence === "low") return [`${agent.name}: low-confidence finding`];
      return [];
    })
    .slice(0, 4);
  const caveats =
    swarm.digest?.unresolvedCaveats ?? [...liveDivergences, ...liveCaveats].slice(0, 4);
  if (!decisions.length && !resolved.length && !caveats.length) return null;
  return (
    <section
      aria-label="Coordination summary"
      className="mt-3 max-w-2xl space-y-2 rounded-lg border border-neutral-200 bg-white/70 px-3 py-2.5 text-xs text-neutral-700 dark:border-neutral-700 dark:bg-neutral-900/70 dark:text-neutral-300"
    >
      {decisions.length > 0 && (
        <div>
          <h3 className="font-medium text-neutral-900 dark:text-neutral-100">Agreed constraints</h3>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            {decisions.map((decision, index) => (
              <li key={`${index}-${decision}`}>{decision}</li>
            ))}
          </ul>
        </div>
      )}
      {resolved.length > 0 && (
        <div>
          <h3 className="font-medium text-neutral-900 dark:text-neutral-100">Resolved conflicts</h3>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            {resolved.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}
      {caveats.length > 0 && (
        <div>
          <h3 className="font-medium text-neutral-900 dark:text-neutral-100">Caveats</h3>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            {caveats.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function archetypeLabel(archetype: NonNullable<ChatSubagentNode["archetype"]>) {
  return archetype.charAt(0).toUpperCase() + archetype.slice(1);
}

export function SubagentMatrixIndicator() {
  return (
    <span className="subagent-matrix" data-testid="subagent-matrix-indicator" aria-hidden="true">
      {Array.from({ length: 9 }, (_, index) => (
        <span key={index} style={{ animationDelay: `${(index % 3) * 90 + Math.floor(index / 3) * 55}ms` }} />
      ))}
    </span>
  );
}

function MatrixSlot({
  running,
  gap = "10",
}: {
  running: boolean;
  gap?: "8" | "10";
}) {
  return (
    <span
      className={`subagent-matrix-slot subagent-matrix-slot-gap-${gap}`}
      data-running={running}
      aria-hidden="true"
    >
      {running && <SubagentMatrixIndicator />}
    </span>
  );
}

export function AgentSwarmPanel({
  swarm,
  elapsedSeconds = 0,
  defaultExpanded = true,
  showCompletionDuration = true,
  collapseAfterResponse = false,
  activities,
  inspectorAgentId: controlledInspectorAgentId,
  inspectorSwarmId: controlledInspectorSwarmId,
  onInspectAgent,
  onCloseInspector,
  onCancelAgent,
}: AgentSwarmPanelProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded && swarm.phase !== "synthesizing");
  const [isCoordinationExpanded, setIsCoordinationExpanded] = useState(false);
  const [expandedAgents, setExpandedAgents] = useState<Set<string>>(() => new Set());
  const [localInspectorAgentId, setLocalInspectorAgentId] = useState<string | null>(null);
  const inspectorTriggerRef = useRef<HTMLElement | null>(null);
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
  const isActiveRun = [
    "planning",
    "spawning",
    "deliberating",
    "handoffs",
    "verifying",
    "synthesizing",
  ].includes(swarm.phase);
  const coordinationMessages = swarm.messages.filter(
    (message) =>
      message.round > 1 ||
      message.kind === "update" ||
      message.kind === "followup" ||
      message.kind === "handoff" ||
      message.kind === "reconciliation"
  );
  const handoffCount = coordinationMessages.filter(
    (message) =>
      message.kind === "handoff" ||
      (message.kind === undefined && message.round > 1)
  ).length;
  const updateCount = coordinationMessages.filter((message) => message.kind === "update").length;
  const followupCount = coordinationMessages.filter(
    (message) => message.kind === "followup"
  ).length;
  const reconciliationCount = coordinationMessages.filter(
    (message) => message.kind === "reconciliation"
  ).length;
  const isTerminalRun = ["completed", "failed", "cancelled"].includes(swarm.phase);
  const hasRunningAgents = swarm.agents.some((agent) => agent.status === "running");
  const hasCoordination = coordinationMessages.length > 0;
  const showCoordinationFeed =
    isExpanded && hasCoordination && (isActiveRun || (isTerminalRun && isCoordinationExpanded));
  const coordinationRounds = Array.from(
    coordinationMessages.reduce((rounds, message) => {
      const messages = rounds.get(message.round) ?? [];
      messages.push(message);
      rounds.set(message.round, messages);
      return rounds;
    }, new Map<number, typeof swarm.messages>())
  ).sort(([roundA], [roundB]) => roundA - roundB);
  const activeInspectorAgentId = controlledInspectorAgentId !== undefined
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
    <section
      aria-label="Agent activity"
      data-testid="chat-agent-swarm"
      className="w-full bg-transparent select-text"
    >
      {totalCount === 0 ? (
        <>
          {["planning", "spawning"].includes(swarm.phase) ? (
            <p
              className="mb-2 inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-700 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
              role="status"
              aria-live="polite"
              data-testid="chat-agent-delegating"
            >
              <MatrixSlot running gap="8" />
              Delegating subagents…
            </p>
          ) : (
            <p className="px-1 py-2 text-sm text-neutral-500 dark:text-neutral-400" aria-live="polite">
              {completionLabel}
            </p>
          )}
          <ActivityTimeline activities={activities} />
          <CoordinationSummary swarm={swarm} />
        </>
      ) : (
        <>
          {swarm.planningFallback && (
            <p className="mb-2 text-xs text-neutral-500 dark:text-neutral-400" role="status">
              Built-in assignments · planner unavailable
            </p>
          )}
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-label={`${isExpanded ? "Hide" : "Show"} ${countLabel}`}
            onClick={() => setIsExpanded((previous) => !previous)}
            className="mb-2 inline-flex min-w-0 items-center gap-2 rounded-full border border-neutral-200/80 bg-white px-3 py-2 text-sm text-neutral-700 shadow-2xs transition-colors hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:border-neutral-600 dark:hover:bg-neutral-800 dark:hover:text-neutral-50 dark:focus-visible:ring-neutral-300"
          >
            <MatrixSlot running={hasRunningAgents} gap="8" />
            <span className="truncate">{completionLabel}</span>
            {!hasRunningAgents && (
              <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-xs tabular-nums text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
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
              <div className="space-y-1.5 pt-2" aria-label="Subagents">
                {swarm.agents.map((agent) => {
                  const toolActivity =
                    agent.status === "running"
                      ? swarm.toolEvents.find(
                          (event) => event.agentId === agent.id && event.status === "running"
                        )?.summary
                      : undefined;
                  const toolSummary = agent.toolSummary;
                  return (
                    <div key={agent.id} className="space-y-1.5">
                      <div className="flex min-w-0 items-center gap-1">
                      <button
                        type="button"
                        aria-expanded={expandedAgents.has(agent.id)}
                        onClick={() =>
                          setExpandedAgents((current) => {
                            const next = new Set(current);
                            if (next.has(agent.id)) next.delete(agent.id);
                            else next.add(agent.id);
                            return next;
                          })
                        }
                        data-testid="chat-agent-row"
                        data-agent-id={agent.id}
                        data-agent-status={agent.status}
                        data-review-status={agent.reviewStatus ?? "none"}
                        aria-label={`${agent.name}; ${statusLabel(agent.status, agent.reviewStatus)}`}
                        className="group flex w-full min-w-0 max-w-full flex-wrap cursor-pointer list-none items-center gap-x-2.5 gap-y-1 rounded-md px-2.5 py-1.5 text-left text-sm text-neutral-900 transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 dark:text-neutral-100 dark:hover:bg-neutral-900 dark:focus-visible:ring-neutral-300"
                      >
                        <MatrixSlot running={agent.status === "running"} />
                        <AgentState status={agent.status} reviewStatus={agent.reviewStatus} />
                        <span data-testid="chat-agent-archetype" className="shrink-0 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                          {agent.archetype ? archetypeLabel(agent.archetype) : "General"}
                        </span>
                        <span className="min-w-[3rem] flex-1 truncate">{agent.name}</span>
                        {agent.recoveryStatus && (
                          <span
                            className="hidden shrink-0 text-[11px] text-neutral-500 dark:text-neutral-400 sm:inline"
                            data-testid="chat-agent-recovery-status"
                          >
                            {agent.recoveryStatus === "primary_model"
                              ? "Recovered on primary model"
                              : "Recovered after retry"}
                          </span>
                        )}
                        {toolActivity && (
                          <span
                            className="hidden min-w-0 max-w-full items-center gap-1.5 truncate rounded-full bg-emerald-50 px-2 py-0.5 text-left text-xs font-medium text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200 md:inline-flex md:flex-1"
                            role="status"
                            aria-live="polite"
                          >
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
                            />
                            {toolActivity}
                          </span>
                        )}
                        {toolSummary && agent.status !== "running" && (
                          <span
                            aria-label={`${toolSummary.calls} workspace checks; ${toolSummary.partialEvidence ? "partial evidence" : `${toolSummary.grounded} grounded`}`}
                            className="hidden shrink-0 rounded-full border border-neutral-300 bg-neutral-50 px-2 py-0.5 text-xs tabular-nums text-neutral-700 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-300 md:inline-flex"
                            data-testid="chat-agent-tool-summary"
                          >
                            {toolSummary.partialEvidence
                              ? `${toolSummary.calls} ${toolSummary.calls === 1 ? "check" : "checks"} · partial evidence`
                              : `${toolSummary.calls} ${toolSummary.calls === 1 ? "check" : "checks"} · ${toolSummary.grounded} grounded`}
                          </span>
                        )}
                        {agent.specialistResult?.parseStatus !== "prose_fallback" && agent.specialistResult && (
                          <>
                            <span className="hidden min-w-0 flex-1 truncate text-xs text-neutral-600 dark:text-neutral-400 lg:inline">
                              {agent.specialistResult.headline}
                            </span>
                            <span className="hidden shrink-0 text-[11px] text-neutral-500 dark:text-neutral-400 lg:inline">
                              {agent.specialistResult.confidence} ·{" "}
                              {agent.specialistResult.unverifiedAssumptionsCount} assumption
                              {agent.specialistResult.unverifiedAssumptionsCount === 1 ? "" : "s"}
                              {agent.specialistResult.hasBlockingGap ? " · gap" : ""}
                            </span>
                          </>
                        )}
                        {(agent.status === "failed" || agent.reviewStatus === "failed") && (
                          <span className="shrink-0 text-xs text-red-600 dark:text-red-400" role="status">
                            Failed
                          </span>
                        )}
                        {agent.status === "cancelled" && (
                          <span className="shrink-0 text-xs text-neutral-500 dark:text-neutral-400" role="status">
                            Stopped
                          </span>
                        )}
                        <ChevronDown
                          size={13}
                          aria-hidden="true"
                          className={`shrink-0 text-neutral-400 transition-transform ${expandedAgents.has(agent.id) ? "rotate-180" : ""}`}
                        />
                      </button>
                      <button
                        type="button"
                        aria-label={`Inspect ${agent.name}`}
                        title={`Inspect ${agent.name}`}
                        data-testid="chat-agent-inspect"
                        onClick={(event) => {
                          inspectorTriggerRef.current = event.currentTarget;
                          setLocalInspectorAgentId(agent.id);
                          onInspectAgent?.(swarm.swarmId, agent.id);
                        }}
                        className="shrink-0 rounded-full px-2.5 py-1 text-xs text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100 dark:focus-visible:ring-neutral-300"
                      >
                        Inspect
                      </button>
                      </div>
                      <div
                        className="chat-activity-collapse"
                        data-open={expandedAgents.has(agent.id)}
                        aria-hidden={!expandedAgents.has(agent.id)}
                      >
                        <div>
                        <AgentTrace agent={agent} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <ActivityTimeline activities={activities} />
              <CoordinationSummary swarm={swarm} />
            </div>
          </div>

          {showCoordinationFeed && (
            <section aria-label="Agent coordination" className="mt-4 max-w-2xl space-y-3">
              <header className="flex items-baseline justify-between gap-3">
                <h3 className="font-serif text-base font-normal tracking-tight text-neutral-900 dark:text-neutral-100">
                  Agent coordination
                </h3>
                <span className="text-[13px] font-medium tabular-nums text-neutral-600 dark:text-neutral-400">
                  {[
                    updateCount > 0
                      ? `${updateCount} ${updateCount === 1 ? "update" : "updates"}`
                      : "",
                    followupCount > 0
                      ? `${followupCount} ${followupCount === 1 ? "follow-up" : "follow-ups"}`
                      : "",
                    reconciliationCount > 0
                      ? `${reconciliationCount} ${reconciliationCount === 1 ? "reconciliation" : "reconciliations"}`
                      : "",
                    handoffCount > 0
                      ? `${handoffCount} ${handoffCount === 1 ? "handoff" : "handoffs"}`
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </header>
              <div className="space-y-4">
                {coordinationRounds.map(([round, messages]) => (
                  <section key={round} aria-label={`Round ${round}`} className="space-y-2">
                    <h4 className="text-xs font-medium tracking-wide text-neutral-500 dark:text-neutral-400">
                      {messages.every((message) => message.kind === "followup")
                        ? "Sara’s follow-ups"
                        : messages.every((message) => message.kind === "reconciliation")
                          ? "Conflict resolution"
                          : messages.every((message) => message.kind === "handoff")
                            ? "Agent handoffs"
                            : coordinationRoundLabel(round)}
                    </h4>
                    <ol className="space-y-3">
                      {messages.map((message) => {
                        const statusLabel = coordinationStatusLabel(message.status, message.round);
                        return (
                          <li key={message.id} className="min-w-0 py-1">
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                              {message.kind === "update" ? (
                                <span className="max-w-full truncate text-sm text-neutral-700 dark:text-neutral-300">
                                  Coordinator update
                                </span>
                              ) : message.kind === "reconciliation" ? (
                                <>
                                  <span className="max-w-full truncate text-xs font-medium text-neutral-600 dark:text-neutral-400">
                                    Reconciling disagreement
                                  </span>
                                  <span className="text-neutral-400 dark:text-neutral-500" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="max-w-full truncate text-sm text-neutral-700 dark:text-neutral-300">
                                    Sara
                                  </span>
                                  <ArrowRight
                                    size={14}
                                    className="shrink-0 text-neutral-500 dark:text-neutral-400"
                                    aria-hidden="true"
                                  />
                                  <span className="max-w-full truncate text-sm text-neutral-700 dark:text-neutral-300">
                                    {coordinationAgentName(message.to, swarm.agents)}
                                  </span>
                                </>
                              ) : message.from === "Sara" ? (
                                <>
                                  <span className="max-w-full truncate text-sm text-neutral-700 dark:text-neutral-300">
                                    Sara
                                  </span>
                                  <ArrowRight
                                    size={14}
                                    className="shrink-0 text-neutral-500 dark:text-neutral-400"
                                    aria-hidden="true"
                                  />
                                  <span className="max-w-full truncate text-sm text-neutral-700 dark:text-neutral-300">
                                    {coordinationAgentName(message.to, swarm.agents)}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <span className="max-w-full truncate text-sm text-neutral-700 dark:text-neutral-300">
                                    {message.kind === "verification"
                                      ? "Sara’s verifier"
                                      : coordinationAgentName(message.from, swarm.agents)}
                                  </span>
                                  {message.kind !== "verification" && (
                                    <>
                                      <ArrowRight
                                        size={14}
                                        className="shrink-0 text-neutral-500 dark:text-neutral-400"
                                        aria-hidden="true"
                                      />
                                      <span className="max-w-full truncate text-sm text-neutral-700 dark:text-neutral-300">
                                        {coordinationAgentName(message.to, swarm.agents)}
                                      </span>
                                    </>
                                  )}
                                </>
                              )}
                              {statusLabel && (
                                <span
                                  className="text-xs text-neutral-500 dark:text-neutral-400"
                                  role={message.status === "failed" ? "status" : undefined}
                                >
                                  {statusLabel}
                                </span>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </section>
                ))}
              </div>
            </section>
          )}

          {isExpanded && isTerminalRun && hasCoordination && (
            <button
              type="button"
              aria-expanded={isCoordinationExpanded}
              onClick={() => setIsCoordinationExpanded((expanded) => !expanded)}
              className="mt-3 inline-flex items-center gap-1.5 px-1 py-1 text-sm text-neutral-500 transition-colors hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-100 dark:focus-visible:ring-neutral-300"
            >
              <span>{isCoordinationExpanded ? "Hide" : "Review"} coordination</span>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className={`transition-transform ${isCoordinationExpanded ? "rotate-180" : ""}`}
              />
            </button>
          )}

          {completionLabel && (!showCoordinationFeed || isTerminalRun) && (
            <p className="mt-2 px-1 text-sm text-neutral-500 dark:text-neutral-400" aria-live="polite">
              {completionLabel}
            </p>
          )}
        </>
      )}
      {inspectedAgent && (
        <AgentInspectorDrawer
          swarm={swarm}
          agent={inspectedAgent}
          onClose={closeInspector}
          onCancelAgent={onCancelAgent}
        />
      )}
    </section>
  );
}
