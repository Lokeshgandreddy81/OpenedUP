import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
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
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "rules-unit-test-"));
  const originalWorkspaceDir = process.env["OPENEDUP_WORKSPACE_DIR"];
  process.env["OPENEDUP_WORKSPACE_DIR"] = tempDir;

  try {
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
  } finally {
    if (originalWorkspaceDir === undefined) {
      delete process.env["OPENEDUP_WORKSPACE_DIR"];
    } else {
      process.env["OPENEDUP_WORKSPACE_DIR"] = originalWorkspaceDir;
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("FIX 3: Route-level HTTP /api/logs and /api/chat/rules enforce 401, 403, 200", async () => {
  const originalDevAuth = process.env["ALLOW_DEV_HEADER_AUTH"];
  const originalWorkspaceDir = process.env["OPENEDUP_WORKSPACE_DIR"];
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "rules-route-test-"));
  process.env["ALLOW_DEV_HEADER_AUTH"] = "true";
  process.env["OPENEDUP_WORKSPACE_DIR"] = tempDir;

  const { createApp } = await import("../../app.js");
  const { closeChatDatabase } = await import("../../platform/database/chatDatabase.js");

  const app = createApp();
  const server = app.listen(0);
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. GET /api/logs
    // 1a. Unauthenticated -> 401
    const unauthLogs = await fetch(`${baseUrl}/api/logs`);
    assert.equal(unauthLogs.status, 401);

    // 1b. Normal user -> 403
    const userLogs = await fetch(`${baseUrl}/api/logs`, {
      headers: { "x-user-id": "user-test", "x-role": "user" },
    });
    assert.equal(userLogs.status, 403);

    // 1c. Admin user -> 200
    const adminLogs = await fetch(`${baseUrl}/api/logs`, {
      headers: { "x-user-id": "admin-test", "x-role": "admin" },
    });
    assert.equal(adminLogs.status, 200);

    // 2. GET /api/chat/rules
    // 2a. Unauthenticated -> 401
    const unauthGetRules = await fetch(`${baseUrl}/api/chat/rules`);
    assert.equal(unauthGetRules.status, 401);

    // 2b. Normal user -> 403
    const userGetRules = await fetch(`${baseUrl}/api/chat/rules`, {
      headers: { "x-user-id": "user-test", "x-role": "user" },
    });
    assert.equal(userGetRules.status, 403);

    // 2c. Admin user -> 200
    const adminGetRules = await fetch(`${baseUrl}/api/chat/rules`, {
      headers: { "x-user-id": "admin-test", "x-role": "admin" },
    });
    assert.equal(adminGetRules.status, 200);

    // 3. POST /api/chat/rules
    const rulePayload = JSON.stringify({ scope: "project", content: "Route test rules" });
    const headers = { "Content-Type": "application/json" };

    // 3a. Unauthenticated -> 401
    const unauthPostRules = await fetch(`${baseUrl}/api/chat/rules`, {
      method: "POST",
      headers,
      body: rulePayload,
    });
    assert.equal(unauthPostRules.status, 401);

    // 3b. Normal user -> 403
    const userPostRules = await fetch(`${baseUrl}/api/chat/rules`, {
      method: "POST",
      headers: { ...headers, "x-user-id": "user-test", "x-role": "user" },
      body: rulePayload,
    });
    assert.equal(userPostRules.status, 403);

    // 3c. Admin user -> 200
    const adminPostRules = await fetch(`${baseUrl}/api/chat/rules`, {
      method: "POST",
      headers: { ...headers, "x-user-id": "admin-test", "x-role": "admin" },
      body: rulePayload,
    });
    assert.equal(adminPostRules.status, 200);
  } finally {
    closeChatDatabase();
    if (server.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    if (originalDevAuth === undefined) {
      delete process.env["ALLOW_DEV_HEADER_AUTH"];
    } else {
      process.env["ALLOW_DEV_HEADER_AUTH"] = originalDevAuth;
    }
    if (originalWorkspaceDir === undefined) {
      delete process.env["OPENEDUP_WORKSPACE_DIR"];
    } else {
      process.env["OPENEDUP_WORKSPACE_DIR"] = originalWorkspaceDir;
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
