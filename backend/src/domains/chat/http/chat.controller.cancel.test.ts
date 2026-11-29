import assert from "node:assert/strict";
import test from "node:test";
import type { Request, Response } from "express";
import { registerActiveSwarm } from "../application/activeSwarmRegistry.js";
import { handleCancelSwarmAgent } from "./chat.controller.js";

function request(userId?: string): Request {
  return {
    params: { swarmId: "cancel-route-test", agentId: "agent-a" },
    ...(userId ? { principal: { uid: userId } } : {}),
  } as unknown as Request;
}

function response() {
  const result: { statusCode: number; body?: unknown } = { statusCode: 200 };
  const res = {
    status(code: number) {
      result.statusCode = code;
      return res;
    },
    json(body: unknown) {
      result.body = body;
      return res;
    },
  } as unknown as Response;
  return { res, result };
}

test("cancel endpoint requires auth and hides other users' active swarms", async () => {
  let cancelCalls = 0;
  const unregister = registerActiveSwarm({
    swarmId: "cancel-route-test",
    userId: "owner-a",
    cancelAgent: () => {
      cancelCalls += 1;
      return "cancelled";
    },
  });
  try {
    const unauthenticated = response();
    await handleCancelSwarmAgent(request(), unauthenticated.res);
    assert.equal(unauthenticated.result.statusCode, 401);

    const otherUser = response();
    await handleCancelSwarmAgent(request("owner-b"), otherUser.res);
    assert.equal(otherUser.result.statusCode, 404);
    assert.equal(cancelCalls, 0);

    const owner = response();
    await handleCancelSwarmAgent(request("owner-a"), owner.res);
    assert.equal(owner.result.statusCode, 200);
    assert.deepEqual(owner.result.body, { status: "cancelled" });
    assert.equal(cancelCalls, 1);
  } finally {
    unregister();
  }
});
