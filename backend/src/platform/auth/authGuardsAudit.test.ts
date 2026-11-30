import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

test("security audit: API authorization guards enforce strict JWT verification & boundary isolation", async () => {
  const directory = fs.mkdtempSync(path.join(os.homedir(), ".auth-guards-audit-"));
  const origNodeEnv = process.env["NODE_ENV"];
  const origChatDb = process.env["CHAT_DB_PATH"];
  const origDbUrl = process.env["DATABASE_URL"];
  const origByok = process.env["BYOK_ENCRYPTION_KEY"];
  const origCron = process.env["CRON_SECRET"];
  const origDevAuth = process.env["ALLOW_DEV_HEADER_AUTH"];
  const origSupabaseUrl = process.env["SUPABASE_URL"];
  const origSupabaseKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const origSupabaseAnon = process.env["SUPABASE_ANON_KEY"];

  process.env["NODE_ENV"] = "production";
  process.env["CHAT_DB_PATH"] = path.join(directory, "chat.sqlite");
  process.env["DATABASE_URL"] = "postgres://test:test@127.0.0.1:5432/test";
  process.env["BYOK_ENCRYPTION_KEY"] = Buffer.alloc(32, 7).toString("base64");
  process.env["CRON_SECRET"] = "super-secure-production-cron-secret-32-chars";
  process.env["SUPABASE_URL"] = "https://mock-auth-guards.supabase.co";
  process.env["SUPABASE_PUBLISHABLE_KEY"] = "mock-publishable-key-for-auth-guard-test";
  delete process.env["ALLOW_DEV_HEADER_AUTH"];

  const nativeFetch = globalThis.fetch;
  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url.includes("/auth/v1/user")) {
      return new Response(JSON.stringify({ message: "Invalid token" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }
    return nativeFetch(input, init);
  };

  let server: ReturnType<(typeof import("node:http"))["createServer"]> | undefined;

  try {
    const [{ createApp }, { closeChatDatabase }] = await Promise.all([
      import("../../app.js"),
      import("../database/chatDatabase.js"),
    ]);

    const app = createApp();
    server = app.listen(0);
    await new Promise<void>((resolve, reject) => {
      server!.once("listening", resolve);
      server!.once("error", reject);
    });

    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const baseUrl = `http://127.0.0.1:${address.port}`;

    // 1. Cron endpoint rejects missing or invalid CRON_SECRET
    const unauthCron = await fetch(`${baseUrl}/api/cron/scheduled-tasks`);
    assert.equal(unauthCron.status, 401);
    const badCron = await fetch(`${baseUrl}/api/cron/scheduled-tasks`, {
      headers: { Authorization: "Bearer wrong-secret" },
    });
    assert.equal(badCron.status, 401);

    // 2. Production endpoints reject unauthenticated callers with 401
    const protectedPaths = [
      "/api/scheduled-tasks",
      "/api/conversations",
      "/api/conversations/compaction-auth-check/compact",
      "/api/artifacts",
      "/api/credentials",
      "/api/projects",
      "/api/skills",
    ];

    for (const path of protectedPaths) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(
        res.status,
        401,
        `Expected ${path} to return 401 when called anonymously in production, got ${res.status}`
      );
      const json = await res.json();
      assert.equal(json.error, "Sign in to access this resource.");
    }

    // 3. Protected endpoints reject invalid/forged JWT tokens with 401
    const forgedToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.fake";
    for (const path of protectedPaths) {
      const res = await fetch(`${baseUrl}${path}`, {
        headers: { Authorization: `Bearer ${forgedToken}` },
      });
      assert.equal(
        res.status,
        401,
        `Expected ${path} to return 401 for forged token, got ${res.status}`
      );
    }

    closeChatDatabase();
  } finally {
    globalThis.fetch = nativeFetch;
    if (server?.listening) {
      await new Promise<void>((resolve) => {
        server!.close(() => resolve());
      });
    }
    if (origNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = origNodeEnv;
    if (origChatDb === undefined) delete process.env["CHAT_DB_PATH"];
    else process.env["CHAT_DB_PATH"] = origChatDb;
    if (origDbUrl === undefined) delete process.env["DATABASE_URL"];
    else process.env["DATABASE_URL"] = origDbUrl;
    if (origByok === undefined) delete process.env["BYOK_ENCRYPTION_KEY"];
    else process.env["BYOK_ENCRYPTION_KEY"] = origByok;
    if (origCron === undefined) delete process.env["CRON_SECRET"];
    else process.env["CRON_SECRET"] = origCron;
    if (origDevAuth === undefined) delete process.env["ALLOW_DEV_HEADER_AUTH"];
    else process.env["ALLOW_DEV_HEADER_AUTH"] = origDevAuth;
    if (origSupabaseUrl === undefined) delete process.env["SUPABASE_URL"];
    else process.env["SUPABASE_URL"] = origSupabaseUrl;
    if (origSupabaseKey === undefined) delete process.env["SUPABASE_PUBLISHABLE_KEY"];
    else process.env["SUPABASE_PUBLISHABLE_KEY"] = origSupabaseKey;
    if (origSupabaseAnon === undefined) delete process.env["SUPABASE_ANON_KEY"];
    else process.env["SUPABASE_ANON_KEY"] = origSupabaseAnon;

    try {
      fs.rmSync(directory, { recursive: true, force: true });
    } catch {
      // Temporary directory cleanup is best-effort after the assertions finish.
    }
  }
});
