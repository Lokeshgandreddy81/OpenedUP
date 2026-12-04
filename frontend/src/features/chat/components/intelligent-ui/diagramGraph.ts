export interface DiagramNode {
  id: string;
  label: string;
}

export interface DiagramEdge {
  id: string;
  from: string;
  to: string;
  label: string;
}

export interface DiagramDiagnostic {
  id: string;
  severity: "note" | "attention";
  message: string;
}

export interface DiagramGraph {
  direction: "TB" | "TD" | "BT" | "LR" | "RL";
  directionIsExplicit: boolean;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  diagnostics: DiagramDiagnostic[];
}

export interface DiagramGraphResult {
  graph: DiagramGraph | null;
  reason?: string;
}

export interface DiagramComparison {
  onlyInA: { nodes: string[]; connections: string[] };
  onlyInB: { nodes: string[]; connections: string[] };
  shared: { nodes: string[]; connections: string[] };
  statedTradeoffs: { a: string[]; b: string[] };
}

export interface WhatIfImpact {
  removedNodeId?: string;
  removedEdgeId?: string;
  affectedNodeIds: string[];
  hasEntryPoints: boolean;
}

export function calculateWhatIfImpact(
  graph: DiagramGraph,
  change: { kind: "node" | "edge"; id: string }
): WhatIfImpact {
  const incoming = new Set(graph.edges.map((edge) => edge.to));
  const entryPoints = graph.nodes.filter((node) => !incoming.has(node.id)).map((node) => node.id);
  if (entryPoints.length === 0) {
    return {
      ...(change.kind === "node" ? { removedNodeId: change.id } : { removedEdgeId: change.id }),
      affectedNodeIds: [],
      hasEntryPoints: false,
    };
  }

  const reachable = (removedNodeId?: string, removedEdgeId?: string) => {
    const seeds = entryPoints.filter((id) => id !== removedNodeId);
    const visited = new Set(seeds);
    const pending = [...seeds];
    while (pending.length) {
      const current = pending.shift()!;
      for (const edge of graph.edges) {
        if (
          edge.from !== current ||
          edge.id === removedEdgeId ||
          edge.from === removedNodeId ||
          edge.to === removedNodeId
        )
          continue;
        if (visited.has(edge.to)) continue;
        visited.add(edge.to);
        pending.push(edge.to);
      }
    }
    return visited;
  };

  const baseline = reachable();
  const removedNodeId = change.kind === "node" ? change.id : undefined;
  const removedEdgeId = change.kind === "edge" ? change.id : undefined;
  const afterChange = reachable(removedNodeId, removedEdgeId);
  return {
    ...(removedNodeId ? { removedNodeId } : {}),
    ...(removedEdgeId ? { removedEdgeId } : {}),
    affectedNodeIds: Array.from(baseline).filter(
      (id) => id !== removedNodeId && !afterChange.has(id)
    ),
    hasEntryPoints: true,
  };
}

function comparisonKey(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

function explicitTradeoffLabels(graph: DiagramGraph): string[] {
  const tradeoffTerms =
    /trade.?off|latency|throughput|availability|consistency|cost|complexity|reliability|scalab|durability|security|performance|simplicity/i;
  const labels = [
    ...graph.nodes.map((node) => node.label),
    ...graph.edges.map((edge) => edge.label),
  ].filter((label) => tradeoffTerms.test(label));
  return Array.from(new Set(labels));
}

export function compareFlowcharts(a: DiagramGraph, b: DiagramGraph): DiagramComparison {
  const aNodes = new Map(a.nodes.map((node) => [comparisonKey(node.label), node.label]));
  const bNodes = new Map(b.nodes.map((node) => [comparisonKey(node.label), node.label]));
  const edgeLabel = (graph: DiagramGraph, edge: DiagramEdge) => {
    const from = graph.nodes.find((node) => node.id === edge.from)?.label ?? edge.from;
    const to = graph.nodes.find((node) => node.id === edge.to)?.label ?? edge.to;
    return `${from}${edge.label ? ` — ${edge.label} → ` : " → "}${to}`;
  };
  const aEdges = new Map(
    a.edges.map((edge) => {
      const label = edgeLabel(a, edge);
      return [comparisonKey(label), label] as const;
    })
  );
  const bEdges = new Map(
    b.edges.map((edge) => {
      const label = edgeLabel(b, edge);
      return [comparisonKey(label), label] as const;
    })
  );
  const difference = (left: Map<string, string>, right: Map<string, string>) =>
    Array.from(left)
      .filter(([key]) => !right.has(key))
      .map(([, label]) => label);
  const intersection = (left: Map<string, string>, right: Map<string, string>) =>
    Array.from(left)
      .filter(([key]) => right.has(key))
      .map(([, label]) => label);

  return {
    onlyInA: { nodes: difference(aNodes, bNodes), connections: difference(aEdges, bEdges) },
    onlyInB: { nodes: difference(bNodes, aNodes), connections: difference(bEdges, aEdges) },
    shared: { nodes: intersection(aNodes, bNodes), connections: intersection(aEdges, bEdges) },
    statedTradeoffs: { a: explicitTradeoffLabels(a), b: explicitTradeoffLabels(b) },
  };
}

const FLOW_HEADER = /^\s*(?:flowchart|graph)\s*(?:(TB|TD|BT|LR|RL)\b)?/im;
const NODE_ID = "([A-Za-z][A-Za-z0-9_]*)";
const NODE_SHAPE =
  "(?:\\[\\[[^\\]]*\\]\\]|\\[\\([^\\]]*\\)\\]|\\(\\([^)]*\\)\\)|\\[[^\\]]*\\]|\\([^)]*\\)|\\{[^}]*\\})?";
const NODE_REF = `${NODE_ID}\\s*(${NODE_SHAPE})`;
const EDGE_RE = new RegExp(
  `${NODE_REF}\\s*(-->|-.->|==>|---)\\s*(?:\\|([^|\\n]*)\\|\\s*)?${NODE_REF}`,
  "g"
);
const DECLARED_NODE_RE = new RegExp(`\\b${NODE_ID}\\s*(${NODE_SHAPE})`, "g");
const RESERVED_IDS = new Set([
  "flowchart",
  "graph",
  "direction",
  "subgraph",
  "end",
  "class",
  "classdef",
  "style",
  "linkstyle",
  "click",
]);

function labelFromShape(shape: string | undefined, id: string): string {
  if (!shape) return id;
  const pairs = ["[[", "]]", "[(", ")]", "((", "))", "[", "]", "(", ")", "{", "}"];
  for (let index = 0; index < pairs.length; index += 2) {
    const [open, close] = pairs.slice(index, index + 2);
    if (shape.startsWith(open) && shape.endsWith(close)) {
      return (
        shape
          .slice(open.length, -close.length)
          .trim()
          .replace(/^(["'])(.*)\1$/, "$2") || id
      );
    }
  }
  return id;
}

function isUnsupportedLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("%%")) return false;
  return /^(?:sequenceDiagram|classDiagram|stateDiagram|erDiagram|journey|gantt|pie|mindmap|timeline|gitGraph|architecture|block-beta|packet-beta)\b/i.test(
    trimmed
  );
}

export function parseFlowchart(source: string): DiagramGraphResult {
  const header = FLOW_HEADER.exec(source);
  if (!header)
    return { graph: null, reason: "Interactive tools are available for Mermaid flowcharts." };
  if (source.split(/\r?\n/).some(isUnsupportedLine)) {
    return {
      graph: null,
      reason: "This diagram uses syntax that cannot be mapped safely to flows.",
    };
  }
  // This deliberately understands a small Mermaid subset. If a construct could
  // change edge meaning or node identity, disable interactions instead of
  // presenting a partial graph as if it were authoritative.
  const bodyLines = source
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.replace(/%%.*$/, ""));
  if (
    bodyLines.some((line) =>
      /\bclick\b|--[ox]|[ox]--|<--|<==|<-\.|~~~|&|--{2,}>|---(?!>)|===(?!>)/.test(line)
    )
  ) {
    return {
      graph: null,
      reason:
        "This flowchart uses advanced Mermaid syntax; the preview remains available without interactive annotations.",
    };
  }

  // Track balanced subgraph/end blocks and collect subgraph container IDs so we can
  // flatten inner component flows safely without inventing edges or misbinding clusters.
  const subgraphIds = new Set<string>();
  let subgraphDepth = 0;
  for (const line of bodyLines) {
    const trimmed = line.trim();
    const sgMatch = /^subgraph\s+([A-Za-z][A-Za-z0-9_]*)/i.exec(trimmed);
    if (/^subgraph\b/i.test(trimmed)) {
      subgraphDepth += 1;
      if (sgMatch?.[1] && !RESERVED_IDS.has(sgMatch[1].toLowerCase())) {
        subgraphIds.add(sgMatch[1]);
      }
    } else if (/^end\s*$/i.test(trimmed)) {
      subgraphDepth -= 1;
      if (subgraphDepth < 0) {
        return { graph: null, reason: "This flowchart has unbalanced subgraph/end blocks." };
      }
    }
  }
  if (subgraphDepth !== 0) {
    return { graph: null, reason: "This flowchart has unbalanced subgraph/end blocks." };
  }

  const direction = (header[1]?.toUpperCase() ?? "TD") as DiagramGraph["direction"];
  const directionIsExplicit = Boolean(header[1]);
  const nodes = new Map<string, DiagramNode>();
  const edges: DiagramEdge[] = [];
  const lines = source.split(/\r?\n/).map((line) => line.replace(/%%.*$/, ""));

  const addNode = (id: string | undefined, shape?: string) => {
    if (!id || RESERVED_IDS.has(id.toLowerCase()) || subgraphIds.has(id)) return;
    const label = labelFromShape(shape, id);
    const existing = nodes.get(id);
    if (!existing || (existing.label === id && label !== id)) nodes.set(id, { id, label });
  };

  for (const line of lines) {
    if (isUnsupportedLine(line)) continue;
    const trimmed = line.trim();
    if (
      /^(?:flowchart|graph|direction|subgraph|end|classDef|class|style|linkStyle|click)\b/i.test(
        trimmed
      )
    ) {
      continue;
    }

    let matchedEdge = false;
    EDGE_RE.lastIndex = 0;
    let edgeMatch: RegExpExecArray | null;
    while ((edgeMatch = EDGE_RE.exec(line))) {
      matchedEdge = true;
      const [, from, fromShape, , edgeLabel, to, toShape] = edgeMatch;
      if ((from && subgraphIds.has(from)) || (to && subgraphIds.has(to))) {
        // Cluster-targeted edges (e.g. `Client --> Backend` where `Backend` is a subgraph)
        // cannot be mapped safely to component flows without inventing synthetic edges:
        // 1. Mermaid renders subgraphs as `g.cluster` containers wrapping child `g.node` elements,
        //    not as leaf `g.node` components.
        // 2. Without inventing synthetic `Backend -> innerNode` edges, `findDirectedPath` (Trace flow)
        //    and `calculateWhatIfImpact` (What if?) would falsely report inner components as
        //    unreachable/unaffected when tracing through or hiding `Backend`.
        // 3. Binding clicks to a wrapping `g.cluster` overlaps child `g.node` hit targets.
        return {
          graph: null,
          reason:
            "Edges targeting subgraph containers cannot be mapped safely to component flows without inventing synthetic container-to-child edges.",
        };
      }
      addNode(from, fromShape);
      addNode(to, toShape);
      edges.push({ id: `edge-${edges.length}`, from, to, label: (edgeLabel ?? "").trim() });
    }

    if (!matchedEdge) {
      DECLARED_NODE_RE.lastIndex = 0;
      let nodeMatch: RegExpExecArray | null;
      while ((nodeMatch = DECLARED_NODE_RE.exec(line))) {
        const [, id, shape] = nodeMatch;
        if (shape) addNode(id, shape);
      }
    }
  }

  if (nodes.size === 0 || edges.length === 0) {
    return { graph: null, reason: "This flowchart has no safely inspectable connections." };
  }

  const adjacency = new Map(Array.from(nodes.keys(), (id) => [id, new Set<string>()]));
  edges.forEach((edge) => {
    adjacency.get(edge.from)?.add(edge.to);
    adjacency.get(edge.to)?.add(edge.from);
  });
  const visited = new Set<string>();
  let componentCount = 0;
  for (const id of nodes.keys()) {
    if (visited.has(id)) continue;
    componentCount += 1;
    const pending = [id];
    visited.add(id);
    while (pending.length) {
      const current = pending.pop()!;
      adjacency.get(current)?.forEach((neighbor) => {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          pending.push(neighbor);
        }
      });
    }
  }

  const diagnostics: DiagramDiagnostic[] = [];
  if (!directionIsExplicit) {
    diagnostics.push({
      id: "default-direction",
      severity: "note",
      message: "No flow direction is set; Mermaid will use its default top-to-bottom layout.",
    });
  }
  if (componentCount > 1) {
    diagnostics.push({
      id: "disconnected-components",
      severity: "attention",
      message: `The diagram contains ${componentCount} disconnected groups. Check whether they should be connected.`,
    });
  }
  if (edges.some((edge) => !edge.label)) {
    diagnostics.push({
      id: "unlabeled-flows",
      severity: "note",
      message: "Some connections have no label describing what moves between components.",
    });
  }
  if (Array.from(nodes.values()).some((node) => node.label.length > 52)) {
    diagnostics.push({
      id: "long-labels",
      severity: "attention",
      message: "One or more component labels are long and may be difficult to scan in the diagram.",
    });
  }

  return {
    graph: {
      direction,
      directionIsExplicit,
      nodes: Array.from(nodes.values()),
      edges,
      diagnostics,
    },
  };
}

export function findDirectedPath(
  graph: DiagramGraph,
  from: string,
  to: string
): DiagramEdge[] | null {
  if (from === to) return [];
  const pending = [from];
  const predecessor = new Map<string, { nodeId: string; edge: DiagramEdge }>();
  const visited = new Set([from]);
  while (pending.length) {
    const current = pending.shift()!;
    for (const edge of graph.edges.filter((candidate) => candidate.from === current)) {
      if (visited.has(edge.to)) continue;
      visited.add(edge.to);
      predecessor.set(edge.to, { nodeId: current, edge });
      if (edge.to === to) {
        const path: DiagramEdge[] = [];
        let cursor = to;
        while (cursor !== from) {
          const step = predecessor.get(cursor);
          if (!step) return null;
          path.unshift(step.edge);
          cursor = step.nodeId;
        }
        return path;
      }
      pending.push(edge.to);
    }
  }
  return null;
}

export function setFlowchartDirection(source: string, direction: "LR" | "TB"): string {
  const header = FLOW_HEADER.exec(source);
  if (!header) return source;
  const lineStart = header.index;
  const originalHeader = header[0];
  const directionPattern = /\b(TB|TD|BT|LR|RL)\b/i;
  const nextHeader = directionPattern.test(originalHeader)
    ? originalHeader.replace(directionPattern, direction)
    : `${originalHeader.trimEnd()} ${direction}`;
  return `${source.slice(0, lineStart)}${nextHeader}${source.slice(lineStart + originalHeader.length)}`;
}
