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
