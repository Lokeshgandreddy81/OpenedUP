import React, { useState } from "react";
import type {
  ChatSwarmState,
  ChatSubagentNode,
  ChatSubagentStatus,
} from "@charan-interiors/contracts";
import { ArrowRight, Check, ChevronDown, Loader2, Network, XCircle } from "lucide-react";
import { AssistantResponse } from "./AssistantResponse";

interface AgentSwarmPanelProps {
  swarm: ChatSwarmState;
  elapsedSeconds?: number;
  isArchived?: boolean;
  defaultExpanded?: boolean;
}

const PHASE_LABELS: Record<ChatSwarmState["phase"], string> = {
  planning: "Planning work",
  spawning: "Agents working in parallel",
  deliberating: "Reviewing each other’s findings",
  handoffs: "Resolving specialist handoffs",
  synthesizing: "Coordinator assembling the answer",
  completed: "Analysis complete",
  failed: "Run failed",
  cancelled: "Run cancelled",
};

function statusBadge(status: ChatSubagentStatus) {
  switch (status) {
    case "running":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-2 py-0.5 text-[10px] font-medium text-neutral-700">
          <Loader2 size={10} className="animate-spin" aria-hidden="true" />
          Running
        </span>
      );
    case "completed":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-2 py-0.5 text-[10px] font-medium text-neutral-700">
          <Check size={10} strokeWidth={2.5} aria-hidden="true" />
          Complete
        </span>
      );
    case "failed":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-neutral-100 px-2 py-0.5 text-[10px] font-medium text-neutral-700">
          <XCircle size={10} aria-hidden="true" />
          Failed
        </span>
      );
    case "cancelled":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-100 px-2 py-0.5 text-[10px] font-medium text-neutral-600">
          <XCircle size={10} aria-hidden="true" />
          Cancelled
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[10px] font-medium text-neutral-500">
          Queued
        </span>
      );
  }
}

function AgentSession({ agent }: { agent: ChatSubagentNode }) {
  const reviewLabel = {
    pending: "Peer review in progress",
    completed: "Peer review complete",
    failed: "Peer review failed",
    not_required: "Peer review not required",
  } as const;

  return (
    <section aria-label={`${agent.name} report`} className="min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-neutral-200 pb-3">
        <div className="min-w-0">
          <h4 className="font-serif text-[17px] font-normal tracking-tight text-neutral-950">
            {agent.name}
          </h4>
          <p className="mt-0.5 text-xs text-neutral-500">{agent.role}</p>
        </div>
        <div className="flex items-center gap-2">
          {statusBadge(agent.status)}
          {typeof agent.durationMs === "number" && (
            <span className="font-mono text-[10px] tabular-nums text-neutral-400">
              {(agent.durationMs / 1000).toFixed(1)}s
            </span>
          )}
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-neutral-200 bg-white px-3 py-2.5">
        <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-400">
          Assigned work
        </div>
        <p className="mt-1 text-xs leading-relaxed text-neutral-700">{agent.objective}</p>
      </div>

      <div className="mt-3">
        <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-400">
          Agent report
        </div>
        {agent.reviewStatus && (
          <p
            role={agent.reviewStatus === "failed" ? "status" : undefined}
            className={`mb-2 text-[11px] ${agent.reviewStatus === "failed" ? "text-amber-700" : "text-neutral-500"}`}
          >
            {reviewLabel[agent.reviewStatus]}
          </p>
        )}
        {agent.summary ? (
          <AssistantResponse
            content={agent.summary}
            isStreaming={agent.status === "running"}
            showSpeechPlayback={false}
          />
        ) : (
          <div className="flex items-center gap-2 py-2 text-xs text-neutral-500">
            {agent.status === "running" && (
              <Loader2 size={12} className="animate-spin" aria-hidden="true" />
            )}
            <span>
              {agent.status === "failed"
                ? "This agent did not return a report."
                : "The agent is working on this assignment."}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}

export function AgentSwarmPanel({
  swarm,
  elapsedSeconds = 0,
  isArchived = false,
  defaultExpanded = true,
}: AgentSwarmPanelProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const completedCount = swarm.agents.filter((agent) => agent.status === "completed").length;
  const failedCount = swarm.agents.filter((agent) => agent.status === "failed").length;
  const totalCount = swarm.agents.length;
  const selectedAgent =
    swarm.agents.find((agent) => agent.id === selectedAgentId) ?? swarm.agents[0] ?? null;
  const selectedMessages = selectedAgent
    ? swarm.messages.filter(
        (message) => message.from === selectedAgent.id || message.to === selectedAgent.id
      )
    : swarm.messages;
  const selectedToolEvents = selectedAgent
    ? swarm.toolEvents.filter((event) => event.agentId === selectedAgent.id)
    : [];
  const displaySeconds = Math.floor(elapsedSeconds);
  const elapsed = `${String(Math.floor(displaySeconds / 60)).padStart(2, "0")}:${String(
    displaySeconds % 60
  ).padStart(2, "0")}`;
  const agentNameById = new Map<string, string>(
    swarm.agents.map((agent) => [agent.id, agent.name])
  );
  agentNameById.set("coordinator", "Coordinator");

  return (
    <section
      aria-label="Specialist analysis"
      data-testid="chat-agent-swarm"
      className="w-full overflow-hidden rounded-2xl border border-neutral-200 bg-white select-text"
    >
      <header className="flex items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50/80 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-800">
            <Network size={14} strokeWidth={1.8} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className="font-serif text-[17px] font-normal tracking-tight text-neutral-950">
                Specialist analysis
              </h3>
              <span className="inline-flex items-center rounded-full border border-neutral-200 bg-white px-2.5 py-0.5 text-[10px] font-medium text-neutral-600">
                {PHASE_LABELS[swarm.phase]}
              </span>
              {swarm.planningFallback && (
                <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-medium text-amber-800">
                  Default plan used
                </span>
              )}
            </div>
            {swarm.goal && <p className="mt-0.5 truncate text-xs text-neutral-500">{swarm.goal}</p>}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {totalCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] font-medium text-neutral-600 tabular-nums">
              <span className="font-semibold text-neutral-950">{completedCount}</span>
              <span className="text-neutral-400">/</span>
              <span>{totalCount} complete</span>
              {failedCount > 0 && (
                <span className="ml-1 text-amber-700">· {failedCount} failed</span>
              )}
            </span>
          )}
          {!isArchived && elapsedSeconds > 0 && (
            <span className="font-mono text-[10px] tabular-nums text-neutral-400">{elapsed}</span>
          )}
          <button
            type="button"
            onClick={() => setIsExpanded((previous) => !previous)}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? "Collapse agent run details" : "Expand agent run details"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:border-neutral-400 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700"
          >
            <ChevronDown
              size={13}
              aria-hidden="true"
              className={`transition-transform duration-200 motion-reduce:transition-none ${isExpanded ? "rotate-180" : ""}`}
            />
          </button>
        </div>
      </header>

      {isExpanded && (
        <div className="p-3 sm:p-4">
          {totalCount === 0 ? (
            <div className="flex min-h-20 items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50/70 px-4 py-3 text-xs text-neutral-600">
              <Loader2 size={14} className="animate-spin text-neutral-500" aria-hidden="true" />
              <div>
                <div className="font-medium text-neutral-800">Coordinator is planning the run</div>
                <p className="mt-0.5 leading-relaxed">
                  Specialist assignments will appear here as soon as they are ready.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-[minmax(180px,0.32fr)_minmax(0,1fr)]">
              <nav aria-label="Specialist agents" className="min-w-0 space-y-1.5">
                {swarm.agents.map((agent) => {
                  const selected = agent.id === selectedAgent?.id;
                  return (
                    <button
                      key={agent.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedAgentId(agent.id)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700 ${selected ? "border-neutral-300 bg-neutral-50" : "border-transparent bg-white hover:border-neutral-200 hover:bg-neutral-50/70"}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium text-neutral-900">
                          {agent.name}
                        </span>
                        {statusBadge(agent.status)}
                      </div>
                      <p className="mt-1 truncate text-[11px] text-neutral-500">{agent.role}</p>
                    </button>
                  );
                })}
              </nav>

              <div className="min-w-0 rounded-xl border border-neutral-200 bg-neutral-50/60 p-3 sm:p-4">
                {selectedAgent ? (
                  <AgentSession agent={selectedAgent} />
                ) : (
                  <p className="text-xs text-neutral-500">No specialist reports were created.</p>
                )}

                {selectedToolEvents.length > 0 && (
                  <div className="mt-4 border-t border-neutral-200 pt-3" aria-live="polite">
                    <h4 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-400">
                      Tool activity
                    </h4>
                    <ol className="space-y-2">
                      {selectedToolEvents.map((event) => (
                        <li
                          key={event.id}
                          className="flex items-start gap-2 text-xs text-neutral-700"
                        >
                          <span className="mt-0.5 shrink-0" aria-hidden="true">
                            {event.status === "running" ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : event.status === "completed" ? (
                              <Check size={12} />
                            ) : (
                              <XCircle size={12} />
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="font-medium">{event.toolName}</span>
                            <span className="ml-1 text-neutral-500">{event.summary}</span>
                          </span>
                          {typeof event.durationMs === "number" && (
                            <span className="ml-auto shrink-0 font-mono text-[10px] tabular-nums text-neutral-400">
                              {(event.durationMs / 1000).toFixed(1)}s
                            </span>
                          )}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {selectedMessages.length > 0 && (
                  <div className="mt-4 border-t border-neutral-200 pt-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h4 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-400">
                        Handoffs and peer review
                      </h4>
                      <span className="font-mono text-[10px] tabular-nums text-neutral-400">
                        {selectedMessages.length}{" "}
                        {selectedMessages.length === 1 ? "message" : "messages"}
                      </span>
                    </div>
                    <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                      {selectedMessages.map((message) => (
                        <article
                          key={message.id}
                          className="rounded-lg border border-neutral-200 bg-white px-3 py-2.5"
                        >
                          <div className="flex items-center gap-1.5 text-[10px] font-medium text-neutral-600">
                            <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-mono tabular-nums text-neutral-800">
                              R{message.round}
                              {message.status === "sent"
                                ? " · awaiting response"
                                : message.status === "failed"
                                  ? " · response failed"
                                  : ""}
                            </span>
                            <span className="truncate">
                              {agentNameById.get(message.from) ?? message.from}
                            </span>
                            <ArrowRight
                              size={11}
                              className="shrink-0 text-neutral-400"
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {agentNameById.get(message.to) ?? message.to}
                            </span>
                          </div>
                          <div className="mt-1.5 text-xs leading-relaxed text-neutral-700">
                            <AssistantResponse
                              content={message.content}
                              isStreaming={false}
                              showSpeechPlayback={false}
                            />
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
