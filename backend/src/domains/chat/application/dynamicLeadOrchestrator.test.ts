import test from "node:test";
import assert from "node:assert/strict";
import type { ChatProgressEvent, ChatRequest } from "@charan-interiors/contracts";
import { EvidenceLedger } from "./evidenceLedger.js";
import { SwarmBudgetClock } from "./swarmBudgetClock.js";
import {
  runDynamicLeadOrchestrator,
  type DynamicLeadTelemetry,
} from "./dynamicLeadOrchestrator.js";
import type { SwarmToolTurnAdapter, SwarmToolTurnResult } from "./swarmToolTurnAdapter.js";
import { SwarmToolCoalescer, type SwarmToolDefinition } from "./swarmWorkspaceTools.js";

function telemetry(): DynamicLeadTelemetry {
  return {
    leadTurns: 0,
    dynamicSpawns: 0,
    waitCalls: 0,
    interleavedLeadToolCalls: 0,
    totalModelCalls: 0,
    usage: {
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      callsWithUsage: 0,
      callsMissingUsage: 0,
    },
    tools: {
      callsAttempted: 0,
      callsSucceeded: 0,
      callsEmpty: 0,
      callsFailed: 0,
      callsAborted: 0,
      coalescedHits: 0,
      toolElapsedTotalMs: 0,
    },
  };
}

function turn(overrides: Partial<SwarmToolTurnResult> = {}): SwarmToolTurnResult {
  return { text: "", toolCalls: [], stopReason: "tool_use", usage: null, ...overrides };
}

function setup(options: {
  adapter: SwarmToolTurnAdapter;
  events?: ChatProgressEvent[];
  budgetClock?: SwarmBudgetClock;
  workspaceTools?: SwarmToolDefinition[];
  workspaceToolsEnabled?: boolean;
  runAgentSession?: Parameters<typeof runDynamicLeadOrchestrator>[0]["runAgentSession"];
  signal?: AbortSignal;
  generateChatStream?: Parameters<typeof runDynamicLeadOrchestrator>[0]["generateChatStream"];
}) {
  const defaultWorkspaceTool: SwarmToolDefinition = {
    name: "read_file",
    capabilityId: "workspace_files",
    readOnly: true,
    description: "Read a file",
    inputSchema: { type: "object" },
    execute: async () => ({ status: "ok", sourceLabel: "fixture.md", excerpt: "Fixture evidence." }),
  };
  return runDynamicLeadOrchestrator({
    adapter: options.adapter,
    payload: {
      model: "gemini-3.8-flash",
      messages: [{ role: "user", content: "Assess the launch plan." }],
    } satisfies ChatRequest,
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "You are Sara. Do not expose hidden reasoning.",
    goal: "Assess the launch plan",
    swarmId: "swarm-test",
    signal: options.signal ?? new AbortController().signal,
    budgetClock: options.budgetClock ?? new SwarmBudgetClock(),
    workspaceTools: options.workspaceTools ?? (options.runAgentSession ? [defaultWorkspaceTool] : []),
    workspaceToolsEnabled: options.workspaceToolsEnabled ?? Boolean(options.runAgentSession),
    coalescer: new SwarmToolCoalescer(),
    generateChat: async () => ({
      text: "{}",
      modelUsed: "gemini-3.8-flash",
      providerUsed: "google",
    }),
    generateChatStream: options.generateChatStream ?? (async (_params, onDelta) => {
      onDelta("Final answer.");
      return { text: "Final answer.", modelUsed: "gemini-3.8-flash", providerUsed: "google" };
    }),
    ...(options.runAgentSession ? { runAgentSession: options.runAgentSession } : {}),
    ...(options.events ? { onProgress: (event) => options.events!.push(event) } : {}),
    telemetry: telemetry(),
  });
}

test("dynamic lead narrates, launches specialists in parallel, waits, then answers", async () => {
  let calls = 0;
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn() {
      calls += 1;
      if (calls === 1)
        return turn({
          text: "I’ll check launch readiness from two focused angles.",
          toolCalls: [
            {
              id: "spawn-a",
              name: "spawn_agent",
              input: { title: "Risk review", objective: "Assess launch risks.", useWorkspaceTools: true },
            },
            {
              id: "spawn-b",
              name: "spawn_agent",
              input: { title: "Rollout review", objective: "Assess rollout steps.", useWorkspaceTools: true },
            },
          ],
        });
      if (calls === 2)
        return turn({ toolCalls: [{ id: "wait", name: "wait_agent", input: { mode: "all" } }] });
      return turn({
        text: "The launch is ready with a staged rollout and rollback owner.",
        stopReason: "end_turn",
      });
    },
  };
  const events: ChatProgressEvent[] = [];
  let activeChildren = 0;
  let maxActiveChildren = 0;
  const result = await setup({
    adapter,
    events,
    runAgentSession: async ({ evidenceLedger, slotIndex }) => {
      activeChildren += 1;
      maxActiveChildren = Math.max(maxActiveChildren, activeChildren);
      await new Promise((resolve) => setTimeout(resolve, 30));
      const evidence = evidenceLedger.register({
        toolName: "read_file",
        slotIndex,
        capabilityId: "workspace_files",
        sourceLabel: "release.md",
        excerpt: "Rollback owner assigned.",
        status: "ok",
      });
      activeChildren -= 1;
      return {
        text: JSON.stringify({
          confidence: "high",
          hasBlockingGap: false,
          headline: "Launch controls are documented.",
          conclusion: "The rollback owner is assigned.",
          keyPoints: [
            {
              claim: "Rollback owner assigned",
              basis: "tool_evidence",
              confidence: "high",
              evidenceRefs: [evidence.id],
            },
          ],
          assumptions: [],
          gaps: [],
        }),
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      };
    },
  });
  assert.equal(result.text, "The launch is ready with a staged rollout and rollback owner.");
  assert.equal(maxActiveChildren, 2);
  assert.equal(result.swarmState.agents.length, 2);
  assert.ok(
    events.some(
      (event) =>
        event.type === "activity" &&
        event.kind === "thought" &&
        event.summary.includes("two focused angles")
    )
  );
  assert.ok(
    events.some(
      (event) =>
        event.type === "activity" &&
        event.kind === "wait" &&
        event.summary === "Waiting on 2 specialists"
    )
  );
  assert.ok(
    events.some(
      (event) => event.type === "activity" && event.kind === "wait" && event.summary === "Waited"
    )
  );
});

test("dynamic lead can spawn a follow-up after reading verified findings", async () => {
  let calls = 0;
  let followUpSawEvidence = false;
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      calls += 1;
      if (calls === 1)
        return turn({
          toolCalls: [
            {
              id: "spawn-a",
              name: "spawn_agent",
              input: { title: "Initial reviewer", objective: "Review readiness.", useWorkspaceTools: true },
            },
          ],
        });
      if (calls === 2)
        return turn({ toolCalls: [{ id: "wait-a", name: "wait_agent", input: {} }] });
      if (calls === 3) {
        followUpSawEvidence = JSON.stringify(messages).includes("ev_s0_1");
        return turn({
          toolCalls: [
            {
              id: "spawn-b",
              name: "spawn_agent",
              input: { title: "Evidence follow-up", objective: "Check the reported gap.", useWorkspaceTools: true },
            },
          ],
        });
      }
      if (calls === 4)
        return turn({ toolCalls: [{ id: "wait-b", name: "wait_agent", input: {} }] });
      return turn({ text: "The follow-up confirms the release gate.", stopReason: "end_turn" });
    },
  };
  const result = await setup({
    adapter,
    runAgentSession: async ({ evidenceLedger, slotIndex }) => {
      const item = evidenceLedger.register({
        toolName: "read_file",
        slotIndex,
        capabilityId: "workspace_files",
        sourceLabel: "gate.md",
        excerpt: "Release gate has an owner.",
        status: "ok",
      });
      return {
        text: JSON.stringify({
          confidence: "high",
          hasBlockingGap: false,
          headline: "Gate has an owner.",
          conclusion: "The gate has an accountable owner.",
          keyPoints: [
            {
              claim: "Gate owner assigned",
              basis: "tool_evidence",
              confidence: "high",
              evidenceRefs: [item.id],
            },
          ],
          assumptions: [],
          gaps: [],
        }),
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      };
    },
  });
  assert.equal(followUpSawEvidence, true);
  assert.equal(result.swarmState.agents.length, 2);
  assert.equal(result.text, "The follow-up confirms the release gate.");
});

test("dynamic lead enforces concurrency and spawn caps with structured rejections", async () => {
  let index = 0;
  let fourthRejection = "";
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      index += 1;
      if (index === 1)
        return turn({
          toolCalls: [1, 2, 3, 4].map((i) => ({
            id: `s${i}`,
            name: "spawn_agent",
            input: { title: `Agent ${i}`, objective: `Objective ${i}`, useWorkspaceTools: true },
          })),
        });
      fourthRejection = JSON.stringify(messages).includes("concurrency_limit")
        ? "concurrency_limit"
        : "";
      return turn({ text: "Wrapping up.", stopReason: "end_turn" });
    },
  };
  const events: ChatProgressEvent[] = [];
  const result = await setup({
    adapter,
    events,
    runAgentSession: async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return {
        text: '{"confidence":"medium","hasBlockingGap":false,"headline":"Reviewed","conclusion":"Reviewed","keyPoints":[],"assumptions":[],"gaps":[]}',
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      };
    },
  });
  assert.equal(result.swarmState.agents.length, 3);
  assert.equal(fourthRejection, "concurrency_limit");
  assert.equal(index, 2);
});

test("spawn is rejected inside the synthesis budget reserve", async () => {
  let now = 0;
  const clock = new SwarmBudgetClock(() => now, 90_000, 25_000, now);
  now = 51_001;
  let budgetRejected = false;
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      if (JSON.stringify(messages).includes("budget_reserve")) budgetRejected = true;
      if (budgetRejected)
        return turn({
          text: "The request has too little time to launch a new check.",
          stopReason: "end_turn",
        });
      return turn({
        text: "I’ll start a check.",
        toolCalls: [
          {
            id: "spawn",
            name: "spawn_agent",
            input: { title: "Late agent", objective: "Check one item." },
          },
        ],
      });
    },
  };
  const result = await setup({ adapter, budgetClock: clock });
  assert.equal(result.swarmState.agents.length, 0);
  assert.equal(result.text, "The request has too little time to launch a new check.");
  assert.equal(budgetRejected, true);
});

test("interleaved lead file tools use evidence IDs and safe activity labels", async () => {
  const tool: SwarmToolDefinition = {
    name: "read_file",
    capabilityId: "workspace_files",
    readOnly: true,
    description: "Read a file",
    inputSchema: { type: "object" },
    execute: async () => ({ status: "ok", sourceLabel: "release.md", excerpt: "Owner assigned." }),
  };
  let calls = 0;
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      calls += 1;
      if (calls === 1)
        return turn({
          toolCalls: [{ id: "read", name: "read_file", input: { path: "release.md" } }],
        });
      if (calls === 2) {
        assert.ok(JSON.stringify(messages).includes("ev_s4_1"));
        return turn({ text: "The release owner is documented.", stopReason: "end_turn" });
      }
      return turn({ stopReason: "end_turn" });
    },
  };
  const events: ChatProgressEvent[] = [];
  await setup({ adapter, events, workspaceTools: [tool], workspaceToolsEnabled: true });
  assert.ok(
    events.some(
      (event) =>
        event.type === "activity" && event.kind === "tool" && event.summary === "Reading release.md"
    )
  );
});


test("four total spawns are allowed across settled follow-up waves", async () => {
  let turnIndex = 0;
  let spawnRejection = "";
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      turnIndex += 1;
      if (turnIndex === 1)
        return turn({ toolCalls: [1, 2, 3].map((i) => ({
          id: `spawn-${i}`,
          name: "spawn_agent",
          input: { title: `Agent ${i}`, objective: "Check one scoped item." },
        })) });
      if (turnIndex === 2)
        return turn({ toolCalls: [{ id: "wait-first-wave", name: "wait_agent", input: {} }] });
      if (turnIndex === 3)
        return turn({ toolCalls: [4, 5].map((i) => ({
          id: `spawn-${i}`,
          name: "spawn_agent",
          input: { title: `Agent ${i}`, objective: "Check one scoped item." },
        })) });
      spawnRejection = JSON.stringify(messages).includes("spawn_limit") ? "spawn_limit" : "";
      return turn({ text: "Four checks complete.", stopReason: "end_turn" });
    },
  };
  const result = await setup({
    adapter,
    runAgentSession: async () => ({
      text: '{"confidence":"medium","hasBlockingGap":false,"headline":"Checked","conclusion":"Checked","keyPoints":[],"assumptions":[],"gaps":[]}',
      modelUsed: "gemini-3.8-flash",
      providerUsed: "google",
    }),
  });
  assert.equal(result.swarmState.agents.length, 4);
  assert.equal(spawnRejection, "spawn_limit");
});

test("synthesis reserve forces a fresh tool-free answer and aborts active children", async () => {
  let now = 0;
  const clock = new SwarmBudgetClock(() => now, 90_000, 25_000, now);
  const childAborted = new Promise<void>((resolve) => {
    const adapter: SwarmToolTurnAdapter = {
      providerId: "google",
      modelUsed: "gemini-3.8-flash",
      async runToolTurn() {
        return turn({
          toolCalls: [{
            id: "spawn-reserve",
            name: "spawn_agent",
            input: { title: "Slow check", objective: "Check one item.", useWorkspaceTools: true },
          }],
        });
      },
    };
    void setup({
      adapter,
      budgetClock: clock,
      runAgentSession: async ({ signal }) => {
        now = 65_001;
        signal.addEventListener("abort", () => resolve(), { once: true });
        await new Promise<void>((_done, reject) => signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true }));
        return { text: "", modelUsed: "gemini-3.8-flash", providerUsed: "google" };
      },
      generateChatStream: async (params, onDelta) => {
        assert.deepEqual(params.messages, [{ role: "user", content: "Assess the launch plan." }]);
        assert.ok(!JSON.stringify(params.messages).includes("tool_use"));
        onDelta("Partial evidence was gathered; one check timed out.");
        return { text: "Partial evidence was gathered; one check timed out.", modelUsed: "gemini-3.8-flash", providerUsed: "google" };
      },
    }).then(() => undefined);
  });
  await childAborted;
});

test("non-final lead stop reasons use the tool-free synthesis path", async () => {
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn() {
      return turn({ text: "A truncated lead draft", stopReason: "max_tokens" });
    },
  };
  let synthesized = false;
  const result = await setup({
    adapter,
    generateChatStream: async (params) => {
      synthesized = true;
      assert.deepEqual(params.messages, [{ role: "user", content: "Assess the launch plan." }]);
      return { text: "A complete answer.", modelUsed: "gemini-3.8-flash", providerUsed: "google" };
    },
  });
  assert.equal(synthesized, true);
  assert.equal(result.text, "A complete answer.");
});
