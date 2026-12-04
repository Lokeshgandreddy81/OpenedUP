import type { Request } from "express";
import {
  getModelMeta,
  MODEL_REGISTRY,
  type ChatRequest,
  type ProviderId,
} from "@charan-interiors/contracts";
import { isValidApiKey, sanitizeApiKey, sanitizeBaseUrl } from "../../../platform/config/index.js";
import {
  CredentialDecryptionError,
  getProviderCredential,
  listProviderCredentials,
} from "./credentialVault.js";
import { logEvent } from "../../../platform/observability/logger.js";

export type ProviderModelRequest = Pick<ChatRequest, "model" | "customModel" | "customProvider">;

/**
 * Optional host-configured key restricted exclusively to verified catalog Free ($0/M) models.
 * Paid and custom models remain strictly BYOK with zero server key fallback.
 */
export function getConfiguredFreeTierKey(): string | undefined {
  const candidate = process.env["OPENROUTER_FREE_API_KEY"]?.trim();
  return isValidApiKey(candidate) ? candidate : undefined;
}

export function providerForModelRequest(payload: ProviderModelRequest): ProviderId {
  return payload.model === "custom-model"
    ? payload.customProvider || "custom"
    : getModelMeta(payload.model).provider;
}

export async function resolveRequestProviderCredential(
  req: Request,
  payload: ProviderModelRequest
): Promise<{ apiKey: string | undefined; baseUrl: string | undefined }> {
  const rawKey = Array.isArray(req.headers["x-provider-key"])
    ? req.headers["x-provider-key"][0]
    : req.headers["x-provider-key"];
  const rawBaseUrl = Array.isArray(req.headers["x-provider-base-url"])
    ? req.headers["x-provider-base-url"][0]
    : req.headers["x-provider-base-url"];
  const headerApiKey = sanitizeApiKey(rawKey);
  const headerBaseUrl = sanitizeBaseUrl(rawBaseUrl);
  const provider = providerForModelRequest(payload);

  let savedCredential = null;
  if (req.principal?.uid) {
    try {
      savedCredential = await getProviderCredential(req.principal.uid, provider);
    } catch (error) {
      logEvent("WARN getProviderCredential failed in resolveRequestProviderCredential", {
        userId: req.principal.uid,
        provider,
        error: error instanceof Error ? error.message : "UnknownError",
      });
      if (error instanceof CredentialDecryptionError) throw error;
    }
  }

  const userKey = headerApiKey?.trim() || savedCredential?.apiKey;
  const isCatalogFreeModel =
    payload.model !== "custom-model" && MODEL_REGISTRY[payload.model]?.isFree === true;
  const apiKey = userKey || (isCatalogFreeModel ? getConfiguredFreeTierKey() : undefined);

  return {
    apiKey,
    baseUrl: headerBaseUrl?.trim() || savedCredential?.baseUrl,
  };
}

/**
 * Loads up to 3 secondary saved BYOK provider credentials from the user's vault so the
 * swarm circuit breaker can automatically fail over across providers on sustained 429/5xx.
 */
export async function resolveCrossProviderFallbackCredentials(
  req: Request,
  payload: ProviderModelRequest
): Promise<Array<{ provider: ProviderId; apiKey: string; baseUrl?: string | undefined }>> {
  const userId = req.principal?.uid;
  if (!userId) return [];
  const primaryProvider = providerForModelRequest(payload);
  try {
    const configuredProviders = await listProviderCredentials(userId);
    const fallbacks: Array<{ provider: ProviderId; apiKey: string; baseUrl?: string | undefined }> =
      [];
    for (const provider of configuredProviders) {
      if (provider === primaryProvider || provider === "custom") continue;
      if (fallbacks.length >= 3) break;
      try {
        const cred = await getProviderCredential(userId, provider);
        if (cred?.apiKey?.trim()) {
          fallbacks.push({
            provider,
            apiKey: cred.apiKey.trim(),
            ...(cred.baseUrl?.trim() ? { baseUrl: cred.baseUrl.trim() } : {}),
          });
        }
      } catch {
        // Skip unreadable secondary credentials without interrupting primary execution.
      }
    }
    return fallbacks;
  } catch {
    return [];
  }
}
