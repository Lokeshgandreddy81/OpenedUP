import React, { useEffect, useMemo, useRef, useState } from "react";
import { LoaderCircle, X } from "lucide-react";
import type { ChatSubagentNode } from "@charan-interiors/contracts";
import { SubagentProgressIndicator } from "./SubagentProgressIndicator";
import { formatSubagentDuration } from "./subagentDuration";

interface SubagentLifecycleDockProps {
  swarmId: string;
  agents: ChatSubagentNode[];
  onSelectAgent: (agentId: string) => void;
  onInspectAgent?: (swarmId: string, agentId: string) => void;
  onCancelAgent: (swarmId: string, agentId: string) => Promise<boolean>;
}

function formatElapsed(startedAt: number | undefined, now: number) {
  if (typeof startedAt !== "number") return "—";
  return formatSubagentDuration((now - startedAt) / 1_000);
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
    <div ref={rootRef} data-component="session-activity-chips" className="relative mx-auto mb-1.5 flex w-[min(800px,calc(100%-2.5rem))] justify-start">
      {isOpen && (
        <div
          role="dialog"
          aria-label="Running subagents"
          id="subagent-lifecycle-popover"
          data-testid="subagent-lifecycle-popover"
          data-component="session-activity-panel"
          className="absolute bottom-full left-0 z-30 mb-2 grid max-h-[min(270px,70vh)] w-max min-w-[240px] max-w-[min(360px,calc(100vw-56px))] grid-cols-[16px_auto_minmax(0,1fr)_auto] content-start gap-x-1.5 overflow-y-auto rounded-[10px] border border-neutral-200 bg-white p-1 shadow-lg animate-in fade-in slide-in-from-bottom-1 duration-150 dark:border-neutral-700 dark:bg-neutral-900 motion-reduce:animate-none"
        >
          <ul className="col-span-4 grid grid-cols-[16px_auto_minmax(0,1fr)_auto] content-start gap-x-1.5">
            {runningAgents.map((agent) => {
              const age = formatElapsed(agent.startedAt, now);
              const isStopping = stoppingAgentIds.has(agent.id);
              const archetype = agent.archetype
                ? agent.archetype.charAt(0).toUpperCase() + agent.archetype.slice(1)
                : "General";
              return (
                <li key={agent.id} data-agent-id={agent.id} className="group col-span-4 grid min-h-8 min-w-0 grid-cols-subgrid items-center rounded-[4px] px-1 py-1 hover:bg-neutral-100 focus-within:bg-neutral-100 dark:hover:bg-neutral-800 dark:focus-within:bg-neutral-800 [@media(hover:none)]:min-h-11">
                  <SubagentProgressIndicator testId="subagent-dock-spinner" />
                  <button
                    type="button"
                    className="col-span-2 flex min-w-0 items-center gap-2 text-left text-[13px] leading-5 tracking-[-0.04px] text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 dark:text-neutral-100"
                    aria-label={`Open ${agent.name} activity`}
                    onClick={() => {
                      setIsOpen(false);
                      onSelectAgent(agent.id);
                      onInspectAgent?.(swarmId, agent.id);
                    }}
                  >
                    <span className="h-5 shrink-0 font-[530]">{archetype}</span>
                    <span className="min-w-0 flex-1 truncate font-[440] text-neutral-600 dark:text-neutral-300">
                      {agent.name}
                    </span>
                  </button>
                  <span className="col-start-4 grid min-w-7 justify-items-end" data-slot="session-activity-end">
                    <span
                      data-slot="session-activity-elapsed"
                      aria-label={age === "—" ? "Run duration unavailable" : `Running for ${age}`}
                      className="col-start-1 row-start-1 whitespace-nowrap text-[11px] tabular-nums text-neutral-500 group-hover:invisible group-focus-within:invisible dark:text-neutral-400 [@media(hover:none)]:visible"
                    >
                      {age}
                    </span>
                    <button
                      type="button"
                      aria-label={isStopping ? `Stopping ${agent.name}` : `Terminate ${agent.name}`}
                      title="Terminate subagent"
                      disabled={isStopping}
                      onClick={() => void stopAgent(agent.id)}
                      data-slot="session-activity-stop"
                      className="invisible col-start-1 row-start-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-neutral-500 opacity-0 transition-[opacity,visibility] hover:bg-red-50 hover:text-red-700 focus-visible:visible focus-visible:opacity-100 focus-visible:outline-none disabled:cursor-wait disabled:opacity-60 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 dark:hover:bg-red-950 dark:hover:text-red-300 [@media(hover:none)]:visible [@media(hover:none)]:h-11 [@media(hover:none)]:w-11 [@media(hover:none)]:opacity-100"
                    >
                      {isStopping ? <LoaderCircle size={14} className="animate-spin motion-reduce:animate-none" /> : <X size={14} />}
                    </button>
                  </span>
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
        data-expanded={isOpen || undefined}
        data-testid="subagent-lifecycle-dock"
        onClick={() => setIsOpen((open) => !open)}
        data-component="session-activity-chip"
        data-composer-pill
        className="inline-flex h-8 min-w-0 max-w-full items-center gap-1.5 rounded-[8px] border-[0.5px] border-transparent bg-white px-2 text-[13px] font-[440] leading-5 tracking-[-0.04px] text-neutral-900 shadow-[var(--v2-elevation-raised,0_1px_3px_rgba(0,0,0,0.12))] transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 [@media(hover:none)]:min-h-11"
      >
        <span data-composer-pill-icon className="flex h-4 w-4 shrink-0 items-center justify-center"><SubagentProgressIndicator testId="subagent-dock-spinner" /></span>
        <span className="min-w-0 truncate tabular-nums">{countLabel}</span>
      </button>
    </div>
  );
}
