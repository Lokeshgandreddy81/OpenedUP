import React, { useState, useMemo, useId } from "react";
import type { ProcessLifecyclePayload, LifecycleStateItem } from "@charan-interiors/contracts";

interface ProcessLifecycleRendererProps {
  data: ProcessLifecyclePayload;
}

const STATE_COLORS: Record<string, string> = {
  new: "#4285F4",
  ready: "#B85C00",
  running: "#10A37F",
  waiting: "#7C59F5",
  terminated: "#EB3568",
};
const EXTRA_COLORS = ["#0078D5", "#F32E02", "#0089F4", "#736CD3"];
const NODE_WIDTH = 170;
const NODE_HEIGHT = 70;
const STATE_POSITIONS: Record<string, { x: number; y: number }> = {
  new: { x: 105, y: 80 },
  ready: { x: 330, y: 80 },
  running: { x: 555, y: 80 },
  terminated: { x: 780, y: 80 },
  waiting: { x: 555, y: 195 },
};

function normalizeTransitions(value: unknown): LifecycleStateItem["transitionsTo"] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((entry) => {
    const raw = typeof entry === "object" && entry !== null ? (entry as Record<string, unknown>) : null;
    const target = typeof entry === "string" ? entry : raw?.targetStateId ?? raw?.target_state_id ?? raw?.target ?? raw?.to ?? raw?.stateId ?? raw?.id;
    const targetStateId =
      typeof target === "string" || typeof target === "number"
        ? String(target).trim().toLowerCase()
        : "";

    // Ignore malformed model output rather than letting one bad edge crash the chat.
    if (!targetStateId) return [];

    const event = raw?.eventLabel ?? raw?.event_label ?? raw?.event ?? raw?.label;
    return [
      {
        targetStateId,
        eventLabel: typeof event === "string" ? event.trim() : "",
      },
    ];
  });
}

export const ProcessLifecycleRenderer: React.FC<ProcessLifecycleRendererProps> = ({ data }) => {
  const markerId = `lifecycle-arrow-${useId().replace(/:/g, "")}`;
  const {
    title = "Operating System Process Lifecycle",
    subtitle = "5-state process model",
    states: rawStates = [],
    initialStateId,
  } = data;

  // Resilient normalization of states
  const states = useMemo<LifecycleStateItem[]>(() => {
    let rawList: unknown[] = [];
    if (Array.isArray(rawStates)) {
      rawList = rawStates;
    } else if (rawStates && typeof rawStates === "object") {
      rawList = Object.entries(rawStates).map(([key, val]) => ({
        id: key,
        ...(typeof val === "object" && val !== null ? val : { shortDesc: String(val) }),
      }));
    }

    if (rawList.length === 0) {
      // Default canonical 5-state fallback
      rawList = [
        {
          id: "new",
          name: "New",
          shortDesc: "Process is being created",
          detailedExplanation:
            "The OS kernel allocates memory and creates the Process Control Block (PCB).",
        },
        {
          id: "ready",
          name: "Ready",
          shortDesc: "In memory waiting for CPU",
          detailedExplanation:
            "Process is in the ready queue waiting for the OS scheduler to dispatch it.",
        },
        {
          id: "running",
          name: "Running",
          shortDesc: "Executing instructions on CPU",
          detailedExplanation: "Process instructions are being actively executed by the CPU core.",
        },
        {
          id: "waiting",
          name: "Waiting",
          shortDesc: "Waiting for I/O or event",
          detailedExplanation:
            "Process is blocked waiting for an external I/O operation or system event.",
        },
        {
          id: "terminated",
          name: "Terminated",
          shortDesc: "Finished execution",
          detailedExplanation:
            "Process execution has finished; kernel reaps resources and deallocates PCB.",
        },
      ];
    }

    return rawList.map((st, idx) => {
      const raw = (typeof st === "object" && st !== null ? st : {}) as Record<string, unknown>;
      const id = String(raw.id || raw.state || raw.name || `state_${idx + 1}`).toLowerCase();
      const name = String(raw.name || raw.state || raw.title || id.toUpperCase());
      const shortDesc = String(
        raw.shortDesc || raw.short_desc || raw.description || raw.summary || ""
      );
      const detailedExplanation = String(
        raw.detailedExplanation ||
          raw.detailed_explanation ||
          raw.explanation ||
          raw.details ||
          raw.description ||
          shortDesc ||
          "State active in kernel."
      );
      const pcbContext =
        raw.pcbContext || raw.pcb_context || raw.pcb || raw.pcbDetails
          ? String(raw.pcbContext || raw.pcb_context || raw.pcb || raw.pcbDetails)
          : undefined;
      const activeHardware =
        raw.activeHardware || raw.active_hardware || raw.hardware
          ? String(raw.activeHardware || raw.active_hardware || raw.hardware)
          : undefined;
      const rawTransitions =
        raw.transitionsTo ||
        raw.transitions_to ||
        raw.transitions ||
        raw.nextStates ||
        raw.next_states;
      const transitionsTo = normalizeTransitions(rawTransitions);

      return {
        id,
        name,
        shortDesc,
        detailedExplanation,
        pcbContext,
        activeHardware,
        transitionsTo,
      };
    });
  }, [rawStates]);

  const [selectedStateId, setSelectedStateId] = useState<string>(() => {
    const normalizedInitialStateId =
      typeof initialStateId === "string" ? initialStateId.toLowerCase() : "";
    if (normalizedInitialStateId && states.some((s) => s.id === normalizedInitialStateId)) {
      return normalizedInitialStateId;
    }
    const readyState = states.find((s) => s.id === "ready");
    return readyState ? readyState.id : (states[0]?.id ?? "ready");
  });

  const activeState = states.find((s) => s.id === selectedStateId) || states[0];

  const transitionEdges = states.flatMap((state) =>
    (state.transitionsTo ?? []).map((transition) => ({
      from: state.id,
      to: transition.targetStateId.toLowerCase(),
      event: transition.eventLabel,
    }))
  );
  const hasDefinedTransitions = transitionEdges.length > 0;
  const edges = hasDefinedTransitions
    ? transitionEdges
    : [
        { from: "new", to: "ready", event: "Admitted" },
        { from: "ready", to: "running", event: "Dispatched" },
        { from: "running", to: "waiting", event: "I/O wait" },
        { from: "waiting", to: "ready", event: "I/O complete" },
        { from: "running", to: "ready", event: "Preempted" },
        { from: "running", to: "terminated", event: "Exit" },
      ];
  const positions = new Map(
    states.map((state, index) => [
      state.id,
      STATE_POSITIONS[state.id] ?? { x: 105 + (index % 4) * 225, y: 220 + Math.floor(index / 4) * 110 },
    ])
  );
  const getStateColor = (id: string) => {
    const stateIndex = states.findIndex((state) => state.id === id);
    return STATE_COLORS[id] ?? EXTRA_COLORS[Math.max(0, stateIndex) % EXTRA_COLORS.length];
  };

  return (
    <section className="my-6 w-full py-1" aria-label="Process lifecycle">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-[16px] font-semibold tracking-[-0.02em] text-neutral-900">
          {title || "Process lifecycle"}
        </h3>
        <span className="text-[13px] font-medium text-neutral-500">
          {subtitle || "5-state process model"}
        </span>
      </header>

      <div className="mt-5 overflow-x-auto pb-2" aria-label="Interactive process state diagram">
        <svg
          viewBox="0 0 900 270"
          role="group"
          aria-label="Process lifecycle diagram. Select a state to inspect its kernel and PCB details."
          className="h-auto w-full min-w-[720px] overflow-visible"
        >
          <defs>
            <marker id={markerId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#64748B" />
            </marker>
          </defs>

          {edges.map((edge, index) => {
            const from = positions.get(edge.from);
            const to = positions.get(edge.to);
            if (!from || !to) return null;

            let path: string;
            if (edge.from === "running" && edge.to === "ready") {
              path = `M ${from.x} ${from.y - NODE_HEIGHT / 2} C ${from.x - 55} 8 ${to.x + 65} 8 ${to.x} ${to.y - NODE_HEIGHT / 2}`;
            } else if (edge.from === "waiting" && edge.to === "ready") {
              path = `M ${from.x - NODE_WIDTH / 2} ${from.y} C ${from.x - 92} 250 ${to.x + 82} 250 ${to.x} ${to.y + NODE_HEIGHT / 2}`;
            } else if (to.y > from.y) {
              path = `M ${from.x} ${from.y + NODE_HEIGHT / 2 - 2} L ${to.x} ${to.y - NODE_HEIGHT / 2 - 7}`;
            } else {
              path = `M ${from.x + NODE_WIDTH / 2 - 7} ${from.y} L ${to.x - NODE_WIDTH / 2 - 8} ${to.y}`;
            }

            return (
              <path
                key={`${edge.from}-${edge.to}-${index}`}
                d={path}
                fill="none"
                stroke="#64748B"
                strokeWidth="3.5"
                strokeLinecap="round"
                markerEnd={`url(#${markerId})`}
                opacity="0.9"
              />
            );
          })}

          {edges.some((edge) => edge.from === "running" && edge.to === "ready") && (
            <text x="447" y="19" textAnchor="middle" fill="#475569" stroke="white" strokeWidth="5" paintOrder="stroke" fontSize="11" fontWeight="700" letterSpacing="0.7">
              PREEMPTION
            </text>
          )}
          {edges.some((edge) => edge.from === "waiting" && edge.to === "ready") && (
            <text x="429" y="258" textAnchor="middle" fill="#475569" stroke="white" strokeWidth="5" paintOrder="stroke" fontSize="11" fontWeight="700" letterSpacing="0.7">
              I/O COMPLETE
            </text>
          )}

          {states.map((state) => {
            const position = positions.get(state.id);
            if (!position) return null;
            const isSelected = state.id === selectedStateId;
            const color = getStateColor(state.id);
            const textColor = "#FFFFFF";

            return (
              <g
                key={state.id}
                role="button"
                aria-pressed={isSelected}
                aria-label={`${state.name}: ${state.shortDesc}`}
                tabIndex={0}
                onClick={() => setSelectedStateId(state.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelectedStateId(state.id);
                  }
                }}
                className="cursor-pointer outline-none"
              >
                {isSelected && (
                  <rect
                    x={position.x - NODE_WIDTH / 2 - 5}
                    y={position.y - NODE_HEIGHT / 2 - 5}
                    width={NODE_WIDTH + 10}
                    height={NODE_HEIGHT + 10}
                    rx="19"
                    fill={color}
                    opacity="0.16"
                  />
                )}
                <rect
                  x={position.x - NODE_WIDTH / 2}
                  y={position.y - NODE_HEIGHT / 2}
                  width={NODE_WIDTH}
                  height={NODE_HEIGHT}
                  rx="15"
                  fill={color}
                  className="transition-[filter] duration-150 hover:brightness-105"
                />
                <text
                  x={position.x}
                  y={position.y - 4}
                  textAnchor="middle"
                  fill={textColor}
                  fontSize="14.5"
                  fontWeight="700"
                  letterSpacing="0.2"
                  pointerEvents="none"
                >
                  {state.name.length > 21 ? `${state.name.slice(0, 19)}…` : state.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {activeState && (
        <div className="mt-2 max-w-3xl" aria-live="polite">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-[12px] font-semibold uppercase tracking-[0.1em]" style={{ color: getStateColor(activeState.id) }}>
              State details
            </span>
            <h4 className="text-[18px] font-semibold tracking-[-0.025em] text-neutral-900">
              {activeState.name}
            </h4>
          </div>

          <p className="mt-2 text-[14px] leading-6 text-neutral-700">
            {activeState.detailedExplanation}
          </p>

          {(activeState.pcbContext || activeState.activeHardware) && (
            <div className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {activeState.pcbContext && (
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-neutral-500">PCB context</p>
                  <p className="mt-1 text-[13px] leading-5 text-neutral-700">{activeState.pcbContext}</p>
                </div>
              )}
              {activeState.activeHardware && (
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-neutral-500">Active subsystem</p>
                  <p className="mt-1 text-[13px] leading-5 text-neutral-700">{activeState.activeHardware}</p>
                </div>
              )}
            </div>
          )}

          {activeState.transitionsTo?.length > 0 && (
            <div className="mt-4">
              <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-neutral-500">Next transitions</p>
              <ul className="mt-2 grid gap-x-8 gap-y-2 sm:grid-cols-2">
                {activeState.transitionsTo.map((transition, index) => {
                  const targetId = transition.targetStateId.toLowerCase();
                  const targetState = states.find((state) => state.id === targetId);
                  return (
                    <li key={`${targetId}-${index}`} className="flex items-baseline gap-2 text-[13px] leading-5">
                      <span aria-hidden="true" className="font-semibold" style={{ color: getStateColor(targetId) }}>→</span>
                      <span className="font-semibold text-neutral-800">{targetState?.name ?? transition.targetStateId}</span>
                      {transition.eventLabel && <span className="text-neutral-600">{transition.eventLabel}</span>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
