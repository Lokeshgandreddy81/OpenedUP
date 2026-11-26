import React, { useState } from "react";
import type { ChatSwarmState, ChatSubagentStatus } from "@charan-interiors/contracts";
import { ArrowRight, Check, ChevronDown, Loader2, Network, XCircle } from "lucide-react";

interface AgentSwarmPanelProps {
  swarm: ChatSwarmState;
  elapsedSeconds?: number;
  isArchived?: boolean;
  defaultExpanded?: boolean;
}

const PHASE_LABELS: Record<ChatSwarmState["phase"], string> = {
  planning: "Planning swarm",
  spawning: "Running specialists in parallel",
  deliberating: "Coordinating peer critique",
  synthesizing: "Synthesizing consensus",
  completed: "Swarm completed",
};

function statusBadge(status: ChatSubagentStatus) {
  switch (status) {
    case "running":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-neutral-100 px-2 py-0.5 text-[10px] font-medium text-neutral-800">
          <Loader2 size={10} className="animate-spin" aria-hidden="true" />
          Running
        </span>
      );
    case "completed":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-2 py-0.5 text-[10px] font-medium text-neutral-800">
          <Check size={10} strokeWidth={2.5} aria-hidden="true" />
          Done
        </span>
      );
    case "failed":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-neutral-100 px-2 py-0.5 text-[10px] font-medium text-neutral-700">
          <XCircle size={10} aria-hidden="true" />
          Failed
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

export function AgentSwarmPanel({
  swarm,
  elapsedSeconds = 0,
  isArchived = false,
  defaultExpanded = true,
}: AgentSwarmPanelProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const completedCount = swarm.agents.filter((a) => a.status === "completed").length;
  const totalCount = swarm.agents.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const displaySeconds = Math.floor(elapsedSeconds);
  const elapsed = `${String(Math.floor(displaySeconds / 60)).padStart(2, "0")}:${String(
    displaySeconds % 60
  ).padStart(2, "0")}`;

  const agentNameById = new Map<string, string>(swarm.agents.map((a) => [a.id, a.name]));
  agentNameById.set("coordinator", "Coordinator");

  return (
    <section
      aria-label="Multi-agent swarm coordination"
      data-testid="chat-agent-swarm"
      className="w-full rounded-2xl border border-neutral-200 bg-white p-4 select-text sm:p-5"
    >
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-neutral-50 text-neutral-900">
            <Network size={13} strokeWidth={2} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-serif text-[17px] font-normal tracking-tight text-neutral-950 leading-6">
                Agent Swarm
              </h3>
              <span className="inline-flex items-center rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[11px] font-medium text-neutral-600">
                {PHASE_LABELS[swarm.phase]}
              </span>
            </div>
            {swarm.goal && (
              <p className="truncate text-[12px] text-neutral-500 mt-0.5">{swarm.goal}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-700 tabular-nums">
            <span className="font-semibold text-neutral-950">{completedCount}</span>
            <span className="text-neutral-400">/</span>
            <span>{totalCount} agents</span>
          </span>
          {!isArchived && elapsedSeconds > 0 && (
            <span className="font-mono text-[11px] tabular-nums text-neutral-400">{elapsed}</span>
          )}
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? "Collapse swarm details" : "Expand swarm details"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:border-neutral-400 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700 cursor-pointer"
          >
            <ChevronDown
              size={13}
              aria-hidden="true"
              className={`transition-transform duration-200 motion-reduce:transition-none ${isExpanded ? "rotate-180" : ""}`}
            />
          </button>
        </div>
      </header>

      <div
        role="progressbar"
        aria-label="Swarm completion progress"
        aria-valuenow={progressPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100"
      >
        <div
          className="h-full rounded-full bg-neutral-900 transition-all duration-300 ease-out motion-reduce:transition-none"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {isExpanded && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {swarm.agents.map((agent) => (
              <div
                key={agent.id}
                className="rounded-xl border border-neutral-200 bg-neutral-50/50 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="truncate font-serif text-[15px] font-normal tracking-tight text-neutral-950">
                      {agent.name}
                    </h4>
                    <div className="truncate text-[11px] text-neutral-500">{agent.role}</div>
                  </div>
                  {statusBadge(agent.status)}
                </div>
                <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-neutral-600">
                  {agent.summary || agent.objective}
                </p>
                {typeof agent.durationMs === "number" && (
                  <div className="mt-1.5 text-[10px] font-mono tabular-nums text-neutral-400">
                    {(agent.durationMs / 1000).toFixed(1)}s
                  </div>
                )}
              </div>
            ))}
          </div>

          {swarm.messages.length > 0 && (
            <div className="rounded-xl border border-neutral-200 bg-neutral-50/40 p-3">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                Inter-Agent Coordination ({swarm.messages.length})
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {swarm.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-lg border border-neutral-200/80 bg-white px-3 py-2 text-[12px]"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-700">
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-900 tabular-nums">
                        R{msg.round}
                      </span>
                      <span className="font-semibold text-neutral-950">
                        {agentNameById.get(msg.from) ?? msg.from}
                      </span>
                      <ArrowRight size={11} className="text-neutral-400 shrink-0" />
                      <span className="text-neutral-700">
                        {agentNameById.get(msg.to) ?? msg.to}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] leading-relaxed text-neutral-600">
                      {msg.content}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
