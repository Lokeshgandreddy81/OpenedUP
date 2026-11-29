import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { ChatSubagentNode, ChatSwarmState } from "@charan-interiors/contracts";

interface AgentInspectorDrawerProps {
  swarm: ChatSwarmState;
  agent: ChatSubagentNode;
  onClose: () => void;
  onCancelAgent?: (swarmId: string, agentId: string) => Promise<boolean>;
}

function statusLabel(agent: ChatSubagentNode) {
  if (agent.status === "running") return "Running";
  if (agent.status === "idle") return "Ready for follow-up";
  if (agent.status === "cancelled") return "Stopped";
  if (agent.status === "timed_out") return "Timed out";
  if (agent.status === "failed" || agent.reviewStatus === "failed") return "Failed";
  if (agent.status === "completed") return "Complete";
  return agent.status.replaceAll("_", " ");
}

function participantName(agentId: string, agents: ChatSubagentNode[]) {
  if (agentId === "coordinator") return "Coordinator";
  if (agentId === "Sara") return "Sara";
  return agents.find((agent) => agent.id === agentId || agent.name === agentId)?.name ?? "Specialist";
}

export function AgentInspectorDrawer({
  swarm,
  agent,
  onClose,
  onCancelAgent,
}: AgentInspectorDrawerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const result = agent.specialistResult;
  const hasStructuredResult = result && result.parseStatus !== "prose_fallback";
  const toolSummary = agent.toolSummary;
  const relatedMessages = swarm.messages.filter(
    (message) =>
      message.kind === "handoff" &&
      (message.from === agent.id || message.to === agent.id || message.from === agent.name || message.to === agent.name)
  );

  useEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const cancelAgent = async () => {
    if (!onCancelAgent || agent.status !== "running" || isCancelling) return;
    setIsCancelling(true);
    try {
      await onCancelAgent(swarm.swarmId, agent.id);
    } catch {
      // A stale or unavailable cancellation should not disturb the active chat.
    } finally {
      setIsCancelling(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-end bg-black/30 sm:items-stretch sm:justify-end"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="agent-inspector-title"
        data-testid="agent-inspector-drawer"
        className="max-h-[86vh] w-full overflow-y-auto rounded-t-2xl border border-neutral-200 bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl dark:border-neutral-200 dark:bg-white sm:h-full sm:max-h-none sm:w-[min(30rem,calc(100vw-2rem))] sm:rounded-none sm:border-y-0 sm:border-r-0 sm:border-l"
      >
        <header className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">
              {agent.archetype ?? "General"} · {statusLabel(agent)}
            </p>
            <h2 id="agent-inspector-title" className="mt-1 truncate font-serif text-xl text-neutral-950 dark:text-neutral-950">
              {agent.name}
            </h2>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-700">{agent.role}</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close agent inspector"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-neutral-200 dark:text-neutral-700 dark:hover:bg-neutral-100"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="mt-5 space-y-5 text-sm text-neutral-700 dark:text-neutral-800">
          <section>
            <h3 className="font-medium text-neutral-950 dark:text-neutral-950">Assignment</h3>
            <p className="mt-1 whitespace-pre-wrap">{agent.objective}</p>
          </section>

          {(agent.startedAt || agent.durationMs !== undefined || agent.recoveryStatus) && (
            <section aria-label="Run details" className="flex flex-wrap gap-2 text-xs">
              {agent.startedAt !== undefined && (
                <span className="rounded-full border border-neutral-200 px-2 py-1 font-mono tabular-nums dark:border-neutral-200">
                  Started {new Date(agent.startedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" })}
                </span>
              )}
              {agent.durationMs !== undefined && (
                <span className="rounded-full border border-neutral-200 px-2 py-1 font-mono tabular-nums dark:border-neutral-200">
                  {Math.floor(agent.durationMs / 1_000)}s elapsed
                </span>
              )}
              {agent.recoveryStatus && (
                <span className="rounded-full border border-neutral-200 px-2 py-1 dark:border-neutral-200">
                  {agent.recoveryStatus === "primary_model" ? "Recovered on primary model" : "Recovered after retry"}
                </span>
              )}
            </section>
          )}

          {agent.handoffFrom?.length ? (
            <section>
              <h3 className="font-medium text-neutral-950 dark:text-neutral-950">Handoff lineage</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {agent.handoffFrom.slice(0, 4).map((agentId) => (
                  <li key={agentId}>{participantName(agentId, swarm.agents)}</li>
                ))}
              </ul>
            </section>
          ) : null}

          {relatedMessages.length > 0 && (
            <section>
              <h3 className="font-medium text-neutral-950 dark:text-neutral-950">Coordination</h3>
              <ul className="mt-1 space-y-1 text-xs text-neutral-600 dark:text-neutral-700">
                {relatedMessages.slice(0, 6).map((message) => (
                  <li key={message.id}>
                    {participantName(message.from, swarm.agents)} → {participantName(message.to, swarm.agents)} · {message.status ?? "sent"}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {toolSummary && (
            <section>
              <h3 className="font-medium text-neutral-950 dark:text-neutral-950">Workspace activity</h3>
              <p className="mt-1 text-sm">
                {toolSummary.calls} {toolSummary.calls === 1 ? "check" : "checks"} · {toolSummary.partialEvidence ? "partial evidence" : `${toolSummary.grounded} grounded`}
              </p>
            </section>
          )}

          {hasStructuredResult && result ? (
            <section className="space-y-3">
              <div>
                <h3 className="font-medium text-neutral-950 dark:text-neutral-950">Conclusion</h3>
                <p className="mt-1 whitespace-pre-wrap">{result.conclusion || result.headline}</p>
              </div>
              {result.keyPoints.length > 0 && (
                <div>
                  <h3 className="font-medium text-neutral-950 dark:text-neutral-950">Key findings</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-5">
                    {result.keyPoints.map((point, index) => (
                      <li key={`${index}-${point.claim}`}>{point.claim} <span className="text-xs text-neutral-500">{point.basis} · {point.confidence}</span></li>
                    ))}
                  </ul>
                </div>
              )}
              {result.assumptions.length > 0 && (
                <div><h3 className="font-medium text-neutral-950 dark:text-neutral-950">Assumptions</h3><ul className="mt-1 list-disc pl-5">{result.assumptions.map((value) => <li key={value}>{value}</li>)}</ul></div>
              )}
              {result.gaps.length > 0 && (
                <div><h3 className="font-medium text-neutral-950 dark:text-neutral-950">Gaps</h3><ul className="mt-1 list-disc pl-5">{result.gaps.map((value) => <li key={value}>{value}</li>)}</ul></div>
              )}
            </section>
          ) : result?.parseStatus === "prose_fallback" ? (
            <p className="text-xs text-neutral-500">Structured findings unavailable.</p>
          ) : agent.summary ? (
            <section>
              <h3 className="font-medium text-neutral-950 dark:text-neutral-950">Output</h3>
              <p className="mt-1 whitespace-pre-wrap">{agent.summary}</p>
            </section>
          ) : null}

          {swarm.digest?.agentTakeaways
            .filter((item) => item.title === agent.name || item.archetype === agent.archetype)
            .slice(0, 3)
            .map((item, index) => (
              <section key={`${item.title}-${index}`}>
                <h3 className="font-medium text-neutral-950 dark:text-neutral-950">Takeaway</h3>
                <p className="mt-1">{item.takeaway}</p>
              </section>
            ))}

          {swarm.digest?.agreedDecisions.length ? (
            <section>
              <h3 className="font-medium text-neutral-950 dark:text-neutral-950">Agreed decisions</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {swarm.digest.agreedDecisions.slice(0, 5).map((decision) => (
                  <li key={`${decision.topic}-${decision.decision}`}>{decision.topic}: {decision.decision}</li>
                ))}
              </ul>
            </section>
          ) : null}

          {swarm.digest?.unresolvedCaveats.length ? (
            <section>
              <h3 className="font-medium text-neutral-950 dark:text-neutral-950">Unresolved caveats</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {swarm.digest.unresolvedCaveats.slice(0, 5).map((caveat) => (
                  <li key={caveat}>{caveat}</li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        {agent.status === "running" && onCancelAgent && (
          <footer className="mt-6 border-t border-neutral-200 pt-4 dark:border-neutral-200">
            <button
              type="button"
              disabled={isCancelling}
              onClick={() => void cancelAgent()}
              className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:opacity-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
            >
              {isCancelling ? "Stopping…" : "Terminate this subagent"}
            </button>
          </footer>
        )}
      </aside>
    </div>,
    document.body
  );
}
