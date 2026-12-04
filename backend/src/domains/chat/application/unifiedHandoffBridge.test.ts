import assert from "node:assert/strict";
import test from "node:test";
import type { SubagentRecord } from "./subagentPrimitives.js";
import {
  buildBatchConvergenceBrief,
  buildStructuredHandoffBlock,
  normalizeHandoffIds,
} from "./unifiedHandoffBridge.js";
import { resolveSameProviderFallbackModel } from "./swarmModelTier.js";

function makeRecord(
  overrides: Partial<SubagentRecord> & { conversationId: string }
): SubagentRecord {
  return {
    parentConversationId: "parent-1",
    parentAgentId: null,
    typeName: "research",
    role: "Auditor",
    modelTier: "inherit",
    resolvedModel: "claude-sonnet-4-6",
    workspaceMode: "inherit",
    workspaceDir: "/tmp/test",
    status: "completed",
    depth: 1,
    startedAt: 1_000,
    updatedAt: 2_000,
    descendantIds: [],
    logs: [],
    ...overrides,
  };
}

test("normalizeHandoffIds deduplicates and allows up to 8 upstream subagents", () => {
  const ids = normalizeHandoffIds([
    "sub-1",
    "sub-2",
    "sub-1",
    "sub-3",
    "sub-4",
    "sub-5",
    "sub-6",
    "sub-7",
    "sub-8",
    "sub-9",
  ]);
  assert.equal(ids.length, 8);
  assert.deepEqual(ids, ["sub-1", "sub-2", "sub-3", "sub-4", "sub-5", "sub-6", "sub-7", "sub-8"]);
});

test("buildStructuredHandoffBlock preserves 4 settled findings and flags 2 failed specialists as partial gaps", () => {
  const records = new Map<string, SubagentRecord>([
    [
      "sub-1",
      makeRecord({ conversationId: "sub-1", role: "API Auditor", summary: "SSE replay works." }),
    ],
    [
      "sub-2",
      makeRecord({ conversationId: "sub-2", role: "BYOK Auditor", summary: "Keys encrypted." }),
    ],
    [
      "sub-3",
      makeRecord({ conversationId: "sub-3", role: "DB Modeler", summary: "Locks verified." }),
    ],
    [
      "sub-4",
      makeRecord({
        conversationId: "sub-4",
        role: "UX Architect",
        summary: "No jank at 6+ panes.",
      }),
    ],
    [
      "sub-5",
      makeRecord({
        conversationId: "sub-5",
        role: "Chaos Reviewer",
        status: "failed",
        error: "Provider rate limit reached (429)",
      }),
    ],
    ["sub-6", makeRecord({ conversationId: "sub-6", role: "Cost Analyst", status: "killed" })],
  ]);

  const partial = buildStructuredHandoffBlock({
    handoffIds: ["sub-1", "sub-2", "sub-3", "sub-4", "sub-5", "sub-6"],
    getRecord: (id) => records.get(id),
    allowPartial: true,
  });

  assert.equal(partial.ok, true);
  assert.equal(partial.resolvedIds.length, 4);
  assert.equal(partial.missingIds.length, 2);
  assert.match(partial.context, /API Auditor/);
  assert.match(partial.context, /Partial Handoff Coverage Gap/);
  assert.match(partial.context, /Chaos Reviewer/);

  const strict = buildStructuredHandoffBlock({
    handoffIds: ["sub-1", "sub-5"],
    getRecord: (id) => records.get(id),
    allowPartial: false,
  });
  assert.equal(strict.ok, false);
});

test("buildBatchConvergenceBrief summarizes completed attribution and explicit failure gaps", () => {
  const records: SubagentRecord[] = [
    makeRecord({
      conversationId: "sub-1",
      role: "API Auditor",
      summary: "SSE + Last-Event-ID verified.",
    }),
    makeRecord({
      conversationId: "sub-2",
      role: "BYOK Auditor",
      summary: "Per-user envelope encryption.",
    }),
    makeRecord({
      conversationId: "sub-3",
      role: "Chaos Reviewer",
      status: "failed",
      error: "429 burst",
    }),
  ];

  const brief = buildBatchConvergenceBrief(records);
  assert.match(brief, /Completed \(2\/3\)/);
  assert.match(brief, /Coverage Gaps \/ Failed \(1\)/);
  assert.match(brief, /API Auditor/);
  assert.match(brief, /Chaos Reviewer \(failed\): 429 burst/);
  assert.match(brief, /never invent findings for specialists that did not complete/i);
});

test("resolveSameProviderFallbackModel selects a verified sibling model on the same provider", () => {
  const fallback = resolveSameProviderFallbackModel({
    currentModelId: "claude-opus-4-6",
    provider: "anthropic",
  });
  assert.ok(fallback);
  assert.notEqual(fallback, "claude-opus-4-6");

  const customFallback = resolveSameProviderFallbackModel({
    currentModelId: "custom-model",
    provider: "custom",
  });
  assert.equal(customFallback, null);
});
