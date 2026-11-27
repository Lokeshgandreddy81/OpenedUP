import test from "node:test";
import assert from "node:assert/strict";
import type { ChatProgressEvent, ChatRequest } from "@charan-interiors/contracts";
import { resolveAgentSwarmRoute, runAgentSwarmOrchestration } from "./agentSwarmOrchestrator.js";
import { SwarmBudgetClock } from "./swarmBudgetClock.js";

function makeRequest(overrides?: Partial<ChatRequest>): ChatRequest {
  return {
    model: "gemini-3.8-flash",
    messages: [{ role: "user", content: "Explain Raft consensus." }],
    ...overrides,
  };
}

test("coordinator routes direct and complex prompts without keyword matching", async () => {
  const params = { payload: makeRequest(), baseParams: { modelId: "gemini-3.8-flash" } };
  const routeDirect = await resolveAgentSwarmRoute({
    ...params,
    deps: {
      generateChat: async () => ({
        text: '{"mode":"direct"}',
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      }),
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
    },
  });
  assert.deepEqual(routeDirect, { mode: "direct" });

  const explicitDelegation = await resolveAgentSwarmRoute({
    ...params,
    payload: makeRequest({
      messages: [{ role: "user", content: "Use separate specialists to assess this launch." }],
    }),
    deps: {
      generateChat: async () => ({
        text: '{"mode":"direct"}',
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      }),
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
    },
  });
  assert.equal(explicitDelegation.mode, "swarm");
  if (explicitDelegation.mode === "swarm") assert.equal(explicitDelegation.planningFallback, true);

  const routeSwarm = await resolveAgentSwarmRoute({
    ...params,
    payload: makeRequest({
      messages: [
        { role: "user", content: "Compare PostgreSQL and MongoDB for course enrollment." },
      ],
    }),
    deps: {
      generateChat: async () => ({
        text: JSON.stringify({
          mode: "swarm",
          goal: "Recommend a datastore for course enrollment",
          decisionAxis: {
            axisId: "datastore_choice",
            question: "Which datastore should the team choose?",
            allowedPositions: ["postgresql", "mongodb"],
          },
          specialists: [
            {
              id: "data",
              name: "Data modeler",
              role: "Data",
              objective: "Compare data models.",
              doNotCover: ["operational cost comparison"],
            },
            {
              id: "operations",
              name: "Operations reviewer",
              role: "Ops",
              objective: "Compare operational costs.",
              doNotCover: ["data model comparison"],
            },
          ],
        }),
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      }),
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
    },
  });
  assert.equal(routeSwarm.mode, "swarm");
  if (routeSwarm.mode === "swarm") {
    assert.equal(routeSwarm.specialists.length, 2);
    assert.equal(routeSwarm.specialists[0]?.doNotCover?.[0], "operational cost comparison");
    assert.equal(routeSwarm.specialists[1]?.decisionAxis?.axisId, "datastore_choice");
    assert.deepEqual(routeSwarm.decisionAxis?.allowedPositions, ["postgresql", "mongodb"]);
  }
});

test("planner deadline falls back to Sara's direct route", async (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  let now = 0;
  let plannerSignal: AbortSignal | undefined;
  const resultPromise = resolveAgentSwarmRoute({
    payload: makeRequest({ swarmMode: "swarm" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    budgetClock: new SwarmBudgetClock(() => now, 90_000, 25_000, now),
    deps: {
      generateChat: (params) => {
        plannerSignal = params.signal;
        return new Promise(() => undefined);
      },
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
    },
  });

  context.mock.timers.tick(10_000);
  now = 10_000;
  const result = await resultPromise;
  assert.deepEqual(result, { mode: "direct" });
  assert.equal(plannerSignal?.aborted, true);
});

test("specialist deadline preserves completed envelopes and marks stragglers timed out", async (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  let now = 0;
  const budgetClock = new SwarmBudgetClock(() => now, 90_000, 25_000, now);
  const resultPromise = runAgentSwarmOrchestration({
    payload: makeRequest({ swarmMode: "swarm" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "You are Sara.",
    plan: {
      mode: "swarm",
      goal: "Explain Raft",
      specialists: [
        { id: "a", name: "Architect", role: "Protocols", objective: "Explain Raft." },
        { id: "b", name: "Auditor", role: "Risks", objective: "Audit Raft." },
      ],
      planningFallback: false,
    },
    budgetClock,
    resolveSupervisionMode: () => "disabled",
    deps: {
      generateChat: async (params) => {
        if (params.systemInstruction.includes("<multi_agent_swarm_dossier>")) {
          assert.match(params.systemInstruction, /Timed-out Specialist Assignments/);
          assert.match(params.systemInstruction, /Audit Raft\. \(timed out\)/);
          assert.match(params.systemInstruction, /### Headline/);
          return {
            text: "A bounded answer with a coverage caveat.",
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        if (params.systemInstruction.includes("Your sole responsibility: Explain Raft.")) {
          return {
            text: "Architect findings.",
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        return new Promise(() => undefined);
      },
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
    },
  });

  await Promise.resolve();
  await Promise.resolve();
  context.mock.timers.tick(42_000);
  now = 42_000;
  const result = await resultPromise;
  assert.equal(result.swarmState.agents.find((agent) => agent.id === "a")?.status, "completed");
  assert.equal(result.swarmState.agents.find((agent) => agent.id === "b")?.status, "timed_out");
});

test("coordination is skipped when fewer than ten seconds remain before synthesis reserve", async () => {
  let now = 0;
  let coordinationCalls = 0;
  const telemetry: import("./swarmTelemetry.js").SwarmRunTelemetry[] = [];
  const result = await runAgentSwarmOrchestration({
    payload: makeRequest({ swarmMode: "swarm" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "You are Sara.",
    plan: {
      mode: "swarm",
      goal: "Explain Raft",
      specialists: [
        { id: "a", name: "Architect", role: "Protocols", objective: "Explain Raft." },
        { id: "b", name: "Auditor", role: "Risks", objective: "Audit Raft." },
      ],
      planningFallback: false,
    },
    budgetClock: new SwarmBudgetClock(() => now, 90_000, 25_000, now),
    resolveSupervisionMode: () => "disabled",
    telemetrySink: {
      record: (record) => {
        telemetry.push(record);
      },
    },
    deps: {
      generateChat: async (params) => {
        if (params.systemInstruction.includes("<multi_agent_swarm_dossier>")) {
          return { text: "Sara's answer.", modelUsed: "gemini-3.8-flash", providerUsed: "google" };
        }
        if (params.systemInstruction.includes("Your sole responsibility: Explain Raft.")) {
          now = 56_000;
          return {
            text: "Architect findings.",
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        if (params.systemInstruction.includes("Your sole responsibility: Audit Raft.")) {
          return {
            text: "Auditor findings.",
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        coordinationCalls += 1;
        return { text: "{}", modelUsed: "gemini-3.8-flash", providerUsed: "google" };
      },
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
    },
  });

  assert.equal(coordinationCalls, 0);
  assert.equal(result.swarmState.messages.filter((message) => message.round > 1).length, 0);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(telemetry[0]?.coordination.skippedReason, "skipped_budget");
});

test("explicit swarm mode forces a fallback plan; off and voice skip the coordinator", async () => {
  let calls = 0;
  const deps = {
    generateChat: async () => {
      calls += 1;
      throw new Error("Coordinator unavailable");
    },
    generateChatStream: async () => {
      throw new Error("Streaming is not expected in this test.");
    },
  };
  const forced = await resolveAgentSwarmRoute({
    payload: makeRequest({ swarmMode: "swarm" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    deps,
  });
  assert.equal(forced.mode, "swarm");
  if (forced.mode === "swarm") assert.equal(forced.planningFallback, true);

  const off = await resolveAgentSwarmRoute({
    payload: makeRequest({ swarmMode: "off" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    deps,
  });
  const voice = await resolveAgentSwarmRoute({
    payload: makeRequest({ promptTier: "voice" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    deps,
  });
  assert.deepEqual(off, { mode: "direct" });
  assert.deepEqual(voice, { mode: "direct" });
  assert.equal(calls, 1);
});

test("runAgentSwarmOrchestration decomposes, executes specialists in parallel, coordinates Round 2, and streams synthesis", async () => {
  const events: ChatProgressEvent[] = [];
  const deltas: string[] = [];
  let callCount = 0;
  let streamCallCount = 0;
  const delegatedPrompts: string[] = [];

  const result = await runAgentSwarmOrchestration({
    payload: makeRequest({
      messages: [
        {
          role: "user",
          content: "Release a swarm of specialists to explain Distributed Consensus.",
        },
      ],
    }),
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "You are Sara.",
    onProgress: (event) => events.push(event),
    onDelta: (delta) => deltas.push(delta),
    deps: {
      generateChat: async (params) => {
        callCount += 1;
        if (params.systemInstruction.includes("request coordinator")) {
          return {
            text: JSON.stringify({
              goal: "Explain Distributed Consensus via specialist swarm",
              specialists: [
                {
                  id: "architect",
                  name: "Systems Architect",
                  role: "Consensus protocols",
                  objective: "Explain Raft leader election and log replication.",
                },
                {
                  id: "auditor",
                  name: "Fault Auditor",
                  role: "Byzantine & crash faults",
                  objective: "Contrast crash-fault vs Byzantine fault tolerance.",
                },
              ],
            }),
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        if (params.systemInstruction.includes("Round 1 reports")) {
          const isArchitect = params.systemInstruction.includes("Systems Architect");
          return {
            text: JSON.stringify({
              targetAgentId: isArchitect ? "auditor" : "architect",
              message: isArchitect
                ? "Confirming Raft assumes crash-stop, not Byzantine adversaries."
                : "Agreed; PBFT adds O(n^2) message complexity for Byzantine safety.",
            }),
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        return {
          text: `Specialist brief for ${params.systemInstruction.slice(0, 40)}`,
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
        };
      },
      generateChatStream: async (params, onDelta) => {
        streamCallCount += 1;
        if (
          params.systemInstruction.includes("specialist analyst assigned") &&
          !params.systemInstruction.includes("Round 1 reports")
        ) {
          delegatedPrompts.push(params.systemInstruction);
          const text = `Specialist brief for ${params.systemInstruction.slice(0, 40)}`;
          onDelta(text.slice(0, 28));
          onDelta(text.slice(28));
          return {
            text,
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        onDelta("Synthesized ");
        onDelta("consensus answer.");
        return {
          text: "Synthesized consensus answer.",
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
          finishReason: "STOP",
        };
      },
    },
  });

  // 1 planner + 2 peer reviews + 2 handoff replies. Both specialists finish
  // before a live release check is needed in this parallel run.
  assert.equal(callCount, 5);
  assert.equal(streamCallCount, 3);
  assert.equal(result.text, "Synthesized consensus answer.");
  assert.equal(deltas.join(""), "Synthesized consensus answer.");
  assert.equal(result.swarmState.phase, "completed");
  assert.equal(result.swarmState.agents.length, 2);
  assert.ok(result.swarmState.agents.every((a) => a.status === "completed"));
  assert.ok(
    result.swarmState.agents.every((a) => a.specialistResult?.parseStatus === "prose_fallback")
  );
  assert.ok(result.swarmState.agents.every((a) => a.specialistResult?.confidence === "low"));
  assert.ok(
    !events.some(
      (event) =>
        event.type === "swarm_agent_update" &&
        event.agent.status === "running" &&
        event.agent.summary?.includes("Specialist brief")
    ),
    "raw specialist token streams do not reach coordination cards"
  );
  assert.equal(result.swarmState.toolsAvailable, false);
  assert.deepEqual(result.swarmState.delegatedContext, [
    { role: "user", content: "Release a swarm of specialists to explain Distributed Consensus." },
  ]);
  assert.equal(delegatedPrompts.length, 2);
  assert.ok(
    delegatedPrompts.every((prompt) => prompt.includes("Your sole responsibility:")),
    "each specialist model call receives its recorded assignment instruction"
  );
  assert.deepEqual(
    new Set(result.swarmState.agents.map((agent) => agent.delegatedInstruction)),
    new Set(delegatedPrompts)
  );
  assert.ok(result.swarmState.agents.every((a) => a.reviewStatus === "completed"));
  assert.ok(result.swarmState.agents.every((a) => a.summary?.startsWith("Specialist brief for")));
  // 2 reports + 2 peer reviews + 2 explicit handoff responses.
  assert.equal(result.swarmState.messages.length, 6);
  assert.equal(result.swarmState.messages.filter((m) => m.round === 2).length, 2);
  assert.equal(result.swarmState.messages.filter((m) => m.round === 3).length, 2);
  assert.ok(
    result.swarmState.messages.filter((m) => m.round === 2).every((m) => m.status === "completed")
  );
  const swarmStartedEvents = events.filter((e) => e.type === "swarm_started");
  assert.equal(swarmStartedEvents.length, 1);
  assert.equal(
    swarmStartedEvents[0]?.type === "swarm_started" ? swarmStartedEvents[0].agents.length : -1,
    2
  );
  assert.ok(events.some((e) => e.type === "swarm_phase" && e.phase === "deliberating"));
  assert.ok(events.some((e) => e.type === "swarm_phase" && e.phase === "handoffs"));
  assert.ok(events.some((e) => e.type === "swarm_phase" && e.phase === "completed"));
  assert.ok(
    !events.some(
      (event) =>
        event.type === "swarm_agent_update" &&
        event.agent.status === "running" &&
        Boolean(event.agent.summary)
    ),
    "specialist cards wait for a complete parsed result instead of showing raw tokens"
  );
});

test("specialist executions overlap instead of running as sequential role prompts", async () => {
  let specialistStarts = 0;
  let releaseWorkers: (() => void) | undefined;
  const workerBarrier = new Promise<void>((resolve) => {
    releaseWorkers = resolve;
  });
  const resultPromise = runAgentSwarmOrchestration({
    payload: makeRequest({ swarmMode: "swarm" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "You are Sara.",
    deps: {
      generateChat: async (params) => {
        if (params.systemInstruction.includes("request coordinator")) {
          return {
            text: JSON.stringify({
              mode: "swarm",
              goal: "Explain consensus",
              specialists: [
                { id: "a", name: "Architect", role: "Protocols", objective: "Explain Raft." },
                { id: "b", name: "Auditor", role: "Risks", objective: "Audit Raft." },
              ],
            }),
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        if (
          params.systemInstruction.includes("specialist analyst assigned") &&
          !params.systemInstruction.includes("Round 1 reports")
        ) {
          specialistStarts += 1;
          if (specialistStarts === 2) releaseWorkers?.();
          await workerBarrier;
          return {
            text: `Report from worker ${specialistStarts}`,
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        if (params.systemInstruction.includes("Round 1 reports")) {
          return {
            text: JSON.stringify({ targetAgentId: "coordinator", message: "Review checked." }),
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        return {
          text: "Coordinator synthesis.",
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
        };
      },
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
    },
  });

  const result = await resultPromise;
  assert.equal(specialistStarts, 2);
  assert.equal(result.swarmState.agents.filter((agent) => agent.status === "completed").length, 2);
});

test("Sara shares a live coordinator update and releases a now-redundant specialist", async () => {
  const events: ChatProgressEvent[] = [];
  let releasedSignal: AbortSignal | undefined;
  let telemetry: unknown;
  const result = await runAgentSwarmOrchestration({
    payload: makeRequest({ swarmMode: "swarm" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "You are Sara.",
    plan: {
      mode: "swarm",
      goal: "Compare launch costs",
      planningFallback: false,
      specialists: [
        {
          id: "pricing",
          name: "Pricing specialist",
          role: "Pricing",
          objective: "Compare the launch costs.",
        },
        {
          id: "budget",
          name: "Budget specialist",
          role: "Budget",
          objective: "Assess whether launch costs fit the stated budget.",
        },
      ],
    },
    onProgress: (event) => events.push(event),
    resolveSupervisionMode: () => "active",
    telemetrySink: {
      record: (record) => {
        telemetry = record;
      },
    },
    deps: {
      generateChat: async (params) => {
        if (params.systemInstruction.includes("live swarm supervisor")) {
          return {
            text: JSON.stringify({
              update: "The pricing review covers both options and fits the stated budget.",
              releaseAgentId: "budget",
              reason: "The completed pricing review already evaluates the same budget constraint.",
            }),
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        return {
          text: "Final answer using the completed pricing review.",
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
        };
      },
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
      runAgentSession: async ({ agentId, signal }) => {
        if (agentId === "pricing") {
          return {
            text: "Option A costs $40; option B costs $35 and both fit the $50 budget.",
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        releasedSignal = signal;
        return new Promise((_resolve, reject) => {
          signal?.addEventListener("abort", () => reject(signal.reason ?? new Error("Released")), {
            once: true,
          });
        });
      },
    },
  });

  const releasedAgent = result.swarmState.agents.find((agent) => agent.id === "budget");
  assert.equal(releasedAgent?.status, "released");
  assert.equal(
    releasedAgent?.releaseReason,
    "The completed pricing review already evaluates the same budget constraint."
  );
  assert.equal(releasedSignal?.aborted, true);
  assert.equal(
    result.swarmState.agents.find((agent) => agent.id === "pricing")?.status,
    "completed"
  );
  assert.equal(
    result.swarmState.messages.find((message) => message.kind === "update")?.content,
    "The pricing review covers both options and fits the stated budget."
  );
  assert.ok(
    events.some(
      (event) =>
        event.type === "swarm_agent_update" &&
        event.agent.id === "budget" &&
        event.agent.status === "released"
    )
  );
  assert.equal(result.text, "Final answer using the completed pricing review.");
  const recorded = telemetry as {
    specialists: Array<{ outcome: string }>;
    usage: { callsMissingUsage: number };
    supervision: { releasesEffective: number; activeSavedCriticalPath: boolean | null };
  };
  assert.equal(recorded.specialists[1]?.outcome, "released_aborted");
  assert.ok(recorded.usage.callsMissingUsage >= 1);
  assert.equal(recorded.supervision.releasesEffective, 1);
  assert.equal(recorded.supervision.activeSavedCriticalPath, true);
});

test("a settled specialist phase starts synthesis without waiting for supervision", async () => {
  let resolveFirst!: (value: { text: string; modelUsed: string; providerUsed: "google" }) => void;
  let resolveSecond!: (value: { text: string; modelUsed: string; providerUsed: "google" }) => void;
  let resolveSynthesis!: (value: {
    text: string;
    modelUsed: string;
    providerUsed: "google";
  }) => void;
  let supervisorStarted!: () => void;
  let synthesisStarted!: () => void;
  const firstReport = new Promise<{
    text: string;
    modelUsed: string;
    providerUsed: "google";
  }>((resolve) => (resolveFirst = resolve));
  const secondReport = new Promise<{
    text: string;
    modelUsed: string;
    providerUsed: "google";
  }>((resolve) => (resolveSecond = resolve));
  const synthesis = new Promise<{
    text: string;
    modelUsed: string;
    providerUsed: "google";
  }>((resolve) => (resolveSynthesis = resolve));
  const supervisorCallStarted = new Promise<void>((resolve) => (supervisorStarted = resolve));
  const synthesisCallStarted = new Promise<void>((resolve) => (synthesisStarted = resolve));
  let supervisionSignal: AbortSignal | undefined;
  let telemetry: unknown;

  const run = runAgentSwarmOrchestration({
    payload: makeRequest({ swarmMode: "swarm" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "You are Sara.",
    plan: {
      mode: "swarm",
      goal: "Explain two perspectives",
      planningFallback: false,
      specialists: [
        { id: "first", name: "First", role: "Research", objective: "Explain the first view." },
        {
          id: "second",
          name: "Second",
          role: "Analysis",
          objective: "Explain the second view.",
        },
      ],
    },
    resolveSupervisionMode: () => "active",
    telemetrySink: {
      record: (record) => {
        telemetry = record;
      },
    },
    deps: {
      generateChat: async (params) => {
        if (params.systemInstruction.includes("live swarm supervisor")) {
          supervisionSignal = params.signal;
          supervisorStarted();
          return new Promise((_resolve, reject) => {
            params.signal?.addEventListener(
              "abort",
              () => reject(params.signal?.reason ?? new Error("Supervisor aborted")),
              { once: true }
            );
          });
        }
        if (params.systemInstruction.includes("Review your peer specialists")) {
          return {
            text: '{"targetAgentId":"coordinator","message":"No handoff needed."}',
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        synthesisStarted();
        return synthesis;
      },
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
      runAgentSession: async ({ agentId }) => (agentId === "first" ? firstReport : secondReport),
    },
  });

  const providerResult = {
    modelUsed: "gemini-3.8-flash",
    providerUsed: "google" as const,
  };
  resolveFirst({ ...providerResult, text: "First specialist report." });
  await supervisorCallStarted;
  resolveSecond({ ...providerResult, text: "Second specialist report." });
  const synthesisStartedBeforeTimeout = await Promise.race([
    synthesisCallStarted.then(() => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 100)),
  ]);

  assert.equal(synthesisStartedBeforeTimeout, true);
  assert.equal(supervisionSignal?.aborted, true);
  resolveSynthesis({ ...providerResult, text: "Sara's final answer." });
  const result = await run;
  assert.equal(result.text, "Sara's final answer.");
  assert.ok(result.swarmState.agents.every((agent) => agent.status === "completed"));
  const recorded = telemetry as {
    supervision: { checksAbortedOnPhaseClose: number };
    phases: { supervisionBlockingTailMs: number };
  };
  assert.equal(recorded.supervision.checksAbortedOnPhaseClose, 1);
  assert.equal(recorded.phases.supervisionBlockingTailMs, 0);
});

test("a late supervisor decision cannot release a completed specialist or run stale checks", async () => {
  let resolveFirst!: (value: { text: string; modelUsed: string; providerUsed: "google" }) => void;
  let resolveSecond!: (value: { text: string; modelUsed: string; providerUsed: "google" }) => void;
  let resolveSupervisor!: (value: {
    text: string;
    modelUsed: string;
    providerUsed: "google";
  }) => void;
  let supervisorStarted!: () => void;
  const firstReport = new Promise<{
    text: string;
    modelUsed: string;
    providerUsed: "google";
  }>((resolve) => (resolveFirst = resolve));
  const secondReport = new Promise<{
    text: string;
    modelUsed: string;
    providerUsed: "google";
  }>((resolve) => (resolveSecond = resolve));
  const supervisorCallStarted = new Promise<void>((resolve) => (supervisorStarted = resolve));
  let supervisorCalls = 0;

  const run = runAgentSwarmOrchestration({
    payload: makeRequest({ swarmMode: "swarm" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "You are Sara.",
    plan: {
      mode: "swarm",
      goal: "Explain two perspectives",
      planningFallback: false,
      specialists: [
        { id: "first", name: "First", role: "Research", objective: "Explain the first view." },
        {
          id: "second",
          name: "Second",
          role: "Analysis",
          objective: "Explain the second view.",
        },
      ],
    },
    deps: {
      generateChat: async (params) => {
        if (params.systemInstruction.includes("live swarm supervisor")) {
          supervisorCalls += 1;
          supervisorStarted();
          return new Promise((resolve) => (resolveSupervisor = resolve));
        }
        if (params.systemInstruction.includes("Review your peer specialists")) {
          return {
            text: '{"targetAgentId":"coordinator","message":"No handoff needed."}',
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        return {
          text: "Final answer using both completed reports.",
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
        };
      },
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
      runAgentSession: async ({ agentId }) => (agentId === "first" ? firstReport : secondReport),
    },
  });

  const providerResult = {
    modelUsed: "gemini-3.8-flash",
    providerUsed: "google" as const,
  };
  resolveFirst({ ...providerResult, text: "First specialist report." });
  await supervisorCallStarted;
  resolveSecond({ ...providerResult, text: "Second specialist report." });
  resolveSupervisor({
    ...providerResult,
    text: '{"update":"","releaseAgentId":"second","reason":"The first report covered it."}',
  });

  const result = await run;
  assert.equal(supervisorCalls, 1);
  assert.equal(
    result.swarmState.agents.find((agent) => agent.id === "second")?.status,
    "completed"
  );
  assert.equal(
    result.swarmState.agents.find((agent) => agent.id === "second")?.summary,
    "Second specialist report."
  );
  assert.equal(
    result.swarmState.messages.some((message) => message.kind === "update"),
    false
  );
  assert.equal(result.text, "Final answer using both completed reports.");
});

test("an injected tool-capable session adapter publishes observed tool lifecycle events", async () => {
  const events: ChatProgressEvent[] = [];
  const sessionIds = new Set<string>();
  const result = await runAgentSwarmOrchestration({
    payload: makeRequest({ swarmMode: "swarm" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "You are Sara.",
    onProgress: (event) => events.push(event),
    deps: {
      toolsAvailable: true,
      generateChat: async (params) => {
        if (params.systemInstruction.includes("request coordinator")) {
          return {
            text: JSON.stringify({
              mode: "swarm",
              goal: "Assess a deployment",
              specialists: [
                { id: "security", name: "Security", role: "Security", objective: "Review risks." },
                {
                  id: "reliability",
                  name: "Reliability",
                  role: "SRE",
                  objective: "Review reliability.",
                },
              ],
            }),
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        if (params.systemInstruction.includes("Round 1 reports")) {
          return {
            text: JSON.stringify({ targetAgentId: "coordinator", message: "Review complete." }),
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        return {
          text: "Synthesized answer.",
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
        };
      },
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
      runAgentSession: async ({ agentId, sessionId, onToolEvent }) => {
        sessionIds.add(sessionId);
        onToolEvent?.({
          toolCallId: "call-1",
          toolName: "Search",
          status: "running",
          summary: "Searching.",
        });
        onToolEvent?.({
          toolCallId: "call-1",
          toolName: "Search",
          status: "completed",
          summary: "Search completed.",
          durationMs: 25,
        });
        return {
          text: `Verified findings for ${agentId}.`,
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
        };
      },
    },
  });

  assert.equal(sessionIds.size, 2);
  assert.equal(result.swarmState.toolsAvailable, true);
  assert.equal(result.swarmState.toolEvents.length, 2);
  assert.ok(result.swarmState.toolEvents.every((event) => event.status === "completed"));
  assert.notEqual(result.swarmState.toolEvents[0]?.id, result.swarmState.toolEvents[1]?.id);
  assert.equal(events.filter((event) => event.type === "swarm_tool_update").length, 4);
});

test("runAgentSwarmOrchestration reports failed peer reviews instead of presenting them as completed", async () => {
  const result = await runAgentSwarmOrchestration({
    payload: makeRequest({ swarmMode: "swarm" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "You are Sara.",
    deps: {
      generateChat: async (params) => {
        if (params.systemInstruction.includes("request coordinator")) {
          return {
            text: JSON.stringify({
              goal: "Explain consensus",
              specialists: [
                { id: "a", name: "Architect", role: "Protocols", objective: "Explain Raft." },
                { id: "b", name: "Auditor", role: "Risks", objective: "Audit Raft." },
              ],
            }),
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        if (params.systemInstruction.includes("Round 1 reports")) {
          if (params.systemInstruction.includes("Architect")) throw new Error("Provider timeout");
          return {
            text: JSON.stringify({ targetAgentId: "a", message: "The report is consistent." }),
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        return {
          text: "Specialist findings.",
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
        };
      },
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
    },
  });

  assert.equal(result.swarmState.messages.filter((message) => message.round === 2).length, 1);
  assert.equal(result.swarmState.agents.find((agent) => agent.id === "a")?.reviewStatus, "failed");
  assert.equal(
    result.swarmState.agents.find((agent) => agent.id === "b")?.reviewStatus,
    "completed"
  );
  assert.ok(result.thoughtDetails.some((detail) => detail.includes("1 peer review failed")));
});

test("runAgentSwarmOrchestration does not count an empty peer critique as a completed review", async () => {
  const result = await runAgentSwarmOrchestration({
    payload: makeRequest({ swarmMode: "swarm" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "You are Sara.",
    deps: {
      generateChat: async (params) => {
        if (params.systemInstruction.includes("request coordinator")) {
          return {
            text: JSON.stringify({
              goal: "Explain consensus",
              specialists: [
                { id: "a", name: "Architect", role: "Protocols", objective: "Explain Raft." },
                { id: "b", name: "Auditor", role: "Risks", objective: "Audit Raft." },
              ],
            }),
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        if (params.systemInstruction.includes("Round 1 reports")) {
          if (params.systemInstruction.includes("Architect"))
            return { text: "  ", modelUsed: "gemini-3.8-flash", providerUsed: "google" };
          return {
            text: JSON.stringify({ targetAgentId: "a", message: "The report is consistent." }),
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        return {
          text: `Specialist findings for ${params.messages[0]?.content}`,
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
        };
      },
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
    },
  });

  assert.equal(result.swarmState.messages.filter((message) => message.round === 2).length, 1);
  assert.equal(result.swarmState.agents.find((agent) => agent.id === "a")?.reviewStatus, "failed");
  assert.equal(
    result.swarmState.agents.find((agent) => agent.id === "b")?.reviewStatus,
    "completed"
  );
});

test("runAgentSwarmOrchestration marks a specialist with an empty report as failed", async () => {
  const result = await runAgentSwarmOrchestration({
    payload: makeRequest({ swarmMode: "swarm" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "You are Sara.",
    deps: {
      generateChat: async (params) => {
        if (params.systemInstruction.includes("request coordinator")) {
          return {
            text: JSON.stringify({
              goal: "Explain consensus",
              specialists: [
                { id: "a", name: "Architect", role: "Protocols", objective: "Explain Raft." },
                { id: "b", name: "Auditor", role: "Risks", objective: "Audit Raft." },
              ],
            }),
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        if (params.systemInstruction.includes("Your sole responsibility: Explain Raft.")) {
          return { text: "  \n", modelUsed: "gemini-3.8-flash", providerUsed: "google" };
        }
        return {
          text: "Specialist findings.",
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
        };
      },
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
    },
  });

  assert.equal(result.swarmState.agents.find((agent) => agent.id === "a")?.status, "failed");
  assert.equal(
    result.swarmState.agents.find((agent) => agent.id === "a")?.summary,
    "Specialist returned an empty report."
  );
  assert.equal(result.swarmState.agents.find((agent) => agent.id === "b")?.status, "completed");
  assert.equal(result.swarmState.messages.filter((message) => message.round === 1).length, 1);
  assert.match(
    result.swarmState.messages[0]?.content ?? "",
    /### Headline\s+Specialist findings\./
  );
});

test("runAgentSwarmOrchestration identifies when coordinator planning falls back to default specialists", async () => {
  const events: ChatProgressEvent[] = [];
  const result = await runAgentSwarmOrchestration({
    payload: makeRequest({ swarmMode: "swarm" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "You are Sara.",
    onProgress: (event) => events.push(event),
    deps: {
      generateChat: async (params) => {
        if (params.systemInstruction.includes("request coordinator")) {
          throw new Error("Coordinator unavailable");
        }
        if (params.systemInstruction.includes("Round 1 reports")) {
          return {
            text: JSON.stringify({
              targetAgentId: "domain-architect",
              message: "Review completed.",
            }),
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        return {
          text: "Specialist findings.",
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
        };
      },
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
    },
  });

  assert.equal(result.swarmState.planningFallback, true);
  assert.ok(
    result.thoughtDetails.includes(
      "Coordinator planning failed validation; used the built-in specialist plan."
    )
  );
  const plannedEvent = events.filter((event) => event.type === "swarm_started").pop();
  assert.equal(
    plannedEvent?.type === "swarm_started" ? plannedEvent.planningFallback : false,
    true
  );
});

test("runAgentSwarmOrchestration emits a terminal failed phase when all specialists fail", async () => {
  const events: ChatProgressEvent[] = [];
  await assert.rejects(
    runAgentSwarmOrchestration({
      payload: makeRequest({ swarmMode: "swarm" }),
      baseParams: { modelId: "gemini-3.8-flash" },
      systemInstruction: "You are Sara.",
      onProgress: (event) => events.push(event),
      deps: {
        generateChat: async (params) => {
          if (params.systemInstruction.includes("request coordinator")) {
            return {
              text: JSON.stringify({
                mode: "swarm",
                goal: "Explain consensus",
                specialists: [
                  { id: "a", name: "Architect", role: "Protocols", objective: "Explain Raft." },
                  { id: "b", name: "Auditor", role: "Risks", objective: "Audit Raft." },
                ],
              }),
              modelUsed: "gemini-3.8-flash",
              providerUsed: "google",
            };
          }
          throw new Error("Provider failed");
        },
        generateChatStream: async () => {
          throw new Error("Streaming is not expected in this test.");
        },
      },
    })
  );
  assert.ok(events.some((event) => event.type === "swarm_phase" && event.phase === "failed"));
});

test("cancelling an active specialist marks it cancelled and ends the swarm without synthesis", async () => {
  const controller = new AbortController();
  const events: ChatProgressEvent[] = [];
  await assert.rejects(
    runAgentSwarmOrchestration({
      payload: makeRequest({ swarmMode: "swarm" }),
      baseParams: { modelId: "gemini-3.8-flash", signal: controller.signal },
      systemInstruction: "You are Sara.",
      onProgress: (event) => events.push(event),
      deps: {
        generateChat: async (params) => {
          if (params.systemInstruction.includes("request coordinator")) {
            return {
              text: JSON.stringify({
                mode: "swarm",
                goal: "Review an incident",
                specialists: [
                  { id: "a", name: "Analyst A", role: "Analysis", objective: "Find causes." },
                  { id: "b", name: "Analyst B", role: "Analysis", objective: "Find impact." },
                ],
              }),
              modelUsed: "gemini-3.8-flash",
              providerUsed: "google",
            };
          }
          throw new Error("Synthesis must not run after cancellation.");
        },
        generateChatStream: async () => {
          throw new Error("Streaming is not expected in this test.");
        },
        runAgentSession: async () => {
          controller.abort();
          const error = new Error("cancelled");
          error.name = "AbortError";
          throw error;
        },
      },
    }),
    /cancelled/i
  );
  assert.ok(
    events.some(
      (event) => event.type === "swarm_agent_update" && event.agent.status === "cancelled"
    )
  );
  assert.ok(events.some((event) => event.type === "swarm_phase" && event.phase === "cancelled"));
  assert.ok(
    !events.some((event) => event.type === "swarm_phase" && event.phase === "synthesizing")
  );
});

test("shadow supervision is invisible and telemetry excludes user and model text", async () => {
  let resolveSecond!: (value: {
    text: string;
    modelUsed: string;
    providerUsed: "google";
    usage: { inputTokens: number; outputTokens: number; totalTokens: number };
  }) => void;
  const second = new Promise<{
    text: string;
    modelUsed: string;
    providerUsed: "google";
    usage: { inputTokens: number; outputTokens: number; totalTokens: number };
  }>((resolve) => (resolveSecond = resolve));
  const events: ChatProgressEvent[] = [];
  const sentinel = "PRIVATE-SWARM-SENTINEL";
  let record: unknown;
  const run = runAgentSwarmOrchestration({
    payload: makeRequest({ messages: [{ role: "user", content: `Question ${sentinel}` }] }),
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "Sara",
    plan: {
      mode: "swarm",
      goal: "Evaluate two bounded perspectives",
      planningFallback: false,
      specialists: [
        { id: "first", name: "First", role: "Research", objective: "First area." },
        { id: "second", name: "Second", role: "Analysis", objective: "Second area." },
      ],
    },
    resolveSupervisionMode: () => "shadow",
    telemetrySink: {
      record: (value) => {
        record = value;
      },
    },
    onProgress: (event) => events.push(event),
    deps: {
      generateChat: async (params) => {
        if (params.systemInstruction.includes("live swarm supervisor")) {
          return {
            text: JSON.stringify({
              update: `leak ${sentinel}`,
              releaseAgentId: "second",
              reason: `covered ${sentinel}`,
            }),
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
            usage: { inputTokens: 20, outputTokens: 10, totalTokens: 30 },
          };
        }
        if (params.systemInstruction.includes("Review your peer specialists")) {
          return {
            text: '{"targetAgentId":"coordinator","message":"Review complete."}',
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        return {
          text: `Final response ${sentinel}`,
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
        };
      },
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
      runAgentSession: async ({ agentId }) =>
        agentId === "first"
          ? {
              text: `First findings ${sentinel}`,
              modelUsed: "gemini-3.8-flash",
              providerUsed: "google",
              usage: { inputTokens: 15, outputTokens: 10, totalTokens: 25 },
            }
          : second,
    },
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  resolveSecond({
    text: `Second findings ${sentinel}`,
    modelUsed: "gemini-3.8-flash",
    providerUsed: "google",
    usage: { inputTokens: 15, outputTokens: 20, totalTokens: 35 },
  });
  const result = await run;
  const telemetryJson = JSON.stringify(record);
  assert.equal(
    result.swarmState.agents.every((agent) => agent.status === "completed"),
    true
  );
  assert.equal(
    events.some(
      (event) =>
        event.type === "swarm_message" &&
        event.message.from === "coordinator" &&
        event.message.kind === "update"
    ),
    false
  );
  assert.equal(telemetryJson.includes(sentinel), false);
  assert.equal(telemetryJson.includes("covered"), false);
  const value = record as {
    supervisionMode: string;
    supervision: { counterfactualCriticalPathSavedMs: number | null };
    specialists: Array<{
      shadowCounterfactual: {
        postDecisionElapsedMs: number;
        estimatedOutputTokensSaved: number | null;
        estimateBasis: string;
      } | null;
    }>;
  };
  assert.equal(value.supervisionMode, "shadow");
  assert.ok((value.specialists[1]?.shadowCounterfactual?.postDecisionElapsedMs ?? 0) > 0);
  assert.equal(
    value.specialists[1]?.shadowCounterfactual?.estimateBasis,
    "total_duration_fallback"
  );
  assert.ok((value.specialists[1]?.shadowCounterfactual?.estimatedOutputTokensSaved ?? 0) > 0);
  assert.equal(typeof value.supervision.counterfactualCriticalPathSavedMs, "number");
});

test("telemetry sink sync and async failures never fail the response", async () => {
  for (const telemetrySink of [
    {
      record: () => {
        throw new Error("sync sink failure");
      },
    },
    {
      record: async () => {
        throw new Error("async sink failure");
      },
    },
  ]) {
    const result = await runAgentSwarmOrchestration({
      payload: makeRequest({ swarmMode: "swarm" }),
      baseParams: { modelId: "gemini-3.8-flash" },
      systemInstruction: "Sara",
      plan: {
        mode: "swarm",
        goal: "Two lenses",
        planningFallback: false,
        specialists: [
          { id: "a", name: "A", role: "One", objective: "First." },
          { id: "b", name: "B", role: "Two", objective: "Second." },
        ],
      },
      resolveSupervisionMode: () => "disabled",
      telemetrySink,
      deps: {
        generateChat: async (params) => {
          if (params.systemInstruction.includes("live swarm supervisor"))
            throw new Error("Disabled supervision should not run.");
          if (params.systemInstruction.includes("Review your peer specialists"))
            return {
              text: '{"targetAgentId":"coordinator","message":"Reviewed."}',
              modelUsed: "gemini-3.8-flash",
              providerUsed: "google",
            };
          return { text: "Final answer.", modelUsed: "gemini-3.8-flash", providerUsed: "google" };
        },
        generateChatStream: async () => {
          throw new Error("Streaming is not expected in this test.");
        },
        runAgentSession: async ({ agentId }) => ({
          text: `Report ${agentId}`,
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
          usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
        }),
      },
    });
    assert.equal(result.text, "Final answer.");
  }
});

test("structured specialist results reach Sara as formatted findings and retain only parse enums in telemetry", async () => {
  let peerReviewInput = "";
  let synthesisInstruction = "";
  let telemetry: unknown;
  const result = await runAgentSwarmOrchestration({
    payload: makeRequest({ swarmMode: "swarm" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "Sara",
    plan: {
      mode: "swarm",
      goal: "Choose a migration approach",
      planningFallback: false,
      decisionAxis: {
        axisId: "migration_timing",
        question: "When should the migration happen?",
        allowedPositions: ["now", "staged", "defer"],
      },
      specialists: [
        {
          id: "reliability",
          name: "Reliability analyst",
          role: "Reliability",
          objective: "Assess rollout risk.",
          doNotCover: ["migration cost, owned by Cost analyst"],
          decisionAxis: {
            axisId: "migration_timing",
            question: "When should the migration happen?",
            allowedPositions: ["now", "staged", "defer"],
          },
        },
        {
          id: "cost",
          name: "Cost analyst",
          role: "Cost",
          objective: "Assess migration cost.",
          doNotCover: ["rollout risk, owned by Reliability analyst"],
          decisionAxis: {
            axisId: "migration_timing",
            question: "When should the migration happen?",
            allowedPositions: ["now", "staged", "defer"],
          },
        },
      ],
    },
    resolveSupervisionMode: () => "disabled",
    telemetrySink: {
      record: (record) => {
        telemetry = record;
      },
    },
    deps: {
      generateChat: async (params) => {
        if (params.systemInstruction.includes("Review your peer specialists")) {
          peerReviewInput += params.messages.map((message) => message.content).join("\n");
          return {
            text: '{"targetAgentId":"coordinator","message":"Review complete."}',
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        synthesisInstruction = params.systemInstruction;
        return {
          text: "Recommend a staged rollout.",
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
        };
      },
      generateChatStream: async () => {
        throw new Error("Streaming is not expected in this test.");
      },
      runAgentSession: async ({ agentId, params }) => {
        assert.ok(params.systemInstruction.includes("Do not cover these sibling assignments:"));
        assert.ok(params.systemInstruction.includes("Decision axis:"));
        return {
          text: JSON.stringify({
            confidence: "high",
            hasBlockingGap: false,
            axisPosition: {
              axisId: "migration_timing",
              position: agentId === "cost" ? "defer" : "staged",
            },
            headline: `${agentId} supports a staged rollout.`,
            conclusion: "A staged rollout limits operational risk.",
            keyPoints: [
              { claim: "The change can be rolled back.", basis: "reasoning", confidence: "high" },
            ],
            assumptions: ["Monitoring is available."],
            gaps: [],
          }),
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
          usage: { inputTokens: 5, outputTokens: 12, totalTokens: 17 },
        };
      },
    },
  });

  assert.ok(
    result.swarmState.agents.every((agent) => agent.specialistResult?.parseStatus === "strict_json")
  );
  assert.deepEqual(
    result.swarmState.agents.map((agent) => agent.specialistResult?.axisPosition?.position),
    ["staged", "defer"]
  );
  assert.match(peerReviewInput, /### Headline/);
  assert.match(synthesisInstruction, /### Claims/);
  assert.match(synthesisInstruction, /reasoning \| high/);
  assert.doesNotMatch(synthesisInstruction, /"confidence"\s*:/);
  const record = telemetry as { specialists: Array<{ parseStatus: string | null }> };
  assert.deepEqual(
    record.specialists.map((specialist) => specialist.parseStatus),
    ["strict_json", "strict_json"]
  );
});
