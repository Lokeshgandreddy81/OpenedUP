import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import type { Request, Response } from "express";
import {
  listCredentials,
  getCapabilities,
  putCredential,
  updateCredentialEndpoint,
  removeCredential,
  getAttestation,
  parseGoogleModelProbeResponse,
  checkProviderModels,
} from "./credential.controller.js";
import { getProviderCredential } from "../application/credentialVault.js";
import { getChatDatabase } from "../../../platform/database/chatDatabase.js";

function setupIsolatedEnv() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "controller-test-"));
  const origEnv = { ...process.env };
  process.env["CHAT_DB_PATH"] = ":memory:";
  process.env["KEY_STORAGE_DIR"] = tmpDir;
  delete process.env["BYOK_ENCRYPTION_KEY"];
  process.env["NODE_ENV"] = "test";

  return {
    tmpDir,
    cleanup: () => {
      process.env = origEnv;
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {
        // ignore cleanup error
      }
    },
  };
}

function mockResponse() {
  let statusCode = 200;
  let jsonBody: unknown = undefined;
  let ended = false;

  const res = {
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      jsonBody = payload;
      ended = true;
      return res;
    },
    end() {
      ended = true;
      return res;
    },
    get statusCode() {
      return statusCode;
    },
    get body() {
      return jsonBody;
    },
    get ended() {
      return ended;
    },
  } as unknown as Response & { statusCode: number; body: unknown; ended: boolean };

  return res;
}

test("Google model probe reports useful safe completion diagnostics", () => {
  const budgetExceeded = parseGoogleModelProbeResponse(
    { candidates: [{ finishReason: "MAX_TOKENS" }] },
    "Gemini"
  );
  assert.equal(budgetExceeded.ok, false);
  assert.equal(budgetExceeded.finishReason, "MAX_TOKENS");
  assert.match(budgetExceeded.message, /output budget/i);

  const promptBlocked = parseGoogleModelProbeResponse(
    { promptFeedback: { blockReason: "SAFETY" } },
    "Gemini"
  );
  assert.equal(promptBlocked.ok, false);
  assert.equal(promptBlocked.blockReason, "SAFETY");
  assert.match(promptBlocked.message, /blocked the test prompt/i);

  const successful = parseGoogleModelProbeResponse(
    { candidates: [{ content: { parts: [{ text: "OK" }] }, finishReason: "STOP" }] },
    "Gemini"
  );
  assert.equal(successful.ok, true);
  assert.equal(successful.finishReason, "STOP");

  const untrustedDiagnostics = parseGoogleModelProbeResponse(
    {
      candidates: [{ finishReason: "private-provider-detail" }],
      promptFeedback: { blockReason: "key=secret-provider-key" },
    },
    "Gemini"
  );
  assert.equal(untrustedDiagnostics.finishReason, undefined);
  assert.equal(untrustedDiagnostics.blockReason, undefined);
  assert.doesNotMatch(
    JSON.stringify(untrustedDiagnostics),
    /secret-provider-key|private-provider-detail/
  );
});

test("Credential HTTP Controller: list, put, patch endpoint, and remove", async () => {
  const { cleanup } = setupIsolatedEnv();
  try {
    const userId = "test-http-user";
    const reqBase = {
      principal: { uid: userId },
    } as unknown as Request;

    // 1. Initial list should be empty
    const listRes1 = mockResponse();
    await listCredentials(reqBase, listRes1);
    assert.equal(listRes1.statusCode, 200);
    assert.deepEqual(listRes1.body, { providers: [], unavailableProviders: [] });

    // 2. Put credential
    const putReq = {
      ...reqBase,
      body: {
        provider: "anthropic",
        apiKey: "sk-ant-test-controller-123",
      },
    } as unknown as Request;
    const putRes = mockResponse();
    await putCredential(putReq, putRes);
    assert.equal(putRes.statusCode, 204);
    assert.equal(putRes.ended, true);

    // Verify it is in database
    const saved = await getProviderCredential(userId, "anthropic");
    assert.equal(saved?.apiKey, "sk-ant-test-controller-123");

    // 3. List should now contain anthropic
    const listRes2 = mockResponse();
    await listCredentials(reqBase, listRes2);
    assert.equal(listRes2.statusCode, 200);
    assert.deepEqual(listRes2.body, { providers: ["anthropic"], unavailableProviders: [] });

    // 4. Update endpoint successfully
    const patchReq = {
      ...reqBase,
      body: {
        provider: "anthropic",
        baseUrl: "https://custom.anthropic.endpoint/v1",
      },
    } as unknown as Request;
    const patchRes = mockResponse();
    await updateCredentialEndpoint(patchReq, patchRes);
    assert.equal(patchRes.statusCode, 204);

    const updated = await getProviderCredential(userId, "anthropic");
    assert.equal(updated?.apiKey, "sk-ant-test-controller-123");
    assert.equal(updated?.baseUrl, "https://custom.anthropic.endpoint/v1");

    // 4a. Reject endpoint schemes that provider dispatch will not use.
    const invalidEndpointReq = {
      ...reqBase,
      body: {
        provider: "anthropic",
        baseUrl: "http://localhost:1234/v1",
      },
    } as unknown as Request;
    const invalidEndpointRes = mockResponse();
    await updateCredentialEndpoint(invalidEndpointReq, invalidEndpointRes);
    assert.equal(invalidEndpointRes.statusCode, 400);
    assert.match((invalidEndpointRes.body as { error: string }).error, /must use HTTPS/);
    const afterInvalidEndpoint = await getProviderCredential(userId, "anthropic");
    assert.equal(afterInvalidEndpoint?.baseUrl, "https://custom.anthropic.endpoint/v1");

    // 4b. Replacing a key without sending an endpoint preserves the saved endpoint.
    const replaceKeyReq = {
      ...reqBase,
      body: {
        provider: "anthropic",
        apiKey: "sk-ant-replacement-key",
      },
    } as unknown as Request;
    const replaceKeyRes = mockResponse();
    await putCredential(replaceKeyReq, replaceKeyRes);
    assert.equal(replaceKeyRes.statusCode, 204);
    const replaced = await getProviderCredential(userId, "anthropic");
    assert.equal(replaced?.apiKey, "sk-ant-replacement-key");
    assert.equal(replaced?.baseUrl, "https://custom.anthropic.endpoint/v1");

    // 5. Update endpoint for non-existent credential returns 404
    const patchReq404 = {
      ...reqBase,
      body: {
        provider: "openai",
        baseUrl: "https://custom.openai.com",
      },
    } as unknown as Request;
    const patchRes404 = mockResponse();
    await updateCredentialEndpoint(patchReq404, patchRes404);
    assert.equal(patchRes404.statusCode, 404);
    assert.deepEqual(patchRes404.body, { error: "No saved provider credential exists." });

    // 6. Update endpoint when ciphertext is corrupted returns 422
    const db = getChatDatabase();
    db.prepare(
      "UPDATE provider_credentials SET ciphertext = ? WHERE user_id = ? AND provider_id = ?"
    ).run(crypto.randomBytes(40), userId, "anthropic");

    const patchReq422 = {
      ...reqBase,
      body: {
        provider: "anthropic",
        baseUrl: "https://new-url.com",
      },
    } as unknown as Request;
    const patchRes422 = mockResponse();
    await updateCredentialEndpoint(patchReq422, patchRes422);
    assert.equal(patchRes422.statusCode, 422);
    const errorBody = patchRes422.body as { error?: string };
    assert.ok(errorBody?.error?.includes("cannot be decrypted"));

    // 7. Remove credential
    const removeReq = {
      ...reqBase,
      params: { provider: "anthropic" },
    } as unknown as Request;
    const removeRes = mockResponse();
    await removeCredential(removeReq, removeRes);
    assert.equal(removeRes.statusCode, 204);

    // Verify it is gone
    const listRes3 = mockResponse();
    await listCredentials(reqBase, listRes3);
    assert.deepEqual(listRes3.body, { providers: [], unavailableProviders: [] });

    // 8. Attestation and vault health query
    const attestRes = mockResponse();
    getAttestation(reqBase, attestRes);
    assert.equal(attestRes.statusCode, 200);
    const attestBody = attestRes.body as {
      attestation?: { status: string; algorithm: string };
      health?: { healthy: boolean };
    };
    assert.equal(attestBody.attestation?.status, "healthy");
    assert.equal(attestBody.attestation?.algorithm, "AES-256-GCM+HKDF");
    assert.equal(attestBody.health?.healthy, true);
  } finally {
    cleanup();
  }
});

test("Credential HTTP Controller: verifies Anthropic and OpenAI-compatible providers live and reports capabilities", async (context) => {
  const { cleanup } = setupIsolatedEnv();
  try {
    const reqBase = {
      principal: { uid: "test-verify-user" },
    } as unknown as Request;

    const capResOff = mockResponse();
    getCapabilities(reqBase, capResOff);
    assert.equal(capResOff.statusCode, 200);
    assert.deepEqual(capResOff.body, { freeModelsAvailable: false });

    process.env["OPENROUTER_FREE_API_KEY"] = "sk-or-v1-free-host-key-123";
    const capResOn = mockResponse();
    getCapabilities(reqBase, capResOn);
    assert.equal(capResOn.statusCode, 200);
    assert.deepEqual(capResOn.body, { freeModelsAvailable: true });

    let capturedUrl = "";
    let capturedHeaders: Record<string, string> = {};
    context.mock.method(globalThis, "fetch", async (input: unknown, init?: RequestInit) => {
      capturedUrl = String(input);
      const headersObj = new Headers(init?.headers);
      capturedHeaders = Object.fromEntries(headersObj.entries());
      if (headersObj.get("x-api-key") === "sk-ant-bad") {
        return new Response("unauthorized", { status: 401 });
      }
      if (capturedUrl.endsWith("/messages")) {
        return new Response(
          JSON.stringify({ content: [{ type: "text", text: "OK" }], stop_reason: "end_turn" }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (capturedUrl.includes("anthropic")) {
        return new Response(
          JSON.stringify({
            data: [
              { id: "claude-sonnet-5-5", display_name: "Claude Sonnet 5.5" },
              { id: "claude-custom-live", display_name: "Claude Live" },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          data: [{ id: "gpt-6-astra" }, { id: "custom/live-model", name: "Live Model" }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });

    const antRes = mockResponse();
    await checkProviderModels(
      {
        ...reqBase,
        params: { provider: "anthropic" },
        body: { apiKey: "sk-ant-valid-key", baseUrl: "https://1.1.1.1/anthropic/v1" },
      } as unknown as Request,
      antRes
    );
    assert.equal(antRes.statusCode, 200);
    assert.equal(capturedUrl, "https://1.1.1.1/anthropic/v1/models");
    assert.equal(capturedHeaders["x-api-key"], "sk-ant-valid-key");
    const antBody = antRes.body as {
      valid: boolean;
      models: Array<{ id: string; available: boolean }>;
      discoveredModels: Array<{ id: string; name: string }>;
    };
    assert.equal(antBody.valid, true);
    assert.equal(antBody.models.find((m) => m.id === "claude-sonnet-5.5")?.available, true);
    assert.equal(
      antBody.discoveredModels.some(
        (m) => m.id === "claude-custom-live" && m.name === "Claude Live"
      ),
      true
    );

    const rejectedRes = mockResponse();
    await checkProviderModels(
      {
        ...reqBase,
        params: { provider: "anthropic" },
        body: { apiKey: "sk-ant-bad", baseUrl: "https://1.1.1.1/anthropic/v1" },
      } as unknown as Request,
      rejectedRes
    );
    assert.equal(rejectedRes.statusCode, 422);

    const customRes = mockResponse();
    await checkProviderModels(
      {
        ...reqBase,
        params: { provider: "custom" },
        body: { apiKey: "sk-or-v1-good", baseUrl: "https://1.1.1.1/openrouter/v1" },
      } as unknown as Request,
      customRes
    );
    assert.equal(customRes.statusCode, 200);
    assert.equal(capturedHeaders["authorization"], "Bearer sk-or-v1-good");
    const customBody = customRes.body as {
      discoveredModels: Array<{ id: string; name: string }>;
    };
    assert.equal(
      customBody.discoveredModels.some(
        (m) => m.id === "custom/live-model" && m.name === "Live Model"
      ),
      true
    );

    const probeRes = mockResponse();
    await checkProviderModels(
      {
        ...reqBase,
        params: { provider: "anthropic" },
        body: {
          apiKey: "sk-ant-valid-key",
          baseUrl: "https://1.1.1.1/anthropic/v1",
          modelId: "claude-sonnet-5.5",
        },
      } as unknown as Request,
      probeRes
    );
    assert.equal(probeRes.statusCode, 200);
    const probeBody = probeRes.body as { test?: { modelId: string; ok: boolean; message: string } };
    assert.equal(probeBody.test?.ok, true);
    assert.equal(probeBody.test?.modelId, "claude-sonnet-5.5");
    assert.match(probeBody.test?.message ?? "", /Claude Sonnet 5\.5 responded cleanly/);
  } finally {
    cleanup();
  }
});
