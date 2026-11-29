import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

test("completed agent activity keeps a compact handoff history control", async () => {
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
            delegatedInstruction: "Review rollback and release risks.",
            status: "completed",
            reviewStatus: "not_required",
            summary:
              "## Findings\n\n- Confirm the rollback path is **tested**.\n\n| Check | Status |\n| --- | --- |\n| Rollback | Ready |\n\n**Specialist Brief: iPhone 16 Pro**\n\nAs the iPhone Specialist, here is the verified analysis centered on the **iPhone 16 Pro**:\n\n*  **Pricing:** Starts at **$999** for the 128GB baseline model.\n*  **Camera Quality:** Equipped with a 48MP Fusion main camera and 5x telephoto zoom.\n*  **Battery Life:** Rated for up to 27 hours of local video playback.\n\n**Unverified / Caveats:** Exact battery capacity figures are not published.",
          },
        ],
        delegatedContext: [{ role: "user", content: "Review the release plan." }],
        toolsAvailable: false,
        messages: [
          {
            id: "review-handoff",
            from: "reviewer",
            to: "coordinator",
            round: 2,
            content: "Verify rollback readiness before release.",
            status: "completed",
          },
        ],
        toolEvents: [],
      },
      elapsedSeconds: 12,
    })
  );

  assert.match(markup, /Release reviewer/);
  assert.match(markup, /Thought for 12s/);
  assert.match(markup, /1 handoff/);
  assert.match(markup, /1 subagent/);
  assert.match(markup, /<button[^>]*data-testid="chat-agent-row"/);
  assert.match(markup, /Find release-blocking risks\./);
  assert.doesNotMatch(markup, /Prompt sent|Review rollback and release risks\.|User context/);
  assert.match(markup, /Output/);
  assert.match(markup, /<h3[^>]*>Findings<\/h3>/);
  assert.match(markup, /<strong>tested<\/strong>/);
  assert.match(markup, /<ul><li>/);
  assert.match(markup, /assistant-markdown-table/);
  assert.match(markup, /<strong>Specialist Brief: iPhone 16 Pro<\/strong>/);
  assert.match(markup, /<li><strong>Pricing:<\/strong> Starts at <strong>\$999<\/strong>/);
  assert.match(markup, /<strong>Unverified \/ Caveats:<\/strong>/);
  assert.doesNotMatch(markup, /<pre[^>]*>## Findings/);
  assert.doesNotMatch(markup, /\*\*/);
  assert.match(markup, />Review coordination</);
  assert.doesNotMatch(
    markup,
    /aria-label="Agent coordination"|Release reviewer → Sara|Verify rollback readiness before release\./
  );
  assert.match(markup, /class="space-y-1\.5 pt-2" aria-label="Subagents"/);
  assert.match(markup, /px-2\.5 py-1\.5 text-left text-sm text-neutral-900/);
  assert.doesNotMatch(markup, /Tool activity|Tools are not connected/);
  assert.doesNotMatch(markup, /chat-agent-tool-summary/);
  assert.match(markup, />General</);
  assert.doesNotMatch(markup, /agent-swarm-cell-active/);
});

test("only running subagents mount the micro matrix and missing archetypes use General", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const markup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: {
        swarmId: "parallel-run",
        goal: "Review the plan",
        phase: "deliberating",
        agents: [
          { id: "one", name: "Explorer task", role: "Explore", objective: "Inspect.", archetype: "explorer", status: "running" },
          { id: "two", name: "Finished task", role: "Review", objective: "Review.", status: "completed" },
        ],
        messages: [],
        toolEvents: [],
      },
    })
  );
  assert.equal((markup.match(/data-testid="subagent-matrix-indicator"/g) ?? []).length, 2);
  assert.match(markup, /class="subagent-matrix-slot subagent-matrix-slot-gap-10" data-running="false"/);
  assert.equal((markup.match(/role="img"/g) ?? []).length, 0);
  assert.match(markup, />Explorer</);
  assert.match(markup, />General</);
});

test("agent activity hides delegated context and all unstructured fallback prose", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const markup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: {
        swarmId: "private-agent-context",
        goal: "Review a plan",
        phase: "completed",
        agents: [
          {
            id: "critic",
            name: "Critic",
            role: "Review",
            objective: "Review the proposed plan.",
            delegatedInstruction: "PRIVATE_DELEGATED_INSTRUCTION",
            status: "completed",
            specialistResult: {
              confidence: "low",
              unverifiedAssumptionsCount: 1,
              hasBlockingGap: false,
              axisPosition: null,
              headline: "Review complete",
              conclusion: "Structured conclusion",
              keyPoints: [],
              assumptions: [],
              gaps: [],
              parseStatus: "prose_fallback",
              rawFallbackText: "PRIVATE_RAW_FALLBACK",
            },
          },
        ],
        delegatedContext: [{ role: "user", content: "PRIVATE_DELEGATED_CONTEXT" }],
        messages: [
          {
            id: "decision-1",
            from: "critic",
            to: "Sara",
            round: 1,
            kind: "decision",
            content: "PRIVATE_COORDINATION_BODY",
          },
        ],
        toolEvents: [],
      },
    })
  );

  assert.match(markup, /Structured findings unavailable/);
  assert.doesNotMatch(
    markup,
    /PRIVATE_DELEGATED_INSTRUCTION|PRIVATE_DELEGATED_CONTEXT|PRIVATE_RAW_FALLBACK|PRIVATE_COORDINATION_BODY|Structured conclusion|Review complete/
  );
});

test("completion summary counts explicit handoffs without treating updates as handoffs", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const markup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: {
        swarmId: "summary-counts",
        goal: "Review a plan",
        phase: "completed",
        agents: [
          { id: "one", name: "Reviewer", role: "Review", objective: "Inspect.", status: "completed" },
        ],
        messages: [
          { id: "update", from: "one", to: "Sara", round: 2, kind: "update", content: "Review complete", status: "completed" },
          { id: "handoff", from: "Sara", to: "one", round: 3, kind: "handoff", content: "Check one risk", status: "completed" },
        ],
        toolEvents: [],
      },
      elapsedSeconds: 5,
    })
  );

  assert.match(markup, /Thought for 5s · 1 handoff/);
  assert.doesNotMatch(markup, /2 handoffs/);
});

test("delegating swarm state shows the running matrix placeholder before subagents arrive", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const markup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: {
        swarmId: "delegating-run",
        goal: "Compare approaches",
        phase: "spawning",
        agents: [],
        messages: [],
        toolEvents: [],
      },
    })
  );

  assert.match(markup, /data-testid="chat-agent-delegating"/);
  assert.match(markup, /Delegating subagents…/);
  assert.match(markup, /data-testid="subagent-matrix-indicator"/);
});

test("recovered specialists show a quiet recovery note on their settled row", async () => {
  registerHooks({
    load(url, context, nextLoad) {
      if (url.endsWith("katex/dist/katex.min.css"))
        return { format: "module", source: "export default {};", shortCircuit: true };
      return nextLoad(url, context);
    },
  });
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const markup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: {
        swarmId: "recovered-run",
        goal: "Check a provider response",
        phase: "completed",
        agents: [
          {
            id: "recovered",
            name: "Recovered reviewer",
            role: "Review",
            objective: "Check the response.",
            status: "completed",
            recoveryStatus: "primary_model",
          },
        ],
        messages: [],
        toolEvents: [],
      },
    })
  );
  assert.match(markup, /Recovered on primary model/);
  assert.match(markup, /data-testid="chat-agent-recovery-status"/);
});

test("dynamic narration and wait checkpoints share the swarm activity rail", async () => {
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
        swarmId: "dynamic-run",
        goal: "Compare provider limits",
        phase: "deliberating",
        agents: [
          {
            id: "dynamic-pricing",
            name: "Pricing vs gateway check",
            role: "Pricing review",
            objective: "Compare current gateway limits.",
            status: "running",
          },
        ],
        messages: [],
        toolEvents: [],
      },
      activities: [
        {
          id: "narration-1",
          kind: "thought",
          summary: "I’ll check pricing and gateway limits in parallel.",
          status: "completed",
        },
        { id: "wait-1", kind: "wait", summary: "Waited", status: "completed" },
        {
          id: "provider-circuit",
          kind: "agent",
          summary: "Switched to direct synthesis after provider errors",
          phase: "synthesizing",
          status: "completed",
        },
      ],
    })
  );

  assert.match(markup, /Pricing vs gateway check/);
  assert.match(markup, /I’ll check pricing and gateway limits in parallel\./);
  assert.match(markup, /Waited/);
  assert.match(markup, /Switched to direct synthesis after provider errors/);
});

test("activity rail starts collapsed once synthesis begins", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const markup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: {
        swarmId: "synthesis-run",
        goal: "Review the rollout",
        phase: "synthesizing",
        agents: [
          {
            id: "critic",
            name: "Risk critic",
            role: "Critic",
            objective: "Find risks.",
            archetype: "critic",
            status: "idle",
          },
        ],
        messages: [],
        toolEvents: [],
      },
    })
  );
  assert.match(markup, /data-open="false" aria-hidden="true"/);
});

test("running specialists show one ephemeral workspace activity line", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const markup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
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
            objective: "Inspect the plan.",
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
    })
  );
  assert.match(markup, /Searching workspace/);
  assert.match(markup, /aria-live="polite"/);
  assert.doesNotMatch(markup, /query-private-sentinel/);
  assert.doesNotMatch(markup, /chat-agent-tool-summary/);
});

test("settled tool summary is compact and legacy cards without it stay quiet", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const markup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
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
            objective: "Inspect the plan.",
            status: "completed",
            toolSummary: { calls: 3, grounded: 2, partialEvidence: false },
          },
          {
            id: "legacy",
            name: "Legacy text agent",
            role: "Analyst",
            objective: "Analyze the question.",
            status: "completed",
          },
          {
            id: "released-reader",
            name: "Released reader",
            role: "Reader",
            objective: "Inspect the project plan.",
            status: "released",
            toolSummary: { calls: 1, grounded: 0, partialEvidence: true },
          },
        ],
        messages: [],
        toolEvents: [],
      },
    })
  );
  assert.match(markup, /3 checks · 2 grounded/);
  assert.match(markup, /data-testid="chat-agent-tool-summary"/);
  assert.equal((markup.match(/data-testid="chat-agent-tool-summary"/g) ?? []).length, 2);
  assert.match(markup, /1 check · partial evidence/);
  assert.doesNotMatch(markup, /Searching workspace/);
});

test("active agent activity shows attributed coordination without raw message bodies", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const markup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: {
        swarmId: "run-coordination",
        goal: "Review the design",
        phase: "deliberating",
        agents: [
          {
            id: "architecture",
            name: "Architecture specialist",
            role: "Architecture",
            objective: "Review the design.",
            status: "running",
          },
          {
            id: "reliability",
            name: "Reliability specialist",
            role: "Reliability",
            objective: "Check the recovery path.",
            status: "running",
          },
        ],
        messages: [
          {
            id: "report-1",
            from: "architecture",
            to: "coordinator",
            round: 1,
            content: "## Initial report | Finding | Status | --- | --- | Recovery | Ready",
            status: "completed",
          },
          {
            id: "handoff-1",
            from: "architecture",
            to: "reliability",
            round: 2,
            content: "Please **validate** failover behavior.",
            status: "completed",
          },
          {
            id: "handoff-2",
            from: "reliability",
            to: "coordinator",
            round: 3,
            content: "I’m checking the recovery path now.",
          },
          {
            id: "handoff-3",
            from: "reliability",
            to: "architecture",
            round: 3,
            content: "Please review the recovery notes.",
            status: "sent",
          },
        ],
        toolEvents: [],
      },
    })
  );

  assert.match(markup, /aria-label="Agent coordination"/);
  assert.match(markup, />Agent coordination</);
  assert.match(markup, /Architecture specialist/);
  assert.match(markup, /Reliability specialist/);
  assert.match(markup, /Coordinator/);
  assert.match(markup, /Peer review/);
  assert.match(markup, /Follow-up/);
  assert.match(markup, /3 handoffs/);
  assert.doesNotMatch(markup, /Initial report|Finding \| Status \|/);
  assert.doesNotMatch(markup, /Initial report|validate.*failover|recovery path now|review the recovery notes/i);
  assert.match(markup, />Reply received</);
  assert.match(markup, />Awaiting reply</);
  assert.doesNotMatch(markup, />Delivered|>Sending|>Shared/);
  assert.doesNotMatch(markup, /rounded-full px-2\.5 py-1 text-xs font-semibold/);
  assert.doesNotMatch(markup, /\*\*/);
});

test("verification issues show their attributed status without raw message text", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const markup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: {
        swarmId: "run-verification",
        goal: "Compare two options",
        phase: "verifying",
        agents: [
          {
            id: "analyst",
            name: "Analyst",
            role: "Review",
            objective: "Compare options.",
            status: "completed",
          },
        ],
        messages: [
          {
            id: "verification-issue",
            from: "verifier",
            to: "coordinator",
            round: 4,
            kind: "verification",
            content: "**Contradiction:** The recommendations conflict.",
          },
        ],
        toolEvents: [],
      },
    })
  );

  assert.match(markup, /Verification issues/);
  assert.match(markup, /Sara’s verifier/);
  assert.doesNotMatch(markup, /Contradiction|recommendations conflict/);
  assert.doesNotMatch(markup, /1 handoff/);
});

test("active coordination attributes Sara's updates and early agent release", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const markup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: {
        swarmId: "run-release",
        goal: "Compare launch costs",
        phase: "deliberating",
        agents: [
          {
            id: "pricing",
            name: "Pricing specialist",
            role: "Pricing",
            objective: "Compare the launch costs.",
            status: "completed",
          },
          {
            id: "budget",
            name: "Budget specialist",
            role: "Budget",
            objective: "Assess whether launch costs fit the budget.",
            status: "released",
            releaseReason: "The pricing review already covered the budget constraint.",
          },
        ],
        messages: [
          {
            id: "coordinator-update-1",
            from: "coordinator",
            to: "user",
            round: 1,
            kind: "update",
            content: "The pricing review covers both options and fits the stated budget.",
          },
        ],
        toolEvents: [],
      },
    })
  );

  assert.match(markup, /Coordinator update/);
  assert.match(markup, /Updates to Sara/);
  assert.doesNotMatch(markup, /The pricing review covers both options/);
  assert.match(markup, /Budget specialist; Released/);
  assert.doesNotMatch(markup, /The pricing review already covered/);
});

test("stateful statuses and follow-up/handoff attribution are visible without message bodies", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const markup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: {
        swarmId: "stateful-run",
        goal: "Reconcile launch assumptions",
        phase: "handoffs",
        agents: [
          {
            id: "pricing",
            name: "Pricing review",
            role: "Pricing",
            objective: "Check the stated cap.",
            status: "idle",
          },
          {
            id: "risk",
            name: "Risk review",
            role: "Risk",
            objective: "Assess exposure.",
            status: "aborted",
          },
        ],
        messages: [
          {
            id: "followup-1",
            from: "Sara",
            to: "pricing",
            round: 1,
            kind: "followup",
            status: "sent",
            content: "Recheck impact using the confirmed cap.",
          },
          {
            id: "handoff-1",
            from: "pricing",
            to: "risk",
            round: 2,
            kind: "handoff",
            status: "completed",
            content: "The 50k cap changes the exposure estimate.",
          },
        ],
        toolEvents: [],
      },
    })
  );

  assert.match(markup, /Pricing review; Ready for follow-up/);
  assert.match(markup, /Risk review; Aborted/);
  assert.match(markup, /Sara’s follow-ups/);
  assert.match(markup, /Agent handoffs/);
  assert.doesNotMatch(markup, /Recheck impact using the confirmed cap|50k cap changes the exposure estimate/);

  const coordination = markup.slice(markup.indexOf('aria-label="Agent coordination"'));
  const sara = coordination.indexOf(">Sara</span>");
  const pricingTarget = coordination.indexOf(">Pricing review</span>", sara);
  const pricingSource = coordination.indexOf(">Pricing review</span>", pricingTarget + 1);
  const riskTarget = coordination.indexOf(">Risk review</span>", pricingSource);
  assert.ok(sara >= 0 && pricingTarget > sara, "Sara’s follow-up is attributed to its target");
  assert.ok(
    pricingSource > pricingTarget && riskTarget > pricingSource,
    "handoff shows source → target"
  );
  assert.match(coordination.slice(sara, pricingTarget), /<svg[^>]*aria-hidden="true"/);
  assert.match(coordination.slice(pricingSource, riskTarget), /<svg[^>]*aria-hidden="true"/);
});

test("coordination summary renders live notes and persisted digest inside the activity rail", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const sharedState = {
    swarmId: "summary-run",
    goal: "Review a release plan",
    phase: "completed" as const,
    agents: [
      {
        id: "critic-1",
        name: "Risk critic",
        role: "Critic",
        objective: "Find blocking launch risks.",
        archetype: "critic" as const,
        status: "idle" as const,
      },
    ],
    messages: [
      {
        id: "decision-1",
        from: "Sara",
        to: "Shared constraints",
        round: 1,
        kind: "decision" as const,
        status: "completed" as const,
        content: "Spend cap: Stay below 100k.",
      },
      {
        id: "resolved-1",
        from: "Sara",
        to: "Risk critic",
        round: 1,
        kind: "reconciliation" as const,
        status: "completed" as const,
        content: "Sara shared verified findings for this handoff.",
      },
    ],
    toolEvents: [],
  };
  const liveMarkup = renderToStaticMarkup(createElement(AgentSwarmPanel, { swarm: sharedState }));
  const reloadedMarkup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: {
        ...sharedState,
        digest: {
          agreedDecisions: [{ topic: "Spend cap", decision: "Stay below 100k." }],
          agentTakeaways: [
            {
              title: "Risk critic",
              archetype: "critic",
              confidence: "low",
              takeaway: "Rollback owner is missing.",
            },
          ],
          unresolvedCaveats: ["Critic: rollback owner is not confirmed."],
        },
      },
    })
  );
  for (const markup of [liveMarkup, reloadedMarkup]) {
    assert.match(markup, /aria-label="Coordination summary"/);
    assert.match(markup, /Resolved conflicts/);
  }
  assert.match(reloadedMarkup, /Agreed constraints/);
  assert.match(reloadedMarkup, /Spend cap: Stay below 100k\./);
  assert.doesNotMatch(liveMarkup, /Spend cap: Stay below 100k\./);
  assert.match(reloadedMarkup, /Critic: rollback owner is not confirmed\./);
  assert.match(
    reloadedMarkup,
    /class="chat-activity-collapse" data-open="true" aria-hidden="false">[\s\S]*aria-label="Coordination summary"/
  );
  assert.doesNotMatch(reloadedMarkup, /role="user"[^>]*>Spend cap/);
});

test("agent archetypes use quiet badges and conflict reconciliation stays an attributed rail marker", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const markerContent = "private conflict steering sentinel";
  const render = (phase: "deliberating" | "completed") =>
    renderToStaticMarkup(
      createElement(AgentSwarmPanel, {
        swarm: {
          swarmId: "conflict-marker",
          goal: "Resolve conflicting recommendations",
          phase,
          agents: [
            {
              id: "critic-1",
              name: "Recommendation critic",
              role: "Critic",
              objective: "Stress test both recommendations.",
              archetype: "critic",
              status: "running",
            },
          ],
          messages: [
            {
              id: "reconcile-1",
              from: "Sara",
              to: "critic-1",
              round: 1,
              kind: "reconciliation",
              status: "sent",
              content: markerContent,
            },
          ],
          toolEvents: [],
        },
      })
    );

  const activeMarkup = render("deliberating");
  assert.match(activeMarkup, /data-testid="chat-agent-archetype"[^>]*>Critic<\/span>/);
  assert.match(activeMarkup, /Reconciling disagreement/);
  assert.match(activeMarkup, /<span[^>]*>Sara<\/span>/);
  assert.match(activeMarkup, /aria-hidden="true"/);
  assert.match(activeMarkup, />Recommendation critic<\/span>/);
  assert.doesNotMatch(activeMarkup, new RegExp(markerContent));

  const terminalMarkup = render("completed");
  assert.doesNotMatch(terminalMarkup, /Reconciling disagreement/);
  assert.match(terminalMarkup, />Review coordination</);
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
  assert.match(runningMarkup, /aria-label="Architecture specialist analysis; Working"/);
  assert.match(runningMarkup, /data-testid="subagent-matrix-indicator"/);
  assert.match(runningMarkup, /Launching 1 specialist/);

  const reviewingMarkup = render("completed", "pending");
  assert.match(reviewingMarkup, /data-review-status="pending"/);
  assert.match(reviewingMarkup, /aria-label="Architecture specialist analysis; Reviewing"/);
  assert.doesNotMatch(reviewingMarkup, /data-testid="subagent-matrix-indicator"/);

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
  assert.match(planningMarkup, /Delegating subagents…/);
  assert.match(planningMarkup, /data-testid="chat-agent-delegating"/);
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

test("timed out specialist remains distinct from failure and release", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const markup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: {
        swarmId: "run-timeout",
        goal: "Review the design",
        phase: "completed",
        agents: [
          {
            id: "slow-reviewer",
            name: "Slow reviewer",
            role: "Reliability",
            objective: "Review the recovery path.",
            status: "timed_out",
            summary: "This specialist timed out before completing its assignment.",
          },
        ],
        messages: [],
        toolEvents: [],
      },
    })
  );

  assert.match(markup, /aria-label="Timed out"/);
  assert.match(markup, /This specialist timed out before completing its assignment/);
  assert.doesNotMatch(markup, /aria-label="Failed"|aria-label="Released"/);
});

test("structured specialist result is scannable and expands detailed findings", async () => {
  const { AgentSwarmPanel } = await import("./AgentSwarmPanel.js");
  const markup = renderToStaticMarkup(
    createElement(AgentSwarmPanel, {
      swarm: {
        swarmId: "run-structured",
        goal: "Review the release plan",
        phase: "completed",
        agents: [
          {
            id: "reviewer",
            name: "Release reviewer",
            role: "Risk review",
            objective: "Find release-blocking risks.",
            status: "completed",
            summary: "The rollback path needs a rehearsal.",
            specialistResult: {
              confidence: "medium",
              unverifiedAssumptionsCount: 1,
              hasBlockingGap: true,
              axisPosition: null,
              headline: "The rollback path needs a rehearsal.",
              conclusion: "Rehearse rollback before release.",
              keyPoints: [
                {
                  claim: "Recovery time is unmeasured.",
                  basis: "assumption",
                  confidence: "medium",
                },
              ],
              assumptions: ["The rehearsal environment matches production."],
              gaps: ["No measured recovery time is available."],
              parseStatus: "strict_json",
            },
          },
        ],
        messages: [],
        toolEvents: [],
      },
    })
  );

  assert.match(markup, /The rollback path needs a rehearsal\./);
  assert.match(markup, /medium · 1 assumption · gap/);
  assert.match(markup, /Conclusion/);
  assert.match(markup, /Recovery time is unmeasured\./);
  assert.match(markup, /The rehearsal environment matches production\./);
});
