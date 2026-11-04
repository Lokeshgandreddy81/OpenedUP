import React, { useState } from "react";
import type {
  GanttChartPayload,
  ArrayVisualizerPayload,
  ProcessLifecyclePayload,
  ExecutionPipelinePayload,
  ComparisonTablePayload,
  ChartVisualPayload,
  MermaidPayload,
} from "@charan-interiors/contracts";
import { MermaidRenderer } from "./MermaidRenderer";
import { GanttChartRenderer } from "./GanttChartRenderer";
import { ArrayVisualizerRenderer } from "./ArrayVisualizerRenderer";
import { ProcessLifecycleRenderer } from "./ProcessLifecycleRenderer";
import { ExecutionPipelineRenderer } from "./ExecutionPipelineRenderer";
import { EducationalTableRenderer } from "./EducationalTableRenderer";
import { ChartVisualRenderer } from "./ChartVisualRenderer";
import { Code, Eye } from "lucide-react";

interface IntelligentUiDispatcherProps {
  payload: unknown;
  rawContent?: string;
  isStreaming?: boolean;
  fenceType?: string;
}

function normalizeTypeName(name: string): string {
  const norm = name.toLowerCase().replace(/[-_ ]/g, "").trim();
  if (
    [
      "chart",
      "bar",
      "barchart",
      "line",
      "linechart",
      "area",
      "areachart",
      "pie",
      "piechart",
      "doughnut",
      "donut",
      "scatter",
      "scatterplot",
      "radar",
    ].includes(norm)
  )
    return "chart";
  if (
    norm.includes("array") ||
    norm.includes("search") ||
    norm.includes("stepper") ||
    norm.includes("pointer") ||
    norm.includes("sort")
  ) {
    return "array";
  }
  if (
    norm.includes("gantt") ||
    norm.includes("schedul") ||
    norm.includes("timeline") ||
    norm.includes("fcfs") ||
    norm.includes("sjf")
  ) {
    return "gantt";
  }
  if (
    norm.includes("lifecycle") ||
    norm.includes("processstate") ||
    norm.includes("statemachine") ||
    norm.includes("osprocess")
  ) {
    return "process_lifecycle";
  }
  if (
    norm.includes("pipeline") ||
    norm.includes("execution") ||
    norm.includes("compiler") ||
    norm.includes("cpython")
  ) {
    return "execution_pipeline";
  }
  if (norm.includes("table") || norm.includes("matrix") || norm.includes("comparison")) {
    return "comparison_table";
  }
  if (norm.includes("mermaid") || norm.includes("diagram") || norm.includes("flowchart")) {
    return "mermaid";
  }
  return "";
}

function resolveVisualizationType(payload: unknown, fenceType?: string): string | null {
  // 1. Check explicit type property on payload
  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    const raw = payload as Record<string, unknown>;
    if (typeof raw.type === "string" && raw.type.trim()) {
      const type = normalizeTypeName(raw.type);
      if (type) return type;
    }
    // Check nested wrappers like { data: { type: ... } } or { visualization: { type: ... } }
    if (
      raw.visualization &&
      typeof raw.visualization === "object" &&
      !Array.isArray(raw.visualization)
    ) {
      const v = raw.visualization as Record<string, unknown>;
      if (typeof v.type === "string" && v.type.trim()) {
        const type = normalizeTypeName(v.type);
        if (type) return type;
      }
    }
    if (raw.data && typeof raw.data === "object" && !Array.isArray(raw.data)) {
      const d = raw.data as Record<string, unknown>;
      if (typeof d.type === "string" && d.type.trim()) {
        const type = normalizeTypeName(d.type);
        if (type) return type;
      }
    }
  }

  // 2. Check fenceType (e.g. from ```sara-ui:array or ```json:gantt)
  if (fenceType) {
    const cleanFence = fenceType.replace(/^(sara-ui:|json:|ui:)/i, "").trim();
    if (cleanFence && cleanFence !== "sara-ui" && cleanFence !== "json") {
      const type = normalizeTypeName(cleanFence);
      if (type) return type;
    }
  }

  // 3. Deep Structural Heuristics
  if (payload && typeof payload === "object") {
    // Array directly
    if (Array.isArray(payload)) {
      return "array";
    }

    const raw = payload as Record<string, unknown>;

    if (Array.isArray(raw.series) && typeof raw.chartType === "string") return "chart";

    // Array / Search Stepper
    if (
      Array.isArray(raw.array) ||
      ("target" in raw && ("array" in raw || "steps" in raw)) ||
      (typeof raw.algorithm === "string" && /search|array|binary/i.test(raw.algorithm))
    ) {
      return "array";
    }

    // CPU Scheduling / Gantt
    if (
      Array.isArray(raw.processes) ||
      Array.isArray(raw.timeline) ||
      "averageWaitingTime" in raw ||
      "averageTurnaroundTime" in raw ||
      (typeof raw.algorithm === "string" &&
        /fcfs|sjf|round robin|scheduling|priority/i.test(raw.algorithm))
    ) {
      return "gantt";
    }

    // Process Lifecycle
    if (
      Array.isArray(raw.states) ||
      ("initialStateId" in raw && "states" in raw) ||
      (typeof raw.title === "string" && /lifecycle|process state/i.test(raw.title))
    ) {
      return "process_lifecycle";
    }

    // Execution Pipeline
    if (
      Array.isArray(raw.stages) ||
      (typeof raw.title === "string" && /pipeline|execution/i.test(raw.title)) ||
      "criticalInsight" in raw
    ) {
      return "execution_pipeline";
    }

    // Comparison Table
    if (
      (Array.isArray(raw.columns) && Array.isArray(raw.rows)) ||
      (Array.isArray(raw.headers) && Array.isArray(raw.rows))
    ) {
      return "comparison_table";
    }

    // Mermaid
    if (
      typeof raw.chart === "string" ||
      (typeof raw.code === "string" &&
        /^(graph|flowchart|sequenceDiagram|classDiagram|stateDiagram|gantt|pie|erDiagram)\b/m.test(
          raw.code
        ))
    ) {
      return "mermaid";
    }
  }

  return null;
}

const IntelligentUiDispatcherContent: React.FC<IntelligentUiDispatcherProps> = ({
  payload,
  rawContent = "",
  isStreaming = false,
  fenceType,
}) => {
  if (isStreaming && !payload) {
    return (
      <div className="w-full my-3 rounded-2xl border-0 bg-[#f5f5f5] p-3 text-center text-[11.5px] font-medium text-neutral-500 animate-pulse">
        Building visual layout...
      </div>
    );
  }

  if (!payload || (typeof payload !== "object" && typeof payload !== "string")) {
    return <FallbackView error="Invalid visualization payload" rawContent={rawContent} />;
  }

  // Resolve type via multi-tier heuristics
  const resolvedType = resolveVisualizationType(payload, fenceType);

  // Normalize payload if direct array or wrapped
  let normalizedPayload = payload as Record<string, unknown>;
  if (Array.isArray(payload)) {
    normalizedPayload = {
      type: "array",
      array: payload,
    };
  } else if (payload && typeof payload === "object") {
    if (normalizedPayload.visualization && typeof normalizedPayload.visualization === "object") {
      normalizedPayload = {
        ...normalizedPayload,
        ...(normalizedPayload.visualization as Record<string, unknown>),
      };
    } else if (
      normalizedPayload.data &&
      typeof normalizedPayload.data === "object" &&
      !Array.isArray(normalizedPayload.data)
    ) {
      normalizedPayload = {
        ...normalizedPayload,
        ...(normalizedPayload.data as Record<string, unknown>),
      };
    }
  }

  try {
    switch (resolvedType) {
      case "mermaid": {
        const mermaidData = normalizedPayload as unknown as MermaidPayload;
        if (
          !mermaidData.chart &&
          typeof (normalizedPayload as { code?: string }).code === "string"
        ) {
          mermaidData.chart = (normalizedPayload as { code: string }).code;
        }
        if (!mermaidData.chart && typeof payload === "string") {
          mermaidData.chart = payload;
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

      case "gantt": {
        const ganttData = normalizedPayload as unknown as GanttChartPayload;
        if (!Array.isArray(ganttData.processes) || ganttData.processes.length === 0) {
          return (
            <FallbackView error="Gantt chart requires processes data" rawContent={rawContent} />
          );
        }
        return <GanttChartRenderer data={ganttData} />;
      }

      case "array": {
        const arrayData = normalizedPayload as unknown as ArrayVisualizerPayload;
        if (!Array.isArray(arrayData.array) || arrayData.array.length === 0) {
          return (
            <FallbackView error="Array visualizer requires array data" rawContent={rawContent} />
          );
        }
        return <ArrayVisualizerRenderer data={arrayData} />;
      }

      case "process_lifecycle": {
        const lifecycleData = normalizedPayload as unknown as ProcessLifecyclePayload;
        if (!Array.isArray(lifecycleData.states) || lifecycleData.states.length === 0) {
          return (
            <FallbackView error="Process lifecycle requires states data" rawContent={rawContent} />
          );
        }
        return <ProcessLifecycleRenderer data={lifecycleData} />;
      }

      case "execution_pipeline": {
        const pipelineData = normalizedPayload as unknown as ExecutionPipelinePayload;
        if (!Array.isArray(pipelineData.stages) || pipelineData.stages.length === 0) {
          return (
            <FallbackView error="Execution pipeline requires stages data" rawContent={rawContent} />
          );
        }
        return <ExecutionPipelineRenderer data={pipelineData} />;
      }

      case "comparison_table": {
        const tableData = normalizedPayload as unknown as ComparisonTablePayload;
        if (!Array.isArray(tableData.columns) || !Array.isArray(tableData.rows)) {
          return (
            <FallbackView
              error="Comparison table requires columns and rows"
              rawContent={rawContent}
            />
          );
        }
        return <EducationalTableRenderer data={tableData} />;
      }

      case "chart": {
        const supportedTypes = ["bar", "line", "area", "pie", "doughnut", "scatter", "radar"];
        const rawChartData = normalizedPayload as unknown as ChartVisualPayload & { type?: string };
        const typeHint =
          rawChartData.chartType ||
          (rawChartData.type !== "chart" ? rawChartData.type : undefined) ||
          fenceType?.split(":").pop();
        const normalizedTypeHint =
          typeof typeHint === "string"
            ? typeHint
                .toLowerCase()
                .replace(/[-_ ]/g, "")
                .replace(/chart$/, "")
            : "";
        const chartType =
          normalizedTypeHint === "donut"
            ? "doughnut"
            : normalizedTypeHint === "scatterplot"
              ? "scatter"
              : normalizedTypeHint;
        const chartData = { ...rawChartData, chartType } as ChartVisualPayload;
        if (!Array.isArray(chartData.series) || chartData.series.length === 0) {
          return (
            <FallbackView error="Chart requires at least one data series" rawContent={rawContent} />
          );
        }
        if (
          chartData.series.some(
            (series) =>
              !series ||
              typeof series.label !== "string" ||
              !Array.isArray(series.values) ||
              series.values.length === 0 ||
              !series.values.every(
                (value) => typeof value === "number" && Number.isFinite(value)
              ) ||
              (series.xValues !== undefined &&
                (!Array.isArray(series.xValues) ||
                  series.xValues.length !== series.values.length ||
                  !series.xValues.every(
                    (value) => typeof value === "number" && Number.isFinite(value)
                  )))
          )
        ) {
          return (
            <FallbackView
              error="Chart data must contain numeric values and matching x coordinates"
              rawContent={rawContent}
            />
          );
        }
        if (!supportedTypes.includes(chartData.chartType)) {
          return (
            <FallbackView
              error={`Unsupported chart type: "${chartData.chartType || "unknown"}"`}
              rawContent={rawContent}
            />
          );
        }
        return <ChartVisualRenderer data={chartData} />;
      }

      default: {
        return (
          <FallbackView
            error={`Unsupported visualization: "${resolvedType || fenceType || "unknown"}"`}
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

interface IntelligentUiErrorBoundaryProps {
  children: React.ReactNode;
  rawContent: string;
}

interface IntelligentUiErrorBoundaryState {
  hasError: boolean;
}

class IntelligentUiErrorBoundary extends React.Component<
  IntelligentUiErrorBoundaryProps,
  IntelligentUiErrorBoundaryState
> {
  public override state: IntelligentUiErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): IntelligentUiErrorBoundaryState {
    return { hasError: true };
  }

  public override componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error("Intelligent visualization failed to render:", error, errorInfo);
  }

  public override render() {
    if (this.state.hasError) {
      return (
        <FallbackView
          error="This visualization could not be displayed. The rest of your chat is still available."
          rawContent={this.props.rawContent}
        />
      );
    }
    return this.props.children;
  }
}

export const IntelligentUiDispatcher: React.FC<IntelligentUiDispatcherProps> = (props) => (
  <IntelligentUiErrorBoundary rawContent={props.rawContent || ""}>
    <IntelligentUiDispatcherContent {...props} />
  </IntelligentUiErrorBoundary>
);

const FallbackView: React.FC<{ error: string; rawContent: string }> = ({ error, rawContent }) => {
  const [showRaw, setShowRaw] = useState(false);

  return (
    <div className="w-full my-3.5 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 text-xs shadow-[0_8px_28px_rgba(15,23,42,0.06)]">
      <div className="flex items-center justify-between">
        <span className="text-[11.5px] font-medium text-neutral-600">{error}</span>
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
