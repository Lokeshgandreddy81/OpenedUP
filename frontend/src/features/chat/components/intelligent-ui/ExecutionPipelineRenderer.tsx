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
        raw.internalMechanism || raw.internal_mechanism || raw.mechanism || raw.howItWorks || ""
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

  const stageColors = ["#1D4ED8", "#047857", "#6D28D9", "#B45309", "#BE185D", "#0369A1"];
  const activeColor = stageColors[selectedStageIndex % stageColors.length];

  return (
    <section className="@container my-5 w-full py-1" aria-label="Execution pipeline">
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h3 className="text-[16px] font-semibold tracking-[-0.02em] text-neutral-900">
          {title || "Execution pipeline"}
        </h3>
        <span className="text-[13px] font-medium text-neutral-500">{technology}</span>
      </header>

      <nav className="@max-sm:hidden mt-6 overflow-x-auto pb-1" aria-label="Pipeline stages">
        <ol className="flex min-w-[600px] max-w-[780px] items-start">
          {stages.map((stage, index) => {
            const isSelected = selectedStageIndex === index;
            const color = stageColors[index % stageColors.length];
            const nextColor = stageColors[(index + 1) % stageColors.length];

            return (
              <li key={`${stage.id}-${index}`} className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setSelectedStageIndex(index)}
                  aria-current={isSelected ? "step" : undefined}
                  aria-label={`Stage ${index + 1}: ${stage.title}${stage.subtitle ? `, ${stage.subtitle}` : ""}`}
                  className="group w-full cursor-pointer rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-4"
                >
                  <span className="flex items-center pr-3">
                    <span
                      className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white transition-transform duration-150 group-hover:scale-105"
                      style={{
                        backgroundColor: color,
                        boxShadow: isSelected ? `0 0 0 4px ${color}22` : "none",
                      }}
                    >
                      {index + 1}
                    </span>
                    {index < stages.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="ml-3 h-[3px] min-w-4 flex-1 rounded-full"
                        style={{ background: `linear-gradient(90deg, ${color}, ${nextColor})` }}
                      />
                    )}
                  </span>
                  <span
                    className={`mt-3 block min-h-[2.5rem] line-clamp-2 pr-3 text-[13px] leading-5 transition-colors ${
                      isSelected
                        ? "font-semibold"
                        : "font-medium text-neutral-600 group-hover:text-neutral-900"
                    }`}
                    style={isSelected ? { color } : undefined}
                  >
                    {stage.title}
                  </span>
                  {stage.subtitle && (
                    <span className="mt-0.5 block min-h-5 pr-3 text-[12px] leading-5 text-neutral-500">
                      {stage.subtitle}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <nav className="@sm:hidden mt-5" aria-label="Pipeline stages">
        <ol className="space-y-1">
          {stages.map((stage, index) => {
            const isSelected = selectedStageIndex === index;
            const color = stageColors[index % stageColors.length];
            return (
              <li key={`compact-${stage.id}-${index}`}>
                <button
                  type="button"
                  onClick={() => setSelectedStageIndex(index)}
                  aria-current={isSelected ? "step" : undefined}
                  aria-label={`Stage ${index + 1}: ${stage.title}${stage.subtitle ? `, ${stage.subtitle}` : ""}`}
                  className="flex w-full items-center gap-3 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-4"
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: color }}
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block truncate text-sm leading-5 ${isSelected ? "font-semibold" : "font-medium text-slate-600"}`}
                      style={isSelected ? { color } : undefined}
                    >
                      {stage.title}
                    </span>
                    {stage.subtitle && (
                      <span className="block truncate text-xs leading-4 text-slate-500">
                        {stage.subtitle}
                      </span>
                    )}
                  </span>
                </button>
                {index < stages.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="ml-[15px] h-3 w-[3px] rounded-full"
                    style={{ backgroundColor: color }}
                  />
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {activeStage && (
        <div className="mt-7 max-w-3xl" aria-live="polite">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span
              className="text-[12px] font-semibold uppercase tracking-[0.1em]"
              style={{ color: activeColor }}
            >
              Stage {selectedStageIndex + 1}
            </span>
            <h4 className="text-[18px] font-semibold tracking-[-0.025em] text-neutral-900">
              {activeStage.title}
            </h4>
            {activeStage.inputFormat && activeStage.outputFormat && (
              <span className="text-[12px] font-medium text-neutral-500">
                {activeStage.inputFormat} <span className="px-1 text-neutral-400">→</span>{" "}
                {activeStage.outputFormat}
              </span>
            )}
          </div>

          {activeStage.description && (
            <p className="mt-2 text-[14px] leading-6 text-neutral-700">{activeStage.description}</p>
          )}

          {activeStage.internalMechanism && (
            <div className="mt-4">
              <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
                How it works
              </p>
              <p className="mt-1 text-[14px] leading-6 text-neutral-700">
                {activeStage.internalMechanism}
              </p>
            </div>
          )}

          {activeStage.runtimeRealityNote && (
            <p className="mt-4 text-[13px] leading-6 text-amber-800">
              <span className="mr-2 font-semibold text-amber-700">Runtime note</span>
              {activeStage.runtimeRealityNote}
            </p>
          )}
        </div>
      )}

      {criticalInsight && (
        <p className="mt-5 max-w-3xl text-[13px] leading-6 text-neutral-600">
          <span className="font-semibold text-neutral-800">Key insight </span>
          {criticalInsight}
        </p>
      )}
    </section>
  );
};
