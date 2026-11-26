import assert from "node:assert/strict";
import test from "node:test";
import { applyChatProgressEvent, isComparisonWorkspaceStage } from "./thinkingProgress.js";

test("comparison workspace progress stages keep the loading skeleton visible until fallback or ready", () => {
  let progress = applyChatProgressEvent(null, {
    type: "status",
    summary: "Building comparison workspace",
  });
  assert.equal(isComparisonWorkspaceStage(progress), true);

  progress = applyChatProgressEvent(progress, {
    type: "status",
    summary: "Checking comparison format",
  });
  assert.equal(isComparisonWorkspaceStage(progress), true);

  progress = applyChatProgressEvent(progress, {
    type: "status",
    summary: "Repairing comparison format",
  });
  assert.equal(isComparisonWorkspaceStage(progress), true);

  progress = applyChatProgressEvent(progress, {
    type: "status",
    summary: "Switching to a text comparison",
  });
  assert.equal(isComparisonWorkspaceStage(progress), false);

  progress = applyChatProgressEvent(progress, {
    type: "status",
    summary: "Comparison workspace ready",
  });
  assert.equal(isComparisonWorkspaceStage(progress), false);
});

test("swarm progress events track subagent lifecycle and inter-agent messages", () => {
  let progress = applyChatProgressEvent(null, {
    type: "swarm_started",
    swarmId: "swarm-1",
    goal: "Explain consensus",
    agents: [
      {
        id: "arch",
        name: "Architect",
        role: "Protocols",
        objective: "Explain Raft",
        status: "queued",
      },
    ],
  });
  assert.equal(progress?.mode, "swarm");
  if (progress?.mode === "swarm") {
    assert.equal(progress.swarm.agents[0]?.status, "queued");
  }

  progress = applyChatProgressEvent(progress, {
    type: "swarm_agent_update",
    swarmId: "swarm-1",
    agent: {
      id: "arch",
      name: "Architect",
      role: "Protocols",
      objective: "Explain Raft",
      status: "completed",
      summary: "Raft uses leader election.",
    },
  });
  progress = applyChatProgressEvent(progress, {
    type: "swarm_message",
    swarmId: "swarm-1",
    message: {
      id: "m-1",
      from: "arch",
      to: "coordinator",
      round: 1,
      content: "Leader election completed.",
    },
  });
  progress = applyChatProgressEvent(progress, {
    type: "swarm_phase",
    swarmId: "swarm-1",
    phase: "completed",
  });

  assert.equal(progress?.mode, "swarm");
  if (progress?.mode === "swarm") {
    assert.equal(progress.swarm.phase, "completed");
    assert.equal(progress.swarm.agents[0]?.status, "completed");
    assert.equal(progress.swarm.messages.length, 1);
  }
});
