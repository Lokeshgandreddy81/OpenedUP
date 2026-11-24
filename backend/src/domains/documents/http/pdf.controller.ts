import type { Request, Response } from "express";
import {
  getChatModels,
  getUnsupportedInputMessage,
  modelSupportsInput,
  GetChapterCorrectionQuerySchema,
  GetChapterCorrectionResponseSchema,
  type ParsePdfChaptersRequest,
  type SaveChapterCorrectionRequest,
} from "@charan-interiors/contracts";
import { parsePdfChapters } from "../application/pdf.service.js";
import {
  getLatestChapterCorrection,
  saveChapterCorrection,
} from "../application/chapterCorrections.service.js";
import { extractHumanErrorMessage } from "../../../platform/errors/errors.js";
import { logEvent } from "../../../platform/observability/logger.js";
import { classifyProviderFailure } from "../../chat/providers/providerErrors.js";
import { isValidApiKey } from "../../../platform/config/index.js";
import {
  providerForModelRequest,
  resolveRequestProviderCredential,
} from "../../credentials/application/requestCredential.js";
import { CredentialDecryptionError } from "../../credentials/application/credentialVault.js";
import {
  deleteUserUploads,
  downloadUserUpload,
} from "../../../platform/storage/supabaseStorage.js";

export async function handleParsePdfChapters(req: Request, res: Response): Promise<void> {
  const startTime = Date.now();
  const payload = req.body as ParsePdfChaptersRequest;
  const uploadedPath = payload.storagePath;
  if (uploadedPath && req.principal?.uid) {
    res.once("finish", () => void deleteUserUploads(req.principal!.uid, [uploadedPath]));
  }
  const provider = providerForModelRequest(payload);
  try {
    let downloadedBuffer: Buffer | undefined;
    if (uploadedPath) {
      if (!req.principal?.uid) {
        res.status(401).json({ error: "Sign in to process this upload.", requestId: req.id });
        return;
      }
      downloadedBuffer = await downloadUserUpload(req.principal.uid, uploadedPath, "pdf");
    }
    const selectableImageModel = getChatModels().some(
      (model) =>
        model.id === payload.model &&
        model.catalogStatus === "verified" &&
        modelSupportsInput(model.id, "image")
    );
    if (!selectableImageModel) {
      res.status(400).json({
        error: getUnsupportedInputMessage(payload.model, "image"),
        requestId: req.id,
      });
      return;
    }
    const { apiKey, baseUrl } = await resolveRequestProviderCredential(req, payload);
    const result = await parsePdfChapters({
      mimeType: payload.mimeType,
      base64Data: payload.base64Data,
      ...(downloadedBuffer ? { pdfBuffer: downloadedBuffer } : {}),
      ...(payload.fileName ? { fileName: payload.fileName } : {}),
      modelId: payload.model,
      ...(payload.customModel ? { customModel: payload.customModel } : {}),
      ...(payload.customProvider ? { customProvider: payload.customProvider } : {}),
      ...(isValidApiKey(apiKey) ? { apiKey } : {}),
      ...(baseUrl ? { baseUrl } : {}),
    });
    res.json(result);
  } catch (error: unknown) {
    const elapsedMs = Date.now() - startTime;
    const message = extractHumanErrorMessage(
      error,
      "Failed to parse PDF document. Please verify the file is a valid PDF."
    );
    logEvent("ERROR /api/parse-pdf-chapters", {
      requestId: req.id,
      provider,
      errorType: error instanceof Error ? error.name : "UnknownError",
      failureCategory: classifyProviderFailure(error),
      elapsedMs,
    });

    const statusCode =
      typeof (error as { statusCode?: number })?.statusCode === "number"
        ? (error as { statusCode: number }).statusCode
        : 500;

    const credentialUnavailable = error instanceof CredentialDecryptionError;
    res.status(statusCode).json({
      error: credentialUnavailable
        ? "The saved provider key could not be opened. Re-enter it in Customize → Providers."
        : message,
      ...(credentialUnavailable ? { code: "PROVIDER_CREDENTIAL_UNAVAILABLE" } : {}),
      requestId: req.id,
    });
  }
}

export async function handleSaveChapterCorrection(req: Request, res: Response): Promise<void> {
  const userId = req.principal?.uid;
  if (!userId) {
    res
      .status(401)
      .json({ error: "Authentication required to submit chapter corrections.", requestId: req.id });
    return;
  }

  try {
    const payload = req.body as SaveChapterCorrectionRequest;
    const result = await saveChapterCorrection({ userId, request: payload });
    res.status(200).json(result);
  } catch (error: unknown) {
    const message = extractHumanErrorMessage(error, "Failed to save chapter correction.");
    logEvent("ERROR /api/chapter-corrections", {
      requestId: req.id,
      userId,
      errorType: error instanceof Error ? error.name : "UnknownError",
    });
    res.status(500).json({ error: message, requestId: req.id });
  }
}

export async function handleGetChapterCorrection(req: Request, res: Response): Promise<void> {
  const userId = req.principal?.uid;
  if (!userId) {
    res.status(401).json({
      error: "Authentication required to retrieve chapter corrections.",
      requestId: req.id,
    });
    return;
  }

  const query = GetChapterCorrectionQuerySchema.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({
      error: "A valid document hash and pipeline version are required.",
      requestId: req.id,
    });
    return;
  }

  try {
    const correction = await getLatestChapterCorrection({ userId, ...query.data });
    res.json(GetChapterCorrectionResponseSchema.parse({ correction }));
  } catch (error: unknown) {
    logEvent("ERROR GET /api/chapter-corrections", {
      requestId: req.id,
      userId,
      errorType: error instanceof Error ? error.name : "UnknownError",
    });
    res
      .status(500)
      .json({ error: "Failed to retrieve saved chapter corrections.", requestId: req.id });
  }
}
