import React, { useState } from "react";
import type { ExecutionPipelinePayload, ExecutionPipelineStage } from "@charan-interiors/contracts";
import { ArrowDown, Check, Code, Cpu, FileCode, Layers, Terminal, AlertTriangle } from "lucide-react";

interface ExecutionPipelineRendererProps {
  data: ExecutionPipelinePayload;
}

const STAGE_ICONS: Record<string, React.ReactNode> = {
  source: <FileCode size={16} className="text-blue-600" />,
  bytecode: <Layers size={16} className="text-purple-600" />,
  interpreter: <Terminal size={16} className="text-amber-600" />,
  machine: <Code size={16} className="text-rose-600" />,
  cpu: <Cpu size={16} className="text-emerald-600" />,
};

export const ExecutionPipelineRenderer: React.FC<ExecutionPipelineRendererProps> = ({ data }) => {
  const {
    title = "Execution Architecture Pipeline",
    technology = "Python (CPython 3.12+)",
    stages = [],
    criticalInsight,
  } = data;

  const [selectedStageIndex, setSelectedStageIndex] = useState<number>(0);
  const activeStage: ExecutionPipelineStage | undefined = stages[selectedStageIndex];

  return (
    <div className="my-5 overflow-hidden rounded-2xl border border-neutral-200/90 bg-white shadow-xs">
      {/* Header */}
      <div className="border-b border-neutral-100 bg-neutral-50/80 px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers size={16} className="text-neutral-700" />
            <h3 className="text-[14px] font-semibold text-neutral-900">{title}</h3>
          </div>
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-800 border border-blue-200/60">
            {technology}
          </span>
        </div>
      </div>

      <div className="p-5">
        {/* Visual Multi-Stage Flow Diagram */}
        <div className="mb-6 flex flex-col items-center">
          {stages.map((stage: ExecutionPipelineStage, index: number) => {
            const isSelected = selectedStageIndex === index;
            const icon = STAGE_ICONS[stage.id] || <Code size={16} className="text-neutral-600" />;

            return (
              <React.Fragment key={stage.id}>
                {index > 0 && (
                  <div className="flex flex-col items-center py-1">
                    <ArrowDown size={14} className="text-neutral-400" />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedStageIndex(index)}
                  className={`w-full max-w-xl flex items-center justify-between rounded-xl p-3.5 text-left transition-all duration-150 cursor-pointer border ${
                    isSelected
                      ? "border-neutral-900 bg-neutral-900 text-white shadow-sm ring-1 ring-neutral-900"
                      : "border-neutral-200/90 bg-neutral-50/70 text-neutral-800 hover:border-neutral-300 hover:bg-neutral-100"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                        isSelected ? "bg-white/15" : "bg-white shadow-2xs border border-neutral-200"
                      }`}
                    >
                      {icon}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold">{stage.title}</span>
                        {stage.subtitle && (
                          <span
                            className={`text-[11px] font-mono ${
                              isSelected ? "text-neutral-300" : "text-neutral-500"
                            }`}
                          >
                            ({stage.subtitle})
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-[11px] mt-0.5 line-clamp-1 ${
                          isSelected ? "text-neutral-300" : "text-neutral-500"
                        }`}
                      >
                        {stage.description}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] uppercase font-semibold ${
                      isSelected ? "bg-white/20 text-white" : "bg-neutral-200 text-neutral-700"
                    }`}
                  >
                    Stage {index + 1}
                  </span>
                </button>
              </React.Fragment>
            );
          })}
        </div>

        {/* Selected Stage Deep Architecture Breakdown */}
        {activeStage && (
          <div className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-4">
            <div className="flex items-center justify-between border-b border-neutral-200/60 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-900">
                Stage {selectedStageIndex + 1} Details: {activeStage.title}
              </span>
              {activeStage.inputFormat && activeStage.outputFormat && (
                <span className="font-mono text-[11px] text-neutral-500">
                  {activeStage.inputFormat} → {activeStage.outputFormat}
                </span>
              )}
            </div>

            <div className="mt-3 space-y-2.5 text-xs text-neutral-700 leading-relaxed">
              <p>{activeStage.description}</p>
              <div className="rounded-lg border border-neutral-200 bg-white p-3 font-mono text-[11.5px] text-neutral-800">
                <span className="block font-semibold text-neutral-500 uppercase text-[10px] mb-1">
                  Internal Mechanism:
                </span>
                {activeStage.internalMechanism}
              </div>

              {activeStage.runtimeRealityNote && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200/80 bg-amber-50/60 p-2.5 text-amber-900 text-[11.5px]">
                  <AlertTriangle size={14} className="text-amber-600 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-semibold block">Runtime Boundary Note:</span>
                    <span>{activeStage.runtimeRealityNote}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Critical System Insight Callout */}
        {criticalInsight && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 text-xs text-blue-900">
            <Check size={16} className="text-blue-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block mb-0.5">Key Architecture Insight:</span>
              <span className="leading-relaxed">{criticalInsight}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
