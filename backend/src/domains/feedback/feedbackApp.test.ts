import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createServer, type Server } from "node:http";
import test, { after } from "node:test";

const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "feedback-service-app-"));
process.env["NODE_ENV"] = "test";
process.env["CHAT_DB_PATH"] = path.join(testDirectory, "feedback.sqlite");
process.env["FEEDBACK_DESTINATION_EMAIL"] = "feedback@example.com";
delete process.env["RESEND_API_KEY"];
delete process.env["FEEDBACK_WEBHOOK_URL"];

const [{ createFeedbackApp }, { closeChatDatabase }, { resetDatabaseClientForTests }] =
  await Promise.all([
    import("./feedbackApp.js"),
    import("../../platform/database/chatDatabase.js"),
    import("../../platform/database/databaseClient.js"),
  ]);

after(() => {
  closeChatDatabase();
  resetDatabaseClientForTests();
  fs.rmSync(testDirectory, { recursive: true, force: true });
});

test("Feedback service exposes feedback and health routes without mounting monolith APIs", async () => {
  const server: Server = createServer(createFeedbackApp());
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === "object");
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const healthResponse = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthResponse.status, 200);
    assert.equal(((await healthResponse.json()) as { driver: string }).driver, "sqlite");

    const readyResponse = await fetch(`${baseUrl}/api/readyz`);
    assert.equal(readyResponse.status, 200);
    const readiness = (await readyResponse.json()) as {
      status: string;
      persistentStorageReady: boolean;
    };
    assert.equal(readiness.status, "ready");
    assert.equal(readiness.persistentStorageReady, false);

    const feedbackResponse = await fetch(`${baseUrl}/api/feedback`);
    assert.equal(feedbackResponse.status, 200);

    const expiredToken = `e30.${Buffer.from(JSON.stringify({ exp: 1 })).toString("base64url")}.signature`;
    const invalidBearerResponse = await fetch(`${baseUrl}/api/feedback`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(invalidBearerResponse.status, 401);
    assert.match(invalidBearerResponse.headers.get("www-authenticate") || "", /invalid_token/);

    const monolithRouteResponse = await fetch(`${baseUrl}/api/chat`);
    assert.equal(monolithRouteResponse.status, 404);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
  }
});

test("Feedback service refuses a production SQLite runtime before accepting traffic", () => {
  const previousNodeEnv = process.env["NODE_ENV"];
  const previousRuntime = process.env["OPENEDUP_CONTAINER_RUNTIME"];
  const previousDatabaseUrl = process.env["DATABASE_URL"];
  process.env["NODE_ENV"] = "production";
  process.env["OPENEDUP_CONTAINER_RUNTIME"] = "1";
  delete process.env["DATABASE_URL"];

  try {
    assert.throws(createFeedbackApp, /DATABASE_URL is required for the Feedback service/);
  } finally {
    if (previousNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = previousNodeEnv;
    if (previousRuntime === undefined) delete process.env["OPENEDUP_CONTAINER_RUNTIME"];
    else process.env["OPENEDUP_CONTAINER_RUNTIME"] = previousRuntime;
    if (previousDatabaseUrl === undefined) delete process.env["DATABASE_URL"];
    else process.env["DATABASE_URL"] = previousDatabaseUrl;
  }
});
