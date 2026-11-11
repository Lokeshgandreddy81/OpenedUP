import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { after, type TestContext } from "node:test";

const origChatDbPath = process.env["CHAT_DB_PATH"];
const origSupabaseUrl = process.env["SUPABASE_URL"];
const origSupabasePubKey = process.env["SUPABASE_PUBLISHABLE_KEY"];

const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "openedup-upload-routes-"));
process.env["CHAT_DB_PATH"] = path.join(testDirectory, "upload-test.sqlite");
process.env["SUPABASE_URL"] = "https://openedup-upload-routes-test.supabase.co";
process.env["SUPABASE_PUBLISHABLE_KEY"] = "test-supabase-publishable-key";

const [{ createApp }, { closeChatDatabase }] = await Promise.all([
  import("../../app.js"),
  import("../database/chatDatabase.js"),
]);

const supabaseUserUrl = `${process.env["SUPABASE_URL"]}/auth/v1/user`;
const nativeFetch = globalThis.fetch.bind(globalThis);

after(() => {
  closeChatDatabase();
  fs.rmSync(testDirectory, { recursive: true, force: true });
  if (origChatDbPath === undefined) delete process.env["CHAT_DB_PATH"];
  else process.env["CHAT_DB_PATH"] = origChatDbPath;
  if (origSupabaseUrl === undefined) delete process.env["SUPABASE_URL"];
  else process.env["SUPABASE_URL"] = origSupabaseUrl;
  if (origSupabasePubKey === undefined) delete process.env["SUPABASE_PUBLISHABLE_KEY"];
  else process.env["SUPABASE_PUBLISHABLE_KEY"] = origSupabasePubKey;
});

function tokenFor(uid: string): string {
  return `test-access-token:${uid}`;
}

function mockSupabaseUserLookup(t: TestContext): void {
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.includes("/auth/v1/user")) return nativeFetch(input, init);
    const authorization = new Headers(init?.headers).get("Authorization") ?? "";
    const uid = authorization.match(/^Bearer test-access-token:(.+)$/)?.[1];
    if (!uid) return new Response(JSON.stringify({ message: "Invalid token" }), { status: 401 });
    return new Response(
      JSON.stringify({
        id: uid,
        email: `${uid}@example.test`,
        email_confirmed_at: "2026-01-01T00:00:00Z",
        app_metadata: { role: "user" },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  });
}

test("Upload routes: enforce authentication, body schema validation, and account isolation", async (t) => {
  mockSupabaseUserLookup(t);
  const server: Server = createServer(createApp());
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === "object");
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Unauthenticated request must return 401
    const unauthRes = await fetch(`${baseUrl}/api/uploads/signed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        purpose: "pdf",
        fileName: "research.pdf",
        contentType: "application/pdf",
        sizeBytes: 1024,
      }),
    });
    assert.equal(unauthRes.status, 401);
    const unauthData = (await unauthRes.json()) as { error?: string };
    assert.ok(unauthData.error);

    // 2. Authenticated request with invalid body (unsupported purpose, negative size) must return 400
    const invalidBodyRes = await fetch(`${baseUrl}/api/uploads/signed`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenFor("user-qa-1")}`,
      },
      body: JSON.stringify({
        purpose: "invalid-purpose",
        fileName: "malicious.exe",
        contentType: "application/octet-stream",
        sizeBytes: -100,
      }),
    });
    assert.equal(invalidBodyRes.status, 400);

    // 3. Project snapshot upload with mismatched X-Expected-User-Id must return 409 Conflict
    const conflictRes = await fetch(`${baseUrl}/api/uploads/signed`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenFor("user-qa-1")}`,
        "X-Expected-User-Id": "different-user-account",
      },
      body: JSON.stringify({
        purpose: "project-snapshot",
        fileName: "sara-project-snapshot.json",
        contentType: "application/json",
        sizeBytes: 2048,
      }),
    });
    assert.equal(conflictRes.status, 409);
    const conflictData = (await conflictRes.json()) as { error?: string };
    assert.ok(conflictData.error?.includes("signed-in account changed"));

    // 4. When Supabase storage admin credentials are not set on host, returns 503 Service Unavailable
    const serviceUnavailRes = await fetch(`${baseUrl}/api/uploads/signed`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenFor("user-qa-1")}`,
        "X-Expected-User-Id": "user-qa-1",
      },
      body: JSON.stringify({
        purpose: "project-snapshot",
        fileName: "sara-project-snapshot.json",
        contentType: "application/json",
        sizeBytes: 2048,
      }),
    });
    assert.equal(serviceUnavailRes.status, 503);
    const serviceData = (await serviceUnavailRes.json()) as { error?: string };
    assert.ok(serviceData.error?.includes("Supabase Storage is not configured"));
  } finally {
    server.close();
  }
});
