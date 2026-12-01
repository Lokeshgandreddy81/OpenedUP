import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { ChatSwarmState } from "@charan-interiors/contracts";

const { AgentInspectorDrawer } = await import("./AgentInspectorDrawer.js");

test("agent preview retains specialist findings, handoff lineage, and its takeaway", () => {
  const swarm: ChatSwarmState = {
    swarmId: "review-run",
    goal: "Review the cache plan",
    phase: "completed",
    agents: [
      {
        id: "cache-reviewer",
        name: "Cache reviewer",
        role: "Performance analyst",
        archetype: "analyst",
        objective: "Review invalidation and memory costs.",
        handoffFrom: ["coordinator"],
        status: "completed",
        durationMs: 65_000,
        specialistResult: {
          confidence: "high",
          unverifiedAssumptionsCount: 0,
          hasBlockingGap: false,
          axisPosition: null,
          headline: "Keep invalidation explicit",
          conclusion: "Explicit invalidation keeps cache behavior predictable.",
          keyPoints: [
            { claim: "Invalidate on writes.", basis: "reasoning", confidence: "high" },
          ],
          assumptions: ["Writes are observable."],
          gaps: ["Measure cold starts."],
          parseStatus: "strict_json",
        },
      },
    ],
    messages: [],
    toolEvents: [],
    digest: {
      agreedDecisions: [],
      unresolvedCaveats: [],
      agentTakeaways: [
        { title: "Cache reviewer", archetype: "analyst", takeaway: "Keep invalidation explicit." },
      ],
    },
  };
  const markup = renderToStaticMarkup(
    createElement(AgentInspectorDrawer, {
      swarm,
      agent: swarm.agents[0]!,
      onClose: () => undefined,
    })
  );

  assert.match(markup, /data-component="subagent-bar"/);
  assert.match(markup, />Complete</);
  assert.match(markup, /1m 05s/);
  assert.match(markup, />analyst</);
  assert.match(markup, /aria-label="Back to chat"/);
  assert.match(markup, /Handoff lineage/);
  assert.match(markup, /Coordinator/);
  assert.match(markup, /Explicit invalidation keeps cache behavior predictable\./);
  assert.match(markup, /Invalidate on writes\./);
  assert.match(markup, /reasoning · high/);
  assert.match(markup, /Measure cold starts\./);
  assert.match(markup, /Keep invalidation explicit\./);
});

test("queued specialists render Queued status and Stop agent action", () => {
  const swarm: ChatSwarmState = {
    swarmId: "swarm-queued-1",
    goal: "Run sequential pipeline",
    phase: "handoffs",
    agents: [
      {
        id: "agent-upstream",
        name: "Upstream Researcher",
        role: "Specialist",
        objective: "Gather facts",
        status: "running",
      },
      {
        id: "agent-queued",
        name: "Downstream Reviewer",
        role: "Specialist",
        objective: "Review facts",
        handoffFrom: ["agent-upstream"],
        status: "queued",
        summary: "Queued behind 1 upstream specialist.",
      },
    ],
    messages: [],
    toolEvents: [],
  };

  const markup = renderToStaticMarkup(
    createElement(AgentInspectorDrawer, {
      swarm,
      agent: swarm.agents[1]!,
      onClose: () => {},
      onCancelAgent: async () => true,
    })
  );

  assert.match(markup, />Queued</);
  assert.match(markup, />Stop agent</);
});

test("takeaways remain isolated across peers with matching or missing archetypes", () => {
  const swarm: ChatSwarmState = {
    swarmId: "swarm-isolation-1",
    goal: "Compare findings",
    phase: "completed",
    agents: [
      {
        id: "peer-1",
        name: "Researcher Alpha",
        role: "Specialist",
        objective: "Check pricing",
        archetype: "explorer",
        status: "completed",
        summary: "Pricing analyzed.",
      },
      {
        id: "peer-2",
        name: "Researcher Beta",
        role: "Specialist",
        objective: "Check limits",
        archetype: "explorer",
        status: "completed",
        summary: "Limits analyzed.",
      },
      {
        id: "no-arch-1",
        name: "Custom Lead",
        role: "Specialist",
        objective: "Misc task",
        status: "completed",
        summary: "Custom done.",
      },
    ],
    messages: [],
    toolEvents: [],
    digest: {
      agreedDecisions: [],
      agentTakeaways: [
        { title: "Researcher Alpha", archetype: "explorer", takeaway: "ALPHA_ONLY_TAKEAWAY" },
        { title: "Another Unnamed Agent", takeaway: "OTHER_NO_ARCH_TAKEAWAY" },
      ],
      unresolvedCaveats: [],
    },
  };

  const peerBetaMarkup = renderToStaticMarkup(
    createElement(AgentInspectorDrawer, {
      swarm,
      agent: swarm.agents[1]!,
      onClose: () => {},
    })
  );
  assert.doesNotMatch(peerBetaMarkup, /ALPHA_ONLY_TAKEAWAY/);

  const noArchMarkup = renderToStaticMarkup(
    createElement(AgentInspectorDrawer, {
      swarm,
      agent: swarm.agents[2]!,
      onClose: () => {},
    })
  );
  assert.doesNotMatch(noArchMarkup, /OTHER_NO_ARCH_TAKEAWAY/);
});
