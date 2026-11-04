import React, { useState, useMemo } from "react";
import type { ProcessLifecyclePayload, LifecycleStateItem } from "@charan-interiors/contracts";

interface ProcessLifecycleRendererProps {
  data: ProcessLifecyclePayload;
}

const STATE_DOTS: Record<string, string> = {
  new: "bg-[#4285F4]",
  ready: "bg-[#FF9900]",
  running: "bg-[#10A37F]",
  waiting: "bg-[#7C59F5]",
  terminated: "bg-[#64748B]",
};

export const ProcessLifecycleRenderer: React.FC<ProcessLifecycleRendererProps> = ({ data }) => {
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
      const transitionsTo = Array.isArray(rawTransitions) ? rawTransitions : [];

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
    if (initialStateId && states.some((s) => s.id === initialStateId.toLowerCase())) {
      return initialStateId.toLowerCase();
    }
    const readyState = states.find((s) => s.id === "ready");
    return readyState ? readyState.id : (states[0]?.id ?? "ready");
  });

  const activeState = states.find((s) => s.id === selectedStateId) || states[0];

  return (
    <div className="w-full my-3.5 overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-white to-sky-50/40 shadow-[0_8px_28px_rgba(15,23,42,0.06)]">
      {/* Subtle toolbar */}
      <div className="flex items-center justify-between min-h-[2.5rem] px-3.5 py-1.5 border-b border-neutral-200 bg-gradient-to-r from-sky-50 via-white to-violet-50">
        <span className="text-[11px] font-medium text-neutral-700 normal-case tracking-tight">
          {title ? title.toLowerCase() : "process lifecycle"}
        </span>
        <span className="text-[10.5px] font-medium text-neutral-400">
          {subtitle ? subtitle.toLowerCase() : "5-state model"}
        </span>
      </div>

      <div className="p-3 sm:p-3.5 space-y-3">
        {/* Interactive State Selector Surface */}
        <div className="rounded-xl border border-slate-100 bg-white p-2 shadow-2xs">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            {states.map((st: LifecycleStateItem) => {
              const isSelected = selectedStateId === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedStateId(st.id)}
                  className={`flex flex-col rounded-lg p-2 text-left transition-all cursor-pointer border ${
                    isSelected
                      ? "bg-neutral-50/80 text-neutral-900 border-neutral-300 font-semibold shadow-2xs"
                      : "bg-transparent text-neutral-600 border-transparent hover:bg-neutral-50"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                        STATE_DOTS[st.id] || "bg-neutral-400"
                      }`}
                    />
                    <span className="text-[11px] font-bold uppercase tracking-wider block">
                      {st.name}
                    </span>
                  </div>
                  <span className="mt-1 text-[9.5px] leading-snug text-neutral-400 line-clamp-1">
                    {st.shortDesc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected State Inspection Drawer */}
        {activeState && (
          <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-900">
                {activeState.name} State Details
              </span>
              <span className="text-[10.5px] text-neutral-400 font-medium">
                {activeState.shortDesc}
              </span>
            </div>

            <p className="text-[11.5px] text-neutral-600 leading-relaxed">
              {activeState.detailedExplanation}
            </p>

            {/* Context Attributes (PCB, Hardware) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {activeState.pcbContext && (
                <div className="rounded-lg bg-[#f5f5f5] p-2.5">
                  <span className="block text-[10px] font-medium text-neutral-400 uppercase tracking-wider">
                    pcb context
                  </span>
                  <span className="mt-0.5 block font-mono text-[11px] text-neutral-800">
                    {activeState.pcbContext}
                  </span>
                </div>
              )}

              {activeState.activeHardware && (
                <div className="rounded-lg bg-[#f5f5f5] p-2.5">
                  <span className="block text-[10px] font-medium text-neutral-400 uppercase tracking-wider">
                    active hardware / subsystem
                  </span>
                  <span className="mt-0.5 block font-mono text-[11px] text-neutral-800">
                    {activeState.activeHardware}
                  </span>
                </div>
              )}
            </div>

            {/* Transitions */}
            {activeState.transitionsTo && activeState.transitionsTo.length > 0 && (
              <div className="pt-1">
                <span className="block text-[10px] font-medium text-neutral-400 uppercase tracking-wider mb-1">
                  valid transitions
                </span>
                <div className="flex flex-wrap gap-1">
                  {activeState.transitionsTo.map((target, idx) => {
                    const targetId = typeof target === "string" ? target : target.targetStateId;
                    const event = typeof target === "string" ? "" : target.eventLabel;
                    return (
                      <span
                        key={`${targetId}-${idx}`}
                        className="rounded bg-[#f5f5f5] px-2 py-0.5 text-[10px] font-mono text-neutral-600"
                      >
                        &rarr; {targetId} {event ? `(${event})` : ""}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
