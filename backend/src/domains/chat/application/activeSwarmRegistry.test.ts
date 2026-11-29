import assert from "node:assert/strict";
import { test } from "node:test";
import { cancelActiveSwarmAgent, registerActiveSwarm } from "./activeSwarmRegistry.js";

test("active swarm registry enforces owner and removes registrations", () => {
  let cancelled = false;
  const unregister = registerActiveSwarm({
    swarmId: "registry-test",
    userId: "owner-a",
    cancelAgent: (agentId) => {
      if (agentId !== "agent-a") return "not_found";
      cancelled = true;
      return "cancelled";
    },
  });

  assert.equal(cancelActiveSwarmAgent("owner-b", "registry-test", "agent-a"), null);
  assert.equal(cancelled, false);
  assert.equal(cancelActiveSwarmAgent("owner-a", "registry-test", "missing"), "not_found");
  assert.equal(cancelActiveSwarmAgent("owner-a", "registry-test", "agent-a"), "cancelled");
  assert.equal(cancelled, true);

  unregister();
  assert.equal(cancelActiveSwarmAgent("owner-a", "registry-test", "agent-a"), null);
});
