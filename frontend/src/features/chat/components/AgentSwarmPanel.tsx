import React, { useEffect, useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import type {
  ChatSubagentNode,
  ChatSubagentReviewStatus,
  ChatSubagentStatus,
  ChatSwarmState,
} from "@charan-interiors/contracts";
import { AssistantResponse } from "./AssistantResponse";
import { TosaraThinkingAnimation, type ThinkingAnimationState } from "./TosaraThinkingAnimation";
import { ActivityTimeline } from "./ActivityTimeline";
import type { LiveChatActivity } from "./thinkingProgress";

interface AgentSwarmPanelProps {
  swarm: ChatSwarmState;
  elapsedSeconds?: number;
  defaultExpanded?: boolean;
  showCompletionDuration?: boolean;
  collapseAfterResponse?: boolean;
  activities?: LiveChatActivity[];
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
  active = status === "running" || reviewStatus === "pending",
}: {
  status: ChatSubagentStatus;
  reviewStatus?: ChatSubagentReviewStatus;
  active?: boolean;
}) {
  const color =
    status === "failed" || reviewStatus === "failed"
      ? "bg-red-500"
      : active
        ? "bg-blue-600"
        : status === "completed" || status === "idle"
          ? "bg-emerald-500"
          : "bg-neutral-400";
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

function AgentTrace({ agent, swarm }: { agent: ChatSubagentNode; swarm: ChatSwarmState }) {
  const result = agent.specialistResult;
  return (
    <div className="ml-5 max-w-2xl space-y-3 py-1 pl-3 text-sm text-neutral-700">
      <p className="whitespace-pre-wrap">{agent.objective}</p>
      {agent.doNotCover && agent.doNotCover.length > 0 && (
        <section>
          <h4 className="font-medium text-neutral-900">Scope boundaries</h4>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {agent.doNotCover.map((boundary) => (
              <li key={boundary}>{boundary}</li>
            ))}
          </ul>
        </section>
      )}
      {agent.handoffFrom && agent.handoffFrom.length > 0 && (
        <section>
          <h4 className="font-medium text-neutral-900">Handoff lineage</h4>
          <ul className="mt-1 list-disc space-y-1 pl-5 font-mono text-xs">
            {agent.handoffFrom.slice(0, 4).map((agentId) => (
              <li key={agentId}>{agentId}</li>
            ))}
          </ul>
        </section>
      )}
      {agent.decisionAxis && (
        <p className="text-xs text-neutral-500">
          Decision axis · {agent.decisionAxis.question} (
          {agent.decisionAxis.allowedPositions.join(" · ")})
        </p>
      )}
      {agent.releaseReason && (
        <p className="text-xs text-neutral-500">Sara released this agent: {agent.releaseReason}</p>
      )}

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

      {result ? (
        <section
          aria-live={agent.status === "running" ? "polite" : undefined}
          className="space-y-3"
        >
          <div>
            <h4 className="font-medium text-neutral-900">Conclusion</h4>
            <p className="mt-1 whitespace-pre-wrap">{result.conclusion || result.headline}</p>
          </div>
          {result.keyPoints.length > 0 && (
            <section>
              <h4 className="font-medium text-neutral-900">Key findings</h4>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {result.keyPoints.map((point, index) => (
                  <li key={`${index}-${point.claim}`}>
                    {point.claim}{" "}
                    <span className="text-xs text-neutral-500">
                      {point.basis} · {point.confidence}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {result.assumptions.length > 0 && (
            <section>
              <h4 className="font-medium text-neutral-900">Assumptions</h4>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {result.assumptions.map((assumption) => (
                  <li key={assumption}>{assumption}</li>
                ))}
              </ul>
            </section>
          )}
          {result.gaps.length > 0 && (
            <section>
              <h4 className="font-medium text-neutral-900">Gaps</h4>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {result.gaps.map((gap) => (
                  <li key={gap}>{gap}</li>
                ))}
              </ul>
            </section>
          )}
          {result.rawFallbackText && (
            <details className="pt-1">
              <summary className="cursor-pointer text-xs text-neutral-500">
                Original specialist note
              </summary>
              <div className="mt-2">
                <AssistantResponse
                  content={result.rawFallbackText}
                  isStreaming={false}
                  showSpeechPlayback={false}
                />
              </div>
            </details>
          )}
        </section>
      ) : (
        agent.summary && (
          <section aria-live={agent.status === "running" ? "polite" : undefined}>
            <h4 className="font-medium text-neutral-900">
              {agent.status === "completed" || agent.status === "idle"
                ? "Output"
                : agent.status === "timed_out"
                  ? "Timed out"
                  : "Current output"}
            </h4>
            <div className="agent-trace-output mt-1 max-h-[min(70vh,42rem)] overflow-auto bg-white px-3 py-2.5">
              <AssistantResponse
                content={agent.summary}
                isStreaming={agent.status === "running"}
                showSpeechPlayback={false}
              />
            </div>
          </section>
        )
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
  const liveDecisions = swarm.messages
    .filter((message) => message.kind === "decision")
    .map((message) => message.content)
    .slice(0, 6);
  const decisions = swarm.digest?.agreedDecisions.length
    ? swarm.digest.agreedDecisions.map((item) => `${item.topic}: ${item.decision}`)
    : liveDecisions;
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
      className="mt-3 max-w-2xl space-y-2 rounded-lg border border-neutral-200 bg-white/70 px-3 py-2.5 text-xs text-neutral-700"
    >
      {decisions.length > 0 && (
        <div>
          <h3 className="font-medium text-neutral-900">Agreed constraints</h3>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            {decisions.map((decision, index) => (
              <li key={`${index}-${decision}`}>{decision}</li>
            ))}
          </ul>
        </div>
      )}
      {resolved.length > 0 && (
        <div>
          <h3 className="font-medium text-neutral-900">Resolved conflicts</h3>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            {resolved.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}
      {caveats.length > 0 && (
        <div>
          <h3 className="font-medium text-neutral-900">Caveats</h3>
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

export function AgentSwarmPanel({
  swarm,
  elapsedSeconds = 0,
  defaultExpanded = true,
  showCompletionDuration = true,
  collapseAfterResponse = false,
  activities,
}: AgentSwarmPanelProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded && swarm.phase !== "synthesizing");
  const [isCoordinationExpanded, setIsCoordinationExpanded] = useState(false);
  const [expandedAgents, setExpandedAgents] = useState<Set<string>>(() => new Set());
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
      (message.round > 1 && message.kind !== "verification" && message.kind !== "followup")
  ).length;
  const updateCount = coordinationMessages.filter((message) => message.kind === "update").length;
  const followupCount = coordinationMessages.filter(
    (message) => message.kind === "followup"
  ).length;
  const reconciliationCount = coordinationMessages.filter(
    (message) => message.kind === "reconciliation"
  ).length;
  const isTerminalRun = ["completed", "failed", "cancelled"].includes(swarm.phase);
  const animationState: ThinkingAnimationState =
    swarm.phase === "planning"
      ? "planning"
      : swarm.phase === "spawning" || swarm.phase === "deliberating" || swarm.phase === "handoffs"
        ? "working"
        : swarm.phase === "verifying"
          ? "verifying"
          : swarm.phase === "synthesizing"
            ? "synthesizing"
            : swarm.phase === "completed"
              ? "complete"
              : swarm.phase === "cancelled"
                ? "stopped"
                : swarm.phase === "failed"
                  ? "error"
                  : "thinking";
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
  const completionLabel =
    swarm.phase === "completed"
      ? [
          showCompletionDuration ? `Thought for ${elapsed}s` : "",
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
          <p className="px-1 py-2 text-sm text-neutral-500" aria-live="polite">
            {completionLabel}
          </p>
          <ActivityTimeline activities={activities} />
          <CoordinationSummary swarm={swarm} />
        </>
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
            className="mb-2 inline-flex min-w-0 items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-700 transition-colors hover:border-blue-300 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <TosaraThinkingAnimation
              size="compact"
              state={animationState}
              label={completionLabel}
            />
            <span className="truncate">{completionLabel}</span>
            <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-xs tabular-nums">
              {countLabel}
            </span>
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
                        data-agent-status={agent.status}
                        data-review-status={agent.reviewStatus ?? "none"}
                        aria-label={`${agent.name}; ${statusLabel(agent.status, agent.reviewStatus)}`}
                        className="group flex w-fit max-w-full cursor-pointer list-none items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700"
                      >
                        {agent.status === "running" && <SubagentMatrixIndicator />}
                        <AgentState status={agent.status} reviewStatus={agent.reviewStatus} />
                        <span data-testid="chat-agent-archetype" className="shrink-0 text-xs font-semibold text-neutral-700">
                          {agent.archetype ? archetypeLabel(agent.archetype) : "General"}
                        </span>
                        <span className="min-w-0 truncate">{agent.name}</span>
                        {agent.recoveryStatus && (
                          <span
                            className="shrink-0 text-[11px] text-neutral-500"
                            data-testid="chat-agent-recovery-status"
                          >
                            {agent.recoveryStatus === "primary_model"
                              ? "Recovered on primary model"
                              : "Recovered after retry"}
                          </span>
                        )}
                        {toolActivity && (
                          <span
                            className="inline-flex min-w-0 flex-1 items-center gap-1.5 truncate rounded-full bg-emerald-50 px-2 py-0.5 text-left text-xs font-medium text-emerald-800"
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
                            className="shrink-0 rounded-full border border-neutral-300 bg-neutral-50 px-2 py-0.5 text-xs tabular-nums text-neutral-700"
                            data-testid="chat-agent-tool-summary"
                          >
                            {toolSummary.partialEvidence
                              ? `${toolSummary.calls} ${toolSummary.calls === 1 ? "check" : "checks"} · partial evidence`
                              : `${toolSummary.calls} ${toolSummary.calls === 1 ? "check" : "checks"} · ${toolSummary.grounded} grounded`}
                          </span>
                        )}
                        {agent.specialistResult && (
                          <>
                            <span className="min-w-0 flex-1 truncate text-xs text-neutral-600">
                              {agent.specialistResult.headline}
                            </span>
                            <span className="shrink-0 text-[11px] text-neutral-500">
                              {agent.specialistResult.confidence} ·{" "}
                              {agent.specialistResult.unverifiedAssumptionsCount} assumption
                              {agent.specialistResult.unverifiedAssumptionsCount === 1 ? "" : "s"}
                              {agent.specialistResult.hasBlockingGap ? " · gap" : ""}
                            </span>
                          </>
                        )}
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
                          className={`shrink-0 text-neutral-400 transition-transform ${expandedAgents.has(agent.id) ? "rotate-180" : ""}`}
                        />
                      </button>
                      <div
                        className="chat-activity-collapse"
                        data-open={expandedAgents.has(agent.id)}
                        aria-hidden={!expandedAgents.has(agent.id)}
                      >
                        <div>
                          <AgentTrace agent={agent} swarm={swarm} />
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
                <h3 className="font-serif text-base font-normal tracking-tight text-neutral-900">
                  Agent coordination
                </h3>
                <span className="text-[13px] font-medium tabular-nums text-neutral-600">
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
                    <h4 className="text-xs font-medium tracking-wide text-neutral-500">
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
                                <span className="max-w-full truncate text-sm text-neutral-700">
                                  Coordinator update
                                </span>
                              ) : message.kind === "reconciliation" ? (
                                <>
                                  <span className="max-w-full truncate text-xs font-medium text-neutral-600">
                                    Reconciling disagreement
                                  </span>
                                  <span className="text-neutral-400" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="max-w-full truncate text-sm text-neutral-700">
                                    Sara
                                  </span>
                                  <ArrowRight
                                    size={14}
                                    className="shrink-0 text-neutral-500"
                                    aria-hidden="true"
                                  />
                                  <span className="max-w-full truncate text-sm text-neutral-700">
                                    {coordinationAgentName(message.to, swarm.agents)}
                                  </span>
                                </>
                              ) : message.from === "Sara" ? (
                                <>
                                  <span className="max-w-full truncate text-sm text-neutral-700">
                                    Sara
                                  </span>
                                  <ArrowRight
                                    size={14}
                                    className="shrink-0 text-neutral-500"
                                    aria-hidden="true"
                                  />
                                  <span className="max-w-full truncate text-sm text-neutral-700">
                                    {coordinationAgentName(message.to, swarm.agents)}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <span className="max-w-full truncate text-sm text-neutral-700">
                                    {message.kind === "verification"
                                      ? "Sara’s verifier"
                                      : coordinationAgentName(message.from, swarm.agents)}
                                  </span>
                                  {message.kind !== "verification" && (
                                    <>
                                      <ArrowRight
                                        size={14}
                                        className="shrink-0 text-neutral-500"
                                        aria-hidden="true"
                                      />
                                      <span className="max-w-full truncate text-sm text-neutral-700">
                                        {coordinationAgentName(message.to, swarm.agents)}
                                      </span>
                                    </>
                                  )}
                                </>
                              )}
                              {statusLabel && (
                                <span
                                  className="text-xs text-neutral-500"
                                  role={message.status === "failed" ? "status" : undefined}
                                >
                                  {statusLabel}
                                </span>
                              )}
                            </div>
                            {message.kind !== "reconciliation" && (
                              <div className="mt-1.5 min-w-0 text-sm leading-6 text-neutral-700">
                                <AssistantResponse
                                  content={message.content}
                                  isStreaming={false}
                                  showSpeechPlayback={false}
                                />
                              </div>
                            )}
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
              className="mt-3 inline-flex items-center gap-1.5 px-1 py-1 text-sm text-neutral-500 transition-colors hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700"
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
            <p className="mt-2 px-1 text-sm text-neutral-500" aria-live="polite">
              {completionLabel}
            </p>
          )}
        </>
      )}
    </section>
  );
}
