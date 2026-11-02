import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "../../app.js";
import { openChatDatabase, closeChatDatabase } from "../database/chatDatabase.js";
import { resetDatabaseClientForTests } from "../database/databaseClient.js";

test("Cron endpoints reject requests with 401 when CRON_SECRET is missing or wrong", async () => {
  const oldSecret = process.env["CRON_SECRET"];
  process.env["CRON_SECRET"] = "super-secret-cron-token-12345678";
  openChatDatabase(":memory:");
  resetDatabaseClientForTests();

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
    // 1. Missing Authorization header -> 401
    const resNoAuth1 = await fetch(`${baseUrl}/api/cron/scheduled-tasks`);
    assert.equal(resNoAuth1.status, 401);
    const bodyNoAuth1 = await resNoAuth1.json();
    assert.match(bodyNoAuth1.error, /Unauthorized/);

    const resNoAuth2 = await fetch(`${baseUrl}/api/cron/upload-cleanup`);
    assert.equal(resNoAuth2.status, 401);

    // 2. Wrong secret with same length -> 401
    const resWrongSecret1 = await fetch(`${baseUrl}/api/cron/scheduled-tasks`, {
      headers: { authorization: "Bearer wrong-secret-cron-token-12345678" },
    });
    assert.equal(resWrongSecret1.status, 401);

    // 3. Wrong secret with different length -> 401
    const resWrongSecret2 = await fetch(`${baseUrl}/api/cron/upload-cleanup`, {
      headers: { authorization: "Bearer short" },
    });
    assert.equal(resWrongSecret2.status, 401);

    // 4. Server missing CRON_SECRET entirely -> 401
    delete process.env["CRON_SECRET"];
    const resNoServerSecret = await fetch(`${baseUrl}/api/cron/scheduled-tasks`, {
      headers: { authorization: "Bearer super-secret-cron-token-12345678" },
    });
    assert.equal(resNoServerSecret.status, 401);
  } finally {
    if (oldSecret === undefined) {
      delete process.env["CRON_SECRET"];
    } else {
      process.env["CRON_SECRET"] = oldSecret;
    }
    closeChatDatabase();
    resetDatabaseClientForTests();
    if (server.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }
});

test("Cron endpoints return 200 when authenticated with valid CRON_SECRET", async () => {
  const oldSecret = process.env["CRON_SECRET"];
  const secret = "production-valid-cron-secret-32-chars-long";
  process.env["CRON_SECRET"] = secret;
  openChatDatabase(":memory:");
  resetDatabaseClientForTests();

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
    // 1. GET /api/cron/scheduled-tasks with Bearer auth
    const resTaskGet = await fetch(`${baseUrl}/api/cron/scheduled-tasks`, {
      headers: { authorization: `Bearer ${secret}` },
    });
    assert.equal(resTaskGet.status, 200);
    const bodyTaskGet = await resTaskGet.json();
    assert.equal(bodyTaskGet.status, "ok");
    assert.equal(typeof bodyTaskGet.executed, "boolean");
    assert.equal(typeof bodyTaskGet.tasksProcessed, "number");

    // 2. POST /api/cron/scheduled-tasks with x-cron-secret header
    const resTaskPost = await fetch(`${baseUrl}/api/cron/scheduled-tasks`, {
      method: "POST",
      headers: { "x-cron-secret": secret },
    });
    assert.equal(resTaskPost.status, 200);
    const bodyTaskPost = await resTaskPost.json();
    assert.equal(bodyTaskPost.status, "ok");

    // 3. GET /api/cron/upload-cleanup with Bearer auth
    const resCleanupGet = await fetch(`${baseUrl}/api/cron/upload-cleanup`, {
      headers: { authorization: `Bearer ${secret}` },
    });
    assert.equal(resCleanupGet.status, 200);
    const bodyCleanupGet = await resCleanupGet.json();
    assert.equal(bodyCleanupGet.status, "ok");
    assert.equal(typeof bodyCleanupGet.deleted, "number");

    // 4. POST /api/cron/upload-cleanup with x-cron-secret header
    const resCleanupPost = await fetch(`${baseUrl}/api/cron/upload-cleanup`, {
      method: "POST",
      headers: { "x-cron-secret": secret },
    });
    assert.equal(resCleanupPost.status, 200);
    const bodyCleanupPost = await resCleanupPost.json();
    assert.equal(bodyCleanupPost.status, "ok");
  } finally {
    if (oldSecret === undefined) {
      delete process.env["CRON_SECRET"];
    } else {
      process.env["CRON_SECRET"] = oldSecret;
    }
    closeChatDatabase();
    resetDatabaseClientForTests();
    if (server.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }
});

test("Vercel cron call format (Authorization: Bearer CRON_SECRET) returns 200", async () => {
  const oldSecret = process.env["CRON_SECRET"];
  const secret = "vercel-cron-secret-test-bearer-auth-value";
  process.env["CRON_SECRET"] = secret;
  openChatDatabase(":memory:");
  resetDatabaseClientForTests();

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
    // Vercel Cron sends GET with Authorization: Bearer <CRON_SECRET>
    const res = await fetch(`${baseUrl}/api/cron/scheduled-tasks`, {
      method: "GET",
      headers: {
        authorization: `Bearer ${secret}`,
        "user-agent": "vercel-cron/1.0",
      },
    });

    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, "ok");
    assert.equal(typeof body.executed, "boolean");
  } finally {
    if (oldSecret === undefined) {
      delete process.env["CRON_SECRET"];
    } else {
      process.env["CRON_SECRET"] = oldSecret;
    }
    closeChatDatabase();
    resetDatabaseClientForTests();
    if (server.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }
});
