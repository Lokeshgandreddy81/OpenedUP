import assert from "node:assert/strict";
import test from "node:test";
import type { ChatMessage } from "@charan-interiors/contracts";
import {
  generateComparisonWorkspace,
  isComparisonIntent,
  sanitizeComparisonEvidence,
  validateComparisonPayload,
} from "./comparisonGeneration.js";

const messages: ChatMessage[] = [
  { role: "user", content: "Compare option A and option B for price." },
];

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    type: "comparison_table",
    title: "A and B",
    columns: [{ key: "price", header: "Price" }],
    rows: [
      { criterion: "A", price: "$10" },
      { criterion: "B", price: "$12" },
    ],
    criteria: [{ id: "price", name: "Price", weight: 5, direction: "lower" }],
    cells: [
      { optionId: "A", criterionId: "price", value: "$10", score: 8 },
      { optionId: "B", criterionId: "price", value: "$12", score: 6 },
    ],
    evidence: [],
    recommendation: { optionId: "A", rationale: "Lower listed price." },
    ...overrides,
  };
}

function model(text: string) {
  return { text, modelUsed: "test-model", providerUsed: "openai" as const };
}

const requestParams = { modelId: "test-model", injectedApiKey: "test-key" };

test("valid comparison payload passes the shared workspace contract", () => {
  assert.equal(validateComparisonPayload(validPayload()).success, true);
});

test("malformed comparison output is repaired and valid output is returned", async () => {
  const replies = ["not json", JSON.stringify(validPayload())];
  let calls = 0;
  const stages: string[] = [];
  const result = await generateComparisonWorkspace({
    messages,
    systemInstruction: "Base instructions",
    requestParams,
    enabled: true,
    generate: async () => model(replies[calls++] ?? ""),
    onProgress: (event) => {
      if (event.type === "status") stages.push(event.summary);
    },
  });
  assert.equal(calls, 2);
  assert.equal(result?.valid, true);
  assert.equal(result?.repairs, 1);
  assert.match(result?.content ?? "", /sara-ui:table/);
  assert.deepEqual(stages, [
    "Building comparison workspace",
    "Checking comparison format",
    "Repairing comparison format",
    "Checking comparison format",
    "Comparison workspace ready",
  ]);
});

test("provider without native JSON mode falls back to a JSON-only prompt", async () => {
  const formats: Array<string | undefined> = [];
  const result = await generateComparisonWorkspace({
    messages,
    systemInstruction: "Base instructions",
    requestParams,
    enabled: true,
    generate: async (params) => {
      formats.push(params.responseFormat);
      if (params.responseFormat === "json") throw new Error("response_format is unsupported");
      return model(JSON.stringify(validPayload()));
    },
  });
  assert.deepEqual(formats, ["json", undefined]);
  assert.equal(result?.valid, true);
});

test("malformed output falls back after no more than two repairs", async () => {
  const replies = ["bad", "still bad", "also bad", "Plain Markdown comparison"];
  let calls = 0;
  const result = await generateComparisonWorkspace({
    messages,
    systemInstruction: "Base instructions",
    requestParams,
    enabled: true,
    generate: async () => model(replies[calls++] ?? ""),
  });
  assert.equal(calls, 4);
  assert.equal(result?.valid, false);
  assert.equal(result?.repairs, 2);
  assert.equal(result?.content, "Plain Markdown comparison");
  assert.deepEqual(result?.failureReasons, ["payload: output must be valid JSON"]);
});

test("a failed structured generation recovers with a plain text comparison", async () => {
  let calls = 0;
  const stages: string[] = [];
  const result = await generateComparisonWorkspace({
    messages,
    systemInstruction: "Base instructions",
    requestParams,
    enabled: true,
    generate: async (params) => {
      calls += 1;
      if (params.responseFormat === "json") throw new Error("Provider API error (503)");
      return model("Plain text comparison after provider interruption.");
    },
    onProgress: (event) => {
      if (event.type === "status") stages.push(event.summary);
    },
  });
  assert.equal(calls, 2);
  assert.equal(result?.valid, false);
  assert.equal(result?.content, "Plain text comparison after provider interruption.");
  assert.deepEqual(result?.failureReasons, ["provider: Provider API error (503)"]);
  assert.ok(stages.includes("Switching to a text comparison"));
});

test("an explicitly aborted comparison does not continue generating fallback text", async () => {
  const controller = new AbortController();
  let calls = 0;
  await assert.rejects(
    generateComparisonWorkspace({
      messages,
      systemInstruction: "Base instructions",
      requestParams: { ...requestParams, signal: controller.signal },
      enabled: true,
      generate: async () => {
        calls += 1;
        controller.abort();
        throw new Error("Request aborted");
      },
    }),
    /Request aborted/
  );
  assert.equal(calls, 1);
});

test("model-written URLs are stripped and their evidence is marked unsourced", () => {
  const checked = validateComparisonPayload(
    validPayload({
      evidence: [
        {
          id: "web-1",
          claim: "Price information",
          source: "Example Store",
          url: "https://fabricated.example/item",
          confidence: "high",
        },
      ],
      cells: [
        { optionId: "A", criterionId: "price", value: "$10", score: 8, evidenceIds: ["web-1"] },
      ],
    })
  );
  assert.equal(checked.success, true);
  if (!checked.success) return;
  const clean = sanitizeComparisonEvidence(checked.payload, messages);
  assert.equal(clean.evidence?.[0]?.url, undefined);
  assert.equal(clean.evidence?.[0]?.confidence, "unsourced");
  assert.deepEqual(clean.cells?.[0]?.evidenceIds, []);
});

test("history near-miss stays on normal chat path", async () => {
  assert.equal(isComparisonIntent("Explain the history of TCP vs UDP"), false);
  let calls = 0;
  const result = await generateComparisonWorkspace({
    messages: [{ role: "user", content: "Explain the history of TCP vs UDP" }],
    systemInstruction: "Base instructions",
    requestParams,
    enabled: true,
    generate: async () => {
      calls += 1;
      return model(JSON.stringify(validPayload()));
    },
  });
  assert.equal(result, null);
  assert.equal(calls, 0);
});

test("flag off leaves the existing generation path untouched", async () => {
  let calls = 0;
  const result = await generateComparisonWorkspace({
    messages,
    systemInstruction: "Base instructions",
    requestParams,
    enabled: false,
    generate: async () => {
      calls += 1;
      return model(JSON.stringify(validPayload()));
    },
  });
  assert.equal(result, null);
  assert.equal(calls, 0);
});
