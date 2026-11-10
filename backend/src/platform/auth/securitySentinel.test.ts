import assert from "node:assert/strict";
import test from "node:test";
import type { Request, Response } from "express";
import { redactSecretsString, redactSecretsObject } from "../observability/logger.js";
import { requireCronSecret } from "../cron/cron.routes.js";
import { checkAdminAccess } from "./adminAuth.js";
// @ts-ignore - audit-secrets.mjs is an ES module script
import { runSecretsAudit } from "../../../../scripts/audit-secrets.mjs";

function mockRes() {
  let statusCode = 200;
  let body: Record<string, unknown> = {};
  const headers = new Map<string, string>();

  const res: Partial<Response> = {
    status(code: number) {
      statusCode = code;
      return res as Response;
    },
    json(data: unknown) {
      body = data as Record<string, unknown>;
      return res as Response;
    },
    setHeader(name: string, value: string) {
      headers.set(name.toLowerCase(), value);
      return res as Response;
    },
  };

  return {
    res: res as Response,
    getStatus: () => statusCode,
    getBody: () => body,
    getHeader: (name: string) => headers.get(name.toLowerCase()),
  };
}

test("SECURITY SENTINEL: Secrets scanner confirms 100% zero secret leakage", () => {
  const leaks = runSecretsAudit();
  assert.equal(leaks.length, 0, `Expected 0 secret leaks but detected: ${JSON.stringify(leaks)}`);
});

test("SECURITY SENTINEL: Redaction engine sanitizes all high-risk secret formats", () => {
  const testSecrets = [
    "AIzaSyDemoGoogleApiKey12345678901234",
    "sk-proj-mockSecretKey1234567890abcdef1234567890",
    "sk-ant-api03-mockAnthropicKey1234567890abcdefgh",
    "ghp_1234567890abcdefghijklmnopqrstuvwx",
    "github_pat_11AAAAAAA01234567890abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_1234567890abcdef",
    "AKIAIOSFODNN7EXAMPLE",
    "xoxb-123456789012-1234567890123-abcdefghijklmnopqrstuvwx",
  ];

  for (const secret of testSecrets) {
    const raw = `Authorization failed with secret token: ${secret}`;
    const sanitized = redactSecretsString(raw);
    assert.ok(!sanitized.includes(secret), `Secret format ${secret} leaked in text redaction`);
    assert.ok(sanitized.includes("[REDACTED]"));
  }

  const structuredPayload = {
    user: { id: "user-123", email: "user@example.com" },
    credentials: {
      apiKey: "sk-proj-mock1234567890",
      secretToken: "secret_token_value_xyz",
      nested: { password: "super-secret-password-123" },
    },
  };

  const sanitizedObj = redactSecretsObject(structuredPayload) as {
    user: { id: string; email: string };
    credentials: { apiKey: string; secretToken: string; nested: { password: string } };
  };

  assert.equal(sanitizedObj.credentials.apiKey, "[REDACTED]");
  assert.equal(sanitizedObj.credentials.secretToken, "[REDACTED]");
  assert.equal(sanitizedObj.credentials.nested.password, "[REDACTED]");
  assert.equal(sanitizedObj.user.id, "user-123");
});

test("SECURITY SENTINEL: Cron endpoints enforce strict timing-safe secret validation", () => {
  const originalSecret = process.env["CRON_SECRET"];
  try {
    process.env["CRON_SECRET"] = "valid-production-cron-secret-32-bytes!";

    // 1. Missing secret -> 401
    {
      const { res, getStatus, getBody } = mockRes();
      let nextCalled = false;
      const req = { headers: {} } as unknown as Request;
      requireCronSecret(req, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, false);
      assert.equal(getStatus(), 401);
      assert.equal(getBody().error, "Unauthorized: Missing cron secret.");
    }

    // 2. Invalid secret -> 401
    {
      const { res, getStatus, getBody } = mockRes();
      let nextCalled = false;
      const req = {
        headers: { authorization: "Bearer wrong-secret-token" },
      } as unknown as Request;
      requireCronSecret(req, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, false);
      assert.equal(getStatus(), 401);
      assert.equal(getBody().error, "Unauthorized: Invalid cron secret.");
    }

    // 3. Valid Bearer secret -> 200 (next called)
    {
      const { res } = mockRes();
      let nextCalled = false;
      const req = {
        headers: { authorization: "Bearer valid-production-cron-secret-32-bytes!" },
      } as unknown as Request;
      requireCronSecret(req, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, true);
    }
  } finally {
    if (originalSecret === undefined) delete process.env["CRON_SECRET"];
    else process.env["CRON_SECRET"] = originalSecret;
  }
});

test("SECURITY SENTINEL: Admin authorization guards reject unauthenticated or non-admin callers", () => {
  // 1. Unauthenticated -> 401
  {
    const { res, getStatus } = mockRes();
    const req = { headers: {}, principal: undefined } as unknown as Request;
    const allowed = checkAdminAccess(req, res);
    assert.equal(allowed, false);
    assert.equal(getStatus(), 401);
  }

  // 2. Authenticated standard user -> 403
  {
    const { res, getStatus, getBody } = mockRes();
    const req = {
      headers: {},
      principal: { uid: "user-normal-1", role: "user" },
    } as unknown as Request;
    const allowed = checkAdminAccess(req, res);
    assert.equal(allowed, false);
    assert.equal(getStatus(), 403);
    assert.equal(getBody().error, "Forbidden: administrator privileges required.");
  }

  // 3. Authenticated admin -> true
  {
    const { res } = mockRes();
    const req = {
      headers: {},
      principal: { uid: "admin-super-1", role: "admin" },
    } as unknown as Request;
    const allowed = checkAdminAccess(req, res);
    assert.equal(allowed, true);
  }
});
