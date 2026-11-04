import React, { useState, useMemo } from "react";
import type { ExecutionPipelinePayload, ExecutionPipelineStage } from "@charan-interiors/contracts";

interface ExecutionPipelineRendererProps {
  data: ExecutionPipelinePayload;
}

export const ExecutionPipelineRenderer: React.FC<ExecutionPipelineRendererProps> = ({ data }) => {
  const {
    title = "Execution Architecture Pipeline",
    technology = "Python (CPython 3.12+)",
    stages: rawStages = [],
    criticalInsight,
  } = data;

  const stages = useMemo<ExecutionPipelineStage[]>(() => {
    let rawList: unknown[] = [];
    if (Array.isArray(rawStages)) {
      rawList = rawStages;
    } else if (rawStages && typeof rawStages === "object") {
      rawList = Object.entries(rawStages).map(([key, val]) => ({
        id: key,
        ...(typeof val === "object" && val !== null ? val : { description: String(val) }),
      }));
    }

    if (rawList.length === 0) {
      rawList = [
        {
          id: "source",
          title: "Source Code",
          subtitle: ".py",
          description: "Source code text parsed into tokens and AST.",
        },
        {
          id: "bytecode",
          title: "Bytecode",
          subtitle: ".pyc",
          description: "Platform-independent bytecode opcodes.",
        },
        {
          id: "interpreter",
          title: "Virtual Machine",
          subtitle: "ceval.c",
          description: "Evaluation loop in C interprets bytecode instructions dynamically.",
          runtimeRealityNote:
            "CPython evaluates bytecode via an evaluation loop in C rather than direct native JIT compilation.",
        },
        {
          id: "cpu",
          title: "CPU Execution",
          subtitle: "Hardware",
          description: "Hardware executes instructions at silicon speed.",
        },
      ];
    }

    return rawList.map((st, idx) => {
      const raw = (typeof st === "object" && st !== null ? st : {}) as Record<string, unknown>;
      const id = String(raw.id || raw.stage || raw.name || `stage_${idx + 1}`).toLowerCase();
      const stageTitle = String(raw.title || raw.name || raw.stage || id.toUpperCase());
      const subtitle =
        raw.subtitle || raw.ext || raw.format
          ? String(raw.subtitle || raw.ext || raw.format)
          : undefined;
      const description = String(raw.description || raw.details || raw.summary || "");
      const inputFormat =
        raw.inputFormat || raw.input_format || raw.input
          ? String(raw.inputFormat || raw.input_format || raw.input)
          : undefined;
      const outputFormat =
        raw.outputFormat || raw.output_format || raw.output
          ? String(raw.outputFormat || raw.output_format || raw.output)
          : undefined;
      const internalMechanism = String(
        raw.internalMechanism ||
          raw.internal_mechanism ||
          raw.mechanism ||
          raw.howItWorks ||
          raw.description ||
          "Internal runtime operation."
      );
      const runtimeRealityNote =
        raw.runtimeRealityNote ||
        raw.runtime_reality_note ||
        raw.runtimeNote ||
        raw.note ||
        raw.criticalNote
          ? String(
              raw.runtimeRealityNote ||
                raw.runtime_reality_note ||
                raw.runtimeNote ||
                raw.note ||
                raw.criticalNote
            )
          : undefined;

      return {
        id,
        title: stageTitle,
        subtitle,
        description,
        inputFormat,
        outputFormat,
        internalMechanism,
        runtimeRealityNote,
      };
    });
  }, [rawStages]);

  const [selectedStageIndex, setSelectedStageIndex] = useState<number>(0);
  const activeStage: ExecutionPipelineStage | undefined = stages[selectedStageIndex] || stages[0];

  return (
    <div className="w-full my-3.5 overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-white to-sky-50/40 shadow-[0_8px_28px_rgba(15,23,42,0.06)]">
      {/* Subtle toolbar */}
      <div className="flex items-center justify-between min-h-[2.5rem] px-3.5 py-1.5 border-b border-neutral-200 bg-gradient-to-r from-sky-50 via-white to-violet-50">
        <span className="text-[11px] font-medium text-neutral-700 normal-case tracking-tight">
          {title ? title.toLowerCase() : "execution pipeline"}
        </span>
        <span className="text-[10.5px] font-mono text-neutral-400">{technology}</span>
      </div>

      <div className="p-3 sm:p-3.5 space-y-3">
        {/* Stage List Flow Surface */}
        <div className="rounded-xl border border-slate-100 bg-white p-2 shadow-2xs space-y-1">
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
                  className={`w-full flex items-center justify-between rounded-lg p-2.5 text-left transition-all cursor-pointer border ${
                    isSelected
                      ? "bg-neutral-50/80 text-neutral-900 border-neutral-300 font-semibold shadow-2xs"
                      : "bg-transparent text-neutral-600 border-transparent hover:bg-neutral-50"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-mono font-bold shrink-0 ${
                          isSelected
                            ? "bg-neutral-900 text-white"
                            : "bg-neutral-200 text-neutral-600"
                        }`}
                      >
                        {index + 1}
                      </span>
                      <span className="text-[11.5px] font-bold text-neutral-900">
                        {stage.title}
                      </span>
                      {stage.subtitle && (
                        <span className="text-[10.5px] font-mono text-neutral-400">
                          ({stage.subtitle})
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 ml-6 text-[10.5px] text-neutral-400 line-clamp-1">
                      {stage.description}
                    </p>
                  </div>

                  <span className="ml-2 font-mono text-[9.5px] uppercase font-semibold text-neutral-400 shrink-0">
                    step {index + 1}
                  </span>
                </button>
              </React.Fragment>
            );
          })}
        </div>

        {/* Selected Stage Detail Drawer */}
        {activeStage && (
          <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-2xs space-y-2.5">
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
          <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-2xs text-[11px] text-neutral-600 leading-relaxed">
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
