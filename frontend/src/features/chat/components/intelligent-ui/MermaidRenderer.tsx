import React, { useEffect, useRef, useState, useId } from "react";
import mermaid from "mermaid";
import { AlertCircle, Code, Eye, RefreshCw, ZoomIn, ZoomOut } from "lucide-react";

interface MermaidRendererProps {
  chart: string;
  isStreaming?: boolean;
  title?: string;
}

// Initialize mermaid once with clean, modern theme tokens
mermaid.initialize({
  startOnLoad: false,
  theme: "neutral",
  securityLevel: "loose",
  fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
  themeVariables: {
    fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
    fontSize: "13px",
    primaryColor: "#f3f4f6",
    primaryTextColor: "#111827",
    primaryBorderColor: "#d1d5db",
    lineColor: "#6b7280",
    secondaryColor: "#ffffff",
    tertiaryColor: "#f9fafb",
  },
  flowchart: {
    htmlLabels: true,
    curve: "basis",
    padding: 16,
  },
  sequence: {
    diagramMarginX: 20,
    diagramMarginY: 10,
    actorMargin: 50,
    width: 140,
    height: 44,
    boxMargin: 10,
  },
});

export const MermaidRenderer: React.FC<MermaidRendererProps> = ({
  chart,
  isStreaming = false,
  title,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svgHtml, setSvgHtml] = useState<string>("");
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [showCode, setShowCode] = useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const uniqueId = useId().replace(/[:]/g, "_");

  useEffect(() => {
    let isCancelled = false;

    // Incomplete streaming code blocks should not trigger syntax error alerts
    if (isStreaming) {
      return;
    }

    const cleanChart = chart.trim();
    if (!cleanChart) {
      setSvgHtml("");
      setRenderError(null);
      return;
    }

    const renderDiagram = async () => {
      setIsRendering(true);
      setRenderError(null);
      try {
        const renderId = `mermaid_${uniqueId}_${Date.now()}`;
        const { svg } = await mermaid.render(renderId, cleanChart);
        if (!isCancelled) {
          setSvgHtml(svg);
          setRenderError(null);
        }
      } catch (err: unknown) {
        if (!isCancelled) {
          const errMsg = err instanceof Error ? err.message : String(err);
          // Only show error if not actively streaming
          setRenderError(errMsg);
          setSvgHtml("");
        }
      } finally {
        if (!isCancelled) {
          setIsRendering(false);
        }
      }
    };

    void renderDiagram();

    return () => {
      isCancelled = true;
    };
  }, [chart, isStreaming, uniqueId]);

  const handleZoomIn = () => setZoomLevel((prev) => Math.min(prev + 0.2, 2.5));
  const handleZoomOut = () => setZoomLevel((prev) => Math.max(prev - 0.2, 0.5));
  const handleResetZoom = () => setZoomLevel(1);

  // If streaming and not yet rendered, show a subtle pulse indicator
  if (isStreaming && !svgHtml) {
    return (
      <div className="my-4 rounded-xl border border-neutral-200 bg-neutral-50/60 p-4 text-center">
        <div className="flex items-center justify-center gap-2 text-xs text-neutral-500">
          <RefreshCw size={13} className="animate-spin text-neutral-400" />
          <span>Generating diagram...</span>
        </div>
      </div>
    );
  }

  // Graceful fallback if diagram syntax fails
  if (renderError && !showCode) {
    return (
      <div className="my-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-neutral-800">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 font-medium text-amber-900">
            <AlertCircle size={15} className="shrink-0 text-amber-600" />
            <span>Diagram could not be rendered visually</span>
          </div>
          <button
            type="button"
            onClick={() => setShowCode(true)}
            className="flex items-center gap-1.5 rounded-md bg-white px-2 py-1 text-[11px] font-medium text-neutral-700 shadow-xs border border-neutral-200 hover:bg-neutral-100 cursor-pointer"
          >
            <Code size={12} />
            <span>View Source</span>
          </button>
        </div>
        <pre className="mt-2.5 max-h-48 overflow-x-auto rounded-lg bg-white/80 p-2.5 font-mono text-[11.5px] text-neutral-700">
          {chart}
        </pre>
      </div>
    );
  }

  return (
    <div className="my-5 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-xs">
      {/* Diagram Header / Toolbar */}
      <div className="flex items-center justify-between border-b border-neutral-100 bg-neutral-50/80 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-medium text-neutral-800">
            {title || "Diagram Visualization"}
          </span>
          {isRendering && (
            <RefreshCw size={12} className="animate-spin text-neutral-400" />
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleZoomOut}
            title="Zoom out"
            aria-label="Zoom out diagram"
            className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900 cursor-pointer border-0"
          >
            <ZoomOut size={13} />
          </button>
          <span className="text-[10px] font-mono text-neutral-400 px-0.5">
            {Math.round(zoomLevel * 100)}%
          </span>
          <button
            type="button"
            onClick={handleZoomIn}
            title="Zoom in"
            aria-label="Zoom in diagram"
            className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900 cursor-pointer border-0"
          >
            <ZoomIn size={13} />
          </button>
          {zoomLevel !== 1 && (
            <button
              type="button"
              onClick={handleResetZoom}
              title="Reset zoom"
              className="text-[10.5px] text-neutral-500 hover:text-neutral-900 px-1 cursor-pointer border-0"
            >
              Reset
            </button>
          )}
          <div className="h-3.5 w-px bg-neutral-200 mx-1" />
          <button
            type="button"
            onClick={() => setShowCode(!showCode)}
            title={showCode ? "Show diagram" : "Show raw source"}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-neutral-600 hover:bg-neutral-200/60 hover:text-neutral-900 cursor-pointer border-0"
          >
            {showCode ? <Eye size={12} /> : <Code size={12} />}
            <span>{showCode ? "Diagram" : "Source"}</span>
          </button>
        </div>
      </div>

      {/* Main View Area */}
      {showCode ? (
        <pre className="max-h-96 overflow-auto bg-neutral-900 p-4 font-mono text-[12px] text-neutral-200">
          <code>{chart}</code>
        </pre>
      ) : (
        <div
          ref={containerRef}
          className="relative min-h-[140px] w-full overflow-x-auto overflow-y-hidden p-6 text-center select-none"
        >
          {svgHtml ? (
            <div
              style={{
                transform: `scale(${zoomLevel})`,
                transformOrigin: "top center",
                transition: "transform 0.15s ease-out",
              }}
              className="inline-block max-w-full [&>svg]:mx-auto [&>svg]:h-auto [&>svg]:max-w-full"
              dangerouslySetInnerHTML={{ __html: svgHtml }}
            />
          ) : (
            <div className="flex h-32 items-center justify-center text-xs text-neutral-400">
              No visual diagram data
            </div>
          )}
        </div>
      )}
    </div>
  );
};
