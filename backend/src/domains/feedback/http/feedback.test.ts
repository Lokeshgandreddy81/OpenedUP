import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { after } from "node:test";

const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "openedup-feedback-routes-"));
process.env["CHAT_DB_PATH"] = path.join(testDirectory, "feedback.sqlite");
process.env["FEEDBACK_DESTINATION_EMAIL"] = "saraversion4@gmail.com";
delete process.env["RESEND_API_KEY"];
delete process.env["FEEDBACK_WEBHOOK_URL"];

const [{ createApp }, { closeChatDatabase }] = await Promise.all([
  import("../../../app.js"),
  import("../../../platform/database/chatDatabase.js"),
]);

after(() => {
  closeChatDatabase();
  fs.rmSync(testDirectory, { recursive: true, force: true });
});

test("Feedback API supports submission, listing, discussion replies, and reactions", async () => {
  const previousRole = process.env["DEV_ROLE"];
  process.env["DEV_ROLE"] = "admin";
  const server: Server = createServer(createApp());
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === "object");
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Submit invalid feedback (missing title & too short message)
    const badRes = await fetch(`${baseUrl}/api/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category: "idea", title: "a", message: "hi" }),
    });
    assert.equal(badRes.status, 400);

    // 2. Submit valid feedback
    const createRes = await fetch(`${baseUrl}/api/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: "idea",
        sentiment: "love",
        title: "Add Linear integration to Artifacts",
        message: "It would be super helpful to export code reviews directly as Linear issues.",
        userName: "Brooklyn Simmons",
        userEmail: "brooklyn@example.com",
        tags: ["Linear", "Artifacts"],
        metadata: { client: "web-app", os: "macOS" },
      }),
    });
    assert.equal(createRes.status, 201);
    const createData = (await createRes.json()) as {
      feedback: {
        id: string;
        title: string;
        category: string;
        sentiment: string;
        status: string;
        likesCount: number;
      };
      targetEmailConfigured: string;
      notification: { accepted: boolean; method: string };
    };
    assert.equal(createData.feedback.title, "Add Linear integration to Artifacts");
    assert.equal(createData.feedback.category, "idea");
    assert.equal(createData.feedback.sentiment, "love");
    assert.equal(createData.feedback.status, "received");
    assert.equal(createData.targetEmailConfigured, "saraversion4@gmail.com");
    assert.deepEqual(createData.notification, { accepted: false, method: "not_configured" });

    const feedbackId = createData.feedback.id;

    // 3. List feedback
    const listRes = await fetch(`${baseUrl}/api/feedback`);
    assert.equal(listRes.status, 200);
    const listData = (await listRes.json()) as { feedbacks: Array<{ id: string; title: string }> };
    assert(listData.feedbacks.some((f) => f.id === feedbackId));

    // 4. Add reply / discussion comment
    const commentRes = await fetch(`${baseUrl}/api/feedback/${feedbackId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: "Love this idea! We are actively designing this for v2.5.",
        authorName: "Founder",
      }),
    });
    assert.equal(commentRes.status, 201);
    const commentData = (await commentRes.json()) as {
      comment: { content: string; authorName: string };
    };
    assert.equal(
      commentData.comment.content,
      "Love this idea! We are actively designing this for v2.5."
    );

    // 5. Toggle like / reaction
    const likeRes = await fetch(`${baseUrl}/api/feedback/${feedbackId}/like`, {
      method: "POST",
    });
    assert.equal(likeRes.status, 200);
    const likeData = (await likeRes.json()) as { likesCount: number };
    assert.equal(likeData.likesCount, 1);

    // 6. Update status (resolve note)
    const statusRes = await fetch(`${baseUrl}/api/feedback/${feedbackId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "resolved" }),
    });
    assert.equal(statusRes.status, 200);
    const statusData = (await statusRes.json()) as { status: string };
    assert.equal(statusData.status, "resolved");
  } finally {
    if (previousRole === undefined) delete process.env["DEV_ROLE"];
    else process.env["DEV_ROLE"] = previousRole;
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});

test("Feedback API is accessible without sign-in credentials even in production environment", async () => {
  const previousEnv = process.env["NODE_ENV"];
  const previousDb = process.env["CHAT_DB_PATH"];
  const previousKey = process.env["BYOK_ENCRYPTION_KEY"];

  const prodTestDb = path.join(process.cwd(), `.test-feedback-prod-${Date.now()}.sqlite`);
  process.env["NODE_ENV"] = "production";
  process.env["CHAT_DB_PATH"] = prodTestDb;
  process.env["BYOK_ENCRYPTION_KEY"] = Buffer.alloc(32).toString("base64");

  const server: Server = createServer(createApp());
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === "object");
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // Should be able to submit feedback without Authorization header in production
    const guestSubmitRes = await fetch(`${baseUrl}/api/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: "bug",
        visibility: "public",
        title: "Guest user bug report",
        message: "Testing feedback submission from an unauthenticated user in production mode.",
        userEmail: "guest@example.com",
      }),
    });
    assert.equal(guestSubmitRes.status, 201);

    const guestListRes = await fetch(`${baseUrl}/api/feedback`);
    assert.equal(guestListRes.status, 200);
  } finally {
    process.env["NODE_ENV"] = previousEnv;
    if (previousDb) process.env["CHAT_DB_PATH"] = previousDb;
    else delete process.env["CHAT_DB_PATH"];
    if (previousKey) process.env["BYOK_ENCRYPTION_KEY"] = previousKey;
    else delete process.env["BYOK_ENCRYPTION_KEY"];

    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
    try {
      if (fs.existsSync(prodTestDb)) fs.unlinkSync(prodTestDb);
    } catch {
      // Ignore cleanup error
    }
  }
});
