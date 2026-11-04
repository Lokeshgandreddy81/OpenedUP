import React, { useState } from "react";
import type {
  IntelligentUiPayload,
  GanttChartPayload,
  ArrayVisualizerPayload,
  ProcessLifecyclePayload,
  ExecutionPipelinePayload,
  ComparisonTablePayload,
  MermaidPayload,
} from "@charan-interiors/contracts";
import { MermaidRenderer } from "./MermaidRenderer";
import { GanttChartRenderer } from "./GanttChartRenderer";
import { ArrayVisualizerRenderer } from "./ArrayVisualizerRenderer";
import { ProcessLifecycleRenderer } from "./ProcessLifecycleRenderer";
import { ExecutionPipelineRenderer } from "./ExecutionPipelineRenderer";
import { EducationalTableRenderer } from "./EducationalTableRenderer";
import { AlertTriangle, Code, Eye } from "lucide-react";

interface IntelligentUiDispatcherProps {
  payload: unknown;
  rawContent?: string;
  isStreaming?: boolean;
}

export const IntelligentUiDispatcher: React.FC<IntelligentUiDispatcherProps> = ({
  payload,
  rawContent = "",
  isStreaming = false,
}) => {
  // If streaming and payload is empty or incomplete, show subtle indicator
  if (isStreaming && !payload) {
    return (
      <div className="my-4 rounded-xl border border-neutral-200 bg-neutral-50/50 p-4 text-center text-xs text-neutral-500 animate-pulse">
        Building interactive visualization...
      </div>
    );
  }

  // Safe schema extraction
  if (!payload || typeof payload !== "object") {
    return <FallbackView error="Invalid visualization payload" rawContent={rawContent} />;
  }

  const typedPayload = payload as Partial<IntelligentUiPayload> & { type?: string };
  const type = typedPayload.type?.toLowerCase().trim();

  try {
    switch (type) {
      case "mermaid": {
        const mermaidData = typedPayload as MermaidPayload;
        if (!mermaidData.chart && typeof (typedPayload as { code?: string }).code === "string") {
          mermaidData.chart = (typedPayload as { code: string }).code;
        }
        if (!mermaidData.chart) {
          return <FallbackView error="Missing Mermaid diagram code" rawContent={rawContent} />;
        }
        return (
          <MermaidRenderer
            chart={mermaidData.chart}
            title={mermaidData.title}
            isStreaming={isStreaming}
          />
        );
      }

      case "gantt":
      case "cpu_scheduling": {
        const ganttData = typedPayload as GanttChartPayload;
        if (!Array.isArray(ganttData.processes) || ganttData.processes.length === 0) {
          return <FallbackView error="Gantt chart requires a non-empty processes array" rawContent={rawContent} />;
        }
        return <GanttChartRenderer data={ganttData} />;
      }

      case "array_visualization":
      case "array":
      case "binary_search": {
        const arrayData = typedPayload as ArrayVisualizerPayload;
        if (!Array.isArray(arrayData.array) || arrayData.array.length === 0) {
          return <FallbackView error="Array visualizer requires an array of items" rawContent={rawContent} />;
        }
        return <ArrayVisualizerRenderer data={arrayData} />;
      }

      case "process_lifecycle":
      case "lifecycle": {
        const lifecycleData = typedPayload as ProcessLifecyclePayload;
        if (!Array.isArray(lifecycleData.states) || lifecycleData.states.length === 0) {
          return <FallbackView error="Process lifecycle requires an array of states" rawContent={rawContent} />;
        }
        return <ProcessLifecycleRenderer data={lifecycleData} />;
      }

      case "execution_pipeline":
      case "pipeline": {
        const pipelineData = typedPayload as ExecutionPipelinePayload;
        if (!Array.isArray(pipelineData.stages) || pipelineData.stages.length === 0) {
          return <FallbackView error="Execution pipeline requires an array of stages" rawContent={rawContent} />;
        }
        return <ExecutionPipelineRenderer data={pipelineData} />;
      }

      case "comparison_table":
      case "table": {
        const tableData = typedPayload as ComparisonTablePayload;
        if (!Array.isArray(tableData.columns) || !Array.isArray(tableData.rows)) {
          return <FallbackView error="Comparison table requires columns and rows" rawContent={rawContent} />;
        }
        return <EducationalTableRenderer data={tableData} />;
      }

      default: {
        return (
          <FallbackView
            error={`Unsupported visualization type: "${type || "unknown"}"`}
            rawContent={rawContent}
          />
        );
      }
    }
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return <FallbackView error={errorMsg} rawContent={rawContent} />;
  }
};

const FallbackView: React.FC<{ error: string; rawContent: string }> = ({
  error,
  rawContent,
}) => {
  const [showRaw, setShowRaw] = useState(false);

  return (
    <div className="my-4 rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 text-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-neutral-800 font-medium">
          <AlertTriangle size={15} className="text-amber-500 shrink-0" />
          <span>Visualization Fallback: {error}</span>
        </div>
        {rawContent && (
          <button
            type="button"
            onClick={() => setShowRaw(!showRaw)}
            className="flex items-center gap-1 rounded bg-white px-2 py-1 text-[11px] font-medium text-neutral-700 shadow-2xs border border-neutral-200 hover:bg-neutral-100 cursor-pointer"
          >
            {showRaw ? <Eye size={12} /> : <Code size={12} />}
            <span>{showRaw ? "Hide Data" : "Inspect Data"}</span>
          </button>
        )}
      </div>

      {showRaw && rawContent && (
        <pre className="mt-3 max-h-48 overflow-auto rounded-lg bg-neutral-900 p-3 font-mono text-[11.5px] text-neutral-200">
          <code>{rawContent}</code>
        </pre>
      )}
    </div>
  );
};
