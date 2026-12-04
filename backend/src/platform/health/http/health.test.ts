import assert from "node:assert/strict";
import test from "node:test";
import type { Request, Response } from "express";
import { getHealthz, getReadyz } from "./health.controller.js";
import {
  getChatDatabase,
  openChatDatabase,
  closeChatDatabase,
} from "../../database/chatDatabase.js";
import { resetDatabaseClientForTests } from "../../database/databaseClient.js";
import { closePostgresPool } from "../../database/postgres.js";

function mockRes() {
  let statusCode = 200;
  let responseBody: Record<string, unknown> = {};

  const res: Partial<Response> = {
    status(code: number) {
      statusCode = code;
      return res as Response;
    },
    json(body: unknown) {
      responseBody = body as Record<string, unknown>;
      return res as Response;
    },
  };

  return {
    res: res as Response,
    getStatus: () => statusCode,
    getBody: () => responseBody,
  };
}

test("/health returns 200 when database client connects successfully", async () => {
  resetDatabaseClientForTests();
  // Ensure DB is open and accessible via SQLite adapter
  openChatDatabase(":memory:");
  const { res, getStatus, getBody } = mockRes();

  await getHealthz({} as unknown as Request, res);

  assert.equal(getStatus(), 200);
  assert.equal(getBody()["status"], "ok");
  assert.equal(getBody()["database"], "ok");
  assert.equal(getBody()["driver"], "sqlite");
});

test("/health returns 503 via Postgres path when DATABASE_URL is unreachable", async () => {
  const oldDbUrl = process.env["DATABASE_URL"];
  process.env["DATABASE_URL"] = "postgresql://invalid_user:invalid_pass@127.0.0.1:54329/invalid_db";
  resetDatabaseClientForTests();

  try {
    const { res, getStatus, getBody } = mockRes();
    await getHealthz({} as unknown as Request, res);

    assert.equal(getStatus(), 503);
    assert.equal(getBody()["status"], "unhealthy");
    assert.equal(getBody()["database"], "error");
    assert.equal(getBody()["driver"], "postgres");
  } finally {
    await closePostgresPool();
    if (oldDbUrl === undefined) {
      delete process.env["DATABASE_URL"];
    } else {
      process.env["DATABASE_URL"] = oldDbUrl;
    }
    resetDatabaseClientForTests();
  }
});

test("production health and readiness reject SQLite in a Vercel container", async () => {
  const previous = {
    vercel: process.env["VERCEL"],
    container: process.env["OPENEDUP_CONTAINER_RUNTIME"],
    nodeEnv: process.env["NODE_ENV"],
    requireUrl: process.env["REQUIRE_DATABASE_URL"],
    dbUrl: process.env["DATABASE_URL"],
    dbPath: process.env["CHAT_DB_PATH"],
  };
  delete process.env["VERCEL"];
  process.env["OPENEDUP_CONTAINER_RUNTIME"] = "1";
  delete process.env["NODE_ENV"];
  delete process.env["REQUIRE_DATABASE_URL"];
  delete process.env["DATABASE_URL"];
  process.env["CHAT_DB_PATH"] = ":memory:";
  closeChatDatabase();
  resetDatabaseClientForTests();

  try {
    const health = mockRes();
    await getHealthz({} as unknown as Request, health.res);
    assert.equal(health.getStatus(), 503);
    assert.equal(health.getBody()["database"], "error");
    assert.equal(health.getBody()["driver"], "sqlite");

    const readiness = mockRes();
    await getReadyz({} as unknown as Request, readiness.res);
    assert.equal(readiness.getStatus(), 503);
    assert.equal(readiness.getBody()["persistentStorageReady"], false);
  } finally {
    closeChatDatabase();
    resetDatabaseClientForTests();
    for (const [key, value] of Object.entries(previous)) {
      const envKey = {
        vercel: "VERCEL",
        container: "OPENEDUP_CONTAINER_RUNTIME",
        nodeEnv: "NODE_ENV",
        requireUrl: "REQUIRE_DATABASE_URL",
        dbUrl: "DATABASE_URL",
        dbPath: "CHAT_DB_PATH",
      }[key] as string;
      if (value === undefined) delete process.env[envKey];
      else process.env[envKey] = value;
    }
  }
});

test("/readyz returns 503 when the conversations table is missing", async () => {
  const oldDbUrl = process.env["DATABASE_URL"];
  const oldChatDbPath = process.env["CHAT_DB_PATH"];
  delete process.env["DATABASE_URL"];
  process.env["CHAT_DB_PATH"] = ":memory:";
  closeChatDatabase();
  resetDatabaseClientForTests();
  const database = getChatDatabase();
  database.exec("DROP TABLE conversations");

  try {
    const { res, getStatus, getBody } = mockRes();
    await getReadyz({} as unknown as Request, res);

    assert.equal(getStatus(), 503);
    assert.equal(getBody()["status"], "degraded");
    assert.equal(getBody()["persistentStorageReady"], false);
  } finally {
    closeChatDatabase();
    resetDatabaseClientForTests();
    if (oldDbUrl === undefined) {
      delete process.env["DATABASE_URL"];
    } else {
      process.env["DATABASE_URL"] = oldDbUrl;
    }
    if (oldChatDbPath === undefined) {
      delete process.env["CHAT_DB_PATH"];
    } else {
      process.env["CHAT_DB_PATH"] = oldChatDbPath;
    }
  }
});

test("/health route responds without authentication", async () => {
  resetDatabaseClientForTests();
  const { createApp } = await import("../../../app.js");
  const app = createApp();
  const server = app.listen(0);
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");

  try {
    const res = await fetch(`http://127.0.0.1:${address.port}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, "ok");
    assert.equal(body.database, "ok");
    assert.equal(body.driver, "sqlite");
  } finally {
    closeChatDatabase();
    resetDatabaseClientForTests();
    if (server.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }
});
