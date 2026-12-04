import type { Request } from "express";
import {
  getModelMeta,
  MODEL_REGISTRY,
  type ChatRequest,
  type ProviderId,
} from "@charan-interiors/contracts";
import { isValidApiKey, sanitizeApiKey, sanitizeBaseUrl } from "../../../platform/config/index.js";
import { CredentialDecryptionError, getProviderCredential } from "./credentialVault.js";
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
