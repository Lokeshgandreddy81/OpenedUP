import React, { useState } from "react";
import type { ProcessLifecyclePayload, LifecycleStateItem } from "@charan-interiors/contracts";

interface ProcessLifecycleRendererProps {
  data: ProcessLifecyclePayload;
}

export const ProcessLifecycleRenderer: React.FC<ProcessLifecycleRendererProps> = ({ data }) => {
  const {
    title = "Operating System Process Lifecycle",
    subtitle = "5-state process model",
    states = [],
    initialStateId = "ready",
  } = data;

  const [selectedStateId, setSelectedStateId] = useState<string>(
    initialStateId || (states[0]?.id ?? "ready")
  );

  const activeState = states.find((s) => s.id === selectedStateId) || states[0];

  return (
    <div className="w-full my-3.5 overflow-hidden rounded-2xl border-0 bg-[#f5f5f5] shadow-xs">
      {/* Subtle toolbar */}
      <div className="flex items-center justify-between min-h-[2.5rem] px-3.5 py-1.5 border-b border-neutral-200/60 bg-[#f5f5f5]">
        <span className="text-[11px] font-medium text-neutral-500 lowercase tracking-wide">
          {title ? title.toLowerCase() : "process lifecycle"}
        </span>
        <span className="text-[10.5px] font-medium text-neutral-400">
          {subtitle ? subtitle.toLowerCase() : "5-state model"}
        </span>
      </div>

      <div className="p-3 sm:p-3.5 space-y-3">
        {/* Interactive State Selector Surface */}
        <div className="rounded-xl bg-white p-2 shadow-2xs">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            {states.map((st: LifecycleStateItem) => {
              const isSelected = selectedStateId === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedStateId(st.id)}
                  className={`flex flex-col rounded-lg p-2 text-left transition-all cursor-pointer border-0 ${
                    isSelected
                      ? "bg-[#f5f5f5] text-neutral-900 ring-1 ring-neutral-300 font-semibold"
                      : "bg-transparent text-neutral-600 hover:bg-neutral-50"
                  }`}
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider block">
                    {st.name}
                  </span>
                  <span className="mt-0.5 text-[9.5px] leading-snug text-neutral-400 line-clamp-1">
                    {st.shortDesc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected State Inspection Drawer */}
        {activeState && (
          <div className="rounded-xl bg-white p-3 shadow-2xs space-y-2.5">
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
