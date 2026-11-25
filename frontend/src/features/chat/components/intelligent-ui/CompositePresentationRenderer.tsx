import React from "react";
import dagre from "@dagrejs/dagre";
import {
  JSONUIProvider,
  Renderer,
  schema,
  type ComponentRegistry,
  type Spec,
} from "@json-render/react";
import { CompositePresentationBlockSchema } from "@charan-interiors/contracts";
import { z } from "zod";
import type {
  CompositePresentationBlock,
  CompositePresentationPayload,
  PresentationDiagramBlock,
} from "@charan-interiors/contracts";
import { ChartVisualRenderer } from "./ChartVisualRenderer";

interface CompositePresentationRendererProps {
  data: CompositePresentationPayload;
}

const calloutStyles = {
  insight: "bg-blue-50/80 text-blue-950",
  example: "bg-emerald-50/80 text-emerald-950",
  caution: "bg-amber-50/80 text-amber-950",
} as const;

export const CompositePresentationRenderer: React.FC<CompositePresentationRendererProps> = ({
  data,
}) => {
  const result = compositeRenderCatalog.validate(compositeToRenderSpec(data));
  if (!result.success || !result.data) {
    return <CompositePresentationFallback data={data} />;
  }
  return (
    <JSONUIProvider registry={compositeRegistry}>
      <Renderer spec={result.data} registry={compositeRegistry} />
    </JSONUIProvider>
  );
};

const compositeRenderCatalog = schema.createCatalog({
  components: {
    Presentation: {
      props: z.object({ title: z.string(), subtitle: z.string().optional() }),
      slots: ["default"],
      description: "Sara's styled container for an approved composite presentation.",
    },
    PresentationBlock: {
      props: z.object({ block: CompositePresentationBlockSchema }),
      slots: [],
      description: "One block already validated by Sara's shared composite contract.",
    },
  },
  actions: {},
});

const compositeRegistry: ComponentRegistry = {
  Presentation: ({ element, children }) => {
    const props = element.props as { title: string; subtitle?: string };
    return (
      <PresentationFrame title={props.title} subtitle={props.subtitle}>
        {children}
      </PresentationFrame>
    );
  },
  PresentationBlock: ({ element }) => (
    <PresentationBlockView block={(element.props as { block: CompositePresentationBlock }).block} />
  ),
};

function compositeToRenderSpec(data: CompositePresentationPayload): Spec {
  const elements: Spec["elements"] = {
    presentation: {
      type: "Presentation",
      props: { title: data.title, subtitle: data.subtitle },
      children: data.blocks.map((_, index) => `block-${index}`),
    },
  };

  data.blocks.forEach((block, index) => {
    elements[`block-${index}`] = {
      type: "PresentationBlock",
      props: { block },
      children: [],
    };
  });

  return { root: "presentation", elements };
}

const PresentationFrame: React.FC<{
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => (
  <article
    className="my-5 overflow-hidden rounded-2xl border-0 bg-transparent shadow-none"
    aria-label={title}
  >
    <header className="border-b-0 bg-gradient-to-br from-slate-50/50 via-white to-blue-50/30 px-5 py-5 sm:px-7 sm:py-6">
      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-700">
        Learning presentation
      </p>
      <h2 className="mt-2 font-serif text-[24px] leading-tight tracking-[-0.025em] text-neutral-950 sm:text-[30px]">
        {title}
      </h2>
      {subtitle && <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-600">{subtitle}</p>}
    </header>
    <div className="space-y-4 px-4 py-4 sm:space-y-5 sm:px-6 sm:py-6">{children}</div>
  </article>
);

const CompositePresentationFallback: React.FC<CompositePresentationRendererProps> = ({ data }) => (
  <PresentationFrame title={data.title} subtitle={data.subtitle}>
    {data.blocks.map((block, index) => (
      <PresentationBlockView key={`${block.kind}-${index}`} block={block} />
    ))}
  </PresentationFrame>
);

const PresentationBlockView: React.FC<{ block: CompositePresentationBlock }> = ({ block }) => {
  switch (block.kind) {
    case "text":
      return (
        <section className="px-1 py-1" data-presentation-block="text">
          {block.title && (
            <h3 className="mb-1.5 text-[15px] font-semibold tracking-[-0.01em] text-neutral-900">
              {block.title}
            </h3>
          )}
          <p className="whitespace-pre-wrap text-[14px] leading-6 text-neutral-700">{block.body}</p>
        </section>
      );
    case "callout":
      return (
        <aside
          className={`rounded-xl border-0 px-4 py-3.5 ${calloutStyles[block.tone]}`}
          data-presentation-block="callout"
        >
          {block.title && <h3 className="text-[13px] font-semibold">{block.title}</h3>}
          <p className={`text-[13px] leading-5 ${block.title ? "mt-1" : ""}`}>{block.body}</p>
        </aside>
      );
    case "steps":
      return (
        <section data-presentation-block="steps">
          {block.title && (
            <h3 className="mb-3 text-[15px] font-semibold tracking-[-0.01em] text-neutral-900">
              {block.title}
            </h3>
          )}
          <ol className="sara-composite-step-list grid gap-2 pl-0 sm:grid-cols-2">
            {block.steps.map((step, index) => (
              <li
                key={`${step.title}-${index}`}
                className="sara-composite-step flex gap-2 rounded-xl border-0 bg-neutral-100/80 p-3.5"
              >
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-[11px] font-semibold tabular-nums text-white">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <h4 className="text-[13px] font-semibold text-neutral-900">{step.title}</h4>
                  <p className="mt-1 text-[12.5px] leading-5 text-neutral-600">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      );
    case "plan":
      return <InteractivePlanBlock key={JSON.stringify(block)} block={block} />;
    case "comparison":
      return (
        <section data-presentation-block="comparison">
          {block.title && (
            <h3 className="mb-3 text-[15px] font-semibold tracking-[-0.01em] text-neutral-900">
              {block.title}
            </h3>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {block.items.map((item, index) => (
              <section
                key={`${item.title}-${index}`}
                className="rounded-xl border-0 bg-transparent p-4"
              >
                <h4 className="font-serif text-[17px] leading-5 text-neutral-950">{item.title}</h4>
                <p className="mt-2 text-[13px] leading-5 text-neutral-600">{item.summary}</p>
                {item.points && item.points.length > 0 && (
                  <ul className="mt-3 space-y-1.5 border-t-0 pt-3">
                    {item.points.map((point, pointIndex) => (
                      <li
                        key={`${point}-${pointIndex}`}
                        className="flex gap-2 text-[12.5px] leading-5 text-neutral-700"
                      >
                        <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-neutral-400" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </section>
      );
    case "diagram":
      return <PresentationDiagram data={block} />;
    case "chart":
      return <ChartVisualRenderer data={block.chart} />;
  }
};

const InteractivePlanBlock: React.FC<{ block: Extract<CompositePresentationBlock, { kind: "plan" }> }> = ({
  block,
}) => {
  const [completedSteps, setCompletedSteps] = React.useState<Set<number>>(() => new Set());
  const toggleStep = (index: number) => {
    setCompletedSteps((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  return (
    <section data-presentation-block="plan" aria-label={block.title ?? "Task plan"}>
      <header className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-neutral-900">
          {block.title ?? "Task plan"}
        </h3>
        <p className="shrink-0 text-xs tabular-nums text-neutral-500" role="status" aria-live="polite">
          {completedSteps.size} of {block.steps.length} complete
        </p>
      </header>
      <ul className="sara-composite-plan-list grid gap-2 sm:grid-cols-2">
        {block.steps.map((step, index) => {
          const isComplete = completedSteps.has(index);
          return (
            <li key={`${step.title}-${index}`} className="sara-composite-plan-step rounded-xl bg-neutral-100/80 p-3.5">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={isComplete}
                  onChange={() => toggleStep(index)}
                  aria-label={`Complete: ${step.title}`}
                  className="mt-1 size-4 shrink-0 accent-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-700"
                />
                <span className="min-w-0">
                  <span className={`block text-[13px] font-semibold text-neutral-900 ${isComplete ? "line-through decoration-neutral-400" : ""}`}>
                    {step.title}
                  </span>
                  <span className="mt-1 block text-[12.5px] leading-5 text-neutral-600">{step.body}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

interface PositionedDiagramNode {
  id: string;
  title: string;
  detail?: string;
  width: number;
  height: number;
  x: number;
  y: number;
  titleLines: string[];
  detailLines: string[];
}

function wrapLines(value: string, limit: number): string[] {
  const words = value.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (!line) {
      line = word;
    } else if (`${line} ${word}`.length <= limit) {
      line += ` ${word}`;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function layoutDiagram(data: PresentationDiagramBlock): {
  nodes: PositionedDiagramNode[];
  edges: Array<{
    from: string;
    to: string;
    label?: string;
    points: Array<{ x: number; y: number }>;
    x?: number;
    y?: number;
  }>;
  width: number;
  height: number;
} {
  const graph = new dagre.graphlib.Graph();
  graph.setGraph({
    rankdir: data.direction,
    nodesep: 30,
    ranksep: 54,
    marginx: 20,
    marginy: 20,
  });
  graph.setDefaultEdgeLabel(() => ({}));

  const prepared = data.nodes.map((node) => {
    const titleLines = wrapLines(node.title, 26);
    const detailLines = node.detail ? wrapLines(node.detail, 30) : [];
    const width = 228;
    const height = 28 + titleLines.length * 18 + detailLines.length * 15 + 18;
    graph.setNode(node.id, { width, height });
    return { ...node, width, height, titleLines, detailLines };
  });

  data.edges.forEach((edge) => {
    const labelWidth = edge.label ? Math.min(160, edge.label.length * 7 + 12) : 0;
    graph.setEdge(edge.from, edge.to, {
      width: labelWidth,
      height: edge.label ? 20 : 0,
    });
  });
  dagre.layout(graph);

  const nodes = prepared.map((node) => {
    const positioned = graph.node(node.id);
    return {
      ...node,
      x: (positioned?.x ?? node.width / 2) - node.width / 2,
      y: (positioned?.y ?? node.height / 2) - node.height / 2,
    };
  });
  const edges = data.edges.map((edge) => {
    const positioned = graph.edge(edge.from, edge.to);
    return {
      ...edge,
      points: positioned?.points ?? [],
      x: positioned?.x,
      y: positioned?.y,
    };
  });
  const size = graph.graph();
  return {
    nodes,
    edges,
    width: Math.max(360, (size.width ?? 360) + 40),
    height: Math.max(180, (size.height ?? 180) + 40),
  };
}

const PresentationDiagram: React.FC<{ data: PresentationDiagramBlock }> = ({ data }) => {
  const { nodes, edges, width, height } = layoutDiagram(data);
  const markerId = `presentation-arrow-${React.useId().replace(/[:]/g, "")}`;
  const nodePositions = new Map(nodes.map((node) => [node.id, node]));

  return (
    <section data-presentation-block="diagram">
      {data.title && (
        <h3 className="mb-2 text-[15px] font-semibold tracking-[-0.01em] text-neutral-900">
          {data.title}
        </h3>
      )}
      <div className="max-w-full overflow-x-auto rounded-xl border-0 bg-transparent p-2">
        <svg
          role="img"
          aria-label={data.title || "Concept relationship diagram"}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="block max-w-none"
        >
          <defs>
            <marker
              id={markerId}
              markerWidth="9"
              markerHeight="9"
              refX="7"
              refY="4.5"
              orient="auto"
              markerUnits="strokeWidth"
            >
              <path d="M0,0 L9,4.5 L0,9 z" fill="#64748b" />
            </marker>
          </defs>
          {edges.map((edge, index) => {
            const path = edge.points
              .map(
                (point, pointIndex) =>
                  `${pointIndex === 0 ? "M" : "L"}${point.x + 20},${point.y + 20}`
              )
              .join(" ");
            const from = nodePositions.get(edge.from);
            const to = nodePositions.get(edge.to);
            const labelWidth = edge.label ? Math.min(160, edge.label.length * 7 + 12) : 0;
            const labelX = (edge.x ?? ((from?.x ?? 0) + (to?.x ?? 0)) / 2) + 20;
            const labelY = (edge.y ?? ((from?.y ?? 0) + (to?.y ?? 0)) / 2) + 20;
            return (
              <g key={`${edge.from}-${edge.to}-${index}`}>
                {path && (
                  <path
                    d={path}
                    fill="none"
                    stroke="#64748b"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    markerEnd={`url(#${markerId})`}
                  />
                )}
                {edge.label && (
                  <g>
                    <rect
                      x={labelX - labelWidth / 2}
                      y={labelY - 12}
                      width={labelWidth}
                      height={22}
                      rx={8}
                      fill="white"
                      stroke="#e2e8f0"
                      strokeWidth="1"
                    />
                    <text
                      x={labelX}
                      y={labelY + 3}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fill="#334155"
                    >
                      {edge.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          {nodes.map((node) => (
            <g key={node.id}>
              <rect
                x={node.x + 20}
                y={node.y + 20}
                width={node.width}
                height={node.height}
                rx={14}
                fill="#ffffff"
                stroke="#cbd5e1"
                strokeWidth="1.25"
              />
              <text x={node.x + 34} y={node.y + 42} fontSize="13" fontWeight="700" fill="#0f172a">
                {node.titleLines.map((line, index) => (
                  <tspan
                    key={`${node.id}-title-${index}`}
                    x={node.x + 34}
                    dy={index === 0 ? 0 : 17}
                  >
                    {line}
                  </tspan>
                ))}
                {node.detailLines.map((line, index) => (
                  <tspan
                    key={`${node.id}-detail-${index}`}
                    x={node.x + 34}
                    dy={index === 0 ? 21 : 15}
                    fontSize="11.5"
                    fontWeight="400"
                    fill="#475569"
                  >
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </section>
  );
};
