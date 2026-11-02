import assert from "node:assert/strict";
import test from "node:test";
import type { Request, Response } from "express";
import { handleGetLogs } from "../../domains/receipts/http/analytics.controller.js";
import { handleGetRules, handleSaveRules } from "../../domains/chat/http/chat.controller.js";

function mockRes() {
  let statusCode = 200;
  let body: Record<string, unknown> = {};
  let sentText = "";
  let _contentType = "";

  const res: Partial<Response> = {
    status(code: number) {
      statusCode = code;
      return res as Response;
    },
    json(data: unknown) {
      body = data as Record<string, unknown>;
      return res as Response;
    },
    send(text: unknown) {
      sentText = String(text);
      return res as Response;
    },
    type(t: string) {
      _contentType = t;
      return res as Response;
    },
  };

  return {
    res: res as Response,
    getStatus: () => statusCode,
    getBody: () => body,
    getText: () => sentText,
  };
}

test("FIX 3: /api/logs enforces unauthenticated -> 401, user -> 403, admin -> 200", () => {
  // 1. Unauthenticated request -> 401
  {
    const { res, getStatus, getBody } = mockRes();
    const req = {
      headers: {},
      socket: { remoteAddress: "127.0.0.1" }, // Even loopback IP must NOT bypass auth
    } as unknown as Request;

    handleGetLogs(req, res);
    assert.equal(getStatus(), 401);
    assert.match(String(getBody().error), /Authentication required/i);
  }

  // 2. Authenticated normal user -> 403
  {
    const { res, getStatus, getBody } = mockRes();
    const req = {
      headers: {},
      socket: { remoteAddress: "127.0.0.1" },
      principal: { uid: "user-123", role: "user" },
    } as unknown as Request;

    handleGetLogs(req, res);
    assert.equal(getStatus(), 403);
    assert.match(String(getBody().error), /administrator privileges required/i);
  }

  // 3. Authenticated admin -> 200
  {
    const { res, getStatus } = mockRes();
    const req = {
      headers: {},
      socket: { remoteAddress: "192.168.1.100" }, // Non-loopback IP also allowed for admin
      principal: { uid: "admin-999", role: "admin" },
    } as unknown as Request;

    handleGetLogs(req, res);
    assert.equal(getStatus(), 200);
  }
});

test("FIX 3: /api/chat/rules GET enforces unauthenticated -> 401, user -> 403, admin -> 200", () => {
  // 1. Unauthenticated request -> 401
  {
    const { res, getStatus, getBody } = mockRes();
    const req = {
      headers: {},
      socket: { remoteAddress: "127.0.0.1" },
    } as unknown as Request;

    handleGetRules(req, res);
    assert.equal(getStatus(), 401);
    assert.match(String(getBody().error), /Authentication required/i);
  }

  // 2. Authenticated normal user -> 403
  {
    const { res, getStatus, getBody } = mockRes();
    const req = {
      headers: {},
      principal: { uid: "user-123", role: "user" },
    } as unknown as Request;

    handleGetRules(req, res);
    assert.equal(getStatus(), 403);
    assert.match(String(getBody().error), /administrator privileges required/i);
  }

  // 3. Authenticated admin -> 200
  {
    const { res, getStatus, getBody } = mockRes();
    const req = {
      headers: {},
      principal: { uid: "admin-999", role: "admin" },
    } as unknown as Request;

    handleGetRules(req, res);
    assert.equal(getStatus(), 200);
    assert.ok(typeof getBody() === "object");
  }
});

test("FIX 3: /api/chat/rules POST enforces unauthenticated -> 401, user -> 403, admin -> 200", () => {
  const sampleBody = { scope: "project", content: "Test workspace rules" };

  // 1. Unauthenticated request -> 401
  {
    const { res, getStatus, getBody } = mockRes();
    const req = {
      headers: {},
      body: sampleBody,
      socket: { remoteAddress: "127.0.0.1" },
    } as unknown as Request;

    handleSaveRules(req, res);
    assert.equal(getStatus(), 401);
    assert.match(String(getBody().error), /Authentication required/i);
  }

  // 2. Authenticated normal user -> 403
  {
    const { res, getStatus, getBody } = mockRes();
    const req = {
      headers: {},
      body: sampleBody,
      principal: { uid: "user-123", role: "user" },
    } as unknown as Request;

    handleSaveRules(req, res);
    assert.equal(getStatus(), 403);
    assert.match(String(getBody().error), /administrator privileges required/i);
  }

  // 3. Authenticated admin -> 200
  {
    const { res, getStatus, getBody } = mockRes();
    const req = {
      headers: {},
      body: sampleBody,
      principal: { uid: "admin-999", role: "admin" },
    } as unknown as Request;

    handleSaveRules(req, res);
    assert.equal(getStatus(), 200);
    assert.equal(getBody().projectRules, "Test workspace rules");
  }
});
