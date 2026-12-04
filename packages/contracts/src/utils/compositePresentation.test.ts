import assert from "node:assert/strict";
import test from "node:test";
import type { CompositePresentationPayload } from "../types/intelligentUi.js";
import {
  canonicalizeCompositePresentationFences,
  normalizeCompositePresentationInput,
  parseCompositePresentationInput,
} from "./compositePresentation.js";

test("normalizes unknown slide labels through their structured sections", () => {
  const normalized = parseCompositePresentationInput(
    {
      type: "visual_storyboard",
      title: "A request lifecycle",
      sections: [
        { heading: "Request", content: "The browser sends an HTTP request." },
        { heading: "Response", content: "The server returns the result." },
      ],
    },
    "sara-ui:visual_storyboard"
  );

  assert.deepEqual(normalized, {
    type: "composite",
    title: "A request lifecycle",
    blocks: [
      { kind: "text", title: "Request", body: "The browser sends an HTTP request." },
      { kind: "text", title: "Response", body: "The server returns the result." },
    ],
  });
});

test("normalizes a top-level node-edge diagram to a safe presentation block", () => {
  const normalized = parseCompositePresentationInput({
    type: "diagram",
    title: "Submission flow",
    nodes: [
      { id: "client", title: "Client" },
      { id: "queue", title: "Durable queue" },
    ],
    edges: [{ from: "client", to: "queue", label: "append" }],
  });

  const payload = normalized as CompositePresentationPayload | undefined;
  assert.equal(payload?.type, "composite");
  assert.deepEqual(payload?.blocks, [
    {
      kind: "diagram",
      title: undefined,
      direction: "LR",
      nodes: [
        { id: "client", title: "Client" },
        { id: "queue", title: "Durable queue" },
      ],
      edges: [{ from: "client", to: "queue", label: "append" }],
    },
  ]);
});

test("canonicalizes renderable visual fences and leaves ordinary code untouched", () => {
  const response = [
    "A short introduction.",
    "```sara-ui:storyboard",
    JSON.stringify({
      type: "storyboard",
      title: "How it works",
      slides: [{ heading: "First", content: "Start here." }],
    }),
    "```",
    "```typescript",
    'const example = { blocks: [{ kind: "text" }] };',
    "```",
  ].join("\n");

  const result = canonicalizeCompositePresentationFences(response);
  assert.equal(result.presentationCount, 1);
  assert.match(result.content, /```sara-ui:composite/);
  assert.match(result.content, /"type": "composite"/);
  assert.match(result.content, /```typescript[\s\S]*const example/);
});

test("canonicalizes explicitly typed text blocks when the model uses a content alias", () => {
  const response = [
    "The recommendation and trade-offs follow.",
    "```sara-ui:composite",
    JSON.stringify({
      type: "composite",
      title: "Scooter recommendation",
      blocks: [
        {
          kind: "text",
          title: "Recommendation",
          content: "Choose the Ather Rizta for its safety and storage.",
        },
      ],
    }),
    "```",
  ].join("\n\n");

  const result = canonicalizeCompositePresentationFences(response);
  assert.equal(result.presentationCount, 1);
  assert.match(result.content, /"body": "Choose the Ather Rizta for its safety and storage\."/);
});

test("does not treat unrelated data objects as presentations", () => {
  assert.equal(normalizeCompositePresentationInput({ type: "custom", value: 3 }), undefined);
});

test("normalizes node-edge diagram aliases for direction, nodes, and edges in explicit and inferred blocks", () => {
  const inferred = parseCompositePresentationInput({
    title: "Pipeline",
    direction: "td",
    nodes: [
      { id: "ingest", label: "Ingest", description: "Reads raw events" },
      { id: "store", name: "Store", subtitle: "Persists records" },
      { id: "index", label: "Index", body: "Builds search index" },
    ],
    edges: [
      { source: "ingest", target: "store", text: "writes" },
      { source: "store", target: "index", title: "triggers" },
    ],
  }) as CompositePresentationPayload | undefined;

  assert.equal(inferred?.type, "composite");
  assert.deepEqual(inferred?.blocks, [
    {
      kind: "diagram",
      title: undefined,
      direction: "TB",
      nodes: [
        { id: "ingest", title: "Ingest", detail: "Reads raw events" },
        { id: "store", title: "Store", detail: "Persists records" },
        { id: "index", title: "Index", detail: "Builds search index" },
      ],
      edges: [
        { from: "ingest", to: "store", label: "writes" },
        { from: "store", to: "index", label: "triggers" },
      ],
    },
  ]);

  const explicit = parseCompositePresentationInput({
    type: "composite",
    title: "System flow",
    blocks: [
      {
        kind: "diagram",
        title: "Request path",
        direction: "RL",
        nodes: [
          { id: "a", label: "Client" },
          { id: "b", name: "Gateway" },
        ],
        edges: [{ source: "a", target: "b", text: "HTTPS" }],
      },
    ],
  }) as CompositePresentationPayload | undefined;

  assert.equal(explicit?.blocks[0]?.kind, "diagram");
  if (explicit?.blocks[0]?.kind === "diagram") {
    assert.equal(explicit.blocks[0].direction, "LR");
    assert.deepEqual(explicit.blocks[0].nodes, [
      { id: "a", title: "Client" },
      { id: "b", title: "Gateway" },
    ]);
    assert.deepEqual(explicit.blocks[0].edges, [{ from: "a", to: "b", label: "HTTPS" }]);
  }
});

test("wraps top-level specialized or diagram block objects into composite blocks", () => {
  const topLevelDiagram = parseCompositePresentationInput({
    kind: "diagram",
    title: "Auth flow",
    direction: "tb",
    nodes: [
      { id: "user", label: "User" },
      { id: "api", label: "API", description: "Validates token" },
    ],
    edges: [{ source: "user", target: "api", text: "Bearer" }],
  }) as CompositePresentationPayload | undefined;

  assert.equal(topLevelDiagram?.type, "composite");
  assert.equal(topLevelDiagram?.blocks.length, 1);
  assert.equal(topLevelDiagram?.blocks[0]?.kind, "diagram");

  const topLevelRisk = parseCompositePresentationInput({
    kind: "risk_scenario",
    title: "Supplier delay",
    risk: { title: "Late shipment", basis: "Port congestion", likelihood: "medium" },
    baseline: { finish_date: "2026-06-30" },
    scenarios: [
      { id: "delay-14", title: "14-day delay", delay_calendar_days: 14, budget_delta: 2000 },
    ],
  }) as CompositePresentationPayload | undefined;

  assert.equal(topLevelRisk?.type, "composite");
  assert.equal(topLevelRisk?.blocks.length, 1);
  assert.equal(topLevelRisk?.blocks[0]?.kind, "risk_scenario");
});
