import test from "node:test";
import assert from "node:assert/strict";
import { derivePinnedPlanView } from "./pinnedPlanBanner";

test("derivePinnedPlanView separates focus phrase and ordered checklist steps for tasks mode", () => {
  const view = derivePinnedPlanView(
    {
      mode: "tasks",
      tasks: [
        { id: "1", title: "Read schema", status: "completed" },
        { id: "2", title: "Wire API routes", status: "in_progress" },
        { id: "3", title: "Run tests", status: "pending" },
      ],
    },
    14
  );

  assert.ok(view);
  assert.equal(view.focusPhrase, "Wire API routes");
  assert.equal(view.completedCount, 1);
  assert.equal(view.totalCount, 3);
  assert.deepEqual(
    view.steps.map((s) => s.status),
    ["done", "in_progress", "pending"]
  );
});

test("derivePinnedPlanView maps swarm phase and active specialist into focus phrase", () => {
  const view = derivePinnedPlanView(
    {
      mode: "swarm",
      swarm: {
        swarmId: "s-1",
        goal: "Audit",
        phase: "deliberating",
        agents: [
          { id: "a-1", name: "Architect", role: "Lead", objective: "Design", status: "completed" },
          { id: "a-2", name: "Verifier", role: "QA", objective: "Test", status: "running" },
        ],
        messages: [],
        toolEvents: [],
      },
    },
    8
  );

  assert.ok(view);
  assert.equal(view.focusPhrase, "Deliberating across specialists · Verifier");
  assert.equal(view.completedCount, 1);
  assert.equal(view.totalCount, 2);
});
