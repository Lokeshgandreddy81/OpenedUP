import React, { useState } from "react";
import type { ExecutionPipelinePayload, ExecutionPipelineStage } from "@charan-interiors/contracts";

interface ExecutionPipelineRendererProps {
  data: ExecutionPipelinePayload;
}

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
    <div className="w-full my-3.5 overflow-hidden rounded-2xl border-0 bg-[#f5f5f5] shadow-xs">
      {/* Subtle toolbar */}
      <div className="flex items-center justify-between min-h-[2.5rem] px-3.5 py-1.5 border-b border-neutral-200/60 bg-[#f5f5f5]">
        <span className="text-[11px] font-medium text-neutral-500 lowercase tracking-wide">
          {title ? title.toLowerCase() : "execution pipeline"}
        </span>
        <span className="text-[10.5px] font-mono text-neutral-400">
          {technology}
        </span>
      </div>

      <div className="p-3 sm:p-3.5 space-y-3">
        {/* Stage List Flow Surface */}
        <div className="rounded-xl bg-white p-2 shadow-2xs space-y-1">
          {stages.map((stage: ExecutionPipelineStage, index: number) => {
            const isSelected = selectedStageIndex === index;

            return (
              <React.Fragment key={stage.id}>
                {index > 0 && (
                  <div className="text-center text-[11px] text-neutral-300 select-none py-0.5">
                    &darr;
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedStageIndex(index)}
                  className={`w-full flex items-center justify-between rounded-lg p-2.5 text-left transition-all cursor-pointer border-0 ${
                    isSelected
                      ? "bg-[#f5f5f5] text-neutral-900 ring-1 ring-neutral-300 font-semibold"
                      : "bg-transparent text-neutral-600 hover:bg-neutral-50"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11.5px] font-bold text-neutral-900">
                        {stage.title}
                      </span>
                      {stage.subtitle && (
                        <span className="text-[10.5px] font-mono text-neutral-400">
                          ({stage.subtitle})
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[10.5px] text-neutral-400 line-clamp-1">
                      {stage.description}
                    </p>
                  </div>

                  <span className="ml-2 font-mono text-[9.5px] uppercase font-semibold text-neutral-400 shrink-0">
                    stage {index + 1}
                  </span>
                </button>
              </React.Fragment>
            );
          })}
        </div>

        {/* Selected Stage Detail Drawer */}
        {activeStage && (
          <div className="rounded-xl bg-white p-3 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-900">
                Stage {selectedStageIndex + 1} &bull; {activeStage.title}
              </span>
              {activeStage.inputFormat && activeStage.outputFormat && (
                <span className="font-mono text-[10px] text-neutral-400">
                  {activeStage.inputFormat} &rarr; {activeStage.outputFormat}
                </span>
              )}
            </div>

            <p className="text-[11.5px] text-neutral-600 leading-relaxed">
              {activeStage.description}
            </p>

            {/* Internal Mechanism Surface */}
            <div className="rounded-lg bg-[#f5f5f5] p-2.5">
              <span className="block text-[10px] font-medium text-neutral-400 uppercase tracking-wider mb-0.5">
                internal mechanism
              </span>
              <span className="block font-mono text-[11px] text-neutral-800 leading-relaxed">
                {activeStage.internalMechanism}
              </span>
            </div>

            {/* Runtime Reality Callout */}
            {activeStage.runtimeRealityNote && (
              <div className="rounded-lg bg-amber-50/70 p-2.5 text-[11px] text-amber-900 leading-relaxed">
                <span className="font-semibold block text-[10px] uppercase tracking-wider text-amber-800 mb-0.5">
                  runtime distinction
                </span>
                <span>{activeStage.runtimeRealityNote}</span>
              </div>
            )}
          </div>
        )}

        {/* High-Level Architecture Insight */}
        {criticalInsight && (
          <div className="rounded-xl bg-white p-3 shadow-2xs text-[11px] text-neutral-600 leading-relaxed">
            <span className="font-semibold text-neutral-800 block mb-0.5">
              Architectural Takeaway:
            </span>
            <span>{criticalInsight}</span>
          </div>
        )}
      </div>
    </div>
  );
};
