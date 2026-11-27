import test from "node:test";
import assert from "node:assert/strict";
import type { ChatProgressEvent, ChatRequest } from "@charan-interiors/contracts";
import { runAgentSwarmOrchestration, shouldActivateAgentSwarm } from "./agentSwarmOrchestrator.js";

function makeRequest(overrides?: Partial<ChatRequest>): ChatRequest {
  return {
    model: "gemini-3.8-flash",
    messages: [{ role: "user", content: "Explain Raft consensus." }],
    ...overrides,
  };
}

test("shouldActivateAgentSwarm activates on explicit swarm/subagent prompts and respects swarmMode/voice", () => {
  assert.equal(shouldActivateAgentSwarm(makeRequest()), false);
  assert.equal(
    shouldActivateAgentSwarm(
      makeRequest({
        messages: [
          {
            role: "user",
            content:
              "Release a swarm of specialist agents to explain Raft vs PBFT and debate edge cases.",
          },
        ],
      })
    ),
    true
  );
  assert.equal(shouldActivateAgentSwarm(makeRequest({ swarmMode: "swarm" })), true);
  assert.equal(
    shouldActivateAgentSwarm(
      makeRequest({
        swarmMode: "off",
        messages: [{ role: "user", content: "Release a swarm of agents" }],
      })
    ),
    false
  );
  assert.equal(
    shouldActivateAgentSwarm(makeRequest({ swarmMode: "swarm", promptTier: "voice" })),
    false
  );
});

test("runAgentSwarmOrchestration decomposes, executes specialists in parallel, coordinates Round 2, and streams synthesis", async () => {
  const events: ChatProgressEvent[] = [];
  const deltas: string[] = [];
  let callCount = 0;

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
        if (params.systemInstruction.includes("Swarm Coordinator")) {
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
      generateChatStream: async (_params, onDelta) => {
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

  // 1 planner + 2 Round 1 specialists + 2 Round 2 coordination = 5 generateChat calls
  assert.equal(callCount, 5);
  assert.equal(result.text, "Synthesized consensus answer.");
  assert.equal(deltas.join(""), "Synthesized consensus answer.");
  assert.equal(result.swarmState.phase, "completed");
  assert.equal(result.swarmState.agents.length, 2);
  assert.ok(result.swarmState.agents.every((a) => a.status === "completed"));
  assert.ok(result.swarmState.agents.every((a) => a.reviewStatus === "completed"));
  assert.ok(result.swarmState.agents.every((a) => a.summary?.startsWith("Specialist brief for")));
  // 2 Round 1 messages + 2 Round 2 inter-agent coordination messages
  assert.equal(result.swarmState.messages.length, 4);
  assert.equal(result.swarmState.messages.filter((m) => m.round === 2).length, 2);
  const swarmStartedEvents = events.filter((e) => e.type === "swarm_started");
  assert.equal(swarmStartedEvents.length, 2);
  assert.equal(
    swarmStartedEvents[0]?.type === "swarm_started" ? swarmStartedEvents[0].agents.length : -1,
    0
  );
  assert.equal(
    swarmStartedEvents[1]?.type === "swarm_started" ? swarmStartedEvents[1].agents.length : -1,
    2
  );
  assert.ok(events.some((e) => e.type === "swarm_phase" && e.phase === "deliberating"));
  assert.ok(events.some((e) => e.type === "swarm_phase" && e.phase === "completed"));
});

test("runAgentSwarmOrchestration reports failed peer reviews instead of presenting them as completed", async () => {
  const result = await runAgentSwarmOrchestration({
    payload: makeRequest({ swarmMode: "swarm" }),
    baseParams: { modelId: "gemini-3.8-flash" },
    systemInstruction: "You are Sara.",
    deps: {
      generateChat: async (params) => {
        if (params.systemInstruction.includes("Swarm Coordinator")) {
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
          if (params.systemInstruction.includes('"Architect"')) throw new Error("Provider timeout");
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
        if (params.systemInstruction.includes("Swarm Coordinator")) {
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
          if (params.systemInstruction.includes('"Architect"'))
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
        if (params.systemInstruction.includes("Swarm Coordinator")) {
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
        if (params.systemInstruction.includes('"Architect"')) {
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
  assert.equal(result.swarmState.messages[0]?.content, "Specialist findings.");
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
        if (params.systemInstruction.includes("Swarm Coordinator")) {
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
