import test from "node:test";
import assert from "node:assert/strict";
import { EvidenceLedger } from "./evidenceLedger.js";
import { formatEnvelopeForPrompt, parseSpecialistEnvelope } from "./specialistEnvelope.js";

function toolEvidenceEnvelope(evidenceRefs: string[]) {
  return JSON.stringify({
    confidence: "high",
    hasBlockingGap: false,
    axisPosition: null,
    headline: "The workspace evidence is relevant.",
    conclusion: "The file supports the result.",
    keyPoints: [
      {
        claim: "The file sets the limit.",
        basis: "tool_evidence",
        confidence: "high",
        evidenceRefs,
      },
    ],
    assumptions: [],
    gaps: [],
  });
}

function ledgerWith(status: "ok" | "empty" | "failed" = "ok") {
  const ledger = new EvidenceLedger(0, () => 1);
  ledger.register({
    slotIndex: 0,
    capabilityId: "workspace_files",
    toolName: "read_file",
    sourceLabel: "docs/plan.md",
    excerpt: "Limit: 30 days.",
    status,
  });
  return ledger;
}

test("valid specialist JSON normalizes axis position and arrays", () => {
  const envelope = parseSpecialistEnvelope(
    JSON.stringify({
      confidence: "high",
      hasBlockingGap: false,
      axisPosition: { axisId: "migration_timing", position: "now" },
      headline: "Migrate in a staged rollout.",
      conclusion: "A staged rollout balances reliability with delivery speed.",
      keyPoints: [
        { claim: "Rollback is straightforward.", basis: "reasoning", confidence: "high" },
      ],
      assumptions: ["Current API behavior is representative."],
      gaps: [],
    }),
    {
      axis: {
        axisId: "migration_timing",
        question: "When should the team migrate?",
        allowedPositions: ["now", "staged", "defer"],
      },
    }
  );

  assert.equal(envelope.parseStatus, "strict_json");
  assert.deepEqual(envelope.axisPosition, { axisId: "migration_timing", position: "now" });
  assert.equal(envelope.unverifiedAssumptionsCount, 1);
  assert.equal(envelope.headline, "Migrate in a staged rollout.");
});

test("repair tier extracts fenced JSON after prose and removes trailing commas", () => {
  const envelope = parseSpecialistEnvelope(
    `Here is the result:\n\`\`\`json\n${JSON.stringify({
      confidence: "medium",
      hasBlockingGap: false,
      axisPosition: null,
      headline: "Use a staged rollout.",
      conclusion: "A staged rollout limits risk.",
      keyPoints: [
        {
          claim: "The literal sequence ,} stays intact.",
          basis: "reasoning",
          confidence: "medium",
        },
      ],
      assumptions: [],
      gaps: [],
    }).replace(/}$/, ",}")}\n\`\`\``
  );

  assert.equal(envelope.parseStatus, "repaired_json");
  assert.equal(envelope.headline, "Use a staged rollout.");
  assert.equal(envelope.keyPoints[0]?.claim, "The literal sequence ,} stays intact.");
});

test("unparseable specialist output remains usable as a low-confidence prose fallback", () => {
  const source = "Use a staged rollout. Start with one service and verify rollback.";
  const envelope = parseSpecialistEnvelope(source);
  const promptText = formatEnvelopeForPrompt(envelope);

  assert.equal(envelope.parseStatus, "prose_fallback");
  assert.equal(envelope.confidence, "low");
  assert.equal(envelope.headline, "Use a staged rollout.");
  assert.equal(envelope.rawFallbackText, source);
  assert.equal(promptText.includes(source), true);
  assert.equal(promptText.includes('"headline"'), false);
});

test("normalization clamps arrays and strips invalid planner axis positions", () => {
  const envelope = parseSpecialistEnvelope(
    JSON.stringify({
      confidence: "medium",
      hasBlockingGap: false,
      axisPosition: { axisId: "migration_timing", position: "maybe_later" },
      headline: "Choose a staged migration.",
      conclusion: "The staged path is safest.",
      keyPoints: Array.from({ length: 7 }, (_, index) => ({
        claim: `Claim ${index + 1}`,
        basis: index === 0 ? "assumption" : "reasoning",
        confidence: "medium",
      })),
      assumptions: [" A ", " ", "B", "C", "D", "E"],
      gaps: ["Gap 1", "Gap 2", "Gap 3", "Gap 4"],
    }),
    {
      axis: {
        axisId: "migration_timing",
        question: "When should migration happen?",
        allowedPositions: ["now", "staged", "defer"],
      },
    }
  );

  assert.equal(envelope.parseStatus, "strict_json");
  assert.equal(envelope.axisPosition, null);
  assert.equal(envelope.keyPoints.length, 5);
  assert.equal(envelope.assumptions.length, 4);
  assert.equal(envelope.gaps.length, 3);
  assert.equal(envelope.unverifiedAssumptionsCount, 5);
});

test("valid same-slot tool evidence remains grounded and formats a compact citation", () => {
  const ledger = ledgerWith();
  const envelope = parseSpecialistEnvelope(toolEvidenceEnvelope(["ev_s0_1"]), {
    slotIndex: 0,
    evidenceLedger: ledger,
  });

  assert.equal(envelope.keyPoints[0]?.basis, "tool_evidence");
  assert.deepEqual(envelope.keyPoints[0]?.evidenceRefs, ["ev_s0_1"]);
  assert.equal(envelope.ungroundedEvidenceClaimsDowngraded, 0);
  assert.match(
    formatEnvelopeForPrompt(envelope, { slotIndex: 0, evidenceLedger: ledger }),
    /\[tool_evidence: ev_s0_1 \(docs\/plan\.md\)\]/
  );
});

test("cross-slot and invented IDs are stripped and downgrade tool claims", () => {
  const ledger = ledgerWith();
  const envelope = parseSpecialistEnvelope(toolEvidenceEnvelope(["ev_s0_1", "ev_fake_99"]), {
    slotIndex: 1,
    evidenceLedger: ledger,
  });

  assert.equal(envelope.keyPoints[0]?.basis, "assumption");
  assert.equal(envelope.keyPoints[0]?.evidenceRefs, undefined);
  assert.equal(envelope.ungroundedEvidenceClaimsDowngraded, 1);
});

test("duplicate valid refs are deduplicated while failed and empty evidence are rejected", () => {
  const okLedger = ledgerWith();
  const duplicateRef = parseSpecialistEnvelope(toolEvidenceEnvelope(["ev_s0_1", "ev_s0_1"]), {
    slotIndex: 0,
    evidenceLedger: okLedger,
  });
  assert.deepEqual(duplicateRef.keyPoints[0]?.evidenceRefs, ["ev_s0_1"]);

  for (const status of ["failed", "empty"] as const) {
    const ledger = ledgerWith(status);
    const envelope = parseSpecialistEnvelope(toolEvidenceEnvelope(["ev_s0_1"]), {
      slotIndex: 0,
      evidenceLedger: ledger,
    });
    assert.equal(envelope.keyPoints[0]?.basis, "assumption");
    assert.equal(envelope.ungroundedEvidenceClaimsDowngraded, 1);
  }
});
