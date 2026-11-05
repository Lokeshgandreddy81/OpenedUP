import type { Request, Response } from "express";
import {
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
import { isValidApiKey } from "../../../platform/config/index.js";
import { fetchProvider, normalizeBaseUrl } from "../../chat/providers/llm.service.js";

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

export async function listCredentials(req: Request, res: Response): Promise<void> {
  const uid = getAuthenticatedUid(req, res);
  if (!uid) return;
  res.json({ providers: await listProviderCredentials(uid) });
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
            generationConfig: { maxOutputTokens: 4, temperature: 0 },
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
      const payload = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: unknown }> } }>;
      };
      const generatedText = payload.candidates?.[0]?.content?.parts
        ?.map((part) => (typeof part.text === "string" ? part.text : ""))
        .join("")
        .trim();
      res.status(200).json({
        test: {
          modelId,
          ok: Boolean(generatedText),
          message: generatedText
            ? `${model.name} generated a test response successfully.`
            : "Google accepted the request but returned no text. Check safety settings or model output support.",
        },
      });
    } catch (error) {
      const timedOut = error instanceof Error && error.name === "TimeoutError";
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
  res.json({ models });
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
