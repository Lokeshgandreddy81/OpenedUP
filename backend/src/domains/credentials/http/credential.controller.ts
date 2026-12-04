import type { Request, Response } from "express";
import {
  PROVIDER_CATALOG,
  PROVIDER_IDS,
  type ProviderCredentialRequest,
  type ProviderEndpointRequest,
  type ProviderId,
} from "@charan-interiors/contracts";
import {
  deleteProviderCredential,
  listProviderCredentials,
  saveProviderCredential,
  getProviderCredential,
  updateProviderEndpoint,
  CredentialDecryptionError,
  getVaultAttestationFingerprint,
  verifyVaultHealth,
} from "../application/credentialVault.js";
import { MODEL_REGISTRY } from "@charan-interiors/contracts";
import { getConfiguredFreeTierKey } from "../application/requestCredential.js";
import { isValidApiKey } from "../../../platform/config/index.js";
import {
  fetchProvider,
  generateMultiProviderChat,
  normalizeBaseUrl,
} from "../../chat/providers/llm.service.js";
import { actionableProviderError } from "../../chat/providers/providerErrors.js";

type GoogleProbeResponse = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: unknown }> };
    finishReason?: unknown;
  }>;
  promptFeedback?: { blockReason?: unknown };
};

const GOOGLE_PROBE_FINISH_REASONS = new Set([
  "STOP",
  "MAX_TOKENS",
  "SAFETY",
  "RECITATION",
  "LANGUAGE",
  "BLOCKLIST",
  "PROHIBITED_CONTENT",
  "SPII",
  "MALFORMED_FUNCTION_CALL",
  "OTHER",
]);
const GOOGLE_PROBE_BLOCK_REASONS = new Set([
  "BLOCK_REASON_UNSPECIFIED",
  "SAFETY",
  "BLOCKLIST",
  "PROHIBITED_CONTENT",
  "IMAGE_SAFETY",
  "OTHER",
]);

/** Convert Google's diagnostic fields into safe, actionable probe output. */
export function parseGoogleModelProbeResponse(
  payload: unknown,
  modelName: string
): { ok: boolean; message: string; finishReason?: string; blockReason?: string } {
  const response = payload && typeof payload === "object" ? (payload as GoogleProbeResponse) : {};
  const candidate = Array.isArray(response.candidates) ? response.candidates[0] : undefined;
  const finishReason =
    typeof candidate?.finishReason === "string" &&
    GOOGLE_PROBE_FINISH_REASONS.has(candidate.finishReason)
      ? candidate.finishReason
      : undefined;
  const blockReason =
    typeof response.promptFeedback?.blockReason === "string" &&
    GOOGLE_PROBE_BLOCK_REASONS.has(response.promptFeedback.blockReason)
      ? response.promptFeedback.blockReason
      : undefined;
  const parts = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : [];
  const generatedText = parts
    .map((part) =>
      part && typeof part === "object" && typeof part.text === "string" ? part.text : ""
    )
    .join("")
    .trim();

  if (blockReason) {
    return {
      ok: false,
      message:
        "Google blocked the test prompt before generating a response. Check the model’s safety settings and try again.",
      ...(finishReason ? { finishReason } : {}),
      blockReason,
    };
  }
  if (
    finishReason &&
    ["SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII"].includes(finishReason)
  ) {
    return {
      ok: false,
      message: "Google stopped the test response because of a safety or content filter.",
      finishReason,
    };
  }
  if (generatedText) {
    return {
      ok: true,
      message: `${modelName} generated a test response successfully.`,
      ...(finishReason ? { finishReason } : {}),
    };
  }
  if (finishReason === "MAX_TOKENS") {
    return {
      ok: false,
      message:
        "Google used the model’s output budget before returning visible text. Try again, or check whether this model needs a larger output budget.",
      finishReason,
    };
  }
  return {
    ok: false,
    message:
      "Google accepted the request but returned no visible text. The model may not support text output for this request.",
    ...(finishReason ? { finishReason } : {}),
  };
}

function getAuthenticatedUid(req: Request, res: Response): string | null {
  const uid = req.principal?.uid;
  if (!uid) {
    res
      .status(401)
      .json({ error: "Unauthorized: Missing user authentication.", requestId: req.id });
    return null;
  }
  return uid;
}

export function getAttestation(req: Request, res: Response): void {
  const uid = getAuthenticatedUid(req, res);
  if (!uid) return;
  const attestation = getVaultAttestationFingerprint();
  const health = verifyVaultHealth();
  res.json({ attestation, health });
}

export function getCapabilities(req: Request, res: Response): void {
  const uid = getAuthenticatedUid(req, res);
  if (!uid) return;
  res.json({ freeModelsAvailable: Boolean(getConfiguredFreeTierKey()) });
}

export async function listCredentials(req: Request, res: Response): Promise<void> {
  const uid = getAuthenticatedUid(req, res);
  if (!uid) return;
  const unavailableProviders: ProviderId[] = [];
  const providers = await listProviderCredentials(uid, unavailableProviders);
  res.json({ providers, unavailableProviders });
}

/** Check which catalogued Gemini chat models this key's Google project exposes. */
export async function checkGoogleModelAccess(req: Request, res: Response): Promise<void> {
  const uid = getAuthenticatedUid(req, res);
  if (!uid) return;
  const body = req.body as { apiKey?: unknown; modelId?: unknown } | undefined;
  const hasDraftKey = typeof body?.apiKey === "string" && body.apiKey.trim().length > 0;
  const apiKey = hasDraftKey ? body!.apiKey : (await getProviderCredential(uid, "google"))?.apiKey;
  if (!isValidApiKey(apiKey)) {
    res.status(400).json({ error: "Enter a valid Google AI Studio API key." });
    return;
  }

  const modelId = typeof body?.modelId === "string" ? body.modelId : undefined;
  if (modelId) {
    const model = MODEL_REGISTRY[modelId];
    if (!model || model.provider !== "google" || !model.isChatModel) {
      res.status(400).json({ error: "Choose a supported Google chat model to test." });
      return;
    }

    try {
      const response = await fetchProvider(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model.upstreamModelId)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: "Reply with OK." }] }],
            // Google counts internal thinking tokens against this limit too. A
            // small probe budget can end a reasoning model's response before it
            // emits visible text, so keep the probe budget aligned with real use.
            generationConfig: { maxOutputTokens: 1024 },
          }),
          signal: AbortSignal.timeout(15_000),
        }
      );
      if (!response.ok) {
        const message =
          response.status === 401 || response.status === 403
            ? "Google rejected this key for the selected model. Check project access and API setup."
            : response.status === 404
              ? "Google does not expose this model to the key’s project or region."
              : response.status === 429
                ? "Google accepted the key but its quota or rate limit blocked this test."
                : response.status >= 500
                  ? "Google’s generation service is temporarily unavailable. Try again shortly."
                  : "Google rejected the test request. Check model access and API setup.";
        res.status(200).json({ test: { modelId, ok: false, message } });
        return;
      }
      const payload = (await response.json()) as GoogleProbeResponse;
      const result = parseGoogleModelProbeResponse(payload, model.name);
      res.status(200).json({
        test: {
          modelId,
          ...result,
        },
      });
    } catch (error) {
      const timedOut =
        error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
      res.status(200).json({
        test: {
          modelId,
          ok: false,
          message: timedOut
            ? "The model test timed out. Try again or check Google’s service status."
            : "Could not reach Google for this model test. Check your connection and retry.",
        },
      });
    }
    return;
  }

  const available = new Set<string>();
  let pageToken: string | undefined;
  try {
    // Google paginates the model catalog. Bound pagination to protect this user-facing check.
    for (let page = 0; page < 3; page += 1) {
      const url = new URL("https://generativelanguage.googleapis.com/v1beta/models");
      url.searchParams.set("pageSize", "1000");
      if (pageToken) url.searchParams.set("pageToken", pageToken);
      const response = await fetchProvider(url.toString(), {
        headers: { "x-goog-api-key": apiKey },
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        // Never reflect Google's response body: it can include sensitive request details.
        const rejectedKey = [400, 401, 403].includes(response.status);
        res.status(rejectedKey ? 422 : 502).json({
          error: rejectedKey
            ? "Google rejected this key or the Generative Language API is not enabled for its project."
            : "Google could not list models right now. Try again shortly.",
        });
        return;
      }
      const payload = (await response.json()) as {
        models?: Array<{ name?: unknown; supportedGenerationMethods?: unknown }>;
        nextPageToken?: unknown;
      };
      if (!Array.isArray(payload.models)) {
        res
          .status(502)
          .json({ error: "Google returned an unreadable model catalog. Try again shortly." });
        return;
      }
      for (const model of payload.models ?? []) {
        if (
          typeof model.name === "string" &&
          Array.isArray(model.supportedGenerationMethods) &&
          model.supportedGenerationMethods.includes("generateContent")
        ) {
          available.add(model.name.replace(/^models\//, ""));
        }
      }
      pageToken = typeof payload.nextPageToken === "string" ? payload.nextPageToken : undefined;
      if (!pageToken) break;
    }
  } catch {
    res
      .status(502)
      .json({ error: "Could not check Google model access. Check your connection and retry." });
    return;
  }

  const models = Object.values(MODEL_REGISTRY)
    .filter((model) => model.provider === "google" && model.isChatModel)
    .map((model) => ({ id: model.id, available: available.has(model.upstreamModelId) }));
  const discoveredModels = [...available]
    .sort((a, b) => a.localeCompare(b))
    .slice(0, 200)
    .map((id) => ({ id, name: id }));
  res.json({ valid: true, provider: "google", models, discoveredModels });
}

/**
 * Verify a provider API key + base URL live against the upstream `/models` API
 * and return discovered live models plus matching catalog availability.
 */
export async function checkProviderModels(req: Request, res: Response): Promise<void> {
  const uid = getAuthenticatedUid(req, res);
  if (!uid) return;
  const provider = req.params["provider"] as ProviderId;
  if (!PROVIDER_IDS.includes(provider)) {
    res.status(400).json({ error: "Invalid provider specified.", requestId: req.id });
    return;
  }
  if (provider === "google") {
    await checkGoogleModelAccess(req, res);
    return;
  }

  const body = req.body as { apiKey?: unknown; baseUrl?: unknown; modelId?: unknown } | undefined;
  const hasDraftKey = typeof body?.apiKey === "string" && body.apiKey.trim().length > 0;
  let savedCredential = null;
  try {
    savedCredential = await getProviderCredential(uid, provider);
  } catch (err) {
    if (!(err instanceof CredentialDecryptionError)) throw err;
  }

  const apiKey = hasDraftKey ? String(body!.apiKey).trim() : savedCredential?.apiKey;
  if (!isValidApiKey(apiKey)) {
    res.status(400).json({ error: `Enter a valid ${PROVIDER_CATALOG[provider].name} API key.` });
    return;
  }

  let baseUrl: string;
  try {
    const rawBase =
      typeof body?.baseUrl === "string" && body.baseUrl.trim().length > 0
        ? body.baseUrl
        : (savedCredential?.baseUrl ?? PROVIDER_CATALOG[provider].defaultBaseUrl);
    baseUrl = normalizeBaseUrl(rawBase);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Provider base URL is invalid.",
    });
    return;
  }

  const modelId = typeof body?.modelId === "string" ? body.modelId.trim() : undefined;
  if (modelId) {
    const registered = MODEL_REGISTRY[modelId];
    const isRegisteredForProvider =
      registered &&
      registered.provider === provider &&
      registered.isChatModel &&
      registered.id !== "custom-model";
    const displayName = isRegisteredForProvider ? registered.name : modelId;
    try {
      const reply = await generateMultiProviderChat({
        modelId: isRegisteredForProvider ? registered.id : "custom-model",
        ...(!isRegisteredForProvider ? { customModel: modelId, customProvider: provider } : {}),
        injectedApiKey: apiKey,
        injectedBaseUrl: baseUrl,
        messages: [{ role: "user", content: "Reply with OK." }],
        systemInstruction: "You are a connectivity test. Reply concisely with OK.",
        maxOutputTokens: 256,
        signal: AbortSignal.timeout(15_000),
      });
      res.status(200).json({
        test: {
          modelId,
          ok: reply.text.trim().length > 0,
          message:
            reply.text.trim().length > 0
              ? `${displayName} responded cleanly.`
              : `${displayName} returned an empty response.`,
        },
      });
    } catch (error) {
      res.status(200).json({
        test: {
          modelId,
          ok: false,
          message: actionableProviderError(error instanceof Error ? error.message : String(error)),
        },
      });
    }
    return;
  }

  const cleanKey = apiKey.replace(/[^\x21-\x7E]/g, "");
  const headers: Record<string, string> =
    provider === "anthropic"
      ? { "x-api-key": cleanKey, "anthropic-version": "2023-06-01" }
      : { Authorization: `Bearer ${cleanKey}` };
  const modelsUrl = `${baseUrl.replace(/\/+$/, "")}/models`;

  try {
    const response = await fetchProvider(modelsUrl, {
      headers,
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      const providerName = PROVIDER_CATALOG[provider].name;
      const rejectedKey = [401, 403].includes(response.status);
      const badEndpoint = response.status === 404;
      res.status(rejectedKey || badEndpoint ? 422 : 502).json({
        error: rejectedKey
          ? `${providerName} rejected this API key. Check that the key is active and has permissions.`
          : badEndpoint
            ? `Could not find a /models endpoint at ${PROVIDER_CATALOG[provider].name}. Check the base URL.`
            : `${providerName} could not list models right now (HTTP ${response.status}). Try again shortly.`,
      });
      return;
    }

    const payload = (await response.json().catch(() => null)) as {
      data?: Array<{ id?: unknown; name?: unknown; display_name?: unknown }>;
      models?: Array<{ id?: unknown; name?: unknown; display_name?: unknown }>;
    } | null;
    const rawEntries = Array.isArray(payload?.data)
      ? payload.data
      : Array.isArray(payload?.models)
        ? payload.models
        : null;
    if (!rawEntries) {
      res.status(502).json({
        error: `${PROVIDER_CATALOG[provider].name} returned an unreadable model catalog.`,
      });
      return;
    }

    const discoveredMap = new Map<string, string>();
    for (const entry of rawEntries) {
      if (!entry || typeof entry.id !== "string" || !entry.id.trim()) continue;
      const id = entry.id.trim();
      const displayName =
        typeof entry.display_name === "string" && entry.display_name.trim()
          ? entry.display_name.trim()
          : typeof entry.name === "string" && entry.name.trim()
            ? entry.name.trim()
            : id;
      if (!discoveredMap.has(id)) {
        discoveredMap.set(id, displayName);
      }
    }

    const models = Object.values(MODEL_REGISTRY)
      .filter(
        (model) => model.provider === provider && model.isChatModel && model.id !== "custom-model"
      )
      .map((model) => ({
        id: model.id,
        available: discoveredMap.has(model.upstreamModelId),
      }));
    const discoveredModels = [...discoveredMap.entries()]
      .slice(0, 250)
      .map(([id, name]) => ({ id, name }));

    res.json({ valid: true, provider, models, discoveredModels });
  } catch {
    res.status(502).json({
      error: `Could not reach ${PROVIDER_CATALOG[provider].name}. Check the endpoint and your network, then retry.`,
    });
  }
}

export async function putCredential(req: Request, res: Response): Promise<void> {
  const uid = getAuthenticatedUid(req, res);
  if (!uid) return;
  const body = req.body as ProviderCredentialRequest;
  let baseUrl: string | undefined;
  if (body.baseUrl !== undefined) {
    try {
      baseUrl = normalizeBaseUrl(body.baseUrl);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Provider base URL is invalid.",
      });
      return;
    }
  }
  if (baseUrl === undefined) {
    try {
      baseUrl = (await getProviderCredential(uid, body.provider))?.baseUrl;
    } catch (err) {
      // Replacing a key is also the recovery path for an entry encrypted by a lost key.
      if (!(err instanceof CredentialDecryptionError)) throw err;
    }
  }
  await saveProviderCredential(uid, body.provider, {
    apiKey: body.apiKey,
    ...(baseUrl ? { baseUrl } : {}),
  });
  res.status(204).end();
}

export async function updateCredentialEndpoint(req: Request, res: Response): Promise<void> {
  const uid = getAuthenticatedUid(req, res);
  if (!uid) return;
  const body = req.body as ProviderEndpointRequest;
  let baseUrl: string;
  try {
    baseUrl = normalizeBaseUrl(body.baseUrl);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Provider base URL is invalid.",
    });
    return;
  }
  try {
    const updated = await updateProviderEndpoint(uid, body.provider, baseUrl);
    if (!updated) {
      res.status(404).json({ error: "No saved provider credential exists." });
      return;
    }
    res.status(204).end();
  } catch (err) {
    if (err instanceof CredentialDecryptionError) {
      res.status(422).json({
        error:
          "Existing credential cannot be decrypted (key mismatch or corrupted data). Please re-enter the API key.",
      });
      return;
    }
    throw err;
  }
}

export async function removeCredential(req: Request, res: Response): Promise<void> {
  const uid = getAuthenticatedUid(req, res);
  if (!uid) return;
  const provider = req.params["provider"] as ProviderId;
  if (!PROVIDER_IDS.includes(provider)) {
    res.status(400).json({ error: "Invalid provider specified.", requestId: req.id });
    return;
  }
  await deleteProviderCredential(uid, provider);
  res.status(204).end();
}

export { getProviderCredential };
