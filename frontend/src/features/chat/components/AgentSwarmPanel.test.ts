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
  assert.doesNotMatch(markup, /agent-swarm-cell-active/);
});

test("active agent marks follow running and peer-review states only", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const agent = {
    id: "architecture",
    name: "Architecture specialist analysis",
    role: "Architecture",
    objective: "Assess the current design.",
    status: "running" as const,
  };
  const render = (status: "running" | "completed", reviewStatus?: "pending" | "completed") =>
    renderToStaticMarkup(
      createElement(AgentSwarmPanel, {
        swarm: {
          swarmId: "run-active",
          goal: "Assess the system",
          phase: "spawning",
          agents: [{ ...agent, status, ...(reviewStatus ? { reviewStatus } : {}) }],
          messages: [],
          toolEvents: [],
        },
        elapsedSeconds: 4,
      })
    );

  const runningMarkup = render("running");
  assert.match(runningMarkup, /data-agent-status="running"/);
  assert.match(runningMarkup, /aria-label="Architecture specialist analysis, Working"/);
  assert.match(runningMarkup, /agent-swarm-cell-active/);

  const reviewingMarkup = render("completed", "pending");
  assert.match(reviewingMarkup, /data-review-status="pending"/);
  assert.match(reviewingMarkup, /aria-label="Architecture specialist analysis, Reviewing"/);
  assert.match(reviewingMarkup, /agent-swarm-cell-active/);

  const completeMarkup = render("completed", "completed");
  assert.doesNotMatch(completeMarkup, /agent-swarm-cell-active/);
});

test("empty planning state stays quiet and partial failures remain visible at completion", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const base = {
    swarmId: "run-partial",
    goal: "Assess the system",
    agents: [],
    messages: [],
    toolEvents: [],
  };
  const planningMarkup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: { ...base, phase: "planning" },
    })
  );
  assert.match(planningMarkup, /Planning agents/);
  assert.doesNotMatch(planningMarkup, /animate-ping|agent-swarm-cell-active/);

  const partialMarkup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: {
        ...base,
        phase: "completed",
        agents: [
          {
            id: "architecture",
            name: "Architecture specialist analysis",
            role: "Architecture",
            objective: "Assess the current design.",
            status: "completed",
          },
          {
            id: "security",
            name: "Security specialist analysis",
            role: "Security",
            objective: "Review risks.",
            status: "failed",
          },
        ],
      },
      elapsedSeconds: 9,
    })
  );
  assert.match(partialMarkup, /Thought for 9s · 1 failed/);
  assert.match(partialMarkup, /aria-label="Failed"/);

  const stoppedMarkup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: {
        ...base,
        phase: "cancelled",
        agents: [
          {
            id: "architecture",
            name: "Architecture specialist analysis",
            role: "Architecture",
            objective: "Assess the current design.",
            status: "completed",
          },
          {
            id: "security",
            name: "Security specialist analysis",
            role: "Security",
            objective: "Review risks.",
            status: "cancelled",
          },
        ],
      },
    })
  );
  assert.match(stoppedMarkup, /Cancelled · 1 complete/);
  assert.match(stoppedMarkup, /role="status">Stopped</);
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
