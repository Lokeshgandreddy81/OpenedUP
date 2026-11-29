import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import type { ChatSubagentNode, ChatSwarmState } from "@charan-interiors/contracts";
import { AgentSwarmPanel } from "../src/features/chat/components/AgentSwarmPanel";
import { SubagentLifecycleDock } from "../src/features/chat/components/SubagentLifecycleDock";

function Fixture() {
  const [agents, setAgents] = useState<ChatSubagentNode[]>([]);
  const [phase, setPhase] = useState<ChatSwarmState["phase"]>("planning");
  const [selected, setSelected] = useState("");
  const swarm: ChatSwarmState = {
    swarmId: "lifecycle-fixture",
    goal: "Compare launch options",
    phase,
    agents,
    messages: [],
    toolEvents: [],
  };

  return (
    <main className="mx-auto max-w-3xl space-y-8 bg-white p-8 pb-36 text-neutral-900">
      <h1>Subagent lifecycle fixture</h1>
      <div className="flex gap-3">
        <button
          type="button"
          data-testid="start-agents"
          className="rounded border px-3 py-2"
          onClick={() => {
            const startedAt = Date.now();
            setAgents([
              {
                id: "explorer-one",
                name: "Cache review",
                role: "Specialist",
                archetype: "explorer",
                objective: "Review cache options",
                status: "running",
                startedAt,
              },
              {
                id: "analyst-two",
                name: "Index review",
                role: "Specialist",
                archetype: "analyst",
                objective: "Review database indexing",
                status: "running",
                startedAt,
              },
            ]);
            setPhase("deliberating");
          }}
        >
          Start agents
        </button>
        <button
          type="button"
          data-testid="finish-sibling"
          className="rounded border px-3 py-2"
          onClick={() => {
            setAgents((current) =>
              current.map((agent) => ({
                ...agent,
                status: "completed",
                durationMs: Date.now() - (agent.startedAt ?? Date.now()),
                summary: `${agent.name} findings are ready.`,
              }))
            );
            setPhase("completed");
          }}
        >
          Finish remaining agents
        </button>
      </div>
      <p data-testid="selected-agent">{selected}</p>
      <AgentSwarmPanel swarm={swarm} />
      {agents.some((agent) => agent.status === "running") && (
        <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-3xl bg-gradient-to-t from-white via-white/95 to-transparent px-8 pb-5 pt-3">
          <SubagentLifecycleDock
            swarmId={swarm.swarmId}
            agents={agents}
            onSelectAgent={(agentId) => setSelected(agentId)}
            onCancelAgent={async (_swarmId, agentId) => {
              setAgents((current) =>
                current.map((agent) =>
                  agent.id === agentId
                    ? { ...agent, status: "cancelled", summary: "Stopped by user" }
                    : agent
                )
              );
              return true;
            }}
          />
          <div
            aria-label="Message composer fixture"
            className="mt-2 rounded-2xl border border-neutral-200 bg-white px-4 py-4 text-sm text-neutral-400 shadow-sm"
          >
            Ask anything…
          </div>
        </div>
      )}
    </main>
  );
}

export function mountAgentSwarmLifecycleFixture(container: HTMLElement) {
  createRoot(container).render(<Fixture />);
}
