import React, { useEffect, useRef, useState, useId } from "react";
import { Maximize2, X } from "lucide-react";
import { sanitizeSvgMarkup, validateMermaidSource } from "@charan-interiors/contracts";
import mermaid from "mermaid";
import { useDiagramPreview } from "./DiagramPreviewContext";

interface MermaidRendererProps {
  chart: string;
  isStreaming?: boolean;
  title?: string;
  answerContext?: string;
}

// Sophisticated, production-grade Mermaid theme inspired by Sara Benchmarks design language
mermaid.initialize({
  startOnLoad: false,
  theme: "base",
  securityLevel: "strict",
  // Use native SVG text globally so Safari does not mis-measure or drop
  // foreignObject HTML labels inside flowchart, state, or class nodes.
  htmlLabels: false,
  fontFamily:
    "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  themeVariables: {
    fontFamily:
      "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    fontSize: "12.5px",
    primaryColor: "#1e293b",
    primaryTextColor: "#ffffff",
    primaryBorderColor: "transparent",
    lineColor: "#64748b",
    secondaryColor: "#0f172a",
    tertiaryColor: "#18181b",
    mainBkg: "#1e293b",
    nodeBorder: "transparent",
    nodeTextColor: "#ffffff",
    textColor: "#0f172a",
    labelColor: "#ffffff",
    classText: "#ffffff",
    clusterBkg: "transparent",
    clusterBorder: "#cbd5e1",
    edgeLabelBackground: "#ffffff",
    actorBkg: "#1e293b",
    actorBorder: "transparent",
    actorTextColor: "#ffffff",
    signalColor: "#64748b",
    signalTextColor: "#0f172a",
  },
  themeCSS: `
    .background { fill: transparent !important; }
    .node rect, .node circle, .node ellipse, .node polygon {
      rx: 8px !important;
      ry: 8px !important;
      stroke: transparent !important;
      stroke-width: 0 !important;
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.10)) !important;
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1) !important;
    }
    .node path {
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.10)) !important;
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1) !important;
    }
    .node .label, .node .label text, .node .label tspan, .node text, .node tspan, .node .nodeLabel, .node foreignObject div, .node foreignObject span {
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif !important;
      font-weight: 600 !important;
      font-size: 12.5px !important;
      line-height: 1.35 !important;
      text-align: center !important;
      fill: #ffffff !important;
      color: #ffffff !important;
      opacity: 1 !important;
      visibility: visible !important;
      text-shadow: none !important;
      stroke: none !important;
      -webkit-text-stroke: 0 !important;
    }
    .cluster rect {
      rx: 12px !important;
      ry: 12px !important;
      stroke: #cbd5e1 !important;
      stroke-width: 1px !important;
      stroke-dasharray: 4 4 !important;
      fill: rgba(248, 250, 252, 0.5) !important;
    }
    .cluster text {
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif !important;
      font-weight: 600 !important;
      font-size: 11px !important;
      fill: #475569 !important;
      text-transform: uppercase !important;
      letter-spacing: 0.06em !important;
    }
    .cluster .nodeLabel,
    .cluster foreignObject,
    .cluster foreignObject div,
    .cluster foreignObject span {
      color: #475569 !important;
      fill: #475569 !important;
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif !important;
      font-size: 11px !important;
      font-weight: 600 !important;
      opacity: 1 !important;
      text-transform: uppercase !important;
      letter-spacing: 0.06em !important;
    }
    .edgePath path.path,
    .messageLine0,
    .messageLine1,
    .loopLine,
    .actor-line {
      stroke: #64748b !important;
      stroke-width: 1.75px !important;
      stroke-linecap: round !important;
      stroke-linejoin: round !important;
    }
    .marker {
      fill: #64748b !important;
      stroke: #64748b !important;
    }
    .edgeLabel {
      background-color: transparent !important;
      overflow: visible !important;
    }
    .edgeLabel foreignObject {
      overflow: visible !important;
    }
    .edgeLabel foreignObject div,
    .edgeLabel foreignObject span,
    .edgeLabel .label div,
    .edgeLabel .label span {
      display: inline-block !important;
      background: #ffffff !important;
      background-color: #ffffff !important;
      color: #0f172a !important;
      padding: 3px 8px !important;
      border-radius: 6px !important;
      border: 1px solid #e2e8f0 !important;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05), 0 0 0 2px #ffffff !important;
      font-size: 11px !important;
      font-weight: 600 !important;
      line-height: 1.35 !important;
      letter-spacing: 0.01em !important;
      white-space: nowrap !important;
      text-align: center !important;
    }
    .edgeLabel rect,
    .edgeLabel .labelBkg,
    rect.labelBkg {
      fill: #ffffff !important;
      fill-opacity: 1 !important;
      stroke: #e2e8f0 !important;
      stroke-width: 1px !important;
      rx: 6px !important;
      ry: 6px !important;
      filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.05)) !important;
    }
    .edgeLabel text,
    .edgeLabel tspan,
    .messageText,
    .labelText {
      fill: #0f172a !important;
      color: #0f172a !important;
      font-size: 11px !important;
      font-weight: 600 !important;
      stroke: none !important;
      stroke-width: 0 !important;
      text-shadow: none !important;
    }
    .actor text,
    text.actor {
      font-size: 14.5px !important;
      font-weight: 600 !important;
    }
  `,
  flowchart: {
    // Native SVG text is sized predictably in Safari and avoids foreignObject
    // layout differences that can leave rendered node shapes without labels.
    htmlLabels: false,
    curve: "basis",
    padding: 18,
    nodeSpacing: 56,
    rankSpacing: 68,
  },
  sequence: {
    diagramMarginX: 14,
    diagramMarginY: 10,
    actorMargin: 34,
    width: 124,
    height: 40,
    boxMargin: 6,
  },
});

function classifyNode(id: string, label: string): { fill: string; stroke: string; text: string } {
  const combined = `${id} ${label}`.toLowerCase();
  if (/objective|outcome|competenc/i.test(combined)) {
    return { fill: "#B45309", stroke: "transparent", text: "#FFFFFF" };
  }
  if (/lesson|lecture|topic/i.test(combined)) {
    return { fill: "#047857", stroke: "transparent", text: "#FFFFFF" };
  }
  if (/module|unit|chapter/i.test(combined)) {
    return { fill: "#6D28D9", stroke: "transparent", text: "#FFFFFF" };
  }
  if (/course|program|curriculum/i.test(combined)) {
    return { fill: "#1D4ED8", stroke: "transparent", text: "#FFFFFF" };
  }
  // 1. Client / Frontend / UI / User (Deep Cobalt Blue)
  if (
    /client|web|mobile|frontend|browser|user|ui|app\b|device|viewer/i.test(combined) &&
    !/service|backend|api|server|cluster/i.test(combined)
  ) {
    return { fill: "#1D4ED8", stroke: "transparent", text: "#FFFFFF" };
  }
  // 2. Gateway / Edge / Ingress / Proxy (Deep Graphite Slate)
  if (/gateway|proxy|ingress|router|edge|nginx|loadbalancer|envoy|traefik/i.test(combined)) {
    return { fill: "#1E293B", stroke: "transparent", text: "#FFFFFF" };
  }
  // 3. Auth / Security / Identity / Permissions (Deep Violet Purple)
  if (/auth|identity|jwt|oauth|security|login|session|permission|iam|rbac/i.test(combined)) {
    return { fill: "#6D28D9", stroke: "transparent", text: "#FFFFFF" };
  }
  // 4. In-Memory Cache (Deep Emerald Mint)
  if (/cache|redis|memcache|in-memory|hazelcast/i.test(combined)) {
    return { fill: "#047857", stroke: "transparent", text: "#FFFFFF" };
  }
  // 5. Database / Persistence / Storage (Rich Terracotta Bronze)
  if (
    /db|database|postgres|mysql|mongo|sql|primary|replica|storage|sqlite|s3|blob/i.test(combined)
  ) {
    return { fill: "#B45309", stroke: "transparent", text: "#FFFFFF" };
  }
  // 6. Queue / Streaming / Broker / Events (Warm Burnt Coral)
  if (/queue|kafka|rabbit|sqs|event|pubsub|stream|broker|topic/i.test(combined)) {
    return { fill: "#C2410C", stroke: "transparent", text: "#FFFFFF" };
  }
  // 7. Core Services / Backend / API / Microservice (Deep Midnight Indigo)
  if (/service|backend|core|worker|engine|api|server|microservice|appservice/i.test(combined)) {
    return { fill: "#1E3A8A", stroke: "transparent", text: "#FFFFFF" };
  }
  // Default dark slate node
  return { fill: "#1E293B", stroke: "transparent", text: "#FFFFFF" };
}

function beautifyMermaidChart(rawChart: string): string {
  let chart = rawChart.trim();

  // Normalize ad-hoc Mermaid colors into a consistent vivid, high-contrast palette.
  chart = chart
    .replace(/fill:#ff[0-9a-f]{4}/gi, "fill:#4285f4,stroke:#245ec7,color:#ffffff")
    .replace(/fill:#f0f\b/gi, "fill:#4285f4,stroke:#245ec7,color:#ffffff")
    .replace(/fill:pink\b/gi, "fill:#eb3568,stroke:#bd2852,color:#ffffff")
    .replace(
      /fill:#(?:[0-9a-f]{2}ff[0-9a-f]{2}|0f0|b3ffb3|lightgreen)\b/gi,
      "fill:#10a37f,stroke:#087a60,color:#ffffff"
    )
    .replace(/fill:#(?:99ccff|b3b3ff|00f)\b/gi, "fill:#7c59f5,stroke:#5b3cc4,color:#ffffff")
    .replace(/fill:#(?:ffb3b3|salmon|red)\b/gi, "fill:#f32e02,stroke:#c62608,color:#ffffff")
    .replace(/stroke:#(?:000|333|000000|333333)\b/gi, "stroke:#94a3b8");

  // For flowcharts and graphs, intelligently classify nodes and inject benchmark-grade styles
  if (/(?:^|\n)\s*(?:graph|flowchart)\b/i.test(chart)) {
    const lines = chart.split("\n");
    const subgraphIds = new Set(
      lines.flatMap((line) => {
        const match = /^\s*subgraph\s+([a-zA-Z][a-zA-Z0-9_]*)/i.exec(line);
        return match ? [match[1]] : [];
      })
    );
    const filteredLines: string[] = [];
    const nodes = new Map<string, string>(); // id -> label

    for (const line of lines) {
      const trimmed = line.trim();
      // Keep generated styling deterministic; model classes can erase node fills
      // or make labels unreadable against the chat canvas.
      if (/^(?:style|classDef|class|linkStyle)\s+/i.test(trimmed)) {
        continue;
      }
      filteredLines.push(line);
    }

    const cleanBody = filteredLines.join("\n");
    const reserved = new Set([
      "subgraph",
      "end",
      "graph",
      "flowchart",
      "classdef",
      "class",
      "style",
      "click",
      "direction",
      "tb",
      "td",
      "bt",
      "lr",
      "rl",
    ]);

    // Extract nodes defined with shapes: [label], (label), [(label)], >label], [[label]], {{label}}, {label}, [/label/], etc.
    // Supports double quotes, single quotes, or unquoted text (including nested parentheses like (Memory, Variables))
    const pattern =
      /(?:^|[\s;>\-&|])([a-zA-Z0-9_.-]+)\s*(?:\[\[|\[\(|\(\[|\[\/|\[\\|\[|\(|\{\{|\{|\(\(|>)\s*(?:"([^"]*)"|'([^']*)'|([^\]}\n]+?))\s*(?:\/\]|\\\]|\]\]|\)\]|\]\)|\]|\)|\}\}|\}|\)\)|\])/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(cleanBody)) !== null) {
      const id = match[1].trim();
      const label = (match[2] ?? match[3] ?? match[4] ?? "").trim();
      if (!reserved.has(id.toLowerCase()) && !subgraphIds.has(id) && !nodes.has(id)) {
        nodes.set(id, label);
      }
    }

    // Also extract bare nodes used in arrows: e.g. "Client --> APIGateway"
    const bareArrowPattern =
      /(?:^|[\s;])([a-zA-Z0-9_.-]+)\s*(?:-->|---|==>|-\.->|<-->|--[ox]|[ox]--|<--|<==)\s*(?:\|[^|\n]*\|\s*|["'][^"'\n]*["']\s*)?([a-zA-Z0-9_.-]+)/g;
    while ((match = bareArrowPattern.exec(cleanBody)) !== null) {
      const id1 = match[1].trim();
      const id2 = match[2].trim();
      if (!reserved.has(id1.toLowerCase()) && !subgraphIds.has(id1) && !nodes.has(id1)) {
        nodes.set(id1, id1);
      }
      if (!reserved.has(id2.toLowerCase()) && !subgraphIds.has(id2) && !nodes.has(id2)) {
        nodes.set(id2, id2);
      }
    }

    const generatedStyles: string[] = [];
    for (const [id, label] of nodes.entries()) {
      const style = classifyNode(id, label);
      generatedStyles.push(
        `  style ${id} fill:${style.fill},stroke:${style.stroke},stroke-width:1.5px,color:${style.text}`
      );
    }

    return [...filteredLines, ...generatedStyles].join("\n");
  }

  return chart;
}

function formatMermaidSource(source: string): string {
  return source
    .trim()
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/\t/g, "  ").trimEnd())
    .join("\n");
}

function makeResponsiveSvg(svg: string, maxHeight: number | null): string {
  let cleaned = svg.replace(/<svg\b([^>]*)>/i, (_tag, attributes: string) => {
    const responsiveAttributes = attributes
      .replace(/\swidth="[^"]*"/i, "")
      .replace(/\sheight="[^"]*"/i, "")
      .replace(/\sstyle="[^"]*"/i, "");
    const heightRule = maxHeight ? `max-height:${maxHeight}px;` : "";
    return `<svg${responsiveAttributes} width="100%" preserveAspectRatio="xMidYMid meet" style="display:block;width:100%;height:auto;max-width:100%;${heightRule}overflow:visible;">`;
  });

  // Ensure foreignObject elements never clip labels or multi-line text
  cleaned = cleaned.replace(/<foreignObject\b([^>]*)>/gi, (match, attrs: string) => {
    if (/style="/i.test(attrs)) {
      return `<foreignObject${attrs.replace(/style="([^"]*)"/i, 'style="$1;overflow:visible !important;')}>`;
    }
    return `<foreignObject${attrs} style="overflow:visible !important;">`;
  });

  return sanitizeSvgMarkup(cleaned, { allowForeignObject: true });
}

/**
 * Validates the actual rendered SVG output rather than trusting mermaid.render() alone.
 * Checks for a valid positive viewBox and non-empty visible label text.
 */
export function validateRenderedMermaidSvg(svg: string, source: string): { valid: boolean; reason?: string } {
  if (!svg || !/<svg\b/i.test(svg)) {
    return { valid: false, reason: "Renderer did not produce an SVG element." };
  }
  const viewBox = /\bviewBox="[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)"/i.exec(svg);
  const width = Number(viewBox?.[1]);
  const height = Number(viewBox?.[2]);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { valid: false, reason: "Rendered SVG has an invalid or zero-size viewBox." };
  }
  // Confirm rendered diagram carries visible text labels (catches Safari/Mermaid blank-label regressions)
  const textMatches = [...svg.matchAll(/<(?:text|tspan|p|span|div)\b[^>]*>([^<]+)<\//gi)]
    .map((m) => m[1]?.trim() ?? "")
    .filter((value) => value.length > 0);
  if (textMatches.length === 0 && source.trim().length > 0) {
    return { valid: false, reason: "Rendered diagram SVG contains no visible text labels." };
  }
  return { valid: true };
}

async function renderPreviewSvg(source: string, renderPrefix: string): Promise<string> {
  const renderId = `${renderPrefix}_preview_edit_${Date.now()}`;
  const { svg } = await renderMermaidSource(source, renderId);
  return makeResponsiveSvg(svg, null);
}

async function renderMermaidSource(source: string, renderId: string) {
  const rawSource = formatMermaidSource(source);
  const precheck = validateMermaidSource(rawSource);
  if (!precheck.valid && precheck.issues.some((i) => /disallowed script|unsafe URL/i.test(i))) {
    throw new Error(precheck.issues[0]);
  }
  const styledSource = beautifyMermaidChart(rawSource);
  try {
    const styledResult = await mermaid.render(renderId, styledSource);
    const check = validateRenderedMermaidSvg(styledResult.svg, rawSource);
    if (check.valid) return styledResult;
    if (styledSource === rawSource) throw new Error(check.reason || "Invalid rendered SVG.");
  } catch (styledError) {
    // Styling is an enhancement. If our rewrite or style injection is rejected,
    // retry the original diagram so valid model output still renders.
    if (styledSource === rawSource) throw styledError;
  }
  const rawResult = await mermaid.render(`${renderId}_raw`, rawSource);
  const rawCheck = validateRenderedMermaidSvg(rawResult.svg, rawSource);
  if (!rawCheck.valid) {
    throw new Error(rawCheck.reason || "Rendered diagram SVG failed visibility validation.");
  }
  return rawResult;
}

export const MermaidRenderer: React.FC<MermaidRendererProps> = ({
  chart,
  isStreaming = false,
  title,
  answerContext = "",
}) => {
  const [svgHtml, setSvgHtml] = useState<string>("");
  const [previewSvgHtml, setPreviewSvgHtml] = useState<string>("");
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isLargeDiagram, setIsLargeDiagram] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [renderedChart, setRenderedChart] = useState("");
  const expandedDialogRef = useRef<HTMLElement>(null);
  const expandedCloseRef = useRef<HTMLButtonElement>(null);
  const previewController = useDiagramPreview();
  const uniqueId = useId().replace(/[:]/g, "_");
  const isPreviewActive = previewController?.activeDiagramId === uniqueId;

  useEffect(() => {
    if (isStreaming || !previewController || !previewSvgHtml || renderedChart !== chart) return;
    previewController.register({
      id: uniqueId,
      title: title || "Diagram preview",
      svg: previewSvgHtml,
      source: beautifyMermaidChart(chart),
      renderSource: (source) => renderPreviewSvg(source, uniqueId),
    });
  }, [chart, isStreaming, previewController, previewSvgHtml, renderedChart, title, uniqueId]);

  useEffect(() => {
    if (!isExpanded) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    expandedCloseRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsExpanded(false);
      if (event.key !== "Tab") return;
      const focusable = expandedDialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [isExpanded]);

  useEffect(() => {
    let isCancelled = false;

    if (isStreaming) {
      setSvgHtml("");
      setPreviewSvgHtml("");
      setRenderedChart("");
      setRenderError(null);
      setIsLargeDiagram(false);
      return;
    }

    const cleanChart = formatMermaidSource(chart);
    if (!cleanChart) {
      setSvgHtml("");
      setPreviewSvgHtml("");
      setRenderError(null);
      return;
    }

    const renderDiagram = async () => {
      setSvgHtml("");
      setPreviewSvgHtml("");
      setRenderedChart("");
      setIsLargeDiagram(false);
      setRenderError(null);
      try {
        const renderId = `mermaid_${uniqueId}_${Date.now()}`;
        const { svg } = await renderMermaidSource(cleanChart, renderId);
        if (!isCancelled) {
          const viewBox = /\bviewBox="[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)"/i.exec(svg);
          const viewWidth = Number(viewBox?.[1]);
          const viewHeight = Number(viewBox?.[2]);
          const shouldOfferExpandedView =
            viewWidth > 0 &&
            viewHeight > 0 &&
            (viewWidth > 1200 || viewHeight > 480 || viewHeight / viewWidth > 0.56);
          setIsLargeDiagram(shouldOfferExpandedView);
          setIsExpanded(false);
          // Keep Mermaid's measured viewBox, while letting the chat column own the width.
          const responsiveSvg = makeResponsiveSvg(svg, shouldOfferExpandedView ? 420 : 560);
          const responsivePreviewSvg = makeResponsiveSvg(svg, null);
          setSvgHtml(responsiveSvg);
          setPreviewSvgHtml(responsivePreviewSvg);
          setRenderedChart(chart);
          setRenderError(null);
        }
      } catch (err: unknown) {
        if (!isCancelled) {
          const errMsg = err instanceof Error ? err.message : String(err);
          setRenderError(errMsg);
          setSvgHtml("");
          setPreviewSvgHtml("");
          setRenderedChart(chart);
        }
      } finally {
        // Clean up any stray container divs Mermaid may have injected directly into document.body on error
        document.querySelectorAll(`[id*="${uniqueId}"]`).forEach((el) => {
          if (el.parentElement === document.body) {
            el.remove();
          }
        });
      }
    };

    void renderDiagram();

    return () => {
      isCancelled = true;
    };
  }, [chart, isStreaming, uniqueId]);

  if (isStreaming || (chart.trim() && renderedChart !== chart)) {
    return (
      <div className="w-full my-3.5 p-2 text-center">
        <span className="chat-diagram-rendering text-[11.5px] font-medium text-neutral-500">
          Rendering diagram...
        </span>
      </div>
    );
  }

  if (renderError) {
    return (
      <section
        className="my-4 w-full min-w-0 text-sm text-neutral-700"
        aria-label="Diagram fallback"
      >
        <div className="flex min-w-0 flex-col items-start gap-2">
          <p className="text-[13px] font-semibold leading-5 text-neutral-900">
            This diagram could not be displayed.
          </p>
          <details className="w-full min-w-0 text-[12px] text-neutral-600">
            <summary className="w-fit cursor-pointer font-semibold leading-5 text-neutral-700 underline decoration-neutral-300 underline-offset-4 transition hover:text-neutral-950">
              Inspect diagram source
            </summary>
            <pre className="mt-2 max-h-64 max-w-full overflow-auto whitespace-pre-wrap break-words rounded-lg bg-neutral-50 px-3.5 py-3 font-mono text-[11.5px] leading-[1.75] text-neutral-700">
              <code>{formatMermaidSource(chart)}</code>
            </pre>
          </details>
        </div>
        <p className="mt-1 text-xs text-neutral-500">
          {answerContext.trim()
            ? "The written explanation remains above."
            : "Use the surrounding answer for the explanation; the diagram source is available if needed."}
        </p>
      </section>
    );
  }

  return (
    <figure className="chat-visual-column @container my-3.5 border-0 bg-transparent p-0 shadow-none">
      {title && (
        <figcaption className="mb-2 text-[15px] font-semibold tracking-tight text-neutral-900">
          {title}
        </figcaption>
      )}
      {!isExpanded && (
        <div className="mb-1 flex items-center justify-between gap-3">
          {isPreviewActive ? (
            <p className="text-[12px] leading-5 text-neutral-500">
              Diagram open in the side preview.
            </p>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => {
              if (previewController) {
                if (isPreviewActive) {
                  previewController.close();
                } else {
                  previewController.open({
                    id: uniqueId,
                    title: title || "Diagram preview",
                    svg:
                      previewSvgHtml ||
                      svgHtml.replace(/max-height:\s*420px;/g, "max-height:none;"),
                    source: beautifyMermaidChart(chart),
                    renderSource: (source) => renderPreviewSvg(source, uniqueId),
                  });
                }
              } else {
                setIsExpanded(true);
              }
            }}
            className="inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 hover:text-neutral-950 border border-neutral-200/60 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 active:scale-[0.98]"
            aria-label={isPreviewActive ? "Close diagram preview" : "Open diagram preview"}
          >
            {isPreviewActive ? (
              <X size={13} aria-hidden="true" />
            ) : (
              <Maximize2 size={13} aria-hidden="true" />
            )}
            {isPreviewActive ? "Close preview" : "Open preview"}
          </button>
        </div>
      )}
      {!isPreviewActive && (
        <div className="diagram-render-reveal w-full min-w-0 flex justify-center">
          <div
            className="w-full min-w-0 overflow-x-auto overflow-y-hidden"
            dangerouslySetInnerHTML={{ __html: svgHtml }}
          />
        </div>
      )}
      {isExpanded && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-neutral-950/35 p-3 sm:p-6">
          <section
            ref={expandedDialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={title || "Full diagram"}
            className="flex max-h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex shrink-0 items-center gap-4 px-5 py-3">
              <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-neutral-900">
                {title || "Diagram"}
              </h2>
              <button
                ref={expandedCloseRef}
                type="button"
                onClick={() => setIsExpanded(false)}
                aria-label="Close full diagram"
                className="grid size-9 shrink-0 place-items-center rounded-full text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
              >
                <X size={17} />
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-auto px-4 pb-4 sm:px-6">
              <div
                className="mx-auto w-full min-w-0 max-w-5xl [&>svg]:!max-h-none"
                dangerouslySetInnerHTML={{ __html: svgHtml }}
              />
            </div>
          </section>
        </div>
      )}
    </figure>
  );
};
