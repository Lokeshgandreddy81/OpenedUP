import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_COMPACT_IDLE_SUBAGENTS,
  MAX_COMPACT_SUBAGENTS,
  formatSubagentsCheckpointBlock,
  projectConversationContext,
  selectMessagesForCompaction,
  selectSubagentsForCompaction,
  type CompactSubagentEntry,
} from "./contextProjection.js";

test("checkpoint projection prepends summary and retains the latest turns", () => {
  const messages = Array.from({ length: 12 }, (_, index) => ({
    role: index % 2 ? ("assistant" as const) : ("user" as const),
    content: `turn-${index}`,
    sequence: index,
  }));
  const projected = projectConversationContext(messages, {
    summary: "Goal: preserve the active task.",
    coveredThroughSequence: 3,
    createdAt: 1,
  });
  assert.equal(projected.length, 9);
  assert.match(projected[0]!.content, /Goal: preserve the active task/);
  assert.deepEqual(
    projected.slice(1).map((message) => message.content),
    ["turn-4", "turn-5", "turn-6", "turn-7", "turn-8", "turn-9", "turn-10", "turn-11"]
  );
});

test("without a checkpoint the original model context is unchanged", () => {
  const messages = [{ role: "user" as const, content: "hello" }];
  assert.equal(projectConversationContext(messages, null), messages);
});

test("checkpoint projection preserves every post-boundary message, even beyond eight turns", () => {
  const messages = Array.from({ length: 20 }, (_, sequence) => ({
    role: sequence % 2 ? ("assistant" as const) : ("user" as const),
    content: `turn-${sequence}`,
    sequence,
  }));
  const projected = projectConversationContext(messages, {
    summary: "Earlier goal and decisions",
    coveredThroughSequence: 2,
    createdAt: 1,
  });
  assert.deepEqual(
    projected.slice(1).map((message) => message.content),
    Array.from({ length: 17 }, (_, index) => `turn-${index + 3}`)
  );
});

test("recompaction summarizes only post-checkpoint messages and retains the latest eight", () => {
  const messages = Array.from({ length: 16 }, (_, sequence) => ({
    id: `m-${sequence}`,
    role: sequence % 2 ? ("assistant" as const) : ("user" as const),
    content: `turn-${sequence}`,
    status: "complete" as const,
    metadata: {},
    createdAt: sequence,
    sequence,
  }));
  const toCompact = selectMessagesForCompaction(messages, {
    summary: "old summary",
    coveredThroughSequence: 5,
    createdAt: 1,
  });
  assert.deepEqual(
    toCompact.map((message) => message.sequence),
    [6, 7]
  );
});

test("selectSubagentsForCompaction keeps active runs first, caps idle runs at 10, and caps total at 20", () => {
  assert.equal(MAX_COMPACT_SUBAGENTS, 20);
  assert.equal(MAX_COMPACT_IDLE_SUBAGENTS, 10);

  const runs: CompactSubagentEntry[] = [
    ...Array.from({ length: 12 }, (_, idx) => ({
      id: `idle-${idx}`,
      role: `Idle worker ${idx}`,
      status: idx % 2 === 0 ? "completed" : "idle",
    })),
    { id: "run-1", role: "Researcher", typeName: "research", status: "running" },
    { id: "queue-1", role: "Browser", typeName: "browser", status: "queued" },
  ];

  const selected = selectSubagentsForCompaction(runs);
  assert.equal(selected.length, 12);
  assert.deepEqual(
    selected.slice(0, 2).map((entry) => entry.id),
    ["run-1", "queue-1"]
  );
  assert.deepEqual(
    selected.slice(2).map((entry) => entry.id),
    Array.from({ length: 10 }, (_, idx) => `idle-${idx}`)
  );

  const manyActive: CompactSubagentEntry[] = [
    ...Array.from({ length: 15 }, (_, idx) => ({
      id: `active-${idx}`,
      role: "Worker",
      status: idx % 2 === 0 ? "running" : "queued",
    })),
    ...Array.from({ length: 8 }, (_, idx) => ({
      id: `done-${idx}`,
      role: "Done",
      status: "completed",
    })),
  ];
  const capped = selectSubagentsForCompaction(manyActive);
  assert.equal(capped.length, 20);
  assert.equal(capped.filter((e) => e.status === "running" || e.status === "queued").length, 15);
  assert.equal(capped.filter((e) => e.status === "completed").length, 5);
});

test("formatSubagentsCheckpointBlock renders empty string when empty and collapses/truncates titles", () => {
  assert.equal(formatSubagentsCheckpointBlock([]), "");

  const longObjective = `Inspect\n\tall   ${"x".repeat(140)}`;
  const block = formatSubagentsCheckpointBlock([
    {
      id: "sub-1",
      typeName: "research",
      status: "running",
      role: "Codebase Researcher",
      objective: longObjective,
    },
    {
      id: "sub-2",
      status: "completed",
      role: "  Database   Debugger ",
    },
  ]);

  const lines = block.split("\n");
  assert.equal(lines[0], "<subagents>");
  assert.equal(lines.at(-1), "</subagents>");
  assert.match(lines[1]!, /^- sub-1 \(research, running\): Inspect all x+…$/);
  const titlePart = lines[1]!.split(": ")[1]!;
  assert.equal(Array.from(titlePart).length, 120);
  assert.equal(lines[2], "- sub-2 (completed): Database Debugger");
});

test("projectConversationContext appends subagents block to checkpoint once and respects no-checkpoint default", () => {
  const messages = [
    { role: "user" as const, content: "turn-0", sequence: 0 },
    { role: "assistant" as const, content: "turn-1", sequence: 1 },
    { role: "user" as const, content: "turn-2", sequence: 2 },
  ];
  const activeSubagents: CompactSubagentEntry[] = [
    {
      id: "sub-alpha",
      typeName: "research",
      status: "running",
      role: "Schema Reviewer",
      objective: "Audit auth schema",
    },
  ];

  // With checkpoint, appends <subagents> inside checkpointMessage.content
  const withCheckpoint = projectConversationContext(
    messages,
    { summary: "Goal: harden auth.", coveredThroughSequence: 1, createdAt: 10 },
    { activeSubagents }
  );
  assert.equal(withCheckpoint.length, 2);
  assert.equal(withCheckpoint[0]!.role, "assistant");
  assert.match(withCheckpoint[0]!.content, /Goal: harden auth\./);
  assert.match(
    withCheckpoint[0]!.content,
    /<subagents>\n- sub-alpha \(research, running\): Audit auth schema\n<\/subagents>/
  );
  assert.equal(withCheckpoint[1]!.content, "turn-2");

  // If checkpoint summary already contains <subagents>, do not duplicate it
  const alreadyIncluded = projectConversationContext(
    messages,
    {
      summary: "Goal: harden auth.\n\n<subagents>\n- existing (running)\n</subagents>",
      coveredThroughSequence: 1,
      createdAt: 10,
    },
    { activeSubagents }
  );
  assert.equal(alreadyIncluded[0]!.content.match(/<subagents>/g)?.length, 1);

  // Without checkpoint, keeps original messages unchanged by default
  const withoutFlag = projectConversationContext(messages, null, { activeSubagents });
  assert.equal(withoutFlag, messages);

  // Without checkpoint + injectSubagentsWithoutCheckpoint: true, prepends subagents message
  const injected = projectConversationContext(messages, null, {
    activeSubagents,
    injectSubagentsWithoutCheckpoint: true,
  });
  assert.equal(injected.length, 4);
  assert.equal(injected[0]!.role, "assistant");
  assert.match(
    injected[0]!.content,
    /<subagents>\n- sub-alpha \(research, running\): Audit auth schema\n<\/subagents>/
  );
  assert.deepEqual(injected.slice(1), messages);
});
