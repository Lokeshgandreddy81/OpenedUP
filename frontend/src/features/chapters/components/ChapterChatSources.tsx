import { useRef } from "react";
import { ArrowRight } from "lucide-react";
import dagre from "@dagrejs/dagre";
import {
  Background,
  BackgroundVariant,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  type Edge,
  type Node,
} from "@xyflow/react";
import type { ChapterChatMessage } from "../services/chapterChatThreads";

interface ChapterChatSourcesProps {
  message: Pick<
    ChapterChatMessage,
    "id" | "citations" | "findings" | "knowledgeMap" | "answerReview"
  >;
  onOpenCitation: (pageNumber: number) => void;
}

export function ChapterChatSources({ message, onOpenCitation }: ChapterChatSourcesProps) {
  const evidencePanelRef = useRef<HTMLDetailsElement>(null);
  const evidencePanelId = `chapter-evidence-panel-${encodeURIComponent(message.id)}`;
  const citations = message.citations ?? [];
  const graph = new dagre.graphlib.Graph();
  graph.setGraph({ rankdir: "LR", nodesep: 40, ranksep: 64, marginx: 24, marginy: 24 });
  graph.setDefaultEdgeLabel(() => ({}));
  (message.knowledgeMap?.nodes ?? []).forEach((node) =>
    graph.setNode(node.id, { width: 164, height: 64 })
  );
  (message.knowledgeMap?.edges ?? []).forEach((edge) =>
    graph.setEdge(edge.from, edge.to, {
      width: Math.min(160, edge.relation.length * 7 + 20),
      height: 22,
    })
  );
  dagre.layout(graph);
  const mapNodes: Node[] = (message.knowledgeMap?.nodes ?? []).map((node, index) => ({
    id: node.id,
    position: {
      x: (graph.node(node.id)?.x ?? (index % 3) * 190 + 82) - 82,
      y: (graph.node(node.id)?.y ?? Math.floor(index / 3) * 100 + 32) - 32,
    },
    data: { label: `${node.label}\n${node.kind}` },
    style: {
      width: 164,
      minHeight: 64,
      border: "1px solid #d4d4d8",
      borderRadius: 12,
      padding: "10px 12px",
      color: "#27272a",
      background: "#fff",
      fontSize: 12,
      whiteSpace: "pre-line",
      textAlign: "center",
    },
  }));
  const mapEdges: Edge[] = (message.knowledgeMap?.edges ?? []).map((edge, index) => ({
    id: `map-edge-${index}`,
    source: edge.from,
    target: edge.to,
    label: edge.relation,
    type: "smoothstep",
    data: { sourceIds: edge.sourceIds },
    markerEnd: { type: MarkerType.ArrowClosed, color: "#737b87" },
    style: { stroke: "#737b87", strokeWidth: 1.5 },
    labelStyle: { fill: "#525a66", fontSize: 10, fontWeight: 500 },
    labelBgStyle: { fill: "#fff", fillOpacity: 0.95 },
    labelBgPadding: [5, 3],
    labelBgBorderRadius: 4,
  }));

  const inspectEvidence = (sourceId: string) => {
    if (!evidencePanelRef.current) return;
    evidencePanelRef.current.open = true;
    requestAnimationFrame(() =>
      document
        .getElementById(`${evidencePanelId}-${encodeURIComponent(sourceId)}`)
        ?.scrollIntoView({ block: "center", behavior: "smooth" })
    );
  };

  const inspectSources = (sourceIds: string[]) => {
    const sourceId = sourceIds.find((id) => citations.some((citation) => citation.id === id));
    if (!sourceId) return;
    const citation = citations.find((item) => item.id === sourceId);
    if (citation?.excerpt) inspectEvidence(sourceId);
    if (citation?.pageNumber !== undefined) onOpenCitation(citation.pageNumber);
  };

  return (
    <>
      {citations.length > 0 && (
        <div className="mt-3" aria-label="Answer sources">
          <div className="flex flex-wrap gap-1.5">
            {[
              ...new Map(
                citations.map((citation) => [
                  citation.pageNumber ? `page-${citation.pageNumber}` : `source-${citation.id}`,
                  citation,
                ])
              ).values(),
            ].map((citation) =>
              citation.pageNumber ? (
                <button
                  key={citation.id}
                  type="button"
                  onClick={() => onOpenCitation(citation.pageNumber!)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-700 hover:text-neutral-900 text-[11px] font-medium transition-colors cursor-pointer border border-neutral-200/60"
                  aria-label={`Open the PDF to source page ${citation.pageNumber}`}
                >
                  <span className="tabular-nums">Open PDF · p. {citation.pageNumber}</span>
                  <ArrowRight size={11} aria-hidden="true" />
                </button>
              ) : (
                <span
                  key={citation.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-700 text-[11px] font-medium border border-neutral-200/60"
                >
                  {citation.sourceName || "Attached file"}
                </span>
              )
            )}
          </div>
          {citations.some((citation) => citation.excerpt) && (
            <details
              id={evidencePanelId}
              ref={evidencePanelRef}
              className="group mt-2 max-w-2xl rounded-xl border border-neutral-200/70 bg-white"
            >
              <summary className="cursor-pointer list-none px-3 py-2 text-xs font-medium text-neutral-700 marker:hidden">
                <span className="group-open:hidden">Inspect cited source text</span>
                <span className="hidden group-open:inline">Hide cited source text</span>
              </summary>
              <div className="space-y-3 border-t border-neutral-100 px-3 py-3">
                {citations
                  .filter((citation) => citation.excerpt)
                  .map((citation) => (
                    <figure
                      key={citation.id}
                      id={`${evidencePanelId}-${encodeURIComponent(citation.id)}`}
                      className="min-w-0"
                    >
                      <figcaption className="mb-1 flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-neutral-600">
                        <span>{citation.sourceName || "Selected document"}</span>
                        {citation.pageNumber !== undefined && (
                          <span className="tabular-nums text-neutral-500">
                            PDF page {citation.pageNumber}
                          </span>
                        )}
                        {citation.sourceName && citation.pageNumber === undefined && (
                          <span className="text-neutral-500">Source preview</span>
                        )}
                      </figcaption>
                      <blockquote className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-neutral-50 px-3 py-2 text-xs leading-relaxed text-neutral-700">
                        {citation.excerpt}
                      </blockquote>
                    </figure>
                  ))}
              </div>
            </details>
          )}
        </div>
      )}
      {message.findings && message.findings.length > 0 && (
        <section
          className="mt-3 max-w-2xl rounded-xl border border-neutral-200/70 bg-white px-3 py-3"
          aria-label="Source comparison findings"
        >
          <h4 className="text-xs font-semibold text-neutral-800">Source comparison</h4>
          <ul className="mt-2 space-y-2.5">
            {message.findings.map((finding, index) => (
              <li key={`${finding.kind}-${index}`} className="rounded-lg bg-neutral-50 px-3 py-2.5">
                <p className="text-xs leading-relaxed text-neutral-800">{finding.statement}</p>
                <span className="mt-1.5 inline-flex rounded-full border border-neutral-200 bg-white px-2 py-0.5 text-[10px] font-medium text-neutral-600">
                  {finding.kind === "open_question"
                    ? "Open question"
                    : finding.kind === "agreement"
                      ? "Agreement"
                      : "Difference"}
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {finding.sourceIds.map((sourceId) => {
                    const citation = citations.find((item) => item.id === sourceId);
                    if (!citation) return null;
                    return (
                      <span key={sourceId} className="inline-flex flex-wrap items-center gap-1.5">
                        {citation.excerpt && (
                          <button
                            type="button"
                            onClick={() => inspectEvidence(sourceId)}
                            className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] font-medium text-neutral-700 hover:bg-neutral-100"
                          >
                            Inspect{" "}
                            {citation.sourceName ||
                              (citation.pageNumber ? `page ${citation.pageNumber}` : "source")}
                          </button>
                        )}
                        {citation.pageNumber !== undefined && (
                          <button
                            type="button"
                            onClick={() => onOpenCitation(citation.pageNumber!)}
                            className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] font-medium text-neutral-700 hover:bg-neutral-100"
                          >
                            Open p. <span className="tabular-nums">{citation.pageNumber}</span>
                          </button>
                        )}
                        {!citation.excerpt && citation.pageNumber === undefined && (
                          <span className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] text-neutral-600">
                            {citation.sourceName || "Attached source"}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {message.knowledgeMap && (
        <section
          className="mt-3 max-w-2xl rounded-xl border border-neutral-200/70 bg-white px-3 py-3"
          aria-label="Knowledge map"
        >
          <h4 className="text-xs font-semibold text-neutral-800">Knowledge map</h4>
          {message.knowledgeMap.nodes.length > 0 && (
            <div
              className="mt-2 h-56 rounded-lg bg-neutral-50"
              role="region"
              aria-label="Connected people and ideas"
            >
              <ReactFlowProvider>
                <ReactFlow
                  nodes={mapNodes}
                  edges={mapEdges}
                  fitView
                  fitViewOptions={{ padding: 0.2 }}
                  minZoom={0.45}
                  maxZoom={1.4}
                  nodesDraggable={false}
                  nodesConnectable={false}
                  elementsSelectable={false}
                  zoomOnScroll={false}
                  panOnDrag
                >
                  <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#d8dde5" />
                </ReactFlow>
              </ReactFlowProvider>
            </div>
          )}
          {message.knowledgeMap.edges.length > 0 ? (
            <ul className="mt-2 space-y-1.5">
              {message.knowledgeMap.edges.map((edge, index) => {
                const from =
                  message.knowledgeMap?.nodes.find((node) => node.id === edge.from)?.label ??
                  edge.from;
                const to =
                  message.knowledgeMap?.nodes.find((node) => node.id === edge.to)?.label ?? edge.to;
                return (
                  <li key={`map-relation-${index}`}>
                    <button
                      type="button"
                      onClick={() => inspectSources(edge.sourceIds)}
                      className="w-full rounded-lg bg-neutral-50 px-3 py-2 text-left text-xs text-neutral-700 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500"
                      aria-label={`Inspect evidence: ${from} ${edge.relation} ${to}`}
                    >
                      <span className="font-medium text-neutral-900">{from}</span>
                      <span className="mx-1.5 text-neutral-500">{edge.relation}</span>
                      <span className="font-medium text-neutral-900">{to}</span>
                      <span className="ml-2 text-[10px] text-neutral-500">Inspect source</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-neutral-600">
              No source-supported connections were found.
            </p>
          )}
        </section>
      )}
      {message.answerReview && (
        <section
          className="mt-3 max-w-2xl rounded-xl border border-neutral-200/70 bg-white px-3 py-3"
          aria-label="Answer review"
        >
          <h4 className="text-xs font-semibold text-neutral-800">Answer review</h4>
          <p className="mt-1.5 text-xs leading-relaxed text-neutral-700">
            {message.answerReview.summary}
          </p>
          {message.answerReview.supportedPoints.length > 0 && (
            <div className="mt-3">
              <h5 className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
                Supported by the sources
              </h5>
              <ul className="mt-1.5 space-y-2">
                {message.answerReview.supportedPoints.map((point, index) => (
                  <li
                    key={`review-supported-${index}`}
                    className="rounded-lg bg-neutral-50 px-3 py-2"
                  >
                    <p className="text-xs leading-relaxed text-neutral-800">{point.statement}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {point.sourceIds.map((sourceId) => {
                        const citation = citations.find((item) => item.id === sourceId);
                        if (!citation) return null;
                        return (
                          <button
                            key={sourceId}
                            type="button"
                            onClick={() => inspectSources([sourceId])}
                            className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] font-medium text-neutral-700 hover:bg-neutral-100"
                          >
                            Inspect{" "}
                            {citation.sourceName ||
                              (citation.pageNumber ? `page ${citation.pageNumber}` : "source")}
                          </button>
                        );
                      })}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {message.answerReview.missingInformation.length > 0 && (
            <div className="mt-3 rounded-lg border border-amber-200/70 bg-amber-50/60 px-3 py-2.5">
              <h5 className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                Still missing
              </h5>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs leading-relaxed text-amber-900">
                {message.answerReview.missingInformation.map((item, index) => (
                  <li key={`review-missing-${index}`}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </>
  );
}
