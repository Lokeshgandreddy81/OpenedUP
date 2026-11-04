import React, { useEffect, useState, useId } from "react";
import mermaid from "mermaid";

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
  securityLevel: "loose",
  fontFamily:
    "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  themeVariables: {
    fontFamily:
      "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    fontSize: "13px",
    primaryColor: "#f8fafc",
    primaryTextColor: "#0f172a",
    primaryBorderColor: "transparent",
    lineColor: "#64748b",
    secondaryColor: "#f1f5f9",
    tertiaryColor: "#ffffff",
    mainBkg: "transparent",
    nodeBorder: "transparent",
    nodeTextColor: "#0f172a",
    clusterBkg: "transparent",
    clusterBorder: "#e2e8f0",
    edgeLabelBackground: "transparent",
    actorBkg: "#f8fafc",
    actorBorder: "transparent",
    actorTextColor: "#0f172a",
    signalColor: "#64748b",
    signalTextColor: "#0f172a",
  },
  themeCSS: `
    .background { fill: transparent !important; }
    .node rect, .node circle, .node ellipse, .node polygon, .node path {
      rx: 8px !important;
      ry: 8px !important;
      stroke: transparent !important;
      stroke-width: 0 !important;
      filter: none !important;
    }
    .node .label {
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif !important;
      font-weight: 600 !important;
      font-size: 13px !important;
      line-height: 1.4 !important;
    }
    .cluster rect {
      rx: 12px !important;
      ry: 12px !important;
      stroke: transparent !important;
      stroke-width: 0 !important;
      stroke-dasharray: none !important;
      fill: transparent !important;
    }
    .cluster text {
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif !important;
      font-weight: 700 !important;
      font-size: 11px !important;
      fill: #64748b !important;
      text-transform: uppercase !important;
      letter-spacing: 0.06em !important;
    }
    .edgePath path.path,
    .messageLine0,
    .messageLine1,
    .loopLine,
    .actor-line {
      stroke: #64748b !important;
      stroke-width: 2.5px !important;
      stroke-linecap: round !important;
    }
    .marker {
      fill: #64748b !important;
      stroke: #64748b !important;
    }
    .edgeLabel {
      background-color: transparent !important;
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif !important;
      font-size: 14px !important;
      font-weight: 700 !important;
      line-height: 1.2 !important;
      letter-spacing: 0.01em !important;
      color: #334155 !important;
      padding: 0 !important;
      border: 0 !important;
      box-shadow: none !important;
      text-shadow: 0 0 3px #fff, 0 0 6px #fff !important;
    }
    .edgeLabel div,
    .edgeLabel span,
    .edgeLabel p,
    .edgeLabel text,
    .edgeLabel tspan {
      color: #334155 !important;
      fill: #334155 !important;
      font-size: 14px !important;
      font-weight: 700 !important;
      text-shadow: 0 0 3px #fff, 0 0 6px #fff !important;
      -webkit-text-stroke: 1px #fff !important;
      paint-order: stroke fill !important;
    }
    .edgeLabel tspan,
    .messageText,
    .labelText {
      fill: #334155 !important;
      font-size: 14px !important;
      font-weight: 600 !important;
      paint-order: stroke fill !important;
      stroke: #fff !important;
      stroke-width: 4px !important;
      stroke-linejoin: round !important;
    }
    .actor text,
    text.actor {
      font-size: 15px !important;
      font-weight: 600 !important;
    }
    .edgeLabel div,
    .edgeLabel span,
    .edgeLabel p,
    .edgeLabel rect,
    .labelBkg {
      background: transparent !important;
      fill: transparent !important;
      stroke: transparent !important;
      border: 0 !important;
      box-shadow: none !important;
      padding: 0 !important;
    }
  `,
  flowchart: {
    htmlLabels: true,
    curve: "basis",
    padding: 16,
    nodeSpacing: 50,
    rankSpacing: 50,
  },
  sequence: {
    diagramMarginX: 20,
    diagramMarginY: 12,
    actorMargin: 50,
    width: 140,
    height: 44,
    boxMargin: 8,
  },
});

function classifyNode(id: string, label: string): { fill: string; stroke: string; text: string } {
  const combined = `${id} ${label}`.toLowerCase();
  // 1. Client / Frontend / UI / User (Google Blue)
  if (
    /client|web|mobile|frontend|browser|user|ui|app\b|device|viewer/i.test(combined) &&
    !/service|backend|api|server|cluster/i.test(combined)
  ) {
    return { fill: "#1D4ED8", stroke: "transparent", text: "#FFFFFF" };
  }
  // 2. Gateway / Edge / Ingress / Proxy (Slate Neutral)
  if (/gateway|proxy|ingress|router|edge|nginx|loadbalancer|envoy|traefik/i.test(combined)) {
    return { fill: "#475569", stroke: "transparent", text: "#FFFFFF" };
  }
  // 3. Auth / Security / Identity / Permissions (Deep Purple / Violet)
  if (/auth|identity|jwt|oauth|security|login|session|permission|iam|rbac/i.test(combined)) {
    return { fill: "#6D28D9", stroke: "transparent", text: "#FFFFFF" };
  }
  // 4. In-Memory Cache (OpenAI Emerald Mint)
  if (/cache|redis|memcache|in-memory|hazelcast/i.test(combined)) {
    return { fill: "#047857", stroke: "transparent", text: "#FFFFFF" };
  }
  // 5. Database / Persistence / Storage (Warm Amber Gold)
  if (
    /db|database|postgres|mysql|mongo|sql|primary|replica|storage|sqlite|s3|blob/i.test(combined)
  ) {
    return { fill: "#B45309", stroke: "transparent", text: "#FFFFFF" };
  }
  // 6. Queue / Streaming / Broker / Events (Warm Peach Orange)
  if (/queue|kafka|rabbit|sqs|event|pubsub|stream|broker|topic/i.test(combined)) {
    return { fill: "#C2410C", stroke: "transparent", text: "#FFFFFF" };
  }
  // 7. Core Services / Backend / API / Microservice (Deep Indigo)
  if (/service|backend|core|worker|engine|api|server|microservice|appservice/i.test(combined)) {
    return { fill: "#1D4ED8", stroke: "transparent", text: "#FFFFFF" };
  }
  // Default clean slate
  return { fill: "#475569", stroke: "transparent", text: "#FFFFFF" };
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
  if (/^\s*(?:graph|flowchart)\b/i.test(chart)) {
    const lines = chart.split("\n");
    const filteredLines: string[] = [];
    const nodes = new Map<string, string>(); // id -> label

    for (const line of lines) {
      const trimmed = line.trim();
      // Drop any raw/harsh style lines emitted by the model
      if (/^style\s+([a-zA-Z][a-zA-Z0-9_]*)\s+/i.test(trimmed)) {
        continue;
      }
      filteredLines.push(line);
    }

    const cleanBody = filteredLines.join("\n");
    // Extract nodes defined with shapes: [label], (label), [(label)], >label], [[label]], etc.
    const pattern =
      /(?:^|[\s;>\-&|])([a-zA-Z][a-zA-Z0-9_]*)\s*(?:\[\[|\[\(|\(\[|\[|\(|\{|\(\(|>)\s*["']?([^\])}"'\n]+?)["']?\s*(?:\]\]|\)\]|\]\)|\]|\)|\}|\)\)|\])/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(cleanBody)) !== null) {
      const id = match[1].trim();
      const label = match[2].trim();
      const reserved = [
        "subgraph",
        "end",
        "graph",
        "flowchart",
        "classdef",
        "class",
        "style",
        "click",
      ];
      if (!reserved.includes(id.toLowerCase()) && !nodes.has(id)) {
        nodes.set(id, label);
      }
    }

    // Also extract bare nodes used in arrows: e.g. "Client --> APIGateway"
    const bareArrowPattern =
      /(?:^|[\s;])([a-zA-Z][a-zA-Z0-9_]*)\s*(?:-->|---|==>|-\.->)\s*(?:\|[^|\n]*\|\s*)?([a-zA-Z][a-zA-Z0-9_]*)/g;
    while ((match = bareArrowPattern.exec(cleanBody)) !== null) {
      const id1 = match[1].trim();
      const id2 = match[2].trim();
      const reserved = [
        "subgraph",
        "end",
        "graph",
        "flowchart",
        "classdef",
        "class",
        "style",
        "click",
      ];
      if (!reserved.includes(id1.toLowerCase()) && !nodes.has(id1)) {
        nodes.set(id1, id1);
      }
      if (!reserved.includes(id2.toLowerCase()) && !nodes.has(id2)) {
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

export const MermaidRenderer: React.FC<MermaidRendererProps> = ({
  chart,
  isStreaming = false,
  title,
  answerContext = "",
}) => {
  const [svgHtml, setSvgHtml] = useState<string>("");
  const [renderError, setRenderError] = useState<string | null>(null);
  const uniqueId = useId().replace(/[:]/g, "_");

  useEffect(() => {
    let isCancelled = false;

    if (isStreaming) {
      return;
    }

    const cleanChart = beautifyMermaidChart(chart);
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
          // Make SVG fill width naturally rather than being a tiny fixed box
          const responsiveSvg = svg
            .replace(/<svg\b([^>]*)\bwidth="[^"]*"/i, "<svg$1")
            .replace(
              /<svg\b([^>]*)\bstyle="[^"]*max-width:[^;"]*;?[^"]*"/i,
              '<svg$1 style="width: 100%; max-width: 100%; height: auto; display: block;"'
            );
          setSvgHtml(responsiveSvg);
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

  if (isStreaming && !svgHtml) {
    return (
      <div className="w-full my-3.5 p-2 text-center">
        <span className="text-[11.5px] font-medium text-neutral-500 animate-pulse">
          Rendering diagram...
        </span>
      </div>
    );
  }

  if (renderError) {
    return (
      <section className="my-4 w-full text-sm text-slate-700" aria-label="Diagram fallback">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="font-medium text-slate-800">This diagram could not be displayed.</p>
          <details className="text-xs text-slate-500">
            <summary className="w-fit cursor-pointer">Inspect diagram source</summary>
            <pre className="mt-2 max-h-56 max-w-full overflow-auto whitespace-pre-wrap break-words font-mono text-xs">
              {chart}
            </pre>
          </details>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          {answerContext.trim()
            ? "The written explanation remains above."
            : "Use the surrounding answer for the explanation; the diagram source is available if needed."}
        </p>
      </section>
    );
  }

  return (
    <figure className="@container my-3.5 w-full min-w-0">
      {title && (
        <figcaption className="mb-2 text-[15px] font-semibold tracking-tight text-neutral-900">
          {title}
        </figcaption>
      )}
      <div className="w-full overflow-x-auto">
        <div
          className="@max-sm:min-w-[640px] flex min-h-[160px] w-full items-center justify-center"
          dangerouslySetInnerHTML={{ __html: svgHtml }}
        />
      </div>
    </figure>
  );
};
