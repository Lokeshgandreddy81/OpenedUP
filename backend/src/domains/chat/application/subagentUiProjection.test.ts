import assert from "node:assert/strict";
import test from "node:test";
import { createSubagentUiProjector } from "./subagentUiProjection.js";

for (const outcome of ["completed", "failed", "cancelled"] as const) {
  test(`finalizing a ${outcome} parent run never reports unfinished children as completed`, () => {
    const projector = createSubagentUiProjector({ swarmId: `projection-${outcome}` });
    projector.ensureStarted();
    projector.upsertAgent({
      id: "running-agent",
      name: "Running agent",
      role: "Research",
      objective: "Collect evidence",
      status: "running",
    });
    projector.upsertAgent({
      id: "queued-agent",
      name: "Queued agent",
      role: "Review",
      objective: "Review the findings",
      status: "queued",
    });
    projector.upsertAgent({
      id: "finished-agent",
      name: "Finished agent",
      role: "Analysis",
      objective: "Analyze the evidence",
      status: "completed",
    });

    const snapshot = projector.finalize(outcome);

    assert.ok(snapshot);
    assert.equal(snapshot.phase, outcome);
    assert.equal(
      snapshot.agents.find((agent) => agent.id === "running-agent")?.status,
      "cancelled"
    );
    assert.equal(snapshot.agents.find((agent) => agent.id === "queued-agent")?.status, "cancelled");
    assert.equal(
      snapshot.agents.find((agent) => agent.id === "finished-agent")?.status,
      "completed"
    );
    assert.ok(
      snapshot.agents
        .filter((agent) => agent.id === "running-agent" || agent.id === "queued-agent")
        .every((agent) => agent.summary === "Parent run ended before this subagent completed.")
    );
  });
}
