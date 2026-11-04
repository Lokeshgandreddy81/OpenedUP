import React, { useEffect, useRef, useState, useId } from "react";
import mermaid from "mermaid";
import { Code, Eye, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";

interface MermaidRendererProps {
  chart: string;
  isStreaming?: boolean;
  title?: string;
}

// Initialize mermaid with Sara's clean neutral palette
mermaid.initialize({
  startOnLoad: false,
  theme: "neutral",
  securityLevel: "loose",
  fontFamily: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
  themeVariables: {
    fontFamily: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
    fontSize: "12px",
    primaryColor: "#ffffff",
    primaryTextColor: "#171717",
    primaryBorderColor: "#e5e5e5",
    lineColor: "#737373",
    secondaryColor: "#f5f5f5",
    tertiaryColor: "#fafafa",
    mainBkg: "#ffffff",
    nodeBorder: "#e5e5e5",
    clusterBkg: "#fafafa",
    clusterBorder: "#e5e5e5",
    edgeLabelBackground: "#ffffff",
  },
  flowchart: {
    htmlLabels: true,
    curve: "basis",
    padding: 12,
  },
  sequence: {
    diagramMarginX: 16,
    diagramMarginY: 10,
    actorMargin: 40,
    width: 130,
    height: 40,
    boxMargin: 8,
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
  const [showCode, setShowCode] = useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const uniqueId = useId().replace(/[:]/g, "_");

  useEffect(() => {
    let isCancelled = false;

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
          setRenderError(errMsg);
          setSvgHtml("");
        }
      }
    };

    void renderDiagram();

    return () => {
      isCancelled = true;
    };
  }, [chart, isStreaming, uniqueId]);

  const handleZoomIn = () => setZoomLevel((prev) => Math.min(prev + 0.15, 2.2));
  const handleZoomOut = () => setZoomLevel((prev) => Math.max(prev - 0.15, 0.6));
  const handleResetZoom = () => setZoomLevel(1);

  if (isStreaming && !svgHtml) {
    return (
      <div className="w-full my-3.5 rounded-2xl border-0 bg-[#f5f5f5] p-3 text-center">
        <span className="text-[11.5px] font-medium text-neutral-500 animate-pulse">
          Rendering diagram...
        </span>
      </div>
    );
  }

  if (renderError && !showCode) {
    return (
      <div className="w-full my-3.5 overflow-hidden rounded-2xl border-0 bg-[#f5f5f5] p-3 text-xs shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-[11.5px] font-medium text-neutral-600">
            Diagram syntax error
          </span>
          <button
            type="button"
            onClick={() => setShowCode(true)}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-900 hover:bg-neutral-200/60 transition-colors cursor-pointer border-0"
          >
            <Code size={12} />
            <span>view source</span>
          </button>
        </div>
        <pre className="mt-2.5 max-h-48 overflow-x-auto rounded-xl bg-white p-3 font-mono text-[11px] text-neutral-800 shadow-2xs">
          {chart}
        </pre>
      </div>
    );
  }

  return (
    <div className="w-full my-3.5 overflow-hidden rounded-2xl border-0 bg-[#f5f5f5] shadow-xs">
      {/* Clean toolbar matching .assistant-code-toolbar */}
      <div className="flex items-center justify-between min-h-[2.5rem] px-3.5 py-1.5 border-b border-neutral-200/60 bg-[#f5f5f5]">
        <span className="text-[11px] font-medium text-neutral-500 lowercase tracking-wide">
          {title ? title.toLowerCase() : "diagram"}
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowCode(!showCode)}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-900 hover:bg-neutral-200/60 transition-colors cursor-pointer border-0"
            title={showCode ? "Show diagram" : "View source"}
          >
            {showCode ? <Eye size={12} /> : <Code size={12} />}
            <span>{showCode ? "diagram" : "source"}</span>
          </button>

          <div className="h-3 w-px bg-neutral-200 mx-1" />

          <button
            type="button"
            onClick={handleZoomOut}
            title="Zoom out"
            aria-label="Zoom out"
            className="rounded-md p-1.5 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-200/60 transition-colors cursor-pointer border-0"
          >
            <ZoomOut size={13} />
          </button>

          <span className="text-[10px] font-mono text-neutral-400 px-0.5 select-none">
            {Math.round(zoomLevel * 100)}%
          </span>

          <button
            type="button"
            onClick={handleZoomIn}
            title="Zoom in"
            aria-label="Zoom in"
            className="rounded-md p-1.5 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-200/60 transition-colors cursor-pointer border-0"
          >
            <ZoomIn size={13} />
          </button>

          {zoomLevel !== 1 && (
            <button
              type="button"
              onClick={handleResetZoom}
              title="Reset zoom"
              aria-label="Reset zoom"
              className="rounded-md p-1.5 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-200/60 transition-colors cursor-pointer border-0"
            >
              <RotateCcw size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Main Diagram Area */}
      <div className="p-2 sm:p-2.5">
        {showCode ? (
          <pre className="max-h-72 overflow-x-auto rounded-xl bg-white p-3 font-mono text-[11px] text-neutral-800 shadow-2xs">
            <code>{chart}</code>
          </pre>
        ) : (
          <div
            ref={containerRef}
            className="relative flex min-h-[140px] items-center justify-center overflow-x-auto rounded-xl bg-white p-4 shadow-2xs"
          >
            <div
              style={{
                transform: `scale(${zoomLevel})`,
                transformOrigin: "center center",
                transition: "transform 140ms ease-out",
              }}
              className="flex justify-center"
              dangerouslySetInnerHTML={{ __html: svgHtml }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
