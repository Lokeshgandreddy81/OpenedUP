/**
 * Chapter Extraction TypeScript Types
 *
 * NOTE: All types in this file are DERIVED directly from the Zod schemas in
 * `packages/contracts/src/schemas/chapterExtraction.ts` using `z.infer`.
 *
 * DRIFT RISK NOTE (TypeScript Zod vs. Python Pydantic):
 * TypeScript contracts are defined via Zod (`chapterExtraction.ts`), whereas Python
 * extraction engine contracts are defined via Pydantic v2 (`python/src/chapter_schemas.py`).
 * Because these schemas live in two distinct language ecosystems, any manual addition,
 * deletion, or modification of fields in one without an identical change in the other
 * creates a schema drift hazard.
 *
 * Drift Prevention & Verification Gates:
 * Both schemas are validated against an identical shared test corpus of valid and invalid
 * JSON fixtures via `scripts/validate-chapter-schemas.ts` and `scripts/validate_chapter_schemas.py`.
 * Any divergence in schema structure causes a test failure when executing the validation scripts.
 */

import type { z } from "zod";
import type {
  SegmentTypeSchema,
  ExtractionStatusSchema,
  SignalSourceSchema,
  EvidenceSchema,
  BoundarySchema,
  CandidateSchema,
  UncertainBoundarySchema,
  ConfidenceThresholdsSchema,
  SegmentSchema,
  ExtractionTimingsSchema,
  LlmUsageSchema,
  ExtractionResultSchema,
} from "../schemas/chapterExtraction.js";

export type SegmentType = z.infer<typeof SegmentTypeSchema>;
export type ExtractionStatus = z.infer<typeof ExtractionStatusSchema>;
export type SignalSource = z.infer<typeof SignalSourceSchema>;
export type Evidence = z.infer<typeof EvidenceSchema>;
export type Boundary = z.infer<typeof BoundarySchema>;
export type Candidate = z.infer<typeof CandidateSchema>;
export type UncertainBoundary = z.infer<typeof UncertainBoundarySchema>;
export type ConfidenceThresholds = z.infer<typeof ConfidenceThresholdsSchema>;
export type Segment = z.infer<typeof SegmentSchema>;
export type ExtractionTimings = z.infer<typeof ExtractionTimingsSchema>;
export type LlmUsage = z.infer<typeof LlmUsageSchema>;
export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;
export { Y_TOLERANCE } from "../schemas/chapterExtraction.js";
