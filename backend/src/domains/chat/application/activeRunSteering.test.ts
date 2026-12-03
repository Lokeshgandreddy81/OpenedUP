import test from "node:test";
import assert from "node:assert/strict";
import {
  injectActiveRunSteering,
  normalizeActiveRunId,
  registerActiveChatRun,
} from "./activeRunSteering.js";

test("activeRunSteering queues and drains mid-turn notes until final streaming begins", () => {
  const runId = normalizeActiveRunId("run-12345678");
  assert.equal(runId, "run-12345678");
  assert.equal(normalizeActiveRunId("../bad"), null);

  const handle = registerActiveChatRun({
    runId: runId!,
    ownerId: "user-1",
    steerToken: "secret-abc",
  });

  assert.equal(
    injectActiveRunSteering({
      runId: runId!,
      ownerId: "user-2",
      steerToken: "secret-abc",
      note: "wrong user",
    }),
    "unauthorized"
  );
  assert.equal(
    injectActiveRunSteering({
      runId: runId!,
      ownerId: "user-1",
      steerToken: "wrong-token",
      note: "wrong token",
    }),
    "unauthorized"
  );

  assert.equal(
    injectActiveRunSteering({
      runId: runId!,
      ownerId: "user-1",
      steerToken: "secret-abc",
      note: "Focus on latency instead of throughput",
    }),
    "injected"
  );

  assert.deepEqual(handle.consumeSteeringNotes(), ["Focus on latency instead of throughput"]);
  assert.deepEqual(handle.consumeSteeringNotes(), []);

  handle.markFinalStreaming();
  assert.equal(
    injectActiveRunSteering({
      runId: runId!,
      ownerId: "user-1",
      steerToken: "secret-abc",
      note: "Too late",
    }),
    "already_streaming_final"
  );

  handle.unregister();
  assert.equal(
    injectActiveRunSteering({
      runId: runId!,
      ownerId: "user-1",
      steerToken: "secret-abc",
      note: "Gone",
    }),
    "not_found"
  );
});
