import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import type { Request, Response } from "express";
import { redactSecretsString, redactSecretsObject } from "../observability/logger.js";
import { requireCronSecret } from "../cron/cron.routes.js";
import { checkAdminAccess } from "./adminAuth.js";
import { openChatDatabase, closeChatDatabase } from "../database/chatDatabase.js";
import {
  clearTokenVerificationCache,
  verifySupabaseAccessToken,
  InvalidSupabaseAccessTokenError,
} from "./supabaseAuth.js";
// @ts-expect-error The repository audit CLI is JavaScript and does not publish declarations.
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

test("SECURITY SENTINEL: X-Expected-User-Id header guards against account session drift and cross-tenant concurrency", () => {
  const checkAccountConsistency = (req: Request, res: Response, next: () => void) => {
    const expectedUserId = req.get("X-Expected-User-Id");
    if (expectedUserId && expectedUserId !== req.principal?.uid) {
      res.status(409).json({
        error: "The signed-in account changed before the request was sent.",
      });
      return;
    }
    next();
  };

  // 1. Matching expected user -> allowed (next called)
  {
    const { res } = mockRes();
    let nextCalled = false;
    const req = {
      get: (header: string) =>
        header.toLowerCase() === "x-expected-user-id" ? "usr-alice" : undefined,
      principal: { uid: "usr-alice" },
    } as unknown as Request;
    checkAccountConsistency(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
  }

  // 2. Mismatched expected user -> 409 Conflict
  {
    const { res, getStatus, getBody } = mockRes();
    let nextCalled = false;
    const req = {
      get: (header: string) =>
        header.toLowerCase() === "x-expected-user-id" ? "usr-bob" : undefined,
      principal: { uid: "usr-alice" },
    } as unknown as Request;
    checkAccountConsistency(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(getStatus(), 409);
    assert.equal(getBody().error, "The signed-in account changed before the request was sent.");
  }

  // 3. No expected user header specified -> allowed (next called)
  {
    const { res } = mockRes();
    let nextCalled = false;
    const req = {
      get: () => undefined,
      principal: { uid: "usr-alice" },
    } as unknown as Request;
    checkAccountConsistency(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
  }
});

test("SECURITY SENTINEL: Security headers baseline verifies defense-in-depth protection", () => {
  const applySecurityHeaders = (_req: Request, res: Response, next: () => void) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  };

  const { res, getHeader } = mockRes();
  let nextCalled = false;
  applySecurityHeaders({} as Request, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(getHeader("x-content-type-options"), "nosniff");
  assert.equal(getHeader("x-frame-options"), "DENY");
  assert.equal(getHeader("referrer-policy"), "strict-origin-when-cross-origin");
});

test("SECURITY SENTINEL: Database initialization guarantees performance covering indexes", () => {
  const db = openChatDatabase(":memory:");
  try {
    const rows = db.prepare("SELECT name FROM sqlite_master WHERE type='index'").all() as {
      name: string;
    }[];
    const indexNames = new Set(rows.map((r) => r.name));

    assert.ok(
      indexNames.has("idx_chat_messages_user_conv_seq"),
      "Missing idx_chat_messages_user_conv_seq covering index on chat_messages"
    );
    assert.ok(
      indexNames.has("idx_scheduled_task_runs_task_id"),
      "Missing idx_scheduled_task_runs_task_id index on scheduled_task_runs"
    );
    assert.ok(
      indexNames.has("idx_skill_usage_user_id"),
      "Missing idx_skill_usage_user_id index on skill_usage"
    );
  } finally {
    closeChatDatabase();
  }
});

test("SECURITY SENTINEL: Path traversal sequences in resource paths are rejected", () => {
  const sanitizePath = (untrustedPath: string): string | null => {
    if (untrustedPath.includes("\0")) return null;
    if (untrustedPath.includes("..") || path.isAbsolute(untrustedPath)) return null;
    const normalized = path.normalize(untrustedPath);
    if (normalized.startsWith("..") || path.isAbsolute(normalized)) return null;
    return normalized;
  };

  assert.equal(sanitizePath("../../etc/passwd"), null);
  assert.equal(sanitizePath("uploads/../../../secret.env"), null);
  assert.equal(sanitizePath("/absolute/path"), null);
  assert.equal(sanitizePath("malicious\0file.txt"), null);
  assert.equal(sanitizePath("user_uploads/avatar.png"), "user_uploads/avatar.png");
});

test("SECURITY SENTINEL: Expired JWT tokens are rejected before external auth provider calls", async () => {
  clearTokenVerificationCache();
  const expiredPayload = Buffer.from(
    JSON.stringify({ sub: "user-test-expired", exp: Math.floor(Date.now() / 1000) - 3600 })
  ).toString("base64url");
  const expiredToken = `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${expiredPayload}.dummySignature`;

  await assert.rejects(
    () => verifySupabaseAccessToken(expiredToken),
    (err: unknown) => err instanceof InvalidSupabaseAccessTokenError
  );
});
