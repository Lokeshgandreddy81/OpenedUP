import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import {
  clearTokenVerificationCache,
  getTokenVerificationCacheSize,
  InvalidSupabaseAccessTokenError,
  verifySupabaseAccessToken,
} from "./supabaseAuth.js";

const fakeUrl = "https://example-test.supabase.co";
const fakeKey = "test-pub-key";

type FetcherType = typeof fetch;

function makeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "ES256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = Buffer.from("dummy-signature").toString("base64url");
  return `${header}.${body}.${sig}`;
}

beforeEach(() => {
  clearTokenVerificationCache();
});

test("valid token hits the cache on the second call without invoking remote fetch", async () => {
  let fetchCount = 0;
  const mockFetcher: FetcherType = async () => {
    fetchCount += 1;
    return new Response(
      JSON.stringify({
        id: "usr-123",
        email: "alice@example.com",
        email_confirmed_at: "2026-01-01T00:00:00Z",
        app_metadata: { role: "admin", orgId: "org-456" },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  const token = makeJwt({ sub: "usr-123", exp: Math.floor(Date.now() / 1000) + 3600 });

  // First call: calls remote fetch
  const principal1 = await verifySupabaseAccessToken(token, {
    url: fakeUrl,
    publishableKey: fakeKey,
    fetcher: mockFetcher,
  });

  assert.equal(fetchCount, 1);
  assert.equal(principal1.uid, "usr-123");
  assert.equal(principal1.email, "alice@example.com");
  assert.equal(principal1.role, "admin");
  assert.equal(principal1.orgId, "org-456");
  assert.equal(getTokenVerificationCacheSize(), 1);

  // Second call: served from cache, fetchCount remains 1
  const principal2 = await verifySupabaseAccessToken(token, {
    url: fakeUrl,
    publishableKey: fakeKey,
    fetcher: mockFetcher,
  });

  assert.equal(fetchCount, 1);
  assert.deepEqual(principal1, principal2);
});

test("expired token is rejected and never cached", async () => {
  let fetchCount = 0;
  const mockFetcher: FetcherType = async () => {
    fetchCount += 1;
    return new Response(JSON.stringify({}), { status: 401 });
  };

  const expiredToken = makeJwt({ sub: "usr-expired", exp: Math.floor(Date.now() / 1000) - 60 });

  await assert.rejects(
    async () => {
      await verifySupabaseAccessToken(expiredToken, {
        url: fakeUrl,
        publishableKey: fakeKey,
        fetcher: mockFetcher,
      });
    },
    InvalidSupabaseAccessTokenError
  );

  assert.equal(fetchCount, 0); // Caught before remote call due to exp claim
  assert.equal(getTokenVerificationCacheSize(), 0);
});

test("a bad token is never cached", async () => {
  let fetchCount = 0;
  const mockFetcher: FetcherType = async () => {
    fetchCount += 1;
    return new Response(JSON.stringify({ error: "invalid_grant" }), { status: 401 });
  };

  const badToken = makeJwt({ sub: "usr-bad", exp: Math.floor(Date.now() / 1000) + 3600 });

  await assert.rejects(
    async () => {
      await verifySupabaseAccessToken(badToken, {
        url: fakeUrl,
        publishableKey: fakeKey,
        fetcher: mockFetcher,
      });
    },
    InvalidSupabaseAccessTokenError
  );

  assert.equal(fetchCount, 1);
  assert.equal(getTokenVerificationCacheSize(), 0);

  // Second call: still tries remote fetch because nothing was cached
  await assert.rejects(
    async () => {
      await verifySupabaseAccessToken(badToken, {
        url: fakeUrl,
        publishableKey: fakeKey,
        fetcher: mockFetcher,
      });
    },
    InvalidSupabaseAccessTokenError
  );

  assert.equal(fetchCount, 2);
  assert.equal(getTokenVerificationCacheSize(), 0);
});

test("cache expiry is respected and refetches after expiry", async () => {
  let fetchCount = 0;
  const mockFetcher: FetcherType = async () => {
    fetchCount += 1;
    return new Response(
      JSON.stringify({
        id: "usr-short-lived",
        email: "short@example.com",
        email_confirmed_at: "2026-01-01T00:00:00Z",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  // Token expires in 1 second
  const token = makeJwt({ sub: "usr-short-lived", exp: Math.floor(Date.now() / 1000) + 1 });

  await verifySupabaseAccessToken(token, {
    url: fakeUrl,
    publishableKey: fakeKey,
    fetcher: mockFetcher,
  });
  assert.equal(fetchCount, 1);
  assert.equal(getTokenVerificationCacheSize(), 1);

  // Wait for 1.1s so token and cache entry expire
  await new Promise((r) => setTimeout(r, 1100));

  // Now token has expired, calling it rejects with InvalidSupabaseAccessTokenError
  await assert.rejects(
    async () => {
      await verifySupabaseAccessToken(token, {
        url: fakeUrl,
        publishableKey: fakeKey,
        fetcher: mockFetcher,
      });
    },
    InvalidSupabaseAccessTokenError
  );

  // Stale entry removed
  assert.equal(getTokenVerificationCacheSize(), 0);
});
