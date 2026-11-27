import { z } from "zod";
import type { EnvelopeParseStatus } from "@charan-interiors/contracts";

const issueSchema = z.object({
  kind: z.enum(["contradiction", "unsupported_claim", "coverage_gap"]),
  summary: z.string().trim().min(1).max(280),
  affectedSlots: z.array(z.number().int().nonnegative()).max(4),
  guidanceForSara: z.string().trim().min(1).max(320),
});

const auditSchema = z.object({
  verdict: z.enum(["clean", "issues_found"]),
  issues: z.array(issueSchema).max(16),
});

export interface VerificationAuditIssue {
  kind: "contradiction" | "unsupported_claim" | "coverage_gap";
  summary: string;
  affectedSlots: number[];
  guidanceForSara: string;
}

export interface VerificationAuditResult {
  verdict: "clean" | "issues_found";
  issues: VerificationAuditIssue[];
  parseStatus: EnvelopeParseStatus;
}

function parseCandidate(
  text: string,
  parseStatus: EnvelopeParseStatus
): VerificationAuditResult | null {
  try {
    const parsed = auditSchema.safeParse(JSON.parse(text));
    if (!parsed.success) return null;
    const issues = parsed.data.issues.slice(0, 4).map((issue) => ({
      ...issue,
      summary: issue.summary.replace(/\s+/g, " ").slice(0, 280),
      guidanceForSara: issue.guidanceForSara.replace(/\s+/g, " ").slice(0, 320),
    }));
    return {
      verdict: issues.length > 0 ? "issues_found" : "clean",
      issues,
      parseStatus,
    };
  } catch {
    return null;
  }
}

function extractObject(text: string): string | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  return start >= 0 && end > start ? text.slice(start, end + 1) : null;
}

export function parseVerificationAudit(text: string): VerificationAuditResult | null {
  const strict = parseCandidate(text, "strict_json");
  if (strict) return strict;
  const cleaned = text.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "");
  const objectText = extractObject(cleaned);
  if (!objectText) return null;
  const repaired = parseCandidate(objectText.replace(/,\s*([}\]])/g, "$1"), "repaired_json");
  return repaired;
}
