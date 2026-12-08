import test from "node:test";
import assert from "node:assert/strict";
import {
  SAFE_RUN_ID_RE,
  cancelActiveChatRun,
  injectActiveRunSteering,
  normalizeActiveRunId,
  registerActiveChatRun,
  safeSecretEquals,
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
  assert.equal(SAFE_RUN_ID_RE.test(".."), false);
  assert.equal(SAFE_RUN_ID_RE.test("run.123456"), false);
  assert.equal(normalizeActiveRunId("run_12345678-AZ"), "run_12345678-AZ");
  assert.equal(safeSecretEquals("tok-secret-123", "tok-secret-123"), true);
  assert.equal(safeSecretEquals("tok-secret-123", "tok-secret-124"), false);
  assert.equal(safeSecretEquals("tok-secret-123", "short"), false);
  assert.equal(safeSecretEquals("tok-secret-123", undefined), false);

  let cancelledFlag = false;
  const cancelHandle = registerActiveChatRun({
    runId: "cancel-token-1234",
    ownerId: "user-1",
    steerToken: "secret-cancel",
    onCancel: () => {
      cancelledFlag = true;
    },
  });
  try {
    assert.equal(
      cancelActiveChatRun({
        runId: "cancel-token-1234",
        ownerId: "user-1",
        steerToken: "wrong",
      }),
      "unauthorized"
    );
    assert.equal(cancelledFlag, false);
    assert.equal(
      cancelActiveChatRun({
        runId: "cancel-token-1234",
        ownerId: "user-1",
        steerToken: "secret-cancel",
      }),
      "cancelled"
    );
    assert.equal(cancelledFlag, true);
  } finally {
    cancelHandle.unregister();
  }
});

test("cancelActiveChatRun tombstone aborts a run that registers immediately afterward", () => {
  assert.equal(
    cancelActiveChatRun({
      runId: "pre-cancel-run-1234",
      ownerId: "user-1",
      steerToken: "tok-pre-1234",
    }),
    "cancelled"
  );

  let aborted = false;
  const handle = registerActiveChatRun({
    runId: "pre-cancel-run-1234",
    ownerId: "user-1",
    steerToken: "tok-pre-1234",
    onCancel: () => {
      aborted = true;
    },
  });
  try {
    assert.equal(aborted, true);
  } finally {
    handle.unregister();
  }
});
