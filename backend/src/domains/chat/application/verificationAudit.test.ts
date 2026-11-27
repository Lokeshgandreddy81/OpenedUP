import assert from "node:assert/strict";
import test from "node:test";
import { parseVerificationAudit } from "./verificationAudit.js";

test("verification audit parses strict and fenced JSON while bounding its issues", () => {
  const issue = {
    kind: "coverage_gap",
    summary: "A material part of the assignment is missing.",
    affectedSlots: [0],
    guidanceForSara: "Disclose the uncovered point.",
  };
  const parsed = parseVerificationAudit(
    "```json\n" +
      JSON.stringify({ verdict: "issues_found", issues: [issue, issue, issue, issue, issue] }) +
      "\n```"
  );
  assert.equal(parsed?.parseStatus, "repaired_json");
  assert.equal(parsed?.verdict, "issues_found");
  assert.equal(parsed?.issues.length, 4);
});

test("invalid verifier output fails open as unparsed", () => {
  assert.equal(parseVerificationAudit("not structured"), null);
});
