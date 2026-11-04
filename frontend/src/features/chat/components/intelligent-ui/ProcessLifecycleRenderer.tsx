import React, { useState } from "react";
import type { ProcessLifecyclePayload, LifecycleStateItem } from "@charan-interiors/contracts";
import { Activity, ArrowRight, CheckCircle, HardDrive, Cpu, Layers } from "lucide-react";

interface ProcessLifecycleRendererProps {
  data: ProcessLifecyclePayload;
}

export const ProcessLifecycleRenderer: React.FC<ProcessLifecycleRendererProps> = ({ data }) => {
  const {
    title = "Operating System Process Lifecycle",
    subtitle = "Interactive 5-State Process Model",
    states = [],
    initialStateId = "ready",
  } = data;

  const [selectedStateId, setSelectedStateId] = useState<string>(
    initialStateId || (states[0]?.id ?? "ready")
  );

  const activeState = states.find((s) => s.id === selectedStateId) || states[0];

  return (
    <div className="my-5 overflow-hidden rounded-2xl border border-neutral-200/90 bg-white shadow-xs">
      {/* Header */}
      <div className="border-b border-neutral-100 bg-neutral-50/80 px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity size={16} className="text-neutral-700" />
            <h3 className="text-[14px] font-semibold text-neutral-900">{title}</h3>
          </div>
          <span className="rounded-full bg-neutral-200/70 px-2.5 py-0.5 text-[11px] font-medium text-neutral-700">
            {subtitle}
          </span>
        </div>
      </div>

      <div className="p-5">
        <p className="mb-4 text-xs text-neutral-500">
          Click any process state below to inspect what the OS kernel, CPU, and Process Control Block (PCB) do:
        </p>

        {/* Visual Lifecycle State Graph */}
        <div className="mb-6 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {states.map((st: LifecycleStateItem) => {
            const isSelected = selectedStateId === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setSelectedStateId(st.id)}
                className={`flex flex-col items-start rounded-xl p-3 text-left transition-all duration-150 cursor-pointer border ${
                  isSelected
                    ? "border-neutral-900 bg-neutral-900 text-white shadow-sm ring-1 ring-neutral-900"
                    : "border-neutral-200 bg-neutral-50/70 text-neutral-800 hover:border-neutral-300 hover:bg-neutral-100"
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider">
                    {st.name}
                  </span>
                  {st.id === "terminated" ? (
                    <CheckCircle
                      size={13}
                      className={isSelected ? "text-white" : "text-neutral-400"}
                    />
                  ) : (
                    <Activity
                      size={13}
                      className={isSelected ? "text-emerald-400" : "text-neutral-400"}
                    />
                  )}
                </div>
                <span
                  className={`mt-1 text-[11px] leading-snug line-clamp-2 ${
                    isSelected ? "text-neutral-300" : "text-neutral-500"
                  }`}
                >
                  {st.shortDesc}
                </span>
              </button>
            );
          })}
        </div>

        {/* Deep State Exploration Panel */}
        {activeState && (
          <div className="rounded-xl border border-neutral-200 bg-neutral-50/50 p-4">
            <div className="flex items-center justify-between border-b border-neutral-200/60 pb-3">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-neutral-900 px-2.5 py-1 text-xs font-bold text-white uppercase tracking-wider">
                  {activeState.name} State
                </span>
                <span className="text-xs text-neutral-600 font-medium">
                  {activeState.shortDesc}
                </span>
              </div>
            </div>

            <div className="mt-3.5 space-y-3 text-xs leading-relaxed text-neutral-700">
              <p>{activeState.detailedExplanation}</p>

              {/* Context Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {activeState.pcbContext && (
                  <div className="flex items-start gap-2 rounded-lg border border-neutral-200 bg-white p-2.5">
                    <Layers size={14} className="mt-0.5 text-neutral-500 shrink-0" />
                    <div>
                      <span className="block text-[10.5px] font-semibold text-neutral-500 uppercase tracking-wider">
                        PCB (Process Control Block)
                      </span>
                      <span className="font-mono text-[11.5px] text-neutral-800">
                        {activeState.pcbContext}
                      </span>
                    </div>
                  </div>
                )}

                {activeState.activeHardware && (
                  <div className="flex items-start gap-2 rounded-lg border border-neutral-200 bg-white p-2.5">
                    {activeState.activeHardware.toLowerCase().includes("cpu") ? (
                      <Cpu size={14} className="mt-0.5 text-neutral-500 shrink-0" />
                    ) : (
                      <HardDrive size={14} className="mt-0.5 text-neutral-500 shrink-0" />
                    )}
                    <div>
                      <span className="block text-[10.5px] font-semibold text-neutral-500 uppercase tracking-wider">
                        Active Hardware / Subsystem
                      </span>
                      <span className="font-mono text-[11.5px] text-neutral-800">
                        {activeState.activeHardware}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* State Transitions */}
              {activeState.transitionsTo && activeState.transitionsTo.length > 0 && (
                <div className="pt-2">
                  <span className="block text-[11px] font-semibold text-neutral-600 uppercase tracking-wider mb-1.5">
                    Possible Outgoing Transitions:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {activeState.transitionsTo.map((trans, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs"
                      >
                        <span className="font-medium text-neutral-800">{trans.eventLabel}</span>
                        <ArrowRight size={12} className="text-neutral-400" />
                        <span className="rounded bg-neutral-100 px-1.5 py-0.2 font-mono text-[11px] font-bold text-neutral-900 uppercase">
                          {trans.targetStateId}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
