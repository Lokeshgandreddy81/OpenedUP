import React, { useEffect, useMemo, useRef, useState } from "react";
import type { ChatSubagentNode } from "@charan-interiors/contracts";
import { SubagentMatrixIndicator } from "./AgentSwarmPanel";

interface SubagentLifecycleDockProps {
  swarmId: string;
  agents: ChatSubagentNode[];
  onSelectAgent: (agentId: string) => void;
  onInspectAgent?: (swarmId: string, agentId: string) => void;
  onCancelAgent: (swarmId: string, agentId: string) => Promise<boolean>;
}

function elapsedSeconds(startedAt: number, now: number) {
  return Math.max(0, Math.floor((now - startedAt) / 1_000));
}

export function SubagentLifecycleDock({
  swarmId,
  agents,
  onSelectAgent,
  onInspectAgent,
  onCancelAgent,
}: SubagentLifecycleDockProps) {
  const runningAgents = useMemo(
    () => agents.filter((agent) => agent.status === "running"),
    [agents]
  );
  const [isOpen, setIsOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [stoppingAgentIds, setStoppingAgentIds] = useState<Set<string>>(() => new Set());
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen || runningAgents.length === 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [isOpen, runningAgents.length]);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (runningAgents.length === 0) setIsOpen(false);
    setStoppingAgentIds((current) => {
      const next = new Set(
        [...current].filter((id) => runningAgents.some((agent) => agent.id === id))
      );
      return next.size === current.size ? current : next;
    });
  }, [runningAgents]);

  if (runningAgents.length === 0) return null;
  const countLabel = `${runningAgents.length} subagent${runningAgents.length === 1 ? "" : "s"}`;

  const stopAgent = async (agentId: string) => {
    if (stoppingAgentIds.has(agentId)) return;
    setStoppingAgentIds((current) => new Set(current).add(agentId));
    let accepted = false;
    try {
      accepted = await onCancelAgent(swarmId, agentId);
    } catch {
      // A settled or unavailable run should not interrupt the lead or sibling agents.
    }
    if (!accepted) {
      setStoppingAgentIds((current) => {
        const next = new Set(current);
        next.delete(agentId);
        return next;
      });
    }
  };

  return (
    <div ref={rootRef} className="relative mx-auto mb-1.5 w-[min(800px,calc(100%-2.5rem))]">
      {isOpen && (
        <div
          role="dialog"
          aria-label="Running subagents"
          id="subagent-lifecycle-popover"
          data-testid="subagent-lifecycle-popover"
          className="absolute bottom-full left-0 z-30 mb-3 w-[min(420px,calc(100vw-2.5rem))] overflow-hidden rounded-xl border border-neutral-200 bg-white p-1.5 shadow-xl animate-in fade-in slide-in-from-bottom-1 duration-150 dark:border-neutral-700 dark:bg-neutral-900 motion-reduce:animate-none"
        >
          <ul className="space-y-0.5">
            {runningAgents.map((agent) => {
              const startedAt = agent.startedAt;
              const age =
                typeof startedAt === "number" ? `${elapsedSeconds(startedAt, now)}s` : "—";
              const isStopping = stoppingAgentIds.has(agent.id);
              const archetype = agent.archetype
                ? agent.archetype.charAt(0).toUpperCase() + agent.archetype.slice(1)
                : "General";
              return (
                <li
                  key={agent.id}
                  className="group flex min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-neutral-50 focus-within:bg-neutral-50 dark:hover:bg-neutral-800 dark:focus-within:bg-neutral-800"
                >
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-neutral-100"
                    aria-label={`Open ${agent.name} activity`}
                    onClick={() => {
                      setIsOpen(false);
                      onSelectAgent(agent.id);
                      onInspectAgent?.(swarmId, agent.id);
                    }}
                  >
                    <SubagentMatrixIndicator />
                    <span className="shrink-0 font-semibold">{archetype}</span>
                    <span className="min-w-0 truncate text-neutral-600 dark:text-neutral-300">
                      {agent.name}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={isStopping ? `Stopping ${agent.name}` : `Terminate ${agent.name}`}
                    title="Terminate subagent"
                    disabled={isStopping}
                    onClick={() => void stopAgent(agent.id)}
                    className="inline-flex h-8 w-10 shrink-0 items-center justify-center rounded-md font-mono text-xs tabular-nums text-neutral-600 hover:bg-red-50 hover:text-red-700 focus-visible:bg-red-50 focus-visible:text-red-700 focus-visible:outline-none disabled:cursor-wait disabled:opacity-60 group-hover:text-red-700 group-focus-within:text-red-700 dark:text-neutral-300 dark:hover:bg-red-950 dark:hover:text-red-300 dark:focus-visible:bg-red-950 dark:focus-visible:text-red-300 dark:group-hover:text-red-300 dark:group-focus-within:text-red-300"
                  >
                    <span className="group-hover:hidden group-focus-within:hidden">
                      {isStopping ? "…" : age}
                    </span>
                    <span className="hidden text-base leading-none group-hover:inline group-focus-within:inline">
                      {isStopping ? "…" : "×"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-controls={isOpen ? "subagent-lifecycle-popover" : undefined}
        aria-label={`${isOpen ? "Hide" : "Show"} ${countLabel}`}
        data-testid="subagent-lifecycle-dock"
        onClick={() => setIsOpen((open) => !open)}
        className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 shadow-2xs transition-colors hover:border-neutral-300 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:border-neutral-600"
      >
        <SubagentMatrixIndicator />
        <span className="tabular-nums">{countLabel}</span>
      </button>
    </div>
  );
}
