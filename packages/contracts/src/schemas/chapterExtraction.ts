import { z } from "zod";

/**
 * Segment Type Enum
 * Categorizes document segments into structural classifications.
 */
export const SegmentTypeSchema = z.enum([
  "front_matter",
  "part",
  "chapter",
  "back_matter",
  "other",
]);

export type SegmentType = z.infer<typeof SegmentTypeSchema>;

/**
 * Extraction Status Enum
 */
export const ExtractionStatusSchema = z.enum([
  "auto_accepted",
  "needs_review",
  "no_structure",
  "failed",
]);

export type ExtractionStatus = z.infer<typeof ExtractionStatusSchema>;

/**
 * Signal Source Enum
 */
export const SignalSourceSchema = z.enum([
  "outline_bookmark",
  "printed_toc",
  "typography_heading",
  "regex_pattern",
  "semantic_topic_shift",
  "visual_layout",
  "vision_multimodal",
]);

export type SignalSource = z.infer<typeof SignalSourceSchema>;

/**
 * Evidence Schema
 * Specific structural signals that contributed to identifying a boundary or segment.
 */
export const EvidenceSchema = z.object({
  signal: SignalSourceSchema,
  raw_text: z.string(),
  page_index: z.number().int().nonnegative(),
  y: z.number().min(0.0).max(1.0).optional(),
  font_size: z.number().positive().optional(),
  is_bold: z.boolean().optional(),
  confidence: z.number().min(0.0).max(1.0),
  details: z.record(z.string(), z.unknown()).optional(),
});

export type Evidence = z.infer<typeof EvidenceSchema>;

/**
 * Boundary Schema
 * Exact coordinates of a structural boundary.
 * - page_index is 0-based physical PDF page index.
 * - y is normalized vertical coordinate [0.0, 1.0] from page top.
 */
export const BoundarySchema = z.object({
  page_index: z.number().int().nonnegative(),
  y: z.number().min(0.0).max(1.0),
  line_id: z.string().optional(),
});

export type Boundary = z.infer<typeof BoundarySchema>;

/**
 * Candidate Schema
 * Proposed chapter or section heading discovered before boundary reconciliation.
 */
export const CandidateSchema = z.object({
  candidate_id: z.string().min(1),
  title: z.string().trim().min(1),
  raw_heading: z.string(),
  candidate_page_index: z.number().int().nonnegative(),
  y: z.number().min(0.0).max(1.0),
  detected_level: z.number().int().positive().default(1),
  font_size: z.number().positive().optional(),
  relative_font_scale: z.number().positive().optional(),
  signals: z.array(EvidenceSchema).min(1),
  confidence: z.number().min(0.0).max(1.0),
});

export type Candidate = z.infer<typeof CandidateSchema>;

/**
 * Uncertain Boundary Schema
 * Identifies regions where boundaries could not be resolved with high confidence.
 */
export const UncertainBoundarySchema = z.object({
  boundary: BoundarySchema,
  reason: z.string().min(1),
  candidate_alternatives: z.array(CandidateSchema).default([]),
});

export type UncertainBoundary = z.infer<typeof UncertainBoundarySchema>;

/**
 * Confidence Thresholds Schema
 * Configurable thresholds carried in the result. The pipeline writes them;
 * validators read them when checking status/confidence agreement.
 *
 * Definition:
 * - auto_accept: Minimum pipeline confidence required for auto_accepted status (e.g. 0.85).
 * - review: Minimum pipeline confidence floor (e.g. 0.50); extractions with confidence
 *   below this threshold are routed to manual review or rejected to no_structure/failed.
 * Invariant: auto_accept > review.
 */
export const ConfidenceThresholdsSchema = z.object({
  /** Minimum confidence for auto_accepted status (e.g. 0.85) */
  auto_accept: z.number().min(0.0).max(1.0),
  /** Pipeline confidence floor below which extractions require human review or fallback (e.g. 0.50) */
  review: z.number().min(0.0).max(1.0),
});

export type ConfidenceThresholds = z.infer<typeof ConfidenceThresholdsSchema>;

/**
 * Numeric tolerance constant for float y coordinate comparisons.
 * Used for boundary equality and monotonicity checks.
 */
export const Y_TOLERANCE = 1e-4;

/**
 * Segment Schema
 * An atomic structural division (chapter, part, front/back matter).
 *
 * end_page is defined by content:
 *   end_page = the 1-based physical page containing the last line of this
 *   segment's primary body or heading content (excluding running headers/footers
 *   in the detected margin bands).
 *   The segment's own heading line is always counted as primary content.
 *   Must satisfy: start_page <= end_page <= end_boundary.page_index + 1.
 */
export const SegmentSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().trim().min(1, "Segment title must not be empty"),
    segment_type: SegmentTypeSchema,
    display_number: z.string().nullable().default(null),
    sort_order: z.number().nonnegative(),
    parent_part_id: z.string().nullable().optional().default(null),
    start_boundary: BoundarySchema,
    end_boundary: BoundarySchema,
    // Backward-compatible fields (1-based physical pages for legacy UI)
    start_page: z.number().int().positive(),
    end_page: z.number().int().positive(),
    word_count: z.number().int().nonnegative(),
    content: z.string().optional().default(""),
    summary: z.string().optional(),
    key_topics: z.array(z.string()).optional().default([]),
    evidence: z.array(EvidenceSchema).optional().default([]),
    confidence: z.number().min(0.0).max(1.0),
  })
  .superRefine((val, ctx) => {
    // Invariant: start_boundary must precede or equal end_boundary
    if (val.start_boundary.page_index > val.end_boundary.page_index) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "start_boundary page_index must be <= end_boundary page_index",
        path: ["end_boundary", "page_index"],
      });
    } else if (val.start_boundary.page_index === val.end_boundary.page_index) {
      if (val.end_boundary.y - val.start_boundary.y <= Y_TOLERANCE) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "start_boundary y must be < end_boundary y for segments on the same page",
          path: ["end_boundary", "y"],
        });
      }
    }

    // Invariant: start_page = start_boundary.page_index + 1
    if (val.start_page !== val.start_boundary.page_index + 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `start_page (${val.start_page}) must match start_boundary.page_index + 1 (${val.start_boundary.page_index + 1})`,
        path: ["start_page"],
      });
    }

    // Invariant: content-based end_page within [start_page, end_boundary.page_index + 1]
    if (val.end_page < val.start_page) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `end_page (${val.end_page}) must be >= start_page (${val.start_page})`,
        path: ["end_page"],
      });
    }
    if (val.end_page > val.end_boundary.page_index + 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `end_page (${val.end_page}) must be <= end_boundary.page_index + 1 (${val.end_boundary.page_index + 1})`,
        path: ["end_page"],
      });
    }
  });

export type Segment = z.infer<typeof SegmentSchema>;

/**
 * Extraction Timings Schema
 */
export const ExtractionTimingsSchema = z.object({
  total_ms: z.number().nonnegative(),
  stages: z.record(z.string(), z.number().nonnegative()).optional(),
});

export type ExtractionTimings = z.infer<typeof ExtractionTimingsSchema>;

/**
 * LLM Usage Schema
 */
export const LlmUsageSchema = z.object({
  prompt_tokens: z.number().int().nonnegative(),
  completion_tokens: z.number().int().nonnegative(),
  model: z.string().optional(),
  cost_usd: z.number().nonnegative().optional(),
});

export type LlmUsage = z.infer<typeof LlmUsageSchema>;

/**
 * Extraction Result Schema
 * Top-level response schema for chapter extraction.
 */
export const ExtractionResultSchema = z
  .object({
    schema_version: z.string().regex(/^1\.\d+\.\d+$/, "Must be semver 1.x.x"),
    pipeline_version: z.string().min(1),
    document_title: z.string().trim().min(1),
    total_pages: z.number().int().positive(),
    total_words: z.number().int().nonnegative(),
    status: ExtractionStatusSchema,
    thresholds: ConfidenceThresholdsSchema,
    flags: z.array(z.string()).default([]),
    segments: z.array(SegmentSchema),
    uncertain_boundaries: z.array(UncertainBoundarySchema).default([]),
    signals_used: z.array(SignalSourceSchema).default([]),
    confidence: z.number().min(0.0).max(1.0),
    timings: ExtractionTimingsSchema,
    llm_usage: LlmUsageSchema.nullable().optional().default(null),
    error: z.string().nullable().optional().default(null),
  })
  .superRefine((val, ctx) => {
    const autoT = val.thresholds.auto_accept;
    const reviewT = val.thresholds.review;

    // Invariant: auto_accept threshold must be > review threshold
    if (autoT <= reviewT) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `thresholds.auto_accept (${autoT}) must be > thresholds.review (${reviewT})`,
        path: ["thresholds"],
      });
    }

    // Invariant: Status vs Confidence agreement
    // auto_accepted requires confidence >= thresholds.auto_accept
    if (val.status === "auto_accepted" && val.confidence < autoT) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Status auto_accepted requires confidence >= thresholds.auto_accept (${autoT}), got ${val.confidence}`,
        path: ["confidence"],
      });
    }

    // needs_review covers confidence in [thresholds.review, thresholds.auto_accept)
    if (val.status === "needs_review" && val.confidence >= autoT) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Status needs_review requires confidence < thresholds.auto_accept (${autoT}), got ${val.confidence}`,
        path: ["confidence"],
      });
    }
    if (val.status === "needs_review" && val.confidence < reviewT) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Status needs_review requires confidence >= thresholds.review (${reviewT}), got ${val.confidence}. Documents below review threshold must be classified as no_structure or failed.`,
        path: ["confidence"],
      });
    }

    // no_structure documents cannot have confidence >= thresholds.auto_accept
    if (val.status === "no_structure" && val.confidence >= autoT) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Status no_structure requires confidence < thresholds.auto_accept (${autoT}), got ${val.confidence}`,
        path: ["confidence"],
      });
    }

    // needs_review => requires either uncertain boundaries or flags explaining review requirement
    if (
      val.status === "needs_review" &&
      val.uncertain_boundaries.length === 0 &&
      val.flags.length === 0
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Status needs_review requires at least one uncertain_boundary or at least one flag explaining the review requirement",
        path: ["uncertain_boundaries"],
      });
    }

    // failed extraction rules
    if (val.status === "failed") {
      if (val.segments.length > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Failed extraction must contain 0 segments",
          path: ["segments"],
        });
      }
      if (!val.error) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Failed extraction must provide an error message",
          path: ["error"],
        });
      }
    }

    // Invariant: uncertain_boundaries agreement
    // auto_accepted status must NOT have uncertain boundaries
    if (val.status === "auto_accepted" && val.uncertain_boundaries.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `auto_accepted status must not have uncertain_boundaries (found ${val.uncertain_boundaries.length})`,
        path: ["uncertain_boundaries"],
      });
    }

    // Non-failed documents with segments: check sort_order monotonicity & spatial ordering (no overlap)
    if (val.status !== "failed" && val.segments.length > 0) {
      for (let i = 0; i < val.segments.length - 1; i++) {
        const current = val.segments[i];
        const next = val.segments[i + 1];
        if (!current || !next) continue;

        if (current.sort_order >= next.sort_order) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Segments out of order: sort_order index ${i} (${current.sort_order}) >= index ${i + 1} (${next.sort_order})`,
            path: ["segments", i + 1, "sort_order"],
          });
        }

        // Spatial order and no-overlap invariant (applies to ALL statuses including no_structure)
        const isParentChildPart =
          current.segment_type === "part" && next.parent_part_id === current.id;

        if (!isParentChildPart) {
          const overlapsPage = next.start_boundary.page_index < current.end_boundary.page_index;
          const overlapsY =
            next.start_boundary.page_index === current.end_boundary.page_index &&
            next.start_boundary.y < current.end_boundary.y - Y_TOLERANCE;

          if (overlapsPage || overlapsY) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Spatial order / overlap violation: segment ${next.id} starts at (p${next.start_boundary.page_index}, y=${next.start_boundary.y}) before preceding segment ${current.id} ends at (p${current.end_boundary.page_index}, y=${current.end_boundary.y})`,
              path: ["segments", i + 1, "start_boundary"],
            });
          }
        }
      }
    }

    // Leading, Contiguity, and Trailing rules:
    // Strictly enforced on structured documents (auto_accepted and needs_review).
    // Relaxed on no_structure documents where sections are ad-hoc and not book-framed.
    if (
      (val.status === "auto_accepted" || val.status === "needs_review") &&
      val.segments.length > 0
    ) {
      // 1. Enforced Leading Rule (document edge): first segment must start at page_index: 0, y: 0.0
      // Note: First start boundary (0, 0.0) is a document edge; Phase 2 metrics exclude it.
      const first = val.segments[0];
      if (first) {
        if (
          first.start_boundary.page_index !== 0 ||
          Math.abs(first.start_boundary.y - 0.0) > Y_TOLERANCE
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Leading gap: first segment ${first.id} starts at (page_index: ${first.start_boundary.page_index}, y: ${first.start_boundary.y}), expected (page_index: 0, y: 0.0)`,
            path: ["segments", 0, "start_boundary"],
          });
        }
      }

      // 2. Enforced Contiguity Rule for peers: start_{i+1} == end_i
      for (let i = 0; i < val.segments.length - 1; i++) {
        const current = val.segments[i];
        const next = val.segments[i + 1];
        if (!current || !next) {
          continue;
        }

        // For peers (excluding parent part containing child chapter):
        const isParentChildPart =
          current.segment_type === "part" && next.parent_part_id === current.id;

        if (!isParentChildPart) {
          // Exact contiguity check: start_{i+1} must equal end_i within Y_TOLERANCE (<= 1e-4)
          const samePage = next.start_boundary.page_index === current.end_boundary.page_index;
          const sameY = Math.abs(next.start_boundary.y - current.end_boundary.y) <= Y_TOLERANCE;

          if (!samePage || !sameY) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Contiguity violation (start_{i+1} != end_i): segment ${next.id} starts at (p${next.start_boundary.page_index}, y=${next.start_boundary.y}) but preceding segment ${current.id} ends at (p${current.end_boundary.page_index}, y=${current.end_boundary.y})`,
              path: ["segments", i + 1, "start_boundary"],
            });
          }
        }
      }

      // 3. Enforced Trailing Rule (document edge): last segment must end at page_index: total_pages - 1, y: 1.0
      // Note: Last end boundary (total_pages - 1, 1.0) is a document edge; Phase 2 metrics exclude it.
      const last = val.segments[val.segments.length - 1];
      if (last) {
        if (
          last.end_boundary.page_index !== val.total_pages - 1 ||
          Math.abs(last.end_boundary.y - 1.0) > Y_TOLERANCE
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Trailing gap: last segment ${last.id} ends at (page_index: ${last.end_boundary.page_index}, y: ${last.end_boundary.y}), expected (page_index: ${val.total_pages - 1}, y: 1.0)`,
            path: ["segments", val.segments.length - 1, "end_boundary"],
          });
        }
      }
    }
  });

export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;
