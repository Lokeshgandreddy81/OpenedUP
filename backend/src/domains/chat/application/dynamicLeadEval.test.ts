import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type {
  ChatProgressEvent,
  ChatRequest,
  ChatSwarmDigest,
  SpecialistEnvelope,
} from "@charan-interiors/contracts";
import { SwarmBudgetClock } from "./swarmBudgetClock.js";
import {
  buildConvergenceBrief,
  runDynamicLeadOrchestrator,
  shouldBypassDynamicLead,
  type DynamicLeadTelemetry,
  type DynamicLeadResult,
  type PriorSwarmThreadSnapshot,
} from "./dynamicLeadOrchestrator.js";
import { loadPriorSwarmContext } from "./priorSwarmDigest.js";
import type {
  SwarmToolTurnAdapter,
  SwarmToolTurnMessage,
  SwarmToolTurnResult,
} from "./swarmToolTurnAdapter.js";
import { SwarmToolCoalescer } from "./swarmWorkspaceTools.js";
import type { LlmGenerateParams, LlmGenerateResult } from "../providers/llm.service.js";

function makeTelemetry(): DynamicLeadTelemetry {
  return {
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

function toolTurn(toolCalls: SwarmToolTurnResult["toolCalls"], text = ""): SwarmToolTurnResult {
  return { text, toolCalls, stopReason: "tool_use", usage: null };
}

function specialistEnvelope(overrides: Partial<SpecialistEnvelope> = {}): string {
  return JSON.stringify({
    confidence: "high",
    unverifiedAssumptionsCount: 0,
    hasBlockingGap: false,
    axisPosition: null,
    headline: "Completed review",
    conclusion: "The review is complete.",
    keyPoints: [],
    assumptions: [],
    gaps: [],
    ...overrides,
  });
}

function runEval(params: {
  adapter: SwarmToolTurnAdapter;
  generateChat?: (params: LlmGenerateParams) => Promise<LlmGenerateResult>;
  generateChatStream?: (
    params: LlmGenerateParams,
    onDelta: (delta: string) => void
  ) => Promise<LlmGenerateResult>;
  telemetry?: DynamicLeadTelemetry;
  events?: ChatProgressEvent[];
  priorDigest?: ChatSwarmDigest;
  priorThreads?: PriorSwarmThreadSnapshot[];
  conversationId?: string;
  runAgentSession?: Parameters<typeof runDynamicLeadOrchestrator>[0]["runAgentSession"];
  signal?: AbortSignal;
  userMessage?: string;
}): Promise<{
  result: DynamicLeadResult;
  telemetry: DynamicLeadTelemetry;
  events: ChatProgressEvent[];
}> {
  const runTelemetry = params.telemetry ?? makeTelemetry();
  const events = params.events ?? [];
  const resultPromise = runDynamicLeadOrchestrator({
    adapter: params.adapter,
    payload: {
      model: "gemini-3.8-flash",
      messages: [{ role: "user", content: params.userMessage ?? "Assess this decision." }],
    } satisfies ChatRequest,
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "You are Sara. Do not expose private reasoning.",
    goal: "Assess this decision.",
    ...(params.priorDigest ? { priorDigest: params.priorDigest } : {}),
    ...(params.priorThreads ? { priorThreads: params.priorThreads } : {}),
    swarmId: "eval-run",
    ...(params.conversationId ? { conversationId: params.conversationId } : {}),
    signal: params.signal ?? new AbortController().signal,
    budgetClock: new SwarmBudgetClock(Date.now, 90_000, 25_000),
    workspaceTools: [],
    workspaceToolsEnabled: false,
    coalescer: new SwarmToolCoalescer(),
    ...(params.runAgentSession ? { runAgentSession: params.runAgentSession } : {}),
    generateChat:
      params.generateChat ??
      (async () => ({
        text: specialistEnvelope(),
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      })),
    generateChatStream:
      params.generateChatStream ??
      (async (_request, onDelta) => {
        const text = "Sara synthesized the findings.";
        onDelta(text);
        return { text, modelUsed: "gemini-3.8-flash", providerUsed: "google" };
      }),
    ...(params.events ? { onProgress: (event: ChatProgressEvent) => events.push(event) } : {}),
    telemetry: runTelemetry,
  });
  return resultPromise.then((result) => ({ result, telemetry: runTelemetry, events }));
}

function parsedToolResults(messages: SwarmToolTurnMessage[]): Array<Record<string, unknown>> {
  return messages
    .flatMap((message) => (Array.isArray(message.content) ? message.content : []))
    .filter((block) => block.type === "tool_result")
    .map(
      (block) =>
        JSON.parse(typeof block.content === "string" ? block.content : "{}") as Record<
          string,
          unknown
        >
    );
}

test("scenario 1 — trivial factual prompts bypass the lead loop", () => {
  const directBypass = shouldBypassDynamicLead({
    userMessage: "What is the capital of France?",
    workspaceToolsEnabled: false,
  });
  const runTelemetry = makeTelemetry();
  if (directBypass) runTelemetry.directBypass = true;
  assert.equal(directBypass, true);
  assert.equal(runTelemetry.directBypass, true);
  assert.equal(runTelemetry.dynamicSpawns ?? 0, 0);
  assert.equal(runTelemetry.leadTurns ?? 0, 0);
});

test("scenario 2 — two typed specialists fan out and synthesize without redundant follow-ups", async () => {
  let leadTurn = 0;
  let waitResult: Record<string, unknown> | undefined;
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      leadTurn += 1;
      if (leadTurn === 1)
        return toolTurn([
          {
            id: "spawn-explorer",
            name: "spawn_agent",
            input: {
              title: "Option scout",
              archetype: "explorer",
              objective: "Find practical options.",
            },
          },
          {
            id: "spawn-analyst",
            name: "spawn_agent",
            input: {
              title: "Cost analyst",
              archetype: "analyst",
              objective: "Estimate the cost of each option.",
            },
          },
        ]);
      if (leadTurn === 2)
        return toolTurn([{ id: "wait-all", name: "wait_agent", input: { mode: "all" } }]);
      waitResult = parsedToolResults(messages).at(-1);
      return {
        text: "Two useful options fit the budget.",
        toolCalls: [],
        stopReason: "end_turn",
        usage: null,
      };
    },
  };
  const { result, telemetry } = await runEval({
    adapter,
    generateChat: async () => ({
      text: specialistEnvelope({
        conclusion: "The option is practical and fits the stated constraints.",
      }),
      modelUsed: "gemini-3.8-flash",
      providerUsed: "google",
    }),
  });
  assert.deepEqual(
    result.swarmState.agents.map((agent) => agent.archetype),
    ["explorer", "analyst"]
  );
  assert.equal(waitResult?.["coordinationHints"] instanceof Array, true);
  assert.deepEqual(waitResult?.["coordinationHints"], []);
  assert.equal(telemetry.followupCalls ?? 0, 0);
  assert.equal(leadTurn, 3);
  assert.match(result.text, /Two useful options/);
});

test("scenario 3 — divergent positions trigger one targeted reconciliation and preserve the matrix", async () => {
  let leadTurn = 0;
  let firstWait: Record<string, unknown> | undefined;
  let secondWait: Record<string, unknown> | undefined;
  const axis = {
    axisId: "delivery_model",
    question: "Which delivery model best fits the constraints?",
    allowedPositions: ["in_house", "vendor"],
  };
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      leadTurn += 1;
      if (leadTurn === 1)
        return toolTurn([
          {
            id: "north",
            name: "spawn_agent",
            input: {
              title: "North analyst",
              objective: "Evaluate in-house delivery.",
              decisionAxis: axis,
            },
          },
          {
            id: "south",
            name: "spawn_agent",
            input: {
              title: "South analyst",
              objective: "Evaluate vendor delivery.",
              decisionAxis: axis,
            },
          },
        ]);
      if (leadTurn === 2)
        return toolTurn([{ id: "wait-divergence", name: "wait_agent", input: { mode: "all" } }]);
      if (leadTurn === 3) {
        firstWait = parsedToolResults(messages).at(-1);
        return toolTurn([
          {
            id: "reconcile",
            name: "send_input",
            input: {
              agentId: "eval-run-dynamic-1",
              message: "Reconcile toward vendor if it addresses the operating constraints.",
            },
          },
        ]);
      }
      if (leadTurn === 4)
        return toolTurn([{ id: "wait-resolved", name: "wait_agent", input: { mode: "all" } }]);
      secondWait = parsedToolResults(messages).at(-1);
      return {
        text: "The vendor model now best fits the operating constraints.",
        toolCalls: [],
        stopReason: "end_turn",
        usage: null,
      };
    },
  };
  const { result, telemetry } = await runEval({
    adapter,
    generateChat: async (params) => {
      const north = params.systemInstruction.includes("North analyst");
      const followedUp = params.messages.some(
        (message) => message.role === "user" && message.content.includes("Reconcile toward vendor")
      );
      const position = north ? (followedUp ? "vendor" : "in_house") : "vendor";
      const claim =
        north && !followedUp
          ? "Internal staffing retains the most control."
          : "Vendor capacity meets the peak workload.";
      return {
        text: specialistEnvelope({
          axisPosition: { axisId: axis.axisId, position },
          conclusion: claim,
          keyPoints: [{ claim, basis: "reasoning", confidence: "high" }],
        }),
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      };
    },
  });
  const firstSummary = String(firstWait?.["convergenceSummary"] ?? "");
  assert.match(firstSummary, /Option \/ Position Matrix/);
  assert.match(firstSummary, /in_house/);
  assert.match(firstSummary, /vendor/);
  assert.equal(firstWait?.["coordinationHints"] instanceof Array, true);
  assert.ok(
    (firstWait?.["coordinationHints"] as Array<unknown>).some((hint) =>
      JSON.stringify(hint).includes("axis_divergence")
    )
  );
  assert.ok(String(secondWait?.["convergenceSummary"] ?? "").includes("Resolved Conflicts"));
  assert.equal(telemetry.followupCalls, 1);
  assert.match(result.text, /vendor model/);
});

test("scenario 4 — a closed slot launches a handoff Critic whose dissent survives synthesis", async () => {
  let leadTurn = 0;
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn() {
      leadTurn += 1;
      if (leadTurn === 1)
        return toolTurn([
          {
            id: "wave1-a",
            name: "spawn_agent",
            input: {
              title: "Operations",
              objective: "Check operational readiness.",
              archetype: "analyst",
            },
          },
          {
            id: "wave1-b",
            name: "spawn_agent",
            input: {
              title: "Finance",
              objective: "Check the implementation budget.",
              archetype: "analyst",
            },
          },
          {
            id: "wave1-c",
            name: "spawn_agent",
            input: {
              title: "Compliance",
              objective: "Check regulatory obligations.",
              archetype: "planner",
            },
          },
        ]);
      if (leadTurn === 2)
        return toolTurn([{ id: "wait-wave1", name: "wait_agent", input: { mode: "all" } }]);
      if (leadTurn === 3)
        return toolTurn([
          { id: "close-operations", name: "close_agent", input: { agentId: "eval-run-dynamic-1" } },
          {
            id: "spawn-critic",
            name: "spawn_agent",
            input: {
              title: "Rollback critic",
              objective: "Find a concrete rollback ownership risk.",
              archetype: "critic",
              handoffFrom: ["eval-run-dynamic-1"],
            },
          },
        ]);
      if (leadTurn === 4)
        return toolTurn([{ id: "wait-critic", name: "wait_agent", input: { mode: "all" } }]);
      return {
        text: "The plan is viable, with rollback ownership still unresolved.",
        toolCalls: [],
        stopReason: "end_turn",
        usage: null,
      };
    },
  };
  const { result } = await runEval({
    adapter,
    generateChat: async (params) => {
      const critic = params.systemInstruction.includes("Rollback critic");
      return {
        text: specialistEnvelope({
          confidence: critic ? "medium" : "high",
          hasBlockingGap: critic,
          headline: critic ? "Rollback owner missing" : "Review complete",
          conclusion: critic
            ? "No named rollback owner is assigned."
            : "The assigned scope is ready.",
          gaps: critic ? ["No named rollback owner is assigned."] : [],
        }),
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      };
    },
  });
  assert.equal(result.swarmState.agents.length, 4);
  assert.equal(result.swarmState.agents[0]?.status, "closed");
  assert.deepEqual(result.swarmState.agents[3]?.handoffFrom, ["eval-run-dynamic-1"]);
  assert.equal(result.swarmState.agents[3]?.archetype, "critic");
  assert.ok(
    result.swarmState.digest?.unresolvedCaveats.some((item) => item.includes("rollback owner"))
  );
  assert.match(buildConvergenceBrief(result.swarmState.agents, [], []), /Critic Rollback critic/);
});

test("scenario 5 — transient recovery and a provider circuit breaker lead to stateless synthesis", async () => {
  let leadTurn = 0;
  const calls = new Map<string, number>();
  let synthesisHistory: unknown;
  const telemetry = makeTelemetry();
  const events: ChatProgressEvent[] = [];
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ signal }) {
      leadTurn += 1;
      if (leadTurn === 1)
        return toolTurn([
          {
            id: "one",
            name: "spawn_agent",
            input: { title: "Agent One", objective: "Check recovery behavior." },
          },
          {
            id: "two",
            name: "spawn_agent",
            input: { title: "Agent Two", objective: "Check provider availability." },
          },
          {
            id: "three",
            name: "spawn_agent",
            input: { title: "Agent Three", objective: "Check provider stability." },
          },
        ]);
      return await new Promise<SwarmToolTurnResult>((resolve) => {
        signal.addEventListener(
          "abort",
          () =>
            resolve(
              toolTurn([
                {
                  id: "late-spawn",
                  name: "spawn_agent",
                  input: { title: "Extra", objective: "Do another check." },
                },
                {
                  id: "late-followup",
                  name: "send_input",
                  input: { agentId: "eval-run-dynamic-1", message: "Try once more." },
                },
              ])
            ),
          { once: true }
        );
      });
    },
  };
  const startedAt = Date.now();
  const { result } = await runEval({
    adapter,
    telemetry,
    events,
    generateChat: async (params) => {
      const agentName =
        ["Agent One", "Agent Two", "Agent Three"].find((name) =>
          params.systemInstruction.includes(name)
        ) ?? "unknown";
      const count = (calls.get(agentName) ?? 0) + 1;
      calls.set(agentName, count);
      if (agentName === "Agent One" && count > 1)
        return {
          text: specialistEnvelope({
            conclusion: "The agent recovered after the transient response.",
          }),
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
        };
      throw new Error("Provider API error (503): temporary outage");
    },
    generateChatStream: async (params, onDelta) => {
      synthesisHistory = params.messages;
      onDelta("Settled findings are summarized without further provider calls.");
      return {
        text: "Settled findings are summarized without further provider calls.",
        modelUsed: "gemini-3.8-flash",
        providerUsed: "google",
      };
    },
  });
  assert.equal(telemetry.subagentRetries, 5);
  assert.equal(telemetry.circuitBreakerTripped, true);
  assert.equal(
    result.swarmState.agents.length,
    3,
    "the post-trip spawn must not start another specialist"
  );
  assert.equal(telemetry.dynamicSpawns, 3);
  assert.equal(
    telemetry.followupCalls ?? 0,
    0,
    "the post-trip follow-up must not start another turn"
  );
  assert.deepEqual(synthesisHistory, [{ role: "user", content: "Assess this decision." }]);
  assert.ok(!JSON.stringify(synthesisHistory).includes("tool_use"));
  assert.ok(
    events.some(
      (event) =>
        event.type === "activity" &&
        event.summary === "Switched to direct synthesis after provider errors"
    )
  );
  assert.ok(
    Date.now() - startedAt < 5_000,
    "retry and circuit path should leave the synthesis reserve intact"
  );
  assert.equal(calls.get("Agent One"), 2);
  assert.ok(
    [...calls.entries()].filter(([name]) => name !== "Agent One").every(([, count]) => count <= 3)
  );
});

test("scenario 6 — prior digest continuity, duplicate and stalled guards, and telemetry privacy", async () => {
  const sentinel = "PRIVACY_CANARY_PRIOR_DIGEST_6f3a";
  const turnOneAdapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages }) {
      const previous = messages.some((message) => Array.isArray(message.content));
      if (!previous)
        return toolTurn([
          {
            id: "save-note",
            name: "share_note",
            input: { topic: "Continuity", decision: sentinel },
          },
        ]);
      return {
        text: "The first run established a durable constraint.",
        toolCalls: [],
        stopReason: "end_turn",
        usage: null,
      };
    },
  };
  const firstTurn = await runEval({ adapter: turnOneAdapter });
  const priorDigest = firstTurn.result.swarmState.digest;
  assert.ok(priorDigest?.agreedDecisions.some((item) => item.decision === sentinel));

  let leadTurn = 0;
  let systemPrompt = "";
  let duplicateResult: Record<string, unknown> | undefined;
  let stalledWait: Record<string, unknown> | undefined;
  const secondTelemetry = makeTelemetry();
  const adapter: SwarmToolTurnAdapter = {
    providerId: "google",
    modelUsed: "gemini-3.8-flash",
    async runToolTurn({ messages, systemPrompt: prompt }) {
      leadTurn += 1;
      systemPrompt = prompt;
      if (leadTurn === 1)
        return toolTurn([
          {
            id: "spawn-one",
            name: "spawn_agent",
            input: {
              title: "Constraint reviewer",
              archetype: "analyst",
              objective: "Recheck the carried-forward deployment constraint.",
            },
          },
          {
            id: "spawn-duplicate",
            name: "spawn_agent",
            input: {
              title: "Duplicate reviewer",
              archetype: "analyst",
              objective: "Recheck the carried-forward deployment constraint.",
            },
          },
        ]);
      if (leadTurn === 2)
        return toolTurn([
          { id: "wait-before-followup", name: "wait_agent", input: { mode: "all" } },
        ]);
      if (leadTurn === 3) {
        duplicateResult = parsedToolResults(messages).find(
          (item) => item["status"] === "duplicate_objective"
        );
        return toolTurn([
          {
            id: "repeat",
            name: "send_input",
            input: {
              agentId: "eval-run-dynamic-1",
              message: "Recheck the carried-forward deployment constraint.",
            },
          },
        ]);
      }
      if (leadTurn === 4)
        return toolTurn([
          { id: "wait-after-followup", name: "wait_agent", input: { mode: "all" } },
        ]);
      stalledWait = parsedToolResults(messages).at(-1);
      return {
        text: "The carried-forward deployment constraint remains unchanged.",
        toolCalls: [],
        stopReason: "end_turn",
        usage: null,
      };
    },
  };
  const secondTurn = await runEval({
    adapter,
    ...(priorDigest ? { priorDigest } : {}),
    telemetry: secondTelemetry,
    userMessage: "Continue the earlier work and verify the constraint.",
    generateChat: async () => ({
      text: specialistEnvelope({
        confidence: "medium",
        conclusion: "Deploy only after rollback ownership is confirmed.",
        keyPoints: [
          {
            claim: "Deploy only after rollback ownership is confirmed.",
            basis: "reasoning",
            confidence: "medium",
          },
        ],
      }),
      modelUsed: "gemini-3.8-flash",
      providerUsed: "google",
    }),
  });
  assert.ok(systemPrompt.includes("[Prior Multi-Agent Context"));
  assert.ok(
    systemPrompt.length <= 1_600 + 1_000,
    "the prior digest block is bounded inside the lead prompt"
  );
  assert.equal(secondTelemetry.priorDigestReused, true);
  assert.equal(secondTelemetry.duplicateSpawnsBlocked, 1);
  assert.equal(duplicateResult?.["existingAgentId"], "eval-run-dynamic-1");
  assert.ok(
    (stalledWait?.["coordinationHints"] as Array<Record<string, unknown>>)?.some(
      (hint) => hint["type"] === "convergence_stalled"
    )
  );
  assert.equal(secondTelemetry.stalledFollowupsDetected, 1);
  assert.equal(JSON.stringify(secondTelemetry).includes(sentinel), false);
  assert.equal(secondTurn.telemetry.priorDigestReused, true);
});

test("eval: end-to-end queued partial DAG, peer board, scratch artifact handoff, and cross-turn resume", async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "eval-dag-scratch-"));
  const previousBaseDir = process.env["SANDBOX_BASE_DIR"];
  process.env["SANDBOX_BASE_DIR"] = base;
  try {
    let leadTurn = 0;
    let analystScratchRead = "";
    let analystSawGap = false;
    const telemetry1 = makeTelemetry();

    const firstTurn = await runEval({
      conversationId: "eval-conv-1",
      telemetry: telemetry1,
      adapter: {
        providerId: "google",
        modelUsed: "gemini-3.8-flash",
        async runToolTurn() {
          leadTurn += 1;
          if (leadTurn === 1) {
            return toolTurn([
              {
                id: "sp-1",
                name: "spawn_agent",
                input: { title: "Tier Author", archetype: "explorer", objective: "Draft tiers." },
              },
              {
                id: "sp-2",
                name: "spawn_agent",
                input: { title: "Quota Probe", archetype: "explorer", objective: "Probe quotas." },
              },
              {
                id: "sp-3",
                name: "spawn_agent",
                input: {
                  title: "Synthesis Critic",
                  archetype: "critic",
                  objective: "Audit tiers despite missing quota probe.",
                  handoffFrom: ["eval-run-dynamic-1", "eval-run-dynamic-2"],
                  allowPartialHandoff: true,
                },
              },
            ]);
          }
          if (leadTurn === 2) {
            return toolTurn([{ id: "wt-1", name: "wait_agent", input: { mode: "all" } }]);
          }
          return {
            text: "Turn 1 DAG complete.",
            toolCalls: [],
            stopReason: "end_turn",
            usage: null,
          };
        },
      },
      runAgentSession: async ({ agentId, params, extraTools }) => {
        const ctx = {
          signal: params.signal ?? new AbortController().signal,
          runId: "eval",
          slotIndex: 0,
        };
        await new Promise((resolve) => setTimeout(resolve, 5));
        if (agentId === "eval-run-dynamic-2") {
          throw new Error("Quota API unavailable");
        }
        if (agentId === "eval-run-dynamic-1") {
          await extraTools
            ?.find((t) => t.name === "post_note")
            ?.execute({ topic: "Tiers", content: "Uploaded tiers.md", kind: "decision" }, ctx);
          await extraTools
            ?.find((t) => t.name === "write_scratch")
            ?.execute({ path: "tiers.md", content: "| Plan | Price |\n| Pro | $29 |\n" }, ctx);
          return {
            text: specialistEnvelope({
              headline: "Tier Author saved tiers.md.",
              conclusion: "Pro plan is $29.",
            }),
            modelUsed: "gemini-3.8-flash",
            providerUsed: "google",
          };
        }
        analystSawGap = params.systemInstruction.includes("[Partial Handoff Coverage Gap]");
        const readRes = (await extraTools
          ?.find((t) => t.name === "read_scratch")
          ?.execute({ path: "tiers.md", fromAgentId: "eval-run-dynamic-1" }, ctx)) as Record<
          string,
          unknown
        >;
        analystScratchRead = String(readRes["excerpt"] ?? "");
        return {
          text: specialistEnvelope({
            headline: "Critic audited tiers.md with quota caveat.",
            conclusion: "Verified $29 Pro plan; quota unverified.",
          }),
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
        };
      },
    });

    assert.equal(analystSawGap, true);
    assert.equal(analystScratchRead.includes("| Pro | $29 |"), true);
    assert.equal(telemetry1.queuedHandoffs, 1);
    assert.equal(telemetry1.peerBoardNotes, 1);
    assert.equal(telemetry1.scratchWrites, 1);

    const priorContext = await loadPriorSwarmContext(
      {
        async get() {
          return {
            messages: [
              { role: "assistant", metadata: { swarmState: firstTurn.result.swarmState } },
            ],
          };
        },
      },
      "user-1",
      "eval-conv-1"
    );
    assert.ok(priorContext.threads.some((t) => t.priorAgentId === "eval-run-dynamic-3"));

    const telemetry2 = makeTelemetry();
    let lead2Turn = 0;
    let resumedSystemPrompt = "";
    const secondTurn = await runEval({
      conversationId: "eval-conv-1",
      ...(priorContext.digest ? { priorDigest: priorContext.digest } : {}),
      priorThreads: priorContext.threads,
      telemetry: telemetry2,
      adapter: {
        providerId: "google",
        modelUsed: "gemini-3.8-flash",
        async runToolTurn() {
          lead2Turn += 1;
          if (lead2Turn === 1) {
            return toolTurn([
              {
                id: "resume-3",
                name: "spawn_agent",
                input: {
                  title: "Synthesis Critic Follow-up",
                  objective: "Verify quota resolution now.",
                  resumeFromAgentId: "eval-run-dynamic-3",
                },
              },
            ]);
          }
          if (lead2Turn === 2) {
            return toolTurn([{ id: "wt-2", name: "wait_agent", input: { mode: "all" } }]);
          }
          return {
            text: "Turn 2 resumed cleanly.",
            toolCalls: [],
            stopReason: "end_turn",
            usage: null,
          };
        },
      },
      runAgentSession: async ({ params }) => {
        resumedSystemPrompt = params.systemInstruction;
        return {
          text: specialistEnvelope({
            headline: "Follow-up complete.",
            conclusion: "Quota resolved cleanly.",
          }),
          modelUsed: "gemini-3.8-flash",
          providerUsed: "google",
        };
      },
    });

    assert.equal(resumedSystemPrompt.includes("[Resumed Prior Turn Context"), true);
    assert.equal(telemetry2.resumedThreads, 1);
    assert.equal(secondTurn.result.text, "Turn 2 resumed cleanly.");
  } finally {
    await fs.rm(base, { recursive: true, force: true });
    if (previousBaseDir === undefined) delete process.env["SANDBOX_BASE_DIR"];
    else process.env["SANDBOX_BASE_DIR"] = previousBaseDir;
  }
});
