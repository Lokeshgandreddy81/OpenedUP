import test from "node:test";
import assert from "node:assert/strict";
import {
  CHAT_AGENT_ARCHETYPES,
  type ChatProgressEvent,
  type ChatRequest,
  type ChatSwarmDigest,
} from "@charan-interiors/contracts";
import { EvidenceLedger } from "./evidenceLedger.js";
import { SwarmBudgetClock } from "./swarmBudgetClock.js";
import {
  buildConvergenceBrief,
  runDynamicLeadOrchestrator,
  shouldBypassDynamicLead,
  type DynamicLeadTelemetry,
} from "./dynamicLeadOrchestrator.js";
import type {
  SwarmToolTurnAdapter,
  SwarmToolTurnDefinition,
  SwarmToolTurnResult,
} from "./swarmToolTurnAdapter.js";
import { SwarmToolCoalescer, type SwarmToolDefinition } from "./swarmWorkspaceTools.js";
import { cancelActiveSwarmAgent } from "./activeSwarmRegistry.js";
import { createGeminiSwarmToolTurnAdapter } from "../providers/geminiSwarmToolAdapter.js";
import { createOpenAiCompatibleSwarmToolTurnAdapter } from "../providers/openAiCompatibleSwarmToolAdapter.js";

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

function priorToolResults(messages: unknown): Array<Record<string, unknown>> {
  const rows = JSON.parse(JSON.stringify(messages)) as Array<{
    content?: Array<{ type: string; content?: string }>;
  }>;
  return rows
    .flatMap((message) => message.content ?? [])
    .filter((block) => block.type === "tool_result")
    .map((block) => JSON.parse(block.content ?? "{}") as Record<string, unknown>);
}

function setup(options: {
  adapter: SwarmToolTurnAdapter;
  events?: ChatProgressEvent[];
  budgetClock?: SwarmBudgetClock;
  workspaceTools?: SwarmToolDefinition[];
  workspaceToolsEnabled?: boolean;
  runAgentSession?: Parameters<typeof runDynamicLeadOrchestrator>[0]["runAgentSession"];
  telemetry?: DynamicLeadTelemetry;
  priorDigest?: ChatSwarmDigest;
  signal?: AbortSignal;
  userId?: string;
  generateChat?: Parameters<typeof runDynamicLeadOrchestrator>[0]["generateChat"];
  generateChatStream?: Parameters<typeof runDynamicLeadOrchestrator>[0]["generateChatStream"];
}) {
  const defaultWorkspaceTool: SwarmToolDefinition = {
    name: "read_file",
    capabilityId: "workspace_files",
    readOnly: true,
    description: "Read a file",
    inputSchema: { type: "object" },
    execute: async () => ({
      status: "ok",
      sourceLabel: "fixture.md",
      excerpt: "Fixture evidence.",
    }),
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
    ...(options.priorDigest ? { priorDigest: options.priorDigest } : {}),
    swarmId: "swarm-test",
    ...(options.userId ? { userId: options.userId } : {}),
    signal: options.signal ?? new AbortController().signal,
    budgetClock: options.budgetClock ?? new SwarmBudgetClock(),
    workspaceTools:
      options.workspaceTools ?? (options.runAgentSession ? [defaultWorkspaceTool] : []),
    workspaceToolsEnabled: options.workspaceToolsEnabled ?? Boolean(options.runAgentSession),
    coalescer: new SwarmToolCoalescer(),
    generateChat:
      options.generateChat ??
      (async () => ({
        text: "{}",
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      })),
    generateChatStream:
      options.generateChatStream ??
      (async (_params, onDelta) => {
        onDelta("Final answer.");
        return { text: "Final answer.", modelUsed: "gemini-3.8-flash", providerUsed: "google" };
      }),
    ...(options.runAgentSession ? { runAgentSession: options.runAgentSession } : {}),
    ...(options.events ? { onProgress: (event) => options.events!.push(event) } : {}),
    telemetry: options.telemetry ?? telemetry(),
  });
}

test("smart direct bypass is conservative around orchestration and continuity signals", () => {
  const bypass = (
    userMessage: string,
    extra: Partial<Parameters<typeof shouldBypassDynamicLead>[0]> = {}
  ) => shouldBypassDynamicLead({ userMessage, workspaceToolsEnabled: false, ...extra });
  assert.equal(bypass("What is a haiku?"), true);
  assert.equal(bypass("Convert 12 cm to inches"), true);
  assert.equal(bypass("Compare leasing versus buying for my business."), false);
  assert.equal(bypass("1. Audit the data\n2. Recommend a migration plan"), false);
  assert.equal(
    bypass("What did the agents decide?", {
      priorDigest: { agreedDecisions: [], agentTakeaways: [], unresolvedCaveats: [] },
    }),
    false
  );
  assert.equal(
    bypass("Hi", { workspaceToolsEnabled: true, workspaceManifest: `file\t120\tREADME.md` }),
    false
  );
  assert.equal(bypass("Hi", { swarmMode: "swarm" }), false);
});

test("single-agent cancellation leaves siblings running and cleans the active registry", async () => {
  let leadTurn = 0;
  let specialistCall = 0;
  const events: ChatProgressEvent[] = [];
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn() {
      leadTurn += 1;
      if (leadTurn === 1)
        return turn({
          toolCalls: [
            {
              id: "spawn-a",
              name: "spawn_agent",
              input: { title: "Cancelled specialist", objective: "Check a bounded concern." },
            },
            {
              id: "spawn-b",
              name: "spawn_agent",
              input: { title: "Sibling specialist", objective: "Check another concern." },
            },
          ],
        });
      if (leadTurn === 2) {
        assert.equal(
          cancelActiveSwarmAgent("owner-a", "swarm-test", "swarm-test-dynamic-1"),
          "cancelled"
        );
        return turn({ toolCalls: [{ id: "wait", name: "wait_agent", input: { mode: "all" } }] });
      }
      return turn({ text: "Synthesized from the remaining specialist.", stopReason: "end_turn" });
    },
  };
  const result = await setup({
    adapter,
    events,
    userId: "owner-a",
    generateChat: async (params) => {
      specialistCall += 1;
      if (specialistCall === 1) {
        return new Promise((_resolve, reject) => {
          const signal = params.signal!;
          if (signal.aborted) reject(new Error("aborted"));
          else signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        });
      }
      return {
        text: '{"confidence":"high","hasBlockingGap":false,"headline":"Sibling completed","conclusion":"Sibling result remains available.","keyPoints":[],"assumptions":[],"gaps":[]}',
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      };
    },
  });

  assert.equal(
    result.swarmState.agents.find((agent) => agent.id.endsWith("-1"))?.status,
    "cancelled"
  );
  assert.equal(result.swarmState.agents.find((agent) => agent.id.endsWith("-2"))?.status, "idle");
  assert.ok(
    result.swarmState.agents.every(
      (agent) => typeof agent.startedAt === "number" && Number.isFinite(agent.startedAt)
    )
  );
  assert.ok(
    events.some(
      (event) => event.type === "swarm_agent_update" && event.agent.status === "cancelled"
    )
  );
  assert.equal(cancelActiveSwarmAgent("owner-a", "swarm-test", "swarm-test-dynamic-2"), null);
});

test("fast-tier prose fallback retries once on the selected model and marks recovery", async () => {
  const previousTiering = process.env["SWARM_MODEL_TIERING_ENABLED"];
  const previousFastModel = process.env["SWARM_FAST_MODEL_GEMINI"];
  process.env["SWARM_MODEL_TIERING_ENABLED"] = "true";
  process.env["SWARM_FAST_MODEL_GEMINI"] = "gemini-3.5-flash-lite";
  const modelCalls: string[] = [];
  const runTelemetry = telemetry();
  let leadTurn = 0;
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn() {
      leadTurn += 1;
      if (leadTurn === 1)
        return turn({
          toolCalls: [
            {
              id: "spawn",
              name: "spawn_agent",
              input: {
                title: "Quick analyst",
                archetype: "explorer",
                objective: "Check this bounded point.",
              },
            },
          ],
        });
      if (leadTurn === 2)
        return turn({ toolCalls: [{ id: "wait", name: "wait_agent", input: { mode: "all" } }] });
      return turn({ text: "The selected model completed the review.", stopReason: "end_turn" });
    },
  };
  try {
    const result = await setup({
      adapter,
      telemetry: runTelemetry,
      generateChat: async (params) => {
        modelCalls.push(params.modelId);
        return {
          text:
            params.modelId === "gemini-3.5-flash-lite"
              ? "Unstructured answer."
              : '{"confidence":"high","hasBlockingGap":false,"headline":"Recovered","conclusion":"The selected model completed the review.","keyPoints":[],"assumptions":[],"gaps":[]}',
          modelUsed: params.modelId,
          providerUsed: "google",
        };
      },
    });
    assert.deepEqual(modelCalls, ["gemini-3.5-flash-lite", "gemini-3.8-flash"]);
    assert.equal(runTelemetry.subagentRetries, 1);
    assert.equal(runTelemetry.tierFallbacks, 1);
    assert.equal(result.swarmState.agents[0]?.recoveryStatus, "primary_model");
  } finally {
    if (previousTiering === undefined) delete process.env["SWARM_MODEL_TIERING_ENABLED"];
    else process.env["SWARM_MODEL_TIERING_ENABLED"] = previousTiering;
    if (previousFastModel === undefined) delete process.env["SWARM_FAST_MODEL_GEMINI"];
    else process.env["SWARM_FAST_MODEL_GEMINI"] = previousFastModel;
  }
});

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
              input: {
                title: "Risk review",
                objective: "Assess launch risks.",
                useWorkspaceTools: true,
              },
            },
            {
              id: "spawn-b",
              name: "spawn_agent",
              input: {
                title: "Rollout review",
                objective: "Assess rollout steps.",
                useWorkspaceTools: true,
              },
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

test("all five dynamic coordination schemas map through Gemini and OpenAI-compatible adapters", async (context) => {
  let dynamicTools: SwarmToolTurnDefinition[] = [];
  await setup({
    adapter: {
      providerId: "google",
      modelUsed: "gemini-3.8-flash",
      async runToolTurn({ tools }) {
        dynamicTools = tools;
        return turn({ text: "No coordination needed.", stopReason: "end_turn" });
      },
    },
  });
  const expectedNames = ["spawn_agent", "send_input", "wait_agent", "close_agent", "share_note"];
  assert.deepEqual(
    dynamicTools.map((tool) => tool.name),
    expectedNames
  );

  const requests: Record<string, unknown>[] = [];
  context.mock.method(
    globalThis,
    "fetch",
    async (_input: RequestInfo | URL, init?: RequestInit) => {
      requests.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      const url = String(_input);
      const body = url.includes("generateContent")
        ? { candidates: [{ content: { parts: [{ text: "Done" }] } }] }
        : { choices: [{ message: { content: "Done" }, finish_reason: "stop" }] };
      return new Response(JSON.stringify(body), {
        headers: { "Content-Type": "application/json" },
      });
    }
  );
  const signal = new AbortController().signal;
  const gemini = createGeminiSwarmToolTurnAdapter({
    modelId: "gemini-3.8-flash",
    injectedApiKey: "fixture-google-key",
    injectedBaseUrl: "https://1.1.1.1/v1beta",
  });
  const openai = createOpenAiCompatibleSwarmToolTurnAdapter({
    modelId: "gpt-6-luna",
    injectedApiKey: "fixture-openai-key",
    injectedBaseUrl: "https://1.1.1.1/v1",
  });
  assert.ok(gemini);
  assert.ok(openai);
  for (const adapter of [gemini, openai])
    await adapter.runToolTurn({
      messages: [{ role: "user", content: "Coordinate the review." }],
      systemPrompt: "Use coordination tools when useful.",
      tools: dynamicTools,
      signal,
    });

  const geminiDeclarations =
    (
      requests[0]?.tools as Array<{
        functionDeclarations: Array<{ name: string; parameters: Record<string, unknown> }>;
      }>
    )[0]?.functionDeclarations ?? [];
  assert.deepEqual(
    geminiDeclarations.map((tool) => tool.name),
    expectedNames
  );
  for (const tool of geminiDeclarations) {
    assert.equal(tool.parameters.type, "object");
    assert.ok(!JSON.stringify(tool.parameters).includes("additionalProperties"));
    assert.ok(!JSON.stringify(tool.parameters).includes("$schema"));
  }
  const openAiTools = requests[1]?.tools as Array<{
    type: string;
    function: { name: string; parameters: Record<string, unknown> };
  }>;
  assert.deepEqual(
    openAiTools.map((tool) => tool.function.name),
    expectedNames
  );
  assert.ok(openAiTools.every((tool) => tool.type === "function"));
  assert.deepEqual(
    openAiTools.map((tool) => tool.function.parameters),
    dynamicTools.map((tool) => tool.inputSchema)
  );
});

test("dynamic spawn assigns bounded archetype disciplines and defaults to analyst", async () => {
  let leadTurn = 0;
  const prompts: Array<{ systemInstruction: string; maxOutputTokens?: number }> = [];
  let schemaEnum: unknown;
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ tools }) {
      leadTurn += 1;
      if (leadTurn === 1) {
        const spawn = tools.find((tool) => tool.name === "spawn_agent");
        const schema = spawn?.inputSchema as { properties?: Record<string, unknown> } | undefined;
        schemaEnum = schema?.properties?.archetype;
        return turn({
          toolCalls: ["explorer", "analyst", "critic"].map((archetype) => ({
            id: `spawn-${archetype}`,
            name: "spawn_agent",
            input: { title: `${archetype} pass`, objective: "Review the launch plan.", archetype },
          })),
        });
      }
      if (leadTurn === 2)
        return turn({
          toolCalls: [{ id: "wait-first", name: "wait_agent", input: { mode: "all" } }],
        });
      if (leadTurn === 3)
        return turn({
          toolCalls: [1, 2, 3].map((index) => ({
            id: `close-${index}`,
            name: "close_agent",
            input: { agentId: `swarm-test-dynamic-${index}` },
          })),
        });
      if (leadTurn === 4)
        return turn({
          toolCalls: [
            {
              id: "spawn-planner",
              name: "spawn_agent",
              input: {
                title: "Planner pass",
                objective: "Sequence the rollout.",
                archetype: "planner",
              },
            },
          ],
        });
      if (leadTurn === 5)
        return turn({
          toolCalls: [{ id: "wait-planner", name: "wait_agent", input: { mode: "all" } }],
        });
      return turn({ text: "Review complete.", stopReason: "end_turn" });
    },
  };
  const result = await setup({
    adapter,
    generateChat: async (params) => {
      prompts.push({
        systemInstruction: params.systemInstruction,
        ...(params.maxOutputTokens !== undefined
          ? { maxOutputTokens: params.maxOutputTokens }
          : {}),
      });
      return {
        text: JSON.stringify({
          confidence: "high",
          hasBlockingGap: false,
          headline: "Review complete.",
          conclusion: "No blocking issue.",
          keyPoints: [],
          assumptions: [],
          gaps: [],
        }),
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      };
    },
  });

  assert.deepEqual(schemaEnum, { type: "string", enum: [...CHAT_AGENT_ARCHETYPES] });
  assert.deepEqual(
    prompts.map(({ maxOutputTokens }) => maxOutputTokens),
    [900, 1_600, 1_200, 1_200]
  );
  for (const label of [
    "Scan broadly and quickly",
    "Weigh trade-offs",
    "Stress-test the supplied findings adversarially",
    "sequenced, concrete phases",
  ])
    assert.ok(
      prompts.some(({ systemInstruction }) => systemInstruction.includes(label)),
      label
    );
  assert.deepEqual(
    result.swarmState.agents.map((agent) => agent.archetype),
    ["explorer", "analyst", "critic", "planner"]
  );
});

test("wait_agent surfaces deterministic axis conflicts and marks Sara reconciliation", async () => {
  let leadTurn = 0;
  let conflictWasSurfaced = false;
  const specialistInstructions: string[] = [];
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      leadTurn += 1;
      if (leadTurn === 1)
        return turn({
          toolCalls: [1, 2].map((index) => ({
            id: `spawn-${index}`,
            name: "spawn_agent",
            input: {
              title: `Option ${index}`,
              objective: "Compare build and buy.",
              archetype: index === 1 ? "analyst" : "critic",
              decisionAxis: {
                axisId: "delivery_model",
                question: "How should it be delivered?",
                allowedPositions: ["in_house", "vendor"],
              },
            },
          })),
        });
      if (leadTurn === 2)
        return turn({
          toolCalls: [{ id: "wait-all", name: "wait_agent", input: { mode: "all" } }],
        });
      if (leadTurn === 3) {
        const transcript = JSON.stringify(messages);
        conflictWasSurfaced =
          transcript.includes("axis_divergence") &&
          transcript.includes("swarm-test-dynamic-1") &&
          transcript.includes("swarm-test-dynamic-2") &&
          transcript.includes("in_house") &&
          transcript.includes("vendor") &&
          transcript.includes("blocking_gap") &&
          transcript.includes("assumption_heavy");
        return turn({
          toolCalls: [
            {
              id: "reconcile",
              name: "send_input",
              input: {
                agentId: "swarm-test-dynamic-1",
                message: "Reconcile the build-versus-buy disagreement.",
              },
            },
          ],
        });
      }
      if (leadTurn === 4)
        return turn({
          toolCalls: [
            {
              id: "wait-reconcile",
              name: "wait_agent",
              input: { agentIds: ["swarm-test-dynamic-1"], mode: "all" },
            },
          ],
        });
      return turn({ text: "The options are reconciled.", stopReason: "end_turn" });
    },
  };
  let generation = 0;
  const result = await setup({
    adapter,
    generateChat: async (params) => {
      generation += 1;
      specialistInstructions.push(params.systemInstruction);
      const position = generation === 1 ? "in_house" : "vendor";
      return {
        text: JSON.stringify({
          confidence: generation === 1 ? "low" : "high",
          hasBlockingGap: generation === 1,
          axisPosition: { axisId: "delivery_model", position },
          headline: `Position ${position}`,
          conclusion: `Prefer ${position}.`,
          keyPoints:
            generation === 1
              ? [
                  { claim: "Cost estimate is stable", basis: "assumption", confidence: "low" },
                  { claim: "Vendor access is available", basis: "assumption", confidence: "low" },
                ]
              : [],
          assumptions: [],
          gaps: generation === 1 ? ["The estimate lacks a quote."] : [],
        }),
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      };
    },
  });
  assert.equal(conflictWasSurfaced, true);
  assert.ok(
    specialistInstructions.every(
      (instruction) =>
        instruction.includes("delivery_model") && instruction.includes("in_house, vendor")
    )
  );
  assert.ok(result.swarmState.messages.some((message) => message.kind === "reconciliation"));
  assert.equal(result.text, "The options are reconciled.");
});

test("aligned settled agents return empty coordination hints and synthesize directly", async () => {
  let leadTurn = 0;
  let hintsWereEmpty = false;
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      leadTurn += 1;
      if (leadTurn === 1)
        return turn({
          toolCalls: [1, 2].map((i) => ({
            id: `spawn-${i}`,
            name: "spawn_agent",
            input: {
              title: `Check ${i}`,
              objective: `Check the decision from angle ${i}.`,
              decisionAxis: {
                axisId: "delivery_model",
                question: "How should it be delivered?",
                allowedPositions: ["in_house", "vendor"],
              },
            },
          })),
        });
      if (leadTurn === 2)
        return turn({ toolCalls: [{ id: "wait", name: "wait_agent", input: { mode: "all" } }] });
      if (leadTurn === 3) {
        const transcript = JSON.stringify(messages);
        hintsWereEmpty =
          transcript.includes("coordinationHints") && !transcript.includes("axis_divergence");
        return turn({ text: "The two checks agree.", stopReason: "end_turn" });
      }
      assert.fail("aligned findings should not trigger follow-up turns");
    },
  };
  const result = await setup({
    adapter,
    generateChat: async () => ({
      text: JSON.stringify({
        confidence: "high",
        hasBlockingGap: false,
        axisPosition: { axisId: "delivery_model", position: "in_house" },
        headline: "Aligned",
        conclusion: "Use in-house.",
        keyPoints: [],
        assumptions: [],
        gaps: [],
      }),
      modelUsed: "gemini-3.8-flash",
      providerUsed: "google",
    }),
  });
  assert.equal(hintsWereEmpty, true);
  assert.equal(leadTurn, 3);
  assert.deepEqual(
    result.swarmState.agents.map((agent) => agent.archetype),
    ["analyst", "analyst"]
  );
  assert.equal(result.text, "The two checks agree.");
});

test("model tiering uses configured explorer fast model and retries unsupported tier on selected model", async (context) => {
  const names = ["SWARM_MODEL_TIERING_ENABLED", "SWARM_FAST_MODEL_GEMINI"] as const;
  const previous = names.map((name) => process.env[name]);
  process.env["SWARM_MODEL_TIERING_ENABLED"] = "true";
  process.env["SWARM_FAST_MODEL_GEMINI"] = "gemini-3.5-flash-lite";
  context.after(() =>
    names.forEach((name, index) => {
      const value = previous[index];
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    })
  );

  let leadTurn = 0;
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn() {
      leadTurn += 1;
      if (leadTurn === 1)
        return turn({
          toolCalls: [
            {
              id: "explorer",
              name: "spawn_agent",
              input: { title: "Explorer", objective: "Scan options.", archetype: "explorer" },
            },
            {
              id: "analyst",
              name: "spawn_agent",
              input: { title: "Analyst", objective: "Weigh options.", archetype: "analyst" },
            },
          ],
        });
      if (leadTurn === 2)
        return turn({ toolCalls: [{ id: "wait", name: "wait_agent", input: { mode: "all" } }] });
      return turn({ text: "The review is complete.", stopReason: "end_turn" });
    },
  };
  const models: string[] = [];
  const runTelemetry = telemetry();
  await setup({
    adapter,
    telemetry: runTelemetry,
    generateChat: async (params) => {
      models.push(params.modelId);
      if (params.modelId === "gemini-3.5-flash-lite")
        throw new Error("The provider does not support this model");
      return {
        text: JSON.stringify({
          confidence: "high",
          hasBlockingGap: false,
          headline: "Reviewed",
          conclusion: "Ready.",
          keyPoints: [],
          assumptions: [],
          gaps: [],
        }),
        modelUsed: params.modelId,
        providerUsed: "google",
      };
    },
  });
  assert.ok(models.includes("gemini-3.5-flash-lite"));
  assert.equal(models.filter((model) => model === "gemini-3.8-flash").length, 2);
  assert.equal(runTelemetry.fastTierCalls, 1);
  assert.equal(runTelemetry.tierFallbacks, 1);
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
              input: {
                title: "Initial reviewer",
                objective: "Review readiness.",
                useWorkspaceTools: true,
              },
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
              input: {
                title: "Evidence follow-up",
                objective: "Check the reported gap.",
                useWorkspaceTools: true,
              },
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
        return turn({
          toolCalls: [1, 2, 3].map((i) => ({
            id: `spawn-${i}`,
            name: "spawn_agent",
            input: { title: `Agent ${i}`, objective: `Check scoped item ${i}.` },
          })),
        });
      if (turnIndex === 2)
        return turn({
          toolCalls: [
            {
              id: "wait-first-wave",
              name: "wait_agent",
              input: {
                agentIds: [1, 2, 3].map((i) => `swarm-test-dynamic-${i}`),
                mode: "all",
              },
            },
          ],
        });
      if (turnIndex === 3)
        return turn({
          toolCalls: [
            { id: "close-1", name: "close_agent", input: { agentId: "swarm-test-dynamic-1" } },
            { id: "close-2", name: "close_agent", input: { agentId: "swarm-test-dynamic-2" } },
            { id: "close-3", name: "close_agent", input: { agentId: "swarm-test-dynamic-3" } },
            ...[4, 5].map((i) => ({
              id: `spawn-${i}`,
              name: "spawn_agent",
              input: { title: `Agent ${i}`, objective: `Check scoped item ${i}.` },
            })),
          ],
        });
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
          toolCalls: [
            {
              id: "spawn-reserve",
              name: "spawn_agent",
              input: { title: "Slow check", objective: "Check one item.", useWorkspaceTools: true },
            },
          ],
        });
      },
    };
    void setup({
      adapter,
      budgetClock: clock,
      runAgentSession: async ({ signal }) => {
        now = 65_001;
        signal.addEventListener("abort", () => resolve(), { once: true });
        await new Promise<void>((_done, reject) =>
          signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true })
        );
        return { text: "", modelUsed: "gemini-3.8-flash", providerUsed: "google" };
      },
      generateChatStream: async (params, onDelta) => {
        assert.deepEqual(params.messages, [{ role: "user", content: "Assess the launch plan." }]);
        assert.ok(!JSON.stringify(params.messages).includes("tool_use"));
        onDelta("Partial evidence was gathered; one check timed out.");
        return {
          text: "Partial evidence was gathered; one check timed out.",
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
        };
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

test("coordination tools work without workspace access and follow-ups retain the agent thread", async () => {
  let turnIndex = 0;
  let followupMessages: unknown[] = [];
  const toolSets: string[][] = [];
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ tools }) {
      turnIndex += 1;
      toolSets.push(tools.map((tool) => tool.name));
      if (turnIndex === 1)
        return turn({
          toolCalls: [
            {
              id: "spawn",
              name: "spawn_agent",
              input: { title: "Pricing reviewer", objective: "Review the pricing assumptions." },
            },
          ],
        });
      if (turnIndex === 2)
        return turn({
          toolCalls: [
            {
              id: "wait-initial",
              name: "wait_agent",
              input: { agentIds: ["swarm-test-dynamic-1"], mode: "all" },
            },
          ],
        });
      if (turnIndex === 3)
        return turn({
          toolCalls: [
            {
              id: "steer",
              name: "send_input",
              input: {
                agentId: "swarm-test-dynamic-1",
                message: "Recheck the estimate against the revised cap.",
              },
            },
          ],
        });
      if (turnIndex === 4)
        return turn({
          toolCalls: [
            {
              id: "wait-followup",
              name: "wait_agent",
              input: { agentIds: ["swarm-test-dynamic-1"], mode: "all" },
            },
          ],
        });
      return turn({ text: "The revised estimate is within the cap.", stopReason: "end_turn" });
    },
  };
  let generation = 0;
  const events: ChatProgressEvent[] = [];
  const telemetryState = telemetry();
  const result = await setup({
    adapter,
    events,
    workspaceToolsEnabled: false,
    workspaceTools: [],
    telemetry: telemetryState,
    generateChat: async (params) => {
      generation += 1;
      if (generation === 2) followupMessages = params.messages;
      return {
        text: JSON.stringify({
          confidence: "high",
          hasBlockingGap: false,
          headline: generation === 1 ? "Initial estimate ready." : "Updated estimate ready.",
          conclusion: generation === 1 ? "Initial estimate is 90." : "Updated estimate is 84.",
          keyPoints: [],
          assumptions: [],
          gaps: [],
        }),
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      };
    },
  });
  assert.deepEqual(toolSets[0], [
    "spawn_agent",
    "send_input",
    "wait_agent",
    "close_agent",
    "share_note",
  ]);
  assert.ok(
    !toolSets[0].some((name) => ["list_files", "read_file", "search_files"].includes(name))
  );
  assert.equal(JSON.stringify(followupMessages).includes("Initial estimate is 90."), true);
  assert.equal(JSON.stringify(followupMessages).includes("revised cap"), true);
  assert.equal(result.swarmState.agents[0]?.status, "idle");
  assert.equal(
    result.swarmState.agents[0]?.specialistResult?.conclusion,
    "Updated estimate is 84."
  );
  assert.equal(telemetryState.followupCalls, 1);
  assert.ok(
    events.some((event) => event.type === "swarm_message" && event.message.kind === "followup")
  );
});

test("handoffs and blackboard decisions reach later specialist prompts", async () => {
  let turnIndex = 0;
  const specialistPrompts: string[] = [];
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn() {
      turnIndex += 1;
      if (turnIndex === 1)
        return turn({
          toolCalls: [
            {
              id: "note",
              name: "share_note",
              input: { topic: "Budget", decision: "Keep launch spend below 100k." },
            },
            {
              id: "spawn-a",
              name: "spawn_agent",
              input: { title: "Cost reviewer", objective: "Estimate launch spend." },
            },
          ],
        });
      if (turnIndex === 2)
        return turn({ toolCalls: [{ id: "wait-a", name: "wait_agent", input: { mode: "all" } }] });
      if (turnIndex === 3)
        return turn({
          toolCalls: [
            {
              id: "spawn-b",
              name: "spawn_agent",
              input: {
                title: "Risk reviewer",
                objective: "Assess the cost risks.",
                handoffFrom: ["swarm-test-dynamic-1"],
                expectedReturn: "List the top two risks.",
              },
            },
          ],
        });
      if (turnIndex === 4)
        return turn({ toolCalls: [{ id: "wait-b", name: "wait_agent", input: { mode: "all" } }] });
      return turn({ text: "Cost risks reviewed.", stopReason: "end_turn" });
    },
  };
  const telemetryState = telemetry();
  const result = await setup({
    adapter,
    telemetry: telemetryState,
    generateChat: async (params) => {
      specialistPrompts.push(params.systemInstruction ?? "");
      return {
        text: JSON.stringify({
          confidence: "medium",
          hasBlockingGap: false,
          headline: "Cost review complete.",
          conclusion: "Expected spend is 90k.",
          keyPoints: [],
          assumptions: [],
          gaps: [],
        }),
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      };
    },
  });
  assert.ok(specialistPrompts[0]?.includes("[Run Blackboard]"));
  assert.ok(specialistPrompts[1]?.includes("[Handoff Context]"));
  assert.ok(specialistPrompts[1]?.includes("Keep launch spend below 100k."));
  assert.ok(specialistPrompts[1]?.includes("List the top two risks."));
  assert.deepEqual(result.swarmState.agents[1]?.handoffFrom, ["swarm-test-dynamic-1"]);
  assert.equal(telemetryState.blackboardNotes, 1);
  assert.equal(telemetryState.handoffSpawns, 1);
  assert.deepEqual(result.swarmState.digest?.agreedDecisions, [
    { topic: "Budget", decision: "Keep launch spend below 100k." },
  ]);
  assert.ok(
    result.swarmState.digest?.agentTakeaways.some((item) => item.title === "Risk reviewer")
  );
});

test("wait_agent mode any reports a settled result while a peer remains active", async () => {
  let turnIndex = 0;
  let waitPayload = "";
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      turnIndex += 1;
      if (turnIndex === 1)
        return turn({
          toolCalls: [1, 2].map((i) => ({
            id: `spawn-${i}`,
            name: "spawn_agent",
            input: { title: `Reviewer ${i}`, objective: `Review area ${i}.` },
          })),
        });
      if (turnIndex === 2)
        return turn({
          toolCalls: [{ id: "wait-any", name: "wait_agent", input: { mode: "any" } }],
        });
      if (turnIndex === 3) {
        waitPayload = JSON.stringify(messages);
        return turn({
          text: "One review is available; the other is pending.",
          stopReason: "end_turn",
        });
      }
      return turn({ stopReason: "end_turn" });
    },
  };
  let child = 0;
  const telemetryState = telemetry();
  const result = await setup({
    adapter,
    telemetry: telemetryState,
    generateChat: async () => {
      child += 1;
      const childIndex = child;
      await new Promise((resolve) => setTimeout(resolve, childIndex === 1 ? 5 : 45));
      return {
        text: JSON.stringify({
          confidence: "medium",
          hasBlockingGap: false,
          headline: `Review ${childIndex} complete.`,
          conclusion: `Finding ${childIndex}.`,
          keyPoints: [],
          assumptions: [],
          gaps: [],
        }),
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      };
    },
  });
  assert.ok(waitPayload.includes("idle"));
  assert.ok(waitPayload.includes("stillRunning"));
  assert.ok(waitPayload.includes("swarm-test-dynamic-2"));
  assert.equal(
    result.swarmState.agents.every((agent) => agent.status === "idle"),
    true
  );
  assert.equal(telemetryState.waitAnyResolutions, 1);
});

test("close_agent releases idle slots while total-spawn limits remain enforced", async () => {
  let turnIndex = 0;
  let sawSpawnLimit = false;
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      turnIndex += 1;
      if (turnIndex === 1)
        return turn({
          toolCalls: [1, 2, 3].map((i) => ({
            id: `spawn-${i}`,
            name: "spawn_agent",
            input: { title: `Reviewer ${i}`, objective: `Review area ${i}.` },
          })),
        });
      if (turnIndex === 2)
        return turn({
          toolCalls: [
            {
              id: "wait-all",
              name: "wait_agent",
              input: { mode: "all", agentIds: [1, 2, 3].map((i) => `swarm-test-dynamic-${i}`) },
            },
          ],
        });
      if (turnIndex === 3)
        return turn({
          toolCalls: [
            ...[1, 2, 3].map((i) => ({
              id: `close-${i}`,
              name: "close_agent",
              input: { agentId: `swarm-test-dynamic-${i}` },
            })),
            {
              id: "spawn-four",
              name: "spawn_agent",
              input: { title: "Reviewer 4", objective: "Review area 4." },
            },
            {
              id: "spawn-five",
              name: "spawn_agent",
              input: { title: "Reviewer 5", objective: "Review area 5." },
            },
          ],
        });
      sawSpawnLimit = JSON.stringify(messages).includes("spawn_limit");
      return turn({ text: "Reviewers wrapped up.", stopReason: "end_turn" });
    },
  };
  const result = await setup({ adapter });
  assert.equal(result.swarmState.agents.length, 4);
  assert.ok(result.swarmState.agents.slice(0, 3).every((agent) => agent.status === "closed"));
  assert.equal(sawSpawnLimit, true);
});

test("spawn rejects unknown handoff sources without starting a specialist", async () => {
  let rejectionSeen = false;
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      if (rejectionSeen)
        return turn({ text: "The handoff source was unavailable.", stopReason: "end_turn" });
      rejectionSeen = JSON.stringify(messages).includes("invalid_handoff_source");
      return turn({
        toolCalls: [
          {
            id: "bad-handoff",
            name: "spawn_agent",
            input: {
              title: "Follow-up reviewer",
              objective: "Use the prior findings.",
              handoffFrom: ["unknown-agent"],
            },
          },
        ],
      });
    },
  };
  const result = await setup({ adapter });
  assert.equal(result.swarmState.agents.length, 0);
  assert.equal(rejectionSeen, true);
});

test("send_input rejects running and closed threads without corrupting their state", async () => {
  let turnIndex = 0;
  const coordinationResults: string[] = [];
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      turnIndex += 1;
      if (turnIndex === 1)
        return turn({
          toolCalls: [
            {
              id: "spawn",
              name: "spawn_agent",
              input: { title: "Reviewer", objective: "Review." },
            },
          ],
        });
      if (turnIndex === 2)
        return turn({
          toolCalls: [
            {
              id: "busy",
              name: "send_input",
              input: { agentId: "swarm-test-dynamic-1", message: "Too soon." },
            },
          ],
        });
      if (turnIndex === 3)
        return turn({
          toolCalls: [
            { id: "wait", name: "wait_agent", input: { agentIds: ["swarm-test-dynamic-1"] } },
          ],
        });
      if (turnIndex === 4)
        return turn({
          toolCalls: [
            { id: "close", name: "close_agent", input: { agentId: "swarm-test-dynamic-1" } },
          ],
        });
      if (turnIndex === 5)
        return turn({
          toolCalls: [
            {
              id: "closed",
              name: "send_input",
              input: { agentId: "swarm-test-dynamic-1", message: "Too late." },
            },
          ],
        });
      coordinationResults.push(JSON.stringify(messages));
      return turn({ text: "Finished.", stopReason: "end_turn" });
    },
  };
  const telemetryState = telemetry();
  const result = await setup({
    adapter,
    telemetry: telemetryState,
    generateChat: async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return {
        text: '{"confidence":"medium","hasBlockingGap":false,"headline":"Reviewed","conclusion":"Reviewed","keyPoints":[],"assumptions":[],"gaps":[]}',
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      };
    },
  });
  const transcript = JSON.parse(coordinationResults[0] ?? "[]") as Array<{
    content?: Array<{ type: string; content?: string }>;
  }>;
  const toolResults = transcript
    .flatMap((message) => message.content ?? [])
    .filter((block) => block.type === "tool_result")
    .map((block) => JSON.parse(block.content ?? "{}") as Record<string, unknown>);
  assert.ok(toolResults.some((result) => result["status"] === "busy"));
  assert.ok(
    toolResults.some((result) => String(result["hint"]).startsWith("Call wait_agent first"))
  );
  assert.ok(
    toolResults.some((result) => result["status"] === "rejected" && result["reason"] === "closed")
  );
  assert.equal(result.swarmState.agents[0]?.status, "closed");
  assert.equal(telemetryState.closedAgents, 1);
});

test("close_agent reuses a concurrency slot for an agent with handoff context", async () => {
  let turnIndex = 0;
  const specialistPrompts: string[] = [];
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn() {
      turnIndex += 1;
      if (turnIndex === 1)
        return turn({
          toolCalls: [1, 2, 3].map((index) => ({
            id: `spawn-${index}`,
            name: "spawn_agent",
            input: { title: `Reviewer ${index}`, objective: `Review area ${index}.` },
          })),
        });
      if (turnIndex === 2)
        return turn({
          toolCalls: [{ id: "wait", name: "wait_agent", input: { mode: "all" } }],
        });
      if (turnIndex === 3)
        return turn({
          toolCalls: [
            { id: "close", name: "close_agent", input: { agentId: "swarm-test-dynamic-1" } },
            {
              id: "spawn-four",
              name: "spawn_agent",
              input: {
                title: "Reviewer 4",
                objective: "Build on the first review.",
                handoffFrom: ["swarm-test-dynamic-1"],
              },
            },
          ],
        });
      return turn({ text: "Reviews complete.", stopReason: "end_turn" });
    },
  };
  const telemetryState = telemetry();
  const result = await setup({
    adapter,
    telemetry: telemetryState,
    generateChat: async (params) => {
      specialistPrompts.push(params.systemInstruction ?? "");
      return {
        text: '{"confidence":"medium","hasBlockingGap":false,"headline":"Reviewed","conclusion":"Reviewed","keyPoints":[],"assumptions":[],"gaps":[]}',
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      };
    },
  });
  assert.equal(result.swarmState.agents.length, 4);
  assert.deepEqual(result.swarmState.agents[3]?.handoffFrom, ["swarm-test-dynamic-1"]);
  assert.match(specialistPrompts[3] ?? "", /\[Handoff Context\]/);
  assert.equal(telemetryState.closedAgents, 1);
  assert.equal(telemetryState.handoffSpawns, 1);
});

test("coordination tool results expose current budget snapshots", async () => {
  let turnIndex = 0;
  const observedResults: Array<Record<string, unknown>> = [];
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      turnIndex += 1;
      observedResults.splice(0, observedResults.length, ...priorToolResults(messages));
      if (turnIndex === 1)
        return turn({
          toolCalls: [
            {
              id: "spawn",
              name: "spawn_agent",
              input: { title: "Reviewer", objective: "Check launch risk." },
            },
            {
              id: "note",
              name: "share_note",
              input: { topic: "Cap", decision: "Keep spend below 100k." },
            },
          ],
        });
      if (turnIndex === 2)
        return turn({ toolCalls: [{ id: "wait-1", name: "wait_agent", input: { mode: "all" } }] });
      if (turnIndex === 3)
        return turn({
          toolCalls: [
            {
              id: "followup",
              name: "send_input",
              input: { agentId: "swarm-test-dynamic-1", message: "Check the cap." },
            },
          ],
        });
      if (turnIndex === 4)
        return turn({ toolCalls: [{ id: "wait-2", name: "wait_agent", input: { mode: "all" } }] });
      if (turnIndex === 5)
        return turn({
          toolCalls: [
            { id: "close", name: "close_agent", input: { agentId: "swarm-test-dynamic-1" } },
          ],
        });
      return turn({ text: "The check is complete.", stopReason: "end_turn" });
    },
  };
  await setup({
    adapter,
    generateChat: async () => ({
      text: '{"confidence":"medium","hasBlockingGap":false,"headline":"Checked","conclusion":"Checked","keyPoints":[],"assumptions":[],"gaps":[]}',
      modelUsed: "gemini-3.8-flash",
      providerUsed: "google",
    }),
  });
  const budget = (result: Record<string, unknown>) => result["budget"] as Record<string, number>;
  const byStatus = (status: string) =>
    observedResults.find((result) => result["status"] === status);
  const spawned = byStatus("running");
  assert.ok(spawned);
  assert.deepEqual(budget(spawned), {
    preSynthesisRemainingMs: 65_000,
    spawnsRemaining: 3,
    activeSlotsFree: 2,
    followupsRemaining: 3,
    turnsRemaining: 5,
  });
  const note = byStatus("shared");
  assert.ok(note);
  assert.equal(budget(note)["spawnsRemaining"], 3);
  const waits = observedResults.filter((result) => Array.isArray(result["completed"]));
  assert.equal(waits.length, 2);
  assert.match(String(waits[0]?.["convergenceSummary"]), /Keep spend below 100k\./);
  assert.equal(budget(waits[0]!)["activeSlotsFree"], 2);
  assert.equal(budget(waits[1]!)["activeSlotsFree"], 2);
  const followup = observedResults.find((result) => result["followupNumber"] === 1);
  assert.ok(followup);
  assert.equal(budget(followup)["followupsRemaining"], 2);
  const closed = byStatus("closed");
  assert.ok(closed);
  assert.equal(budget(closed)["activeSlotsFree"], 3);
  assert.equal(budget(closed)["turnsRemaining"], 1);
});

test("convergence brief keeps agreements, resolved conflicts, and critic dissent bounded", () => {
  const brief = buildConvergenceBrief(
    [
      {
        id: "analyst-1",
        name: "Analyst",
        role: "Specialist",
        objective: "Review launch.",
        archetype: "analyst",
        status: "idle",
        specialistResult: {
          confidence: "high",
          unverifiedAssumptionsCount: 0,
          hasBlockingGap: false,
          axisPosition: { axisId: "timing", position: "staged" },
          headline: "Stage launch",
          conclusion: "Launch in stages with a rollback owner.",
          keyPoints: [],
          assumptions: [],
          gaps: [],
          parseStatus: "strict_json",
        },
      },
      {
        id: "critic-1",
        name: "Critic",
        role: "Specialist",
        objective: "Stress test launch.",
        archetype: "critic",
        status: "idle",
        specialistResult: {
          confidence: "low",
          unverifiedAssumptionsCount: 0,
          hasBlockingGap: true,
          axisPosition: { axisId: "timing", position: "big_bang" },
          headline: "Rollback uncertain",
          conclusion: "Rollback ownership is still unconfirmed.",
          keyPoints: [],
          assumptions: [],
          gaps: ["No named rollback owner."],
          parseStatus: "strict_json",
        },
      },
    ],
    [{ topic: "Spend cap", decision: "Keep spend below 100k." }],
    [
      { summary: "Timing axis was split.", resolvedBy: "critic handoff" },
      { summary: "Rollback ownership remains unresolved." },
    ]
  );
  assert.match(brief, /Agreed Constraints/);
  assert.match(brief, /Spend cap: Keep spend below 100k\./);
  assert.match(brief, /Resolved Conflicts[\s\S]*Timing axis was split/);
  assert.match(brief, /Option \/ Position Matrix/);
  assert.match(brief, /staged/);
  assert.match(brief, /big_bang/);
  assert.match(brief, /Unresolved Dissent & Blocking Gaps/);
  assert.match(brief, /Critic: No named rollback owner\./);
  assert.match(brief, /never invent findings for failed or aborted agents/i);
  assert.ok(brief.length <= 2_400);
});

test("duplicate objectives are blocked without consuming a slot and handoffs remain allowed", async () => {
  let turnIndex = 0;
  let coordinationResults: Array<Record<string, unknown>> = [];
  const runTelemetry = telemetry();
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      turnIndex += 1;
      coordinationResults = priorToolResults(messages);
      if (turnIndex === 1)
        return turn({
          toolCalls: [
            {
              id: "spawn-a",
              name: "spawn_agent",
              input: {
                title: "Pricing A",
                objective: "Review pricing launch assumptions and cost risks.",
                archetype: "analyst",
              },
            },
            {
              id: "duplicate",
              name: "spawn_agent",
              input: {
                title: "Pricing duplicate",
                objective: "review pricing launch assumptions and cost risks",
                archetype: "analyst",
              },
            },
            {
              id: "distinct",
              name: "spawn_agent",
              input: {
                title: "Rollback",
                objective: "Review rollback communications and accessibility.",
                archetype: "analyst",
              },
            },
          ],
        });
      if (turnIndex === 2)
        return turn({ toolCalls: [{ id: "wait", name: "wait_agent", input: { mode: "all" } }] });
      if (turnIndex === 3)
        return turn({
          toolCalls: [
            {
              id: "handoff",
              name: "spawn_agent",
              input: {
                title: "Pricing handoff",
                objective: "Review pricing launch assumptions and cost risks.",
                archetype: "analyst",
                handoffFrom: ["swarm-test-dynamic-1"],
              },
            },
          ],
        });
      return turn({ text: "The reviews are underway.", stopReason: "end_turn" });
    },
  };
  const result = await setup({
    adapter,
    telemetry: runTelemetry,
    generateChat: async () => ({
      text: '{"confidence":"medium","hasBlockingGap":false,"headline":"Checked","conclusion":"Checked","keyPoints":[],"assumptions":[],"gaps":[]}',
      modelUsed: "gemini-3.8-flash",
      providerUsed: "google",
    }),
  });
  assert.deepEqual(
    result.swarmState.agents.map((agent) => agent.id),
    ["swarm-test-dynamic-1", "swarm-test-dynamic-2", "swarm-test-dynamic-3"]
  );
  assert.equal(result.swarmState.agents[1]?.name, "Rollback");
  assert.deepEqual(result.swarmState.agents[2]?.handoffFrom, ["swarm-test-dynamic-1"]);
  assert.equal(runTelemetry.duplicateSpawnsBlocked, 1);
  assert.equal(runTelemetry.handoffSpawns, 1);
  assert.ok(coordinationResults.some((item) => item["status"] === "duplicate_objective"));
});

test("unchanged send_input results surface a convergence_stalled hint", async () => {
  let turnIndex = 0;
  let latestResults: Array<Record<string, unknown>> = [];
  let specialistCall = 0;
  const runTelemetry = telemetry();
  const axis = {
    axisId: "delivery_model",
    question: "Which delivery model is safer?",
    allowedPositions: ["in_house", "vendor"],
  };
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      turnIndex += 1;
      latestResults = priorToolResults(messages);
      if (turnIndex === 1)
        return turn({
          toolCalls: [
            {
              id: "spawn-a",
              name: "spawn_agent",
              input: {
                title: "Internal",
                objective: "Assess internal delivery.",
                decisionAxis: axis,
              },
            },
            {
              id: "spawn-b",
              name: "spawn_agent",
              input: { title: "Vendor", objective: "Assess vendor delivery.", decisionAxis: axis },
            },
          ],
        });
      if (turnIndex === 2)
        return turn({
          toolCalls: [{ id: "wait-initial", name: "wait_agent", input: { mode: "all" } }],
        });
      if (turnIndex === 3)
        return turn({
          toolCalls: [
            {
              id: "followup",
              name: "send_input",
              input: { agentId: "swarm-test-dynamic-1", message: "Recheck the delivery model." },
            },
          ],
        });
      if (turnIndex === 4)
        return turn({
          toolCalls: [
            {
              id: "wait-followup",
              name: "wait_agent",
              input: { agentIds: ["swarm-test-dynamic-1"], mode: "all" },
            },
          ],
        });
      return turn({ text: "The evidence remains split.", stopReason: "end_turn" });
    },
  };
  await setup({
    adapter,
    telemetry: runTelemetry,
    generateChat: async () => {
      specialistCall += 1;
      const position = specialistCall === 2 ? "vendor" : "in_house";
      return {
        text: JSON.stringify({
          confidence: "medium",
          hasBlockingGap: false,
          axisPosition: { axisId: "delivery_model", position },
          headline: "Delivery review",
          conclusion: "Keep delivery in house.",
          keyPoints: [
            {
              claim: "The in-house team owns delivery.",
              basis: "user_context",
              confidence: "medium",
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
  const lastWait = latestResults.filter((item) => Array.isArray(item["coordinationHints"])).at(-1);
  assert.ok(lastWait);
  assert.ok(
    (lastWait["coordinationHints"] as Array<Record<string, unknown>>).some(
      (hint) => hint["type"] === "convergence_stalled"
    )
  );
  assert.equal(runTelemetry.stalledFollowupsDetected, 1);
});

test("prior swarm digest is bounded in lead context and counted without logging its text", async () => {
  let systemPrompt = "";
  const runTelemetry = telemetry();
  const priorDigest: ChatSwarmDigest = {
    agreedDecisions: Array.from({ length: 20 }, (_, index) => ({
      topic: `Decision ${index} ${"topic ".repeat(30)}`,
      decision: `Decision text ${index} ${"detail ".repeat(80)}`,
    })),
    agentTakeaways: Array.from({ length: 20 }, (_, index) => ({
      title: `Agent ${index}`,
      archetype: "analyst",
      decisionAxis: "delivery_model",
      confidence: "medium",
      takeaway: `Takeaway ${index} ${"finding ".repeat(60)}`,
    })),
    unresolvedCaveats: Array.from(
      { length: 20 },
      (_, index) => `Caveat ${index} ${"risk ".repeat(40)}`
    ),
  };
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ systemPrompt: received }) {
      systemPrompt = received;
      return turn({ text: "The earlier decisions still apply.", stopReason: "end_turn" });
    },
  };
  await setup({ adapter, priorDigest, telemetry: runTelemetry });
  const start = systemPrompt.indexOf("[Prior Multi-Agent Context");
  assert.ok(start >= 0);
  const end = systemPrompt.indexOf("\nBefore calling tools", start);
  assert.ok(end > start);
  assert.ok(end - start <= 1_600);
  assert.match(systemPrompt, /Decision 0/);
  assert.equal(runTelemetry.priorDigestReused, true);
});

test("forced stateless synthesis receives the convergence brief with tool-free history", async () => {
  let turnIndex = 0;
  let synthesisPrompt = "";
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn() {
      turnIndex += 1;
      if (turnIndex === 1)
        return turn({
          toolCalls: [
            {
              id: "note",
              name: "share_note",
              input: { topic: "Spend", decision: "Keep spend below 100k." },
            },
            {
              id: "critic",
              name: "spawn_agent",
              input: {
                title: "Risk critic",
                objective: "Find blocking launch risks.",
                archetype: "critic",
              },
            },
          ],
        });
      if (turnIndex === 2)
        return turn({ toolCalls: [{ id: "wait", name: "wait_agent", input: { mode: "all" } }] });
      return turn({ text: "Truncated draft", stopReason: "max_tokens" });
    },
  };
  const result = await setup({
    adapter,
    generateChat: async () => ({
      text: JSON.stringify({
        confidence: "low",
        hasBlockingGap: true,
        headline: "Rollback unresolved",
        conclusion: "No rollback owner was named.",
        keyPoints: [],
        assumptions: [],
        gaps: ["No rollback owner was named."],
      }),
      modelUsed: "gemini-3.8-flash",
      providerUsed: "google",
    }),
    generateChatStream: async (params, onDelta) => {
      synthesisPrompt = params.systemInstruction;
      assert.deepEqual(params.messages, [{ role: "user", content: "Assess the launch plan." }]);
      assert.equal(JSON.stringify(params.messages).includes("tool_use"), false);
      assert.equal(JSON.stringify(params.messages).includes("functionCall"), false);
      assert.equal("tools" in params, false);
      onDelta("Spend remains capped, but rollback ownership is unresolved.");
      return {
        text: "Spend remains capped, but rollback ownership is unresolved.",
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      };
    },
  });
  assert.match(synthesisPrompt, /Agreed Constraints/);
  assert.match(synthesisPrompt, /Keep spend below 100k\./);
  assert.match(synthesisPrompt, /Unresolved Dissent & Blocking Gaps/);
  assert.match(synthesisPrompt, /Risk critic/);
  assert.equal(result.swarmState.digest?.agreedDecisions[0]?.decision, "Keep spend below 100k.");
  assert.ok(result.swarmState.digest?.unresolvedCaveats.some((item) => item.includes("rollback")));
});

test("follow-up caps allow three total and at most two on one agent", async () => {
  let turnIndex = 0;
  let finalToolResults = "";
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      turnIndex += 1;
      if (turnIndex === 1)
        return turn({
          toolCalls: [1, 2].map((index) => ({
            id: `spawn-${index}`,
            name: "spawn_agent",
            input: { title: `Reviewer ${index}`, objective: `Review area ${index}.` },
          })),
        });
      if (turnIndex === 2)
        return turn({
          toolCalls: [{ id: "wait-initial", name: "wait_agent", input: { mode: "all" } }],
        });
      if (turnIndex === 3)
        return turn({
          toolCalls: [
            {
              id: "a1",
              name: "send_input",
              input: { agentId: "swarm-test-dynamic-1", message: "First follow-up." },
            },
            { id: "wa1", name: "wait_agent", input: { agentIds: ["swarm-test-dynamic-1"] } },
          ],
        });
      if (turnIndex === 4)
        return turn({
          toolCalls: [
            {
              id: "a2",
              name: "send_input",
              input: { agentId: "swarm-test-dynamic-1", message: "Second follow-up." },
            },
            { id: "wa2", name: "wait_agent", input: { agentIds: ["swarm-test-dynamic-1"] } },
          ],
        });
      if (turnIndex === 5)
        return turn({
          toolCalls: [
            {
              id: "a3",
              name: "send_input",
              input: { agentId: "swarm-test-dynamic-1", message: "Third on agent one." },
            },
            {
              id: "b1",
              name: "send_input",
              input: { agentId: "swarm-test-dynamic-2", message: "First on agent two." },
            },
            { id: "wb1", name: "wait_agent", input: { agentIds: ["swarm-test-dynamic-2"] } },
            {
              id: "b2",
              name: "send_input",
              input: { agentId: "swarm-test-dynamic-2", message: "Fourth total." },
            },
          ],
        });
      finalToolResults = JSON.stringify(messages);
      return turn({ text: "Done.", stopReason: "end_turn" });
    },
  };
  await setup({
    adapter,
    generateChat: async () => ({
      text: '{"confidence":"medium","hasBlockingGap":false,"headline":"Reviewed","conclusion":"Reviewed","keyPoints":[],"assumptions":[],"gaps":[]}',
      modelUsed: "gemini-3.8-flash",
      providerUsed: "google",
    }),
  });
  assert.ok(finalToolResults.includes("agent_followup_limit"));
  assert.ok(finalToolResults.includes("followup_limit"));
  assert.equal((finalToolResults.match(/followupNumber/g) ?? []).length, 3);
});

test("send_input is rejected below the 15-second pre-synthesis launch threshold", async () => {
  let now = 0;
  const clock = new SwarmBudgetClock(() => now, 90_000, 25_000, now);
  let turnIndex = 0;
  let budgetRejected = false;
  let childCapabilities: string[] = [];
  let childRequestKeys: string[] = [];
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      turnIndex += 1;
      if (turnIndex === 1)
        return turn({
          toolCalls: [
            {
              id: "spawn",
              name: "spawn_agent",
              input: { title: "Reviewer", objective: "Review.", useWorkspaceTools: true },
            },
          ],
        });
      if (turnIndex === 2)
        return turn({ toolCalls: [{ id: "wait", name: "wait_agent", input: { mode: "all" } }] });
      if (turnIndex === 3) {
        now = 51_001; // 13,999ms remain before the 25s synthesis reserve.
        return turn({
          toolCalls: [
            {
              id: "late-followup",
              name: "send_input",
              input: { agentId: "swarm-test-dynamic-1", message: "Check one detail." },
            },
          ],
        });
      }
      budgetRejected = JSON.stringify(messages).includes("budget_reserve");
      return turn({
        text: "The remaining time is reserved for a complete answer.",
        stopReason: "end_turn",
      });
    },
  };
  const result = await setup({
    adapter,
    budgetClock: clock,
    runAgentSession: async (request) => {
      childCapabilities = request.allowedCapabilities;
      childRequestKeys = Object.keys(request);
      return {
        text: '{"confidence":"medium","hasBlockingGap":false,"headline":"Reviewed","conclusion":"Reviewed","keyPoints":[],"assumptions":[],"gaps":[]}',
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      };
    },
  });
  assert.equal(budgetRejected, true);
  assert.equal(result.swarmState.agents[0]?.status, "idle");
  assert.deepEqual(childCapabilities, ["workspace_files"]);
  assert.ok(
    !childRequestKeys.some((key) =>
      ["spawn_agent", "send_input", "wait_agent", "close_agent", "share_note", "tools"].includes(
        key
      )
    )
  );
});

test("closing a running agent aborts its controller and preserves the closed state", async () => {
  let turnIndex = 0;
  let observedAbort = false;
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn() {
      turnIndex += 1;
      if (turnIndex === 1)
        return turn({
          toolCalls: [
            {
              id: "spawn",
              name: "spawn_agent",
              input: { title: "Long review", objective: "Review one area." },
            },
          ],
        });
      if (turnIndex === 2)
        return turn({
          toolCalls: [
            {
              id: "close",
              name: "close_agent",
              input: { agentId: "swarm-test-dynamic-1" },
            },
          ],
        });
      return turn({ text: "The running review was closed.", stopReason: "end_turn" });
    },
  };
  const result = await setup({
    adapter,
    generateChat: async ({ signal }) => {
      await new Promise<void>((_resolve, reject) => {
        if (signal?.aborted) {
          observedAbort = true;
          reject(new Error("aborted"));
          return;
        }
        signal?.addEventListener(
          "abort",
          () => {
            observedAbort = true;
            reject(new Error("aborted"));
          },
          { once: true }
        );
      });
      return { text: "", modelUsed: "gemini-3.8-flash", providerUsed: "google" };
    },
  });
  assert.equal(observedAbort, true);
  assert.equal(result.swarmState.agents[0]?.status, "closed");
});
