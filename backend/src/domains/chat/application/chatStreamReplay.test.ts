import assert from "node:assert/strict";
import test from "node:test";
import {
  createChatStreamReplay,
  subscribeChatStreamReplay,
  type BufferedSseEvent,
} from "./chatStreamReplay.js";

test("replays missed SSE events after Last-Event-ID and tails live events until finish", () => {
  const runId = `replay-live-${Date.now()}`;
  const handle = createChatStreamReplay({
    runId,
    ownerId: "user-1",
    steerToken: "secret-token-123",
  });

  const id1 = handle.record("step", { stepTitle: "Planning" });
  const id2 = handle.record("token", { delta: "Hello " });
  const id3 = handle.record("token", { delta: "world" });
  assert.deepEqual([id1, id2, id3], [1, 2, 3]);

  const liveReceived: Array<BufferedSseEvent | null> = [];
  let attached = false;
  handle.onSubscriberAttached(() => {
    attached = true;
  });

  const sub = subscribeChatStreamReplay({
    runId,
    ownerId: "user-1",
    steerToken: "secret-token-123",
    lastEventId: 1,
    onEvent: (event) => liveReceived.push(event),
  });

  assert.equal(sub.status, "ok");
  assert.equal(attached, true);
  assert.equal(sub.finished, false);
  assert.deepEqual(
    sub.replayed.map((e) => e.id),
    [2, 3]
  );

  handle.record("done", { content: "Hello world" });
  handle.finish();

  assert.equal(liveReceived.length, 2);
  assert.equal(liveReceived[0]?.event, "done");
  assert.equal(liveReceived[1], null);
  sub.unsubscribe();
});

test("enforces ownerId and steerToken isolation on replay subscriptions", () => {
  const runId = `replay-auth-${Date.now()}`;
  const handle = createChatStreamReplay({
    runId,
    ownerId: "user-owner",
    steerToken: "tok-abc",
  });
  handle.record("token", { delta: "private" });

  const wrongOwner = subscribeChatStreamReplay({
    runId,
    ownerId: "user-other",
    steerToken: "tok-abc",
    lastEventId: 0,
    onEvent: () => undefined,
  });
  assert.equal(wrongOwner.status, "unauthorized");

  const wrongToken = subscribeChatStreamReplay({
    runId,
    ownerId: "user-owner",
    steerToken: "tok-wrong",
    lastEventId: 0,
    onEvent: () => undefined,
  });
  assert.equal(wrongToken.status, "unauthorized");

  const missingRun = subscribeChatStreamReplay({
    runId: "non-existent-run",
    ownerId: "user-owner",
    steerToken: "tok-abc",
    lastEventId: 0,
    onEvent: () => undefined,
  });
  assert.equal(missingRun.status, "not_found");

  handle.finish();
});

test("replays completed runs cleanly and signals finished=true", () => {
  const runId = `replay-done-${Date.now()}`;
  const handle = createChatStreamReplay({
    runId,
    ownerId: "user-2",
    steerToken: "tok-done",
  });
  handle.record("progress", { type: "swarm_phase", phase: "spawning" });
  handle.record("done", { content: "Final synthesis" });
  handle.finish();

  const sub = subscribeChatStreamReplay({
    runId,
    ownerId: "user-2",
    steerToken: "tok-done",
    lastEventId: 1,
    onEvent: () => undefined,
  });

  assert.equal(sub.status, "ok");
  assert.equal(sub.finished, true);
  assert.equal(sub.replayed.length, 1);
  assert.equal(sub.replayed[0]?.event, "done");
});
