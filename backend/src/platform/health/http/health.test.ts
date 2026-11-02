import assert from "node:assert/strict";
import test from "node:test";
import type { Request, Response } from "express";
import { getHealthz } from "./health.controller.js";
import { openChatDatabase, closeChatDatabase } from "../../database/chatDatabase.js";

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

test("/health returns 200 when database opens successfully", () => {
  // Ensure DB is open and accessible
  openChatDatabase(":memory:");
  const { res, getStatus, getBody } = mockRes();

  getHealthz({} as unknown as Request, res);

  assert.equal(getStatus(), 200);
  assert.equal(getBody()["status"], "ok");
  assert.equal(getBody()["database"], "ok");
});

test("/health route responds without authentication", async () => {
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
  } finally {
    closeChatDatabase();
    if (server.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }
});
