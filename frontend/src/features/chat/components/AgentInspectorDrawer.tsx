import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { ChatSubagentNode, ChatSwarmState } from "@charan-interiors/contracts";

interface AgentInspectorDrawerProps {
  swarm: ChatSwarmState;
  agent: ChatSubagentNode;
  onClose: () => void;
  onCancelAgent?: (swarmId: string, agentId: string) => Promise<boolean>;
  onResizeStart?: (event: React.PointerEvent<HTMLDivElement>) => void;
  onResizeByKeyboard?: (delta: number) => void;
  previewWidth?: number;
  previewMinWidth?: number;
  previewMaxWidth?: number;
}

function statusLabel(agent: ChatSubagentNode) {
  if (agent.status === "running") return "Thinking";
  if (agent.status === "idle") return "Ready for follow-up";
  if (agent.status === "cancelled") return "Stopped";
  if (agent.status === "timed_out") return "Timed out";
  if (agent.status === "failed" || agent.reviewStatus === "failed") return "Failed";
  if (agent.status === "completed") return "Complete";
  return agent.status.replaceAll("_", " ");
}

export function AgentInspectorDrawer({
  swarm,
  agent,
  onClose,
  onCancelAgent,
  onResizeStart,
  onResizeByKeyboard,
  previewWidth,
  previewMinWidth = 360,
  previewMaxWidth = 900,
}: AgentInspectorDrawerProps) {
  const drawerRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const [isMobileModal, setIsMobileModal] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const result = agent.specialistResult;
  const hasStructuredResult = result && result.parseStatus !== "prose_fallback";
  const activeToolEvent = swarm.toolEvents.find(
    (event) => event.agentId === agent.id && event.status === "running"
  );
  const takeaways = swarm.digest?.agentTakeaways
    .filter((item) => item.title === agent.name || item.archetype === agent.archetype)
    .slice(0, 3) ?? [];
  const elapsedSeconds =
    agent.status === "running"
      ? typeof agent.startedAt === "number"
        ? Math.max(0, Math.floor((now - agent.startedAt) / 1_000))
        : null
      : typeof agent.durationMs === "number"
        ? Math.floor(agent.durationMs / 1_000)
        : null;
  const elapsedLabel =
    elapsedSeconds === null
      ? null
      : `${String(Math.floor(elapsedSeconds / 60)).padStart(2, "0")}:${String(elapsedSeconds % 60).padStart(2, "0")}`;

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1279px)");
    const update = () => setIsMobileModal(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!isMobileModal) return;

    const drawer = drawerRef.current;
    if (!drawer) return;
    triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();

    // The pane is a fixed full-screen surface on narrow layouts. Inert every
    // sibling along its DOM path so background controls leave both tab and AT navigation.
    const previousInert = new Map<HTMLElement, boolean>();
    let current: HTMLElement = drawer;
    while (current.parentElement) {
      const parent = current.parentElement;
      for (const sibling of Array.from(parent.children)) {
        if (sibling === current || !(sibling instanceof HTMLElement)) continue;
        previousInert.set(sibling, sibling.inert);
        sibling.inert = true;
      }
      current = parent;
    }

    return () => {
      for (const [element, wasInert] of previousInert) element.inert = wasInert;
      if (triggerRef.current?.isConnected) triggerRef.current.focus();
    };
  }, [isMobileModal]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        return;
      }
      if (!isMobileModal || event.key !== "Tab") return;
      const drawer = drawerRef.current;
      if (!drawer) return;
      const focusable = Array.from(
        drawer.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.getClientRects().length > 0);
      if (focusable.length === 0) {
        event.preventDefault();
        drawer.focus();
        return;
      }
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && (document.activeElement === first || !drawer.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !drawer.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isMobileModal, onClose]);

  useEffect(() => {
    if (agent.status !== "running" || typeof agent.startedAt !== "number") return;
    const elapsedAtMount = Math.max(0, Date.now() - agent.startedAt);
    const monotonicStart = performance.now();
    setNow(agent.startedAt + elapsedAtMount);
    const timer = window.setInterval(() => {
      setNow(agent.startedAt! + elapsedAtMount + (performance.now() - monotonicStart));
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [agent.id, agent.startedAt, agent.status]);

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

  return (
      <aside
        ref={drawerRef}
        role={isMobileModal ? "dialog" : "region"}
        aria-modal={isMobileModal ? true : undefined}
        tabIndex={-1}
        aria-labelledby="agent-inspector-title"
        data-testid="agent-inspector-drawer"
        className="agent-preview-pane fixed inset-0 z-[70] flex min-h-0 flex-col border-l border-neutral-200 bg-white text-neutral-800 dark:border-neutral-200 dark:bg-white dark:text-neutral-800"
      >
        {onResizeStart && (
          <div
            role="separator"
            aria-label="Resize subagent preview"
            aria-orientation="vertical"
            aria-valuemin={previewMinWidth}
            aria-valuemax={previewMaxWidth}
            aria-valuenow={previewWidth ?? 560}
            tabIndex={0}
            onPointerDown={onResizeStart}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") {
                event.preventDefault();
                onResizeByKeyboard?.(24);
              } else if (event.key === "ArrowRight") {
                event.preventDefault();
                onResizeByKeyboard?.(-24);
              }
            }}
            className="agent-preview-resizer absolute inset-y-0 left-0 z-10 w-2 cursor-col-resize touch-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-400"
          />
        )}
        <header className="flex min-h-16 shrink-0 items-start justify-between gap-4 border-b border-neutral-100 px-5 py-4 dark:border-neutral-100 sm:px-7">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2 text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-500">
              <span className="truncate">{agent.archetype ?? "General"} · {statusLabel(agent)}</span>
              {elapsedLabel && (
                <span
                  role="timer"
                  aria-label={`${statusLabel(agent)} time ${elapsedLabel}`}
                  data-testid="agent-thinking-timer"
                  className="shrink-0 font-mono tabular-nums"
                >
                  {elapsedLabel}
                </span>
              )}
            </div>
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
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-neutral-200 text-neutral-600 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 dark:border-neutral-200 dark:text-neutral-700 dark:hover:bg-neutral-100"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 text-sm text-neutral-700 dark:text-neutral-800 sm:px-8">
          <div className="mx-auto max-w-3xl space-y-7">
            <div className="flex justify-end">
              <div className="max-w-[88%] rounded-2xl bg-neutral-100 px-4 py-3 text-neutral-800 dark:bg-neutral-100 dark:text-neutral-800">
                {agent.objective}
              </div>
            </div>

            {agent.handoffFrom?.length ? (
              <section aria-label="Handoff lineage">
                <h3 className="font-medium text-neutral-950 dark:text-neutral-950">Handoff lineage</h3>
                <ul className="mt-1 list-disc pl-5">
                  {agent.handoffFrom.slice(0, 4).map((agentId) => (
                    <li key={agentId}>{agentId === "coordinator" ? "Coordinator" : swarm.agents.find((item) => item.id === agentId || item.name === agentId)?.name ?? agentId}</li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section className="space-y-3" aria-label="Agent response" aria-live="polite">
              {agent.status === "running" && (
                <div className="mb-4 text-[13px] text-neutral-600 dark:text-neutral-600" role="status">
                  {activeToolEvent?.summary ?? "Thinking through the assignment…"}
                </div>
              )}
              {hasStructuredResult && result ? (
                <div className="space-y-4">
                  <p className="whitespace-pre-wrap leading-7">{result.conclusion || result.headline}</p>
                  {result.keyPoints.length > 0 && (
                    <ul className="list-disc space-y-2 pl-5 leading-6">
                      {result.keyPoints.map((point, index) => (
                        <li key={`${index}-${point.claim}`}>
                          {point.claim}{" "}
                          <span className="text-xs text-neutral-500 dark:text-neutral-600">
                            {point.basis} · {point.confidence}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {result.assumptions.length > 0 && (
                    <div><h3 className="font-medium text-neutral-950 dark:text-neutral-950">Assumptions</h3><ul className="mt-1 list-disc pl-5">{result.assumptions.map((value) => <li key={value}>{value}</li>)}</ul></div>
                  )}
                  {result.gaps.length > 0 && (
                    <div><h3 className="font-medium text-neutral-950 dark:text-neutral-950">Open questions</h3><ul className="mt-1 list-disc pl-5">{result.gaps.map((value) => <li key={value}>{value}</li>)}</ul></div>
                  )}
                </div>
              ) : result?.parseStatus === "prose_fallback" ? (
                <p className="text-sm text-neutral-500">The agent&apos;s answer could not be formatted.</p>
              ) : agent.summary ? (
                <p className="whitespace-pre-wrap leading-7">{agent.summary}</p>
              ) : agent.status === "running" ? (
                  null
              ) : (
                <p className="text-sm text-neutral-500">No answer was returned.</p>
              )}
            </section>
            {agent.recoveryStatus && (
              <p className="text-xs text-neutral-500">
                {agent.recoveryStatus === "primary_model" ? "Recovered on primary model" : "Recovered after retry"}
              </p>
            )}
            {takeaways.map((item, index) => (
              <section key={`${item.title}-${index}`}>
                <h3 className="font-medium text-neutral-950 dark:text-neutral-950">Takeaway</h3>
                <p className="mt-1">{item.takeaway}</p>
              </section>
            ))}
          </div>
        </div>

        {agent.status === "running" && (
          <footer className="shrink-0 border-t border-neutral-200 bg-white px-5 py-4 dark:border-neutral-200 dark:bg-white sm:px-7">
            {onCancelAgent && (
              <button
                type="button"
                disabled={isCancelling}
                onClick={() => void cancelAgent()}
                className="rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:opacity-50 dark:border-neutral-200 dark:text-neutral-700 dark:hover:bg-neutral-50"
              >
                {isCancelling ? "Stopping…" : "Stop agent"}
              </button>
            )}
            <textarea
              aria-label="Subagent composer is locked"
              disabled
              value="This agent is working independently…"
              readOnly
              rows={1}
              className="mt-3 block w-full resize-none rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-600 disabled:cursor-not-allowed disabled:opacity-100 dark:border-neutral-200 dark:bg-neutral-50 dark:text-neutral-600"
            />
          </footer>
        )}
        {agent.status !== "running" && (
          <footer className="shrink-0 border-t border-neutral-200 bg-white px-5 py-4 dark:border-neutral-200 dark:bg-white sm:px-7">
            <p className="mx-auto max-w-3xl text-xs text-neutral-500">This agent&apos;s preview is read-only.</p>
          </footer>
        )}
      </aside>
  );
}
