import { Router } from "express";
import {
  ParsePdfChaptersRequestSchema,
  SaveChapterCorrectionRequestSchema,
} from "@charan-interiors/contracts";
import {
  handleGetChapterCorrection,
  handleParsePdfChapters,
  handleSaveChapterCorrection,
} from "./pdf.controller.js";
import { validateBody } from "../../../platform/http/middleware/validate.js";
import { asyncHandler } from "../../../platform/http/middleware/asyncHandler.js";

export const pdfRouter = Router();

pdfRouter.post(
  "/parse-pdf-chapters",
  validateBody(ParsePdfChaptersRequestSchema),
  asyncHandler(handleParsePdfChapters)
);

pdfRouter.post(
  "/chapter-corrections",
  validateBody(SaveChapterCorrectionRequestSchema),
  asyncHandler(handleSaveChapterCorrection)
);

pdfRouter.get("/chapter-corrections", asyncHandler(handleGetChapterCorrection));
