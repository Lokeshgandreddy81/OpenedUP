import React, { useState } from "react";
import type { IntelligentUiPayload } from "@charan-interiors/contracts";
import { Code, Eye } from "lucide-react";
import { ArrayVisualizerRenderer } from "./ArrayVisualizerRenderer";
import { ChartVisualRenderer } from "./ChartVisualRenderer";
import { EducationalTableRenderer } from "./EducationalTableRenderer";
import { ExecutionPipelineRenderer } from "./ExecutionPipelineRenderer";
import { GanttChartRenderer } from "./GanttChartRenderer";
import { MermaidRenderer } from "./MermaidRenderer";
import { ProcessLifecycleRenderer } from "./ProcessLifecycleRenderer";
import {
  resolveIntelligentUi,
  summarizeVisualPayload,
  type VisualIssue,
} from "./intelligentUiResolution";

interface IntelligentUiDispatcherProps {
  payload: unknown;
  rawContent?: string;
  answerContext?: string;
  isStreaming?: boolean;
  fenceType?: string;
}

const IntelligentUiDispatcherContent: React.FC<IntelligentUiDispatcherProps> = ({
  payload,
  rawContent = "",
  answerContext = "",
  isStreaming = false,
  fenceType,
}) => {
  if (isStreaming && !payload) {
    return (
      <p className="my-3 text-center text-sm text-slate-500 animate-pulse">Building visual…</p>
    );
  }

  const resolution = resolveIntelligentUi(payload, fenceType);
  if (resolution.status !== "ready") {
    const issues = resolution.status === "invalid" ? resolution.issues : [];
    const message =
      resolution.status === "invalid"
        ? "This visual needs a data correction before it can be shown."
        : "Sara returned a visual format this chat cannot display.";
    return (
      <FallbackView
        message={message}
        issues={issues}
        summary={summarizeVisualPayload(payload)}
        rawContent={rawContent}
        answerContext={answerContext}
      />
    );
  }

  const visual = renderVisual(resolution.payload, isStreaming, answerContext, resolution.schedule);
  return (
    <>
      {visual}
      {resolution.warnings.length > 0 && resolution.payload.type !== "gantt" && (
        <ValidationNotice issues={resolution.warnings} />
      )}
    </>
  );
};

function renderVisual(
  payload: IntelligentUiPayload,
  isStreaming: boolean,
  answerContext: string,
  schedule?: import("@charan-interiors/contracts").GanttSchedule
): React.ReactNode {
  switch (payload.type) {
    case "mermaid":
      return (
        <MermaidRenderer
          chart={payload.chart}
          title={payload.title}
          isStreaming={isStreaming}
          answerContext={answerContext}
        />
      );
    case "gantt":
      return <GanttChartRenderer data={payload} schedule={schedule} />;
    case "array_visualization":
      return <ArrayVisualizerRenderer data={payload} />;
    case "process_lifecycle":
      return <ProcessLifecycleRenderer data={payload} />;
    case "execution_pipeline":
      return <ExecutionPipelineRenderer data={payload} />;
    case "comparison_table":
      return <EducationalTableRenderer data={payload} />;
    case "chart":
      return <ChartVisualRenderer data={payload} />;
    default:
      return null;
  }
}

interface IntelligentUiErrorBoundaryProps {
  children: React.ReactNode;
  rawContent: string;
  answerContext: string;
  summary: string[];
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

  public override componentDidUpdate(previousProps: IntelligentUiErrorBoundaryProps): void {
    if (this.state.hasError && previousProps.rawContent !== this.props.rawContent) {
      this.setState({ hasError: false });
    }
  }

  public override render() {
    if (this.state.hasError) {
      return (
        <FallbackView
          message="This visual could not be displayed. The rest of your answer is still available."
          issues={[]}
          summary={this.props.summary}
          rawContent={this.props.rawContent}
          answerContext={this.props.answerContext}
        />
      );
    }
    return this.props.children;
  }
}

export const IntelligentUiDispatcher: React.FC<IntelligentUiDispatcherProps> = (props) => (
  <IntelligentUiErrorBoundary
    rawContent={props.rawContent || ""}
    answerContext={props.answerContext || ""}
    summary={summarizeVisualPayload(props.payload)}
  >
    <IntelligentUiDispatcherContent {...props} />
  </IntelligentUiErrorBoundary>
);

const ValidationNotice: React.FC<{ issues: VisualIssue[] }> = ({ issues }) => (
  <details className="my-2 text-xs text-amber-800">
    <summary className="w-fit cursor-pointer font-medium">Check visual details</summary>
    <ul className="mt-1 list-disc space-y-1 pl-5">
      {issues.map((issue, index) => (
        <li key={`${issue.path}-${index}`}>{issue.message}</li>
      ))}
    </ul>
  </details>
);

const FallbackView: React.FC<{
  message: string;
  issues: VisualIssue[];
  summary: string[];
  rawContent: string;
  answerContext: string;
}> = ({ message, issues, summary, rawContent, answerContext }) => {
  const [showRaw, setShowRaw] = useState(false);
  const details = issues.slice(0, 3).map((issue) => issue.message);
  const source = rawContent.slice(0, 24_000);

  return (
    <section className="my-4 w-full text-sm text-slate-700" aria-label="Visual fallback">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="font-medium text-slate-800">{message}</p>
        {source && (
          <button
            type="button"
            onClick={() => setShowRaw((visible) => !visible)}
            aria-expanded={showRaw}
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 cursor-pointer border-0 bg-transparent"
          >
            {showRaw ? <Eye size={13} /> : <Code size={13} />}
            <span>{showRaw ? "Hide source data" : "Inspect source data"}</span>
          </button>
        )}
      </div>
      {answerContext.trim() ? (
        <p className="mt-1 text-xs text-slate-500">The written explanation remains above.</p>
      ) : summary.length > 0 ? (
        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] leading-5">
          {summary.map((line, index) => (
            <li key={index}>{line}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-xs text-slate-500">
          No readable summary could be recovered from this visual. Its source data is available
          below when present.
        </p>
      )}
      {details.length > 0 && (
        <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-amber-800">
          {details.map((detail, index) => (
            <li key={index}>{detail}</li>
          ))}
        </ul>
      )}
      {showRaw && source && (
        <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-slate-600">
          <code>
            {source}
            {rawContent.length > source.length ? "\n… source truncated" : ""}
          </code>
        </pre>
      )}
    </section>
  );
};
