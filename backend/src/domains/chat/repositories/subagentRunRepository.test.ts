import assert from "node:assert/strict";
import test from "node:test";
import { openChatDatabase } from "../../../platform/database/chatDatabase.js";
import {
  MAX_SUBAGENT_TOOL_EVENTS,
  MAX_SUBAGENT_TRANSCRIPT_MESSAGES,
  SubagentRunRepository,
} from "./subagentRunRepository.js";

test("upsertRun, getRun, listByConversation, and listByParentRun work without a parent conversations row", async () => {
  const db = openChatDatabase(":memory:");
  const repo = new SubagentRunRepository(db);

  try {
    const created = await repo.upsertRun("user-a", {
      id: "run-1",
      conversationId: "ephemeral-conv-1",
      parentRunId: "swarm-1",
      parentAgentId: "lead-1",
      role: "Security Reviewer",
      typeName: "research",
      objective: "Audit auth guards",
      status: "running",
      startedAt: 1000,
      updatedAt: 1000,
    });

    assert.equal(created.id, "run-1");
    assert.equal(created.userId, "user-a");
    assert.equal(created.conversationId, "ephemeral-conv-1");
    assert.equal(created.parentRunId, "swarm-1");
    assert.equal(created.parentAgentId, "lead-1");
    assert.equal(created.role, "Security Reviewer");
    assert.equal(created.typeName, "research");
    assert.equal(created.objective, "Audit auth guards");
    assert.equal(created.status, "running");
    assert.equal(created.cancelRequested, false);
    assert.deepEqual(created.toolEvents, []);
    assert.deepEqual(created.messages, []);
    assert.equal(created.summary, null);
    assert.equal(created.error, null);
    assert.equal(created.startedAt, 1000);
    assert.equal(created.updatedAt, 1000);
    assert.equal(created.finishedAt, null);

    // Defaults when optional fields are omitted
    const minimal = await repo.upsertRun("user-a", {
      id: "run-2",
      conversationId: "ephemeral-conv-1",
      parentRunId: "swarm-1",
      role: "Code Analyst",
      status: "queued",
      startedAt: 2000,
      updatedAt: 2000,
    });
    assert.equal(minimal.typeName, "specialist");
    assert.equal(minimal.objective, "");
    assert.equal(minimal.parentAgentId, null);

    await repo.upsertRun("user-a", {
      id: "run-3",
      conversationId: "ephemeral-conv-1",
      parentRunId: "swarm-2",
      role: "Verifier",
      status: "idle",
      startedAt: 3000,
      updatedAt: 3000,
    });

    // Upsert update preserves omitted fields while applying updated fields
    const updated = await repo.upsertRun("user-a", {
      id: "run-1",
      conversationId: "ephemeral-conv-1",
      role: "Security Reviewer",
      status: "completed",
      summary: "All routes enforce tenant scoping.",
      updatedAt: 4000,
      finishedAt: 4000,
    });

    assert.equal(updated.parentRunId, "swarm-1");
    assert.equal(updated.parentAgentId, "lead-1");
    assert.equal(updated.typeName, "research");
    assert.equal(updated.objective, "Audit auth guards");
    assert.equal(updated.startedAt, 1000);
    assert.equal(updated.updatedAt, 4000);
    assert.equal(updated.finishedAt, 4000);
    assert.equal(updated.status, "completed");
    assert.equal(updated.summary, "All routes enforce tenant scoping.");

    const fetched = await repo.getRun("user-a", "run-1");
    assert.deepEqual(fetched, updated);

    const byConversation = await repo.listByConversation("user-a", "ephemeral-conv-1");
    assert.deepEqual(
      byConversation.map((r) => r.id),
      ["run-1", "run-3", "run-2"]
    );

    const limited = await repo.listByConversation("user-a", "ephemeral-conv-1", 2);
    assert.deepEqual(
      limited.map((r) => r.id),
      ["run-1", "run-3"]
    );

    const byParent = await repo.listByParentRun("user-a", "swarm-1");
    assert.deepEqual(
      byParent.map((r) => r.id),
      ["run-1", "run-2"]
    );
  } finally {
    db.close();
  }
});

test("appendToolEvent merges updates by event.id and caps at 50 latest events", async () => {
  const db = openChatDatabase(":memory:");
  const repo = new SubagentRunRepository(db);

  try {
    await repo.upsertRun("user-a", {
      id: "run-tools",
      conversationId: "conv-1",
      role: "Explorer",
      status: "running",
    });

    await repo.appendToolEvent("user-a", "run-tools", {
      id: "tool-1",
      agentId: "run-tools",
      toolName: "read_file",
      status: "running",
      summary: "Reading config",
    });

    await repo.appendToolEvent("user-a", "run-tools", {
      id: "tool-2",
      agentId: "run-tools",
      toolName: "grep",
      status: "running",
      summary: "Searching symbols",
    });

    // Merge update for tool-1 by id
    await repo.appendToolEvent("user-a", "run-tools", {
      id: "tool-1",
      agentId: "run-tools",
      toolName: "read_file",
      status: "completed",
      summary: "Read config (42 lines)",
      durationMs: 18,
    });

    const afterMerge = await repo.getRun("user-a", "run-tools");
    assert.equal(afterMerge?.toolEvents.length, 2);
    assert.deepEqual(afterMerge?.toolEvents[0], {
      id: "tool-1",
      agentId: "run-tools",
      toolName: "read_file",
      status: "completed",
      summary: "Read config (42 lines)",
      durationMs: 18,
    });
    assert.equal(afterMerge?.toolEvents[1]?.id, "tool-2");

    // Push past the 50-event cap (total 55 distinct events)
    for (let i = 3; i <= 55; i += 1) {
      await repo.appendToolEvent("user-a", "run-tools", {
        id: `tool-${i}`,
        agentId: "run-tools",
        toolName: "read_file",
        status: "completed",
        summary: `Event ${i}`,
      });
    }

    const capped = await repo.getRun("user-a", "run-tools");
    assert.equal(capped?.toolEvents.length, MAX_SUBAGENT_TOOL_EVENTS);
    assert.equal(capped?.toolEvents[0]?.id, "tool-6");
    assert.equal(capped?.toolEvents[MAX_SUBAGENT_TOOL_EVENTS - 1]?.id, "tool-55");
  } finally {
    db.close();
  }
});

test("appendTranscriptMessage appends bounded user and assistant transcript entries", async () => {
  const db = openChatDatabase(":memory:");
  const repo = new SubagentRunRepository(db);

  try {
    await repo.upsertRun("user-a", {
      id: "run-msg",
      conversationId: "conv-1",
      role: "Researcher",
      status: "running",
    });

    await repo.appendTranscriptMessage("user-a", "run-msg", {
      role: "user",
      content: "Check schema constraints.",
      createdAt: 500,
    });
    await repo.appendTranscriptMessage("user-a", "run-msg", {
      role: "assistant",
      content: "Verified all constraints.",
    });

    const loaded = await repo.getRun("user-a", "run-msg");
    assert.equal(loaded?.messages.length, 2);
    assert.deepEqual(loaded?.messages[0], {
      role: "user",
      content: "Check schema constraints.",
      createdAt: 500,
    });
    assert.equal(loaded?.messages[1]?.role, "assistant");
    assert.equal(loaded?.messages[1]?.content, "Verified all constraints.");
    assert.equal(typeof loaded?.messages[1]?.createdAt, "number");

    // Exceed transcript bound to verify FIFO eviction of oldest messages
    for (let i = 3; i <= MAX_SUBAGENT_TRANSCRIPT_MESSAGES + 5; i += 1) {
      await repo.appendTranscriptMessage("user-a", "run-msg", {
        role: i % 2 === 0 ? "assistant" : "user",
        content: `Message ${i}`,
        createdAt: 500 + i,
      });
    }

    const capped = await repo.getRun("user-a", "run-msg");
    assert.equal(capped?.messages.length, MAX_SUBAGENT_TRANSCRIPT_MESSAGES);
    assert.equal(capped?.messages[0]?.content, "Message 6");
    assert.equal(
      capped?.messages[MAX_SUBAGENT_TRANSCRIPT_MESSAGES - 1]?.content,
      `Message ${MAX_SUBAGENT_TRANSCRIPT_MESSAGES + 5}`
    );
  } finally {
    db.close();
  }
});

test("requestCancel and isCancelRequested track cancellation durably and preserve across upsertRun", async () => {
  const db = openChatDatabase(":memory:");
  const repo = new SubagentRunRepository(db);

  try {
    assert.equal(await repo.isCancelRequested("user-a", "missing-run"), false);
    assert.equal(await repo.requestCancel("user-a", "missing-run"), false);

    await repo.upsertRun("user-a", {
      id: "run-cancel",
      conversationId: "conv-1",
      role: "Analyst",
      status: "running",
    });

    assert.equal(await repo.isCancelRequested("user-a", "run-cancel"), false);
    assert.equal(await repo.requestCancel("user-a", "run-cancel"), true);
    assert.equal(await repo.isCancelRequested("user-a", "run-cancel"), true);

    // Subsequent status update without cancelRequested must preserve durable cancel flag
    const updated = await repo.upsertRun("user-a", {
      id: "run-cancel",
      conversationId: "conv-1",
      role: "Analyst",
      status: "cancelled",
      summary: "Cancelled by user.",
      finishedAt: 9000,
    });

    assert.equal(updated.cancelRequested, true);
    assert.equal(await repo.isCancelRequested("user-a", "run-cancel"), true);
  } finally {
    db.close();
  }
});

test("owner isolation blocks cross-user read, list, append, cancel, and overwrite", async () => {
  const db = openChatDatabase(":memory:");
  const repo = new SubagentRunRepository(db);

  try {
    await repo.upsertRun("user-a", {
      id: "run-secret",
      conversationId: "conv-shared-id",
      parentRunId: "swarm-shared-id",
      role: "Private Agent",
      objective: "Sensitive task",
      status: "running",
      summary: "Owner-only summary",
    });

    assert.equal(await repo.getRun("user-b", "run-secret"), null);
    assert.deepEqual(await repo.listByConversation("user-b", "conv-shared-id"), []);
    assert.deepEqual(await repo.listByParentRun("user-b", "swarm-shared-id"), []);
    assert.equal(await repo.isCancelRequested("user-b", "run-secret"), false);
    assert.equal(await repo.requestCancel("user-b", "run-secret"), false);

    await repo.appendToolEvent("user-b", "run-secret", {
      id: "hijack-tool",
      agentId: "run-secret",
      toolName: "bash",
      status: "completed",
      summary: "Should not be appended",
    });
    await repo.appendTranscriptMessage("user-b", "run-secret", {
      role: "user",
      content: "Should not be appended",
    });

    await assert.rejects(
      () =>
        repo.upsertRun("user-b", {
          id: "run-secret",
          conversationId: "conv-shared-id",
          role: "Hijacked",
          status: "failed",
        }),
      /owned by another user/i
    );

    const ownerRun = await repo.getRun("user-a", "run-secret");
    assert.equal(ownerRun?.role, "Private Agent");
    assert.equal(ownerRun?.status, "running");
    assert.equal(ownerRun?.cancelRequested, false);
    assert.deepEqual(ownerRun?.toolEvents, []);
    assert.deepEqual(ownerRun?.messages, []);
  } finally {
    db.close();
  }
});
