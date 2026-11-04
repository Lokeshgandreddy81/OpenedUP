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
import { Code, Eye } from "lucide-react";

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
  // If streaming and payload is empty or incomplete, show subtle indicator matching Sara's tone
  if (isStreaming && !payload) {
    return (
      <div className="w-full my-3 rounded-2xl border-0 bg-[#f5f5f5] p-3 text-center text-[11.5px] font-medium text-neutral-500 animate-pulse">
        Building visual layout...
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
          return <FallbackView error="Missing diagram code" rawContent={rawContent} />;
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
          return <FallbackView error="Gantt chart requires processes data" rawContent={rawContent} />;
        }
        return <GanttChartRenderer data={ganttData} />;
      }

      case "array_visualization":
      case "array":
      case "binary_search": {
        const arrayData = typedPayload as ArrayVisualizerPayload;
        if (!Array.isArray(arrayData.array) || arrayData.array.length === 0) {
          return <FallbackView error="Array visualizer requires array data" rawContent={rawContent} />;
        }
        return <ArrayVisualizerRenderer data={arrayData} />;
      }

      case "process_lifecycle":
      case "lifecycle": {
        const lifecycleData = typedPayload as ProcessLifecyclePayload;
        if (!Array.isArray(lifecycleData.states) || lifecycleData.states.length === 0) {
          return <FallbackView error="Process lifecycle requires states data" rawContent={rawContent} />;
        }
        return <ProcessLifecycleRenderer data={lifecycleData} />;
      }

      case "execution_pipeline":
      case "pipeline": {
        const pipelineData = typedPayload as ExecutionPipelinePayload;
        if (!Array.isArray(pipelineData.stages) || pipelineData.stages.length === 0) {
          return <FallbackView error="Execution pipeline requires stages data" rawContent={rawContent} />;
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
            error={`Unsupported visualization: "${type || "unknown"}"`}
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
    <div className="w-full my-3 overflow-hidden rounded-2xl border-0 bg-[#f5f5f5] p-3 text-xs shadow-xs">
      <div className="flex items-center justify-between">
        <span className="text-[11.5px] font-medium text-neutral-600">
          {error}
        </span>
        {rawContent && (
          <button
            type="button"
            onClick={() => setShowRaw(!showRaw)}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-900 hover:bg-neutral-200/60 transition-colors cursor-pointer border-0"
          >
            {showRaw ? <Eye size={12} /> : <Code size={12} />}
            <span>{showRaw ? "hide data" : "inspect data"}</span>
          </button>
        )}
      </div>

      {showRaw && rawContent && (
        <pre className="mt-2.5 max-h-48 overflow-auto rounded-xl bg-white p-3 font-mono text-[11px] text-neutral-800 shadow-2xs">
          <code>{rawContent}</code>
        </pre>
      )}
    </div>
  );
};
