import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

test("agent reports render Markdown without announcing guessed completion percentages", async () => {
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
        planningFallback: true,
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
        toolEvents: [
          {
            id: "search-1",
            agentId: "reviewer",
            toolName: "Search",
            status: "completed",
            summary: "Checked current release notes.",
            durationMs: 240,
          },
        ],
      },
      isArchived: true,
    })
  );

  assert.match(markup, /<h[2-6][^>]*>Findings<\/h[2-6]>/);
  assert.match(markup, /<ul>/);
  assert.match(markup, /<strong>tested<\/strong>/);
  assert.match(markup, /Default plan used/);
  assert.match(markup, /Tool activity/);
  assert.match(markup, /Checked current release notes/);
  assert.doesNotMatch(markup, /role="progressbar"|aria-valuenow=/);
  assert.doesNotMatch(markup, /speech-playback-control/);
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
      isArchived: true,
    })
  );
  const cancelledMarkup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: { ...state, phase: "cancelled" },
      isArchived: true,
    })
  );
  assert.match(failedMarkup, /Run failed/);
  assert.match(cancelledMarkup, /Run cancelled/);
});
