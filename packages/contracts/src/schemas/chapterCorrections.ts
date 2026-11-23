import { z } from "zod";

/**
 * Metadata representation of a segment for human review and corrections.
 * Strips all raw body text for user privacy.
 */
export const SegmentCorrectionMetadataSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1, "Segment title must not be empty"),
  segment_type: z.enum(["front_matter", "part", "chapter", "back_matter", "other"]),
  start_page: z.number().int().positive(),
  end_page: z.number().int().positive(),
  display_number: z.string().nullable().optional().default(null),
  start_line_id: z.string().optional(),
  end_line_id: z.string().optional(),
  start_boundary: z
    .object({
      page_index: z.number().int().nonnegative(),
      y: z.number().min(0.0).max(1.0),
      line_id: z.string().optional(),
    })
    .optional(),
  end_boundary: z
    .object({
      page_index: z.number().int().nonnegative(),
      y: z.number().min(0.0).max(1.0),
      line_id: z.string().optional(),
    })
    .optional(),
});

export type SegmentCorrectionMetadata = z.infer<typeof SegmentCorrectionMetadataSchema>;

/**
 * Strips raw body text from segment objects to prevent sensitive text leakage.
 */
export function sanitizeCorrectionSegments(raw: unknown): SegmentCorrectionMetadata[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, idx) => {
    const obj = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    return {
      id: typeof obj["id"] === "string" && obj["id"].trim() ? obj["id"].trim() : `seg_${idx + 1}`,
      title:
        typeof obj["title"] === "string" && obj["title"].trim()
          ? obj["title"].trim()
          : typeof obj["chapter_title"] === "string" && obj["chapter_title"].trim()
            ? obj["chapter_title"].trim()
            : `Section ${idx + 1}`,
      segment_type:
        typeof obj["segment_type"] === "string" &&
        ["front_matter", "part", "chapter", "back_matter", "other"].includes(obj["segment_type"])
          ? (obj["segment_type"] as SegmentCorrectionMetadata["segment_type"])
          : "chapter",
      start_page: Math.max(1, Math.floor(Number(obj["start_page"]) || 1)),
      end_page: Math.max(1, Math.floor(Number(obj["end_page"]) || 1)),
      display_number: typeof obj["display_number"] === "string" ? obj["display_number"] : null,
      start_line_id: typeof obj["start_line_id"] === "string" ? obj["start_line_id"] : undefined,
      end_line_id: typeof obj["end_line_id"] === "string" ? obj["end_line_id"] : undefined,
      start_boundary:
        obj["start_boundary"] && typeof obj["start_boundary"] === "object"
          ? {
              page_index: Math.max(
                0,
                Math.floor(
                  Number((obj["start_boundary"] as Record<string, unknown>)["page_index"]) || 0
                )
              ),
              y: Math.min(
                1.0,
                Math.max(
                  0.0,
                  Number((obj["start_boundary"] as Record<string, unknown>)["y"]) || 0.0
                )
              ),
              line_id:
                typeof (obj["start_boundary"] as Record<string, unknown>)["line_id"] === "string"
                  ? String((obj["start_boundary"] as Record<string, unknown>)["line_id"])
                  : undefined,
            }
          : undefined,
      end_boundary:
        obj["end_boundary"] && typeof obj["end_boundary"] === "object"
          ? {
              page_index: Math.max(
                0,
                Math.floor(
                  Number((obj["end_boundary"] as Record<string, unknown>)["page_index"]) || 0
                )
              ),
              y: Math.min(
                1.0,
                Math.max(0.0, Number((obj["end_boundary"] as Record<string, unknown>)["y"]) || 1.0)
              ),
              line_id:
                typeof (obj["end_boundary"] as Record<string, unknown>)["line_id"] === "string"
                  ? String((obj["end_boundary"] as Record<string, unknown>)["line_id"])
                  : undefined,
            }
          : undefined,
    };
  });
}

/**
 * Schema for human review corrections on a chapter-extracted document.
 */
export const SaveChapterCorrectionRequestSchema = z
  .object({
    document_hash: z
      .string()
      .trim()
      .regex(
        /^[a-f0-9]{64}$/i,
        "document_hash must be a 64-character lowercase hexadecimal SHA-256"
      ),
    pipeline_version: z.string().trim().min(1).max(50),
    version: z.number().int().positive("version must be an integer >= 1"),
    idempotency_key: z.string().trim().min(1, "idempotency_key cannot be empty").max(200),
    was_auto_accepted: z.boolean(),
    machine_output: z.record(z.string(), z.unknown()),
    user_output: z.record(z.string(), z.unknown()),
    approved_as_is: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    // Privacy invariant: forbid long body content strings in machine_output or user_output
    const inspectForBodyLeak = (
      target: Record<string, unknown>,
      path: "machine_output" | "user_output"
    ) => {
      for (const [k, v] of Object.entries(target)) {
        if (k === "content" || k === "extracted_text" || k === "body_text") {
          if (typeof v === "string" && v.length > 500) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Privacy leak: ${path}.${k} exceeds 500 characters. Body text must be stripped before saving corrections.`,
              path: [path, k],
            });
          }
        }
      }
    };
    inspectForBodyLeak(data.machine_output, "machine_output");
    inspectForBodyLeak(data.user_output, "user_output");
  });

export type SaveChapterCorrectionRequest = z.infer<typeof SaveChapterCorrectionRequestSchema>;

export const SaveChapterCorrectionResponseSchema = z.object({
  success: z.boolean(),
  correction_id: z.string(),
  version: z.number().int().positive(),
  created_at: z.number().int().nonnegative(),
});

export type SaveChapterCorrectionResponse = z.infer<typeof SaveChapterCorrectionResponseSchema>;

export const GetChapterCorrectionQuerySchema = z.object({
  document_hash: z
    .string()
    .trim()
    .regex(/^[a-f0-9]{64}$/i, "document_hash must be a 64-character lowercase hexadecimal SHA-256"),
  pipeline_version: z.string().trim().min(1).max(50),
});

export const GetChapterCorrectionResponseSchema = z.object({
  correction: z
    .object({
      version: z.number().int().positive(),
      user_segments: z.array(SegmentCorrectionMetadataSchema).min(1),
    })
    .nullable(),
});

export type GetChapterCorrectionQuery = z.infer<typeof GetChapterCorrectionQuerySchema>;
export type GetChapterCorrectionResponse = z.infer<typeof GetChapterCorrectionResponseSchema>;
