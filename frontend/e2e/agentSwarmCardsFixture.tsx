import React from "react";
import { createRoot } from "react-dom/client";
import type { ChatSwarmState } from "@charan-interiors/contracts";
import { AgentSwarmPanel } from "../src/features/chat/components/AgentSwarmPanel";

const examples: Array<{ label: string; swarm: ChatSwarmState }> = [
  {
    label: "Live tool activity",
    swarm: {
      swarmId: "live-tools",
      goal: "Inspect workspace files",
      phase: "deliberating",
      toolsAvailable: true,
      agents: [
        {
          id: "reader",
          name: "Workspace reader",
          role: "Reader",
          objective: "Inspect the project plan.",
          status: "running",
        },
      ],
      messages: [],
      toolEvents: [
        {
          id: "live-tools-tool-reader",
          agentId: "reader",
          toolName: "search_files",
          status: "running",
          summary: "Searching workspace",
        },
      ],
    },
  },
  {
    label: "Settled tool summary",
    swarm: {
      swarmId: "settled-tools",
      goal: "Inspect workspace files",
      phase: "completed",
      toolsAvailable: true,
      agents: [
        {
          id: "reader",
          name: "Workspace reader",
          role: "Reader",
          objective: "Inspect the project plan.",
          status: "completed",
          toolSummary: { calls: 3, grounded: 2, partialEvidence: false },
        },
      ],
      messages: [],
      toolEvents: [],
    },
  },
  {
    label: "Legacy tool-less archive",
    swarm: {
      swarmId: "legacy-run",
      goal: "Analyze the project",
      phase: "completed",
      agents: [
        {
          id: "analyst",
          name: "Project analyst",
          role: "Analyst",
          objective: "Review the original request.",
          status: "completed",
          summary: "The earlier run did not include tool summaries.",
        },
      ],
      messages: [],
      toolEvents: [],
    },
  },
];

export function mountAgentSwarmCardsFixture(container: HTMLElement): void {
  createRoot(container).render(
    <main className="mx-auto max-w-3xl space-y-8 bg-white p-8 text-neutral-900">
      <h1 className="font-serif text-2xl">Agent coordination cards</h1>
      {examples.map(({ label, swarm }) => (
        <section key={label} aria-label={label} className="border-b border-neutral-200 pb-5">
          <h2 className="mb-3 text-sm font-medium text-neutral-500">{label}</h2>
          <AgentSwarmPanel swarm={swarm} />
        </section>
      ))}
    </main>
  );
}
