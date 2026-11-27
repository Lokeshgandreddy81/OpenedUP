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
  assert.match(
    result.content,
    /"body": "Choose the Ather Rizta for its safety and storage\."/
  );
});

test("does not treat unrelated data objects as presentations", () => {
  assert.equal(normalizeCompositePresentationInput({ type: "custom", value: 3 }), undefined);
});
