import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { after, type TestContext } from "node:test";
import { resetDatabaseClientForTests } from "../../../platform/database/databaseClient.js";

const originalChatDbPath = process.env["CHAT_DB_PATH"];
const originalSupabaseUrl = process.env["SUPABASE_URL"];
const originalSupabasePublishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
const originalSupabaseSecretKey = process.env["SUPABASE_SECRET_KEY"];

const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "openedup-chat-preferences-"));
process.env["CHAT_DB_PATH"] = path.join(testDirectory, "preferences.sqlite");
process.env["SUPABASE_URL"] = "https://openedup-chat-preferences-test.supabase.co";
process.env["SUPABASE_PUBLISHABLE_KEY"] = "test-supabase-publishable-key";
process.env["SUPABASE_SECRET_KEY"] = "test-supabase-secret-key";

resetDatabaseClientForTests();
const [{ createApp }, { closeChatDatabase }] = await Promise.all([
  import("../../../app.js"),
  import("../../../platform/database/chatDatabase.js"),
]);

const supabaseUserUrl = `${process.env["SUPABASE_URL"]}/auth/v1/user`;
const nativeFetch = globalThis.fetch.bind(globalThis);

after(() => {
  closeChatDatabase();
  resetDatabaseClientForTests();
  fs.rmSync(testDirectory, { recursive: true, force: true });
  if (originalChatDbPath === undefined) delete process.env["CHAT_DB_PATH"];
  else process.env["CHAT_DB_PATH"] = originalChatDbPath;
  if (originalSupabaseUrl === undefined) delete process.env["SUPABASE_URL"];
  else process.env["SUPABASE_URL"] = originalSupabaseUrl;
  if (originalSupabasePublishableKey === undefined) delete process.env["SUPABASE_PUBLISHABLE_KEY"];
  else process.env["SUPABASE_PUBLISHABLE_KEY"] = originalSupabasePublishableKey;
  if (originalSupabaseSecretKey === undefined) delete process.env["SUPABASE_SECRET_KEY"];
  else process.env["SUPABASE_SECRET_KEY"] = originalSupabaseSecretKey;
});

function tokenFor(uid: string): string {
  return `test-access-token:${uid}`;
}

function mockSupabaseUserLookup(t: TestContext): void {
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === supabaseUserUrl) {
      const authorization = new Headers(init?.headers).get("Authorization") ?? "";
      const uid = authorization.match(/^Bearer test-access-token:(.+)$/)?.[1];
      if (!uid) return new Response(JSON.stringify({ message: "Invalid token" }), { status: 401 });
      return new Response(
        JSON.stringify({
          id: uid,
          email: `${uid}@example.test`,
          email_confirmed_at: "2026-01-01T00:00:00Z",
          app_metadata: {},
        }),
        { headers: { "Content-Type": "application/json" } }
      );
    }
    return nativeFetch(input, init);
  });
}

test("custom instructions require sign-in and stay scoped to the signed-in account", async (t) => {
  const app = createApp();
  const server: Server = createServer(app);
  mockSupabaseUserLookup(t);

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
  });

  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const baseUrl = `http://127.0.0.1:${address.port}/api/chat/preferences`;
  const ownerHeaders = {
    Authorization: `Bearer ${tokenFor("preferences-owner")}`,
    "Content-Type": "application/json",
  };
  const otherHeaders = {
    Authorization: `Bearer ${tokenFor("preferences-other")}`,
    "Content-Type": "application/json",
  };

  const unauthenticated = await nativeFetch(baseUrl);
  assert.equal(unauthenticated.status, 401);

  const emptyOwner = await nativeFetch(baseUrl, { headers: ownerHeaders });
  assert.equal(emptyOwner.status, 200);
  assert.deepEqual(await emptyOwner.json(), { customInstructions: "", updatedAt: null });

  const saved = await nativeFetch(baseUrl, {
    method: "PUT",
    headers: ownerHeaders,
    body: JSON.stringify({ customInstructions: "Prefer concise answers with examples." }),
  });
  assert.equal(saved.status, 200);
  const savedBody = (await saved.json()) as { customInstructions: string; updatedAt: number };
  assert.equal(savedBody.customInstructions, "Prefer concise answers with examples.");
  assert.equal(typeof savedBody.updatedAt, "number");

  const ownerRead = await nativeFetch(baseUrl, { headers: ownerHeaders });
  assert.deepEqual(await ownerRead.json(), savedBody);

  const otherRead = await nativeFetch(baseUrl, { headers: otherHeaders });
  assert.deepEqual(await otherRead.json(), { customInstructions: "", updatedAt: null });

  const tooLong = await nativeFetch(baseUrl, {
    method: "PUT",
    headers: ownerHeaders,
    body: JSON.stringify({ customInstructions: "a".repeat(4_001) }),
  });
  assert.equal(tooLong.status, 400);
});
