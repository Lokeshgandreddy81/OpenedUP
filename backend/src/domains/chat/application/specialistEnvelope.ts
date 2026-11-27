import { z } from "zod";
import type { PlannedDecisionAxis, SpecialistEnvelope } from "@charan-interiors/contracts";

const claimSchema = z.object({
  claim: z.string(),
  basis: z.enum(["user_context", "reasoning", "assumption"]),
  confidence: z.enum(["high", "medium", "low"]),
});

const envelopeSchema = z.object({
  confidence: z.enum(["high", "medium", "low"]),
  hasBlockingGap: z.boolean(),
  axisPosition: z.unknown().optional(),
  headline: z.string(),
  conclusion: z.string(),
  keyPoints: z.array(claimSchema),
  assumptions: z.array(z.string()),
  gaps: z.array(z.string()),
});

function compact(value: string, maxLength: number): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

function cleanRawText(value: string): string {
  return value
    .trim()
    .replace(/^```(?:json|text)?\s*/i, "")
    .replace(/\s*```$/, "")
    .slice(0, 4_000)
    .trim();
}

function extractObject(value: string): string | null {
  const start = value.indexOf("{");
  if (start < 0) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < value.length; index += 1) {
    const character = value[index]!;
    if (inString) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === '"') inString = false;
      continue;
    }
    if (character === '"') inString = true;
    else if (character === "{") depth += 1;
    else if (character === "}") {
      depth -= 1;
      if (depth === 0) return value.slice(start, index + 1);
    }
  }
  return null;
}

function stripTrailingCommas(value: string): string {
  let output = "";
  let inString = false;
  let escaped = false;
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index]!;
    if (inString) {
      output += character;
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === '"') inString = false;
      continue;
    }
    if (character === '"') {
      inString = true;
      output += character;
      continue;
    }
    if (character === ",") {
      let lookahead = index + 1;
      while (/\s/.test(value[lookahead] ?? "")) lookahead += 1;
      if (value[lookahead] === "}" || value[lookahead] === "]") continue;
    }
    output += character;
  }
  return output;
}

function parseCandidate(rawText: string, repaired: boolean): SpecialistEnvelope | null {
  try {
    const candidate = JSON.parse(rawText) as unknown;
    const parsed = envelopeSchema.safeParse(candidate);
    if (!parsed.success) return null;

    const keyPoints = parsed.data.keyPoints
      .map((point) => ({
        claim: compact(point.claim, 220),
        basis: point.basis,
        confidence: point.confidence,
      }))
      .filter((point) => point.claim.length > 0)
      .slice(0, 5);
    const assumptions = parsed.data.assumptions
      .map((item) => compact(item, 220))
      .filter(Boolean)
      .slice(0, 4);
    const gaps = parsed.data.gaps
      .map((item) => compact(item, 220))
      .filter(Boolean)
      .slice(0, 3);
    const axisValue = parsed.data.axisPosition;
    const axisRecord =
      axisValue && typeof axisValue === "object" && !Array.isArray(axisValue)
        ? (axisValue as Record<string, unknown>)
        : undefined;
    const axisPosition =
      axisRecord && typeof axisRecord.axisId === "string" && typeof axisRecord.position === "string"
        ? { axisId: axisRecord.axisId, position: axisRecord.position }
        : null;

    return {
      confidence: parsed.data.confidence,
      unverifiedAssumptionsCount:
        assumptions.length + keyPoints.filter((point) => point.basis === "assumption").length,
      hasBlockingGap: parsed.data.hasBlockingGap,
      axisPosition,
      headline: compact(parsed.data.headline, 180) || "Specialist findings",
      conclusion: compact(parsed.data.conclusion, 900),
      keyPoints,
      assumptions,
      gaps,
      parseStatus: repaired ? "repaired_json" : "strict_json",
    };
  } catch {
    return null;
  }
}

function fallbackEnvelope(rawText: string): SpecialistEnvelope {
  const rawFallbackText = cleanRawText(rawText) || "The specialist did not return readable text.";
  const firstSentence = rawFallbackText.match(/^(.+?[.!?])(?:\s|$)/)?.[1] ?? rawFallbackText;
  return {
    confidence: "low",
    unverifiedAssumptionsCount: 0,
    hasBlockingGap: false,
    axisPosition: null,
    headline: compact(firstSentence, 180) || "Unstructured specialist findings",
    conclusion: compact(firstSentence, 900),
    keyPoints: [],
    assumptions: [],
    gaps: ["The specialist response could not be parsed into structured fields."],
    parseStatus: "prose_fallback",
    rawFallbackText,
  };
}

export function parseSpecialistEnvelope(
  rawText: string,
  options: { axis?: PlannedDecisionAxis | null } = {}
): SpecialistEnvelope {
  const direct = parseCandidate(rawText, false);
  if (direct) return validateAxis(direct, options.axis);

  const objectText = extractObject(cleanRawText(rawText));
  if (objectText) {
    const repairedText = stripTrailingCommas(objectText);
    const repaired = parseCandidate(repairedText, true);
    if (repaired) return validateAxis(repaired, options.axis);
  }

  return fallbackEnvelope(rawText);
}

function validateAxis(
  envelope: SpecialistEnvelope,
  axis?: PlannedDecisionAxis | null
): SpecialistEnvelope {
  const position = envelope.axisPosition;
  if (
    !axis ||
    !position ||
    position.axisId !== axis.axisId ||
    !axis.allowedPositions.includes(position.position)
  ) {
    return { ...envelope, axisPosition: null };
  }
  return envelope;
}

function listSection(title: string, items: string[]): string {
  return items.length > 0 ? `### ${title}\n${items.map((item) => `- ${item}`).join("\n")}` : "";
}

export function formatEnvelopeForPrompt(envelope: SpecialistEnvelope): string {
  const claims = envelope.keyPoints.map(
    (point) => `- ${point.claim} [${point.basis} | ${point.confidence}]`
  );
  const sections = [
    `### Headline\n${envelope.headline}`,
    `### Stance\n${envelope.conclusion || "No structured conclusion was returned."}`,
    listSection("Claims", claims),
    listSection("Assumptions", envelope.assumptions),
    listSection("Gaps", envelope.gaps),
    envelope.rawFallbackText ? `### Original specialist note\n${envelope.rawFallbackText}` : "",
    `Confidence: ${envelope.confidence}; blocking gap: ${envelope.hasBlockingGap ? "yes" : "no"}.`,
  ];
  return sections.filter(Boolean).join("\n\n");
}
