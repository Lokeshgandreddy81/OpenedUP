import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import type { Request, Response } from "express";
import {
  clearTokenVerificationCache,
  getTokenVerificationCacheSize,
  InvalidSupabaseAccessTokenError,
  requireSupabaseUser,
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

  await assert.rejects(async () => {
    await verifySupabaseAccessToken(expiredToken, {
      url: fakeUrl,
      publishableKey: fakeKey,
      fetcher: mockFetcher,
    });
  }, InvalidSupabaseAccessTokenError);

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

  await assert.rejects(async () => {
    await verifySupabaseAccessToken(badToken, {
      url: fakeUrl,
      publishableKey: fakeKey,
      fetcher: mockFetcher,
    });
  }, InvalidSupabaseAccessTokenError);

  assert.equal(fetchCount, 1);
  assert.equal(getTokenVerificationCacheSize(), 0);

  // Second call: still tries remote fetch because nothing was cached
  await assert.rejects(async () => {
    await verifySupabaseAccessToken(badToken, {
      url: fakeUrl,
      publishableKey: fakeKey,
      fetcher: mockFetcher,
    });
  }, InvalidSupabaseAccessTokenError);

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
  await assert.rejects(async () => {
    await verifySupabaseAccessToken(token, {
      url: fakeUrl,
      publishableKey: fakeKey,
      fetcher: mockFetcher,
    });
  }, InvalidSupabaseAccessTokenError);

  // Stale entry removed
  assert.equal(getTokenVerificationCacheSize(), 0);
});

test("5 parallel calls on a cold cache cause exactly 1 remote fetch", async () => {
  let fetchCount = 0;
  const mockFetcher: FetcherType = async () => {
    fetchCount += 1;
    // Simulate slight remote latency so parallel calls arrive while in-flight
    await new Promise((r) => setTimeout(r, 25));
    return new Response(
      JSON.stringify({
        id: "usr-parallel",
        email: "parallel@example.com",
        email_confirmed_at: "2026-01-01T00:00:00Z",
        app_metadata: { role: "user" },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  const token = makeJwt({ sub: "usr-parallel", exp: Math.floor(Date.now() / 1000) + 3600 });

  // Fire 5 requests concurrently on a completely cold cache
  const results = await Promise.all([
    verifySupabaseAccessToken(token, {
      url: fakeUrl,
      publishableKey: fakeKey,
      fetcher: mockFetcher,
    }),
    verifySupabaseAccessToken(token, {
      url: fakeUrl,
      publishableKey: fakeKey,
      fetcher: mockFetcher,
    }),
    verifySupabaseAccessToken(token, {
      url: fakeUrl,
      publishableKey: fakeKey,
      fetcher: mockFetcher,
    }),
    verifySupabaseAccessToken(token, {
      url: fakeUrl,
      publishableKey: fakeKey,
      fetcher: mockFetcher,
    }),
    verifySupabaseAccessToken(token, {
      url: fakeUrl,
      publishableKey: fakeKey,
      fetcher: mockFetcher,
    }),
  ]);

  // All 5 callers get the exact same verified principal
  assert.equal(fetchCount, 1);
  for (const principal of results) {
    assert.equal(principal.uid, "usr-parallel");
    assert.equal(principal.email, "parallel@example.com");
  }
  assert.equal(getTokenVerificationCacheSize(), 1);
});

test("user with unconfirmed email is rejected with InvalidSupabaseAccessTokenError", async () => {
  const mockFetcher: FetcherType = async () => {
    return new Response(
      JSON.stringify({
        id: "usr-unconfirmed",
        email: "unconfirmed@example.com",
        email_confirmed_at: null,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };
  const token = makeJwt({ sub: "usr-unconfirmed", exp: Math.floor(Date.now() / 1000) + 3600 });
  await assert.rejects(
    () =>
      verifySupabaseAccessToken(token, {
        url: fakeUrl,
        publishableKey: fakeKey,
        fetcher: mockFetcher,
      }),
    InvalidSupabaseAccessTokenError
  );
  assert.equal(getTokenVerificationCacheSize(), 0);
});

test("user with oversized or empty id is rejected with InvalidSupabaseAccessTokenError", async () => {
  const mockFetcherOversized: FetcherType = async () => {
    return new Response(
      JSON.stringify({
        id: "u".repeat(129),
        email: "oversized@example.com",
        email_confirmed_at: "2026-01-01T00:00:00Z",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };
  const tokenOversized = makeJwt({
    sub: "usr-oversized",
    exp: Math.floor(Date.now() / 1000) + 3600,
  });
  await assert.rejects(
    () =>
      verifySupabaseAccessToken(tokenOversized, {
        url: fakeUrl,
        publishableKey: fakeKey,
        fetcher: mockFetcherOversized,
      }),
    InvalidSupabaseAccessTokenError
  );

  const mockFetcherEmpty: FetcherType = async () => {
    return new Response(
      JSON.stringify({
        id: "",
        email: "empty@example.com",
        email_confirmed_at: "2026-01-01T00:00:00Z",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };
  const tokenEmpty = makeJwt({ sub: "usr-empty", exp: Math.floor(Date.now() / 1000) + 3600 });
  await assert.rejects(
    () =>
      verifySupabaseAccessToken(tokenEmpty, {
        url: fakeUrl,
        publishableKey: fakeKey,
        fetcher: mockFetcherEmpty,
      }),
    InvalidSupabaseAccessTokenError
  );
  assert.equal(getTokenVerificationCacheSize(), 0);
});

test("requireSupabaseUser middleware enforces authentication headers and passes authenticated requests", async () => {
  // 1. Missing authorization header -> 401 with WWW-Authenticate: Bearer
  {
    let statusCode = 0;
    let responseBody: Record<string, unknown> = {};
    const headers = new Map<string, string>();
    const req = { headers: {}, id: "req-unauth-1" } as unknown as Request;
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(body: unknown) {
        responseBody = body as Record<string, unknown>;
        return this;
      },
      setHeader(name: string, val: string) {
        headers.set(name.toLowerCase(), val);
        return this;
      },
    } as unknown as Response;

    let nextCalled = false;
    await requireSupabaseUser(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(statusCode, 401);
    assert.equal(headers.get("www-authenticate"), "Bearer");
    assert.equal(responseBody.error, "Sign in to access this resource.");
    assert.equal(responseBody.requestId, "req-unauth-1");
  }

  // 2. Already authenticated principal on request -> calls next() immediately
  {
    const req = { principal: { uid: "pre-authenticated-user" } } as unknown as Request;
    let nextCalled = false;
    await requireSupabaseUser(req, {} as unknown as Response, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
  }
});
