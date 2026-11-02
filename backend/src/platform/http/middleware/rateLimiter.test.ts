import assert from "node:assert/strict";
import test from "node:test";
import { EventEmitter } from "node:events";
import type { Request, Response } from "express";
import {
  createChatRateLimiter,
  createConcurrentStreamLimiter,
} from "./rateLimiter.js";

class MockResponse extends EventEmitter {
  statusCode = 200;
  headers: Record<string, string> = {};
  body: Record<string, unknown> = {};

  status(code: number) {
    this.statusCode = code;
    return this;
  }

  setHeader(name: string, value: string) {
    this.headers[name.toLowerCase()] = value;
    return this;
  }

  getHeader(name: string) {
    return this.headers[name.toLowerCase()];
  }

  json(data: unknown) {
    this.body = data as Record<string, unknown>;
    return this;
  }
}

function createMockReq(userId: string, requestId = "req-1"): Request {
  return {
    id: requestId,
    headers: {},
    principal: { uid: userId, role: "user" },
    socket: { remoteAddress: "127.0.0.1" },
  } as unknown as Request;
}

test("FIX 4: Per-user chat rate limiter triggers at 31 requests and isolates users", () => {
  const limiter = createChatRateLimiter({ maxRequests: 30, windowMs: 60_000 });
  const userA = "user-alice";
  const userB = "user-bob";

  // First 30 requests for User A succeed
  for (let i = 1; i <= 30; i++) {
    let nextCalled = false;
    const req = createMockReq(userA, `req-a-${i}`);
    const res = new MockResponse() as unknown as Response;
    limiter(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true, `Request ${i} should have passed`);
  }

  // 31st request for User A triggers 429
  {
    let nextCalled = false;
    const req = createMockReq(userA, "req-a-31");
    const res = new MockResponse();
    limiter(req, res as unknown as Response, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false, "31st request must not pass");
    assert.equal(res.statusCode, 429);
    assert.ok(res.getHeader("retry-after"));
    assert.match(String(res.body["error"]), /Too many chat requests/i);
    assert.equal(res.body["requestId"], "req-a-31");
    assert.ok(typeof res.body["retryAfter"] === "number");
  }

  // User B has separate counters and succeeds immediately
  {
    let nextCalled = false;
    const req = createMockReq(userB, "req-b-1");
    const res = new MockResponse();
    limiter(req, res as unknown as Response, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true, "User B request 1 should pass despite User A hitting limit");
  }
});

test("FIX 4: Concurrent stream cap triggers at 6th parallel stream", () => {
  const streamLimiter = createConcurrentStreamLimiter({ maxStreams: 5 });
  const userA = "user-alice";
  const userB = "user-bob";

  const activeResponses: MockResponse[] = [];

  // Open 5 concurrent streams for User A
  for (let i = 1; i <= 5; i++) {
    let nextCalled = false;
    const req = createMockReq(userA, `stream-a-${i}`);
    const res = new MockResponse();
    streamLimiter(req, res as unknown as Response, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true, `Stream ${i} should acquire slot`);
    activeResponses.push(res);
  }

  assert.equal(streamLimiter.getActiveCount(userA), 5);

  // 6th stream for User A must trigger 429
  {
    let nextCalled = false;
    const req = createMockReq(userA, "stream-a-6");
    const res = new MockResponse();
    streamLimiter(req, res as unknown as Response, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false, "6th parallel stream must be rejected");
    assert.equal(res.statusCode, 429);
    assert.equal(res.getHeader("retry-after"), "1");
    assert.match(String(res.body["error"]), /Too many concurrent streaming requests/i);
    assert.equal(res.body["requestId"], "stream-a-6");
  }

  // User B can still open a stream (separate counter)
  {
    let nextCalled = false;
    const req = createMockReq(userB, "stream-b-1");
    const res = new MockResponse();
    streamLimiter(req, res as unknown as Response, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true, "User B should acquire stream slot independently");
    assert.equal(streamLimiter.getActiveCount(userB), 1);
  }
});

test("FIX 4: Disconnecting releases stream slot so the next stream succeeds", () => {
  const streamLimiter = createConcurrentStreamLimiter({ maxStreams: 5 });
  const user = "user-disconnect-test";

  const responses: MockResponse[] = [];
  for (let i = 1; i <= 5; i++) {
    const req = createMockReq(user, `stream-${i}`);
    const res = new MockResponse();
    streamLimiter(req, res as unknown as Response, () => {});
    responses.push(res);
  }
  assert.equal(streamLimiter.getActiveCount(user), 5);

  // Client disconnects stream #2 (emits 'close')
  responses[1]!.emit("close");
  assert.equal(streamLimiter.getActiveCount(user), 4);

  // Now a 6th stream can succeed because a slot freed up
  let nextCalled = false;
  const newReq = createMockReq(user, "stream-new");
  const newRes = new MockResponse();
  streamLimiter(newReq, newRes as unknown as Response, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true, "New stream should succeed after slot was released by close");
  assert.equal(streamLimiter.getActiveCount(user), 5);
});

test("FIX 4: A failing stream releases the slot on error / finish", () => {
  const streamLimiter = createConcurrentStreamLimiter({ maxStreams: 5 });
  const user = "user-error-test";

  const responses: MockResponse[] = [];
  for (let i = 1; i <= 5; i++) {
    const req = createMockReq(user, `stream-${i}`);
    const res = new MockResponse();
    streamLimiter(req, res as unknown as Response, () => {});
    responses.push(res);
  }
  assert.equal(streamLimiter.getActiveCount(user), 5);

  // Stream #0 encounters error / finish
  responses[0]!.emit("error", new Error("Simulated stream error"));
  assert.equal(streamLimiter.getActiveCount(user), 4);

  // Subsequent stream acquires slot
  let nextCalled = false;
  const req = createMockReq(user, "stream-retry");
  const res = new MockResponse();
  streamLimiter(req, res as unknown as Response, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true, "Stream should acquire slot after error released previous slot");
  assert.equal(streamLimiter.getActiveCount(user), 5);

  // Responding to 'finish' on another stream releases too
  responses[2]!.emit("finish");
  assert.equal(streamLimiter.getActiveCount(user), 4);
});
