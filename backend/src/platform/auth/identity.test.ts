import assert from "node:assert/strict";
import test from "node:test";
import type { Request } from "express";
import { getRequestIdentity } from "./identity.js";

test("production request identity comes only from the verified Supabase principal", () => {
  const previousNodeEnv = process.env["NODE_ENV"];
  process.env["NODE_ENV"] = "production";
  try {
    const request = {
      headers: {
        "x-user-id": "attacker-user",
        "x-org-id": "attacker-org",
        "x-role": "admin",
      },
      principal: { uid: "supabase-user", orgId: "trusted-org", role: "user" as const },
    } as unknown as Request;

    assert.deepEqual(getRequestIdentity(request), {
      userId: "supabase-user",
      orgId: "trusted-org",
      role: "user",
    });
  } finally {
    if (previousNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = previousNodeEnv;
  }
});

test("production request identity refuses missing Supabase authentication", () => {
  const previousNodeEnv = process.env["NODE_ENV"];
  process.env["NODE_ENV"] = "production";
  try {
    assert.throws(
      () => getRequestIdentity({ headers: { "x-user-id": "attacker" } } as unknown as Request),
      /authenticated supabase identity is required/i
    );
  } finally {
    if (previousNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = previousNodeEnv;
  }
});

test("FIX 2: x-user-id and x-role headers are ignored in development when ALLOW_DEV_HEADER_AUTH is not 'true'", () => {
  const oldNodeEnv = process.env["NODE_ENV"];
  const oldFlag = process.env["ALLOW_DEV_HEADER_AUTH"];
  process.env["NODE_ENV"] = "development";
  delete process.env["ALLOW_DEV_HEADER_AUTH"];
  try {
    const request = {
      headers: {
        "x-user-id": "attacker-spoofed-user",
        "x-role": "admin",
      },
    } as unknown as Request;

    const identity = getRequestIdentity(request);
    // Spoofed headers MUST be ignored without explicit flag
    assert.notEqual(identity.userId, "attacker-spoofed-user");
    assert.notEqual(identity.role, "admin");
    assert.equal(identity.userId, "dev-user");
    assert.equal(identity.role, "user");
  } finally {
    if (oldNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = oldNodeEnv;
    if (oldFlag === undefined) delete process.env["ALLOW_DEV_HEADER_AUTH"];
    else process.env["ALLOW_DEV_HEADER_AUTH"] = oldFlag;
  }
});

test("FIX 2: x-user-id and x-role headers are accepted only when ALLOW_DEV_HEADER_AUTH is 'true'", () => {
  const oldNodeEnv = process.env["NODE_ENV"];
  const oldFlag = process.env["ALLOW_DEV_HEADER_AUTH"];
  process.env["NODE_ENV"] = "development";
  process.env["ALLOW_DEV_HEADER_AUTH"] = "true";
  try {
    const request = {
      headers: {
        "x-user-id": "allowed-dev-user",
        "x-role": "admin",
      },
    } as unknown as Request;

    const identity = getRequestIdentity(request);
    assert.equal(identity.userId, "allowed-dev-user");
    assert.equal(identity.role, "admin");
  } finally {
    if (oldNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = oldNodeEnv;
    if (oldFlag === undefined) delete process.env["ALLOW_DEV_HEADER_AUTH"];
    else process.env["ALLOW_DEV_HEADER_AUTH"] = oldFlag;
  }
});

test("FIX 2: server refuses to start if ALLOW_DEV_HEADER_AUTH is 'true' in production", () => {
  const oldNodeEnv = process.env["NODE_ENV"];
  const oldFlag = process.env["ALLOW_DEV_HEADER_AUTH"];
  process.env["NODE_ENV"] = "production";
  process.env["ALLOW_DEV_HEADER_AUTH"] = "true";
  try {
    assert.throws(
      () => getRequestIdentity({} as unknown as Request),
      /ALLOW_DEV_HEADER_AUTH cannot be enabled in production/i
    );
  } finally {
    if (oldNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = oldNodeEnv;
    if (oldFlag === undefined) delete process.env["ALLOW_DEV_HEADER_AUTH"];
    else process.env["ALLOW_DEV_HEADER_AUTH"] = oldFlag;
  }
});
