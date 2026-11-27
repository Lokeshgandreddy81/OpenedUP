import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

test("agent activity shows compact delegation rows and the completed thinking time", async () => {
  registerHooks({
    load(url, context, nextLoad) {
      if (url.endsWith("katex/dist/katex.min.css")) {
        return { format: "module", source: "export default {};", shortCircuit: true };
      }
      return nextLoad(url, context);
    },
  });

  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const markup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: {
        swarmId: "run-1",
        goal: "Review the release plan",
        phase: "completed",
        agents: [
          {
            id: "reviewer",
            name: "Release reviewer",
            role: "Risk review",
            objective: "Find release-blocking risks.",
            status: "completed",
            reviewStatus: "not_required",
            summary: "## Findings\n\n- Confirm the rollback path is **tested**.",
          },
        ],
        messages: [],
        toolEvents: [],
      },
      elapsedSeconds: 12,
    })
  );

  assert.match(markup, /General/);
  assert.match(markup, /Release reviewer/);
  assert.match(markup, /Thought for 12s/);
  assert.match(markup, /1 subagents/);
  assert.doesNotMatch(markup, /Agent report|Tool activity|Assigned work/);
});

test("agent panel labels failed and cancelled terminal runs honestly", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const state = {
    swarmId: "run-terminal",
    goal: "Review deployment readiness",
    agents: [],
    messages: [],
    toolEvents: [],
  };
  const failedMarkup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: { ...state, phase: "failed" },
    })
  );
  const cancelledMarkup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: { ...state, phase: "cancelled" },
    })
  );
  assert.match(failedMarkup, />Failed</);
  assert.match(cancelledMarkup, />Cancelled</);
});
