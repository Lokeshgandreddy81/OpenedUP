import assert from "node:assert/strict";
import test from "node:test";
import type { ChatSubagentNode } from "@charan-interiors/contracts";
import type { PersistedSubagentRun } from "../../../app/api/chatApi";
import { reconcileSubagentSnapshotStatus } from "./subagentStatusReconciliation.js";

const snapshotAgent: ChatSubagentNode = {
  id: "reviewer",
  name: "Reviewer",
  role: "Review",
  objective: "Review the implementation",
  status: "running",
};

const persistedRun: PersistedSubagentRun = {
  id: "reviewer",
  conversationId: "conversation-1",
  parentRunId: "swarm-1",
  parentAgentId: null,
  role: "Review",
  typeName: "reviewer",
  objective: "Review the implementation",
  status: "failed",
  toolEvents: [],
  messages: [],
  summary: "The reviewer could not finish.",
  startedAt: 100,
  updatedAt: 300,
};

test("reopened agent status follows the newer persisted run", () => {
  const reconciled = reconcileSubagentSnapshotStatus(snapshotAgent, persistedRun, 200, false);
  assert.equal(reconciled.status, "failed");
  assert.equal(reconciled.summary, "The reviewer could not finish.");
});

test("snapshot wins when it is newer and live state is never replaced by persistence", () => {
  assert.equal(
    reconcileSubagentSnapshotStatus(snapshotAgent, persistedRun, 400, false),
    snapshotAgent
  );
  assert.equal(
    reconcileSubagentSnapshotStatus(snapshotAgent, persistedRun, 200, true),
    snapshotAgent
  );
});
