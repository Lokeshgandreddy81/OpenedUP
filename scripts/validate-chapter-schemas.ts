import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { z } from "zod";
import { ExtractionResultSchema } from "../packages/contracts/src/schemas/chapterExtraction.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const validDir = path.resolve(__dirname, "../docs/chapters/examples/valid");
const invalidDir = path.resolve(__dirname, "../docs/chapters/examples/invalid");

interface TestResult {
  file: string;
  expected: "valid" | "invalid";
  passed: boolean;
  message: string;
}

const results: TestResult[] = [];

console.log("================================================================================");
console.log("CHAPTER EXTRACTION SCHEMA VALIDATION SUITE (TypeScript / Zod)");
console.log("================================================================================\n");

// 1. Validate Valid Examples
console.log(">>> Validating Expected VALID Examples (Must Pass)...");
const validFiles = fs
  .readdirSync(validDir)
  .filter((f) => f.endsWith(".json"))
  .sort();

for (const file of validFiles) {
  const filePath = path.join(validDir, file);
  const raw = fs.readFileSync(filePath, "utf-8");
  try {
    const json = JSON.parse(raw);
    const parsed = ExtractionResultSchema.safeParse(json);
    if (parsed.success) {
      console.log(`  [PASS] ${file}: expected='valid', actual='valid'`);
      results.push({
        file,
        expected: "valid",
        passed: true,
        message: "Validated successfully",
      });
    } else {
      console.error(`  [FAIL] ${file}: Unexpectedly failed validation!`);
      console.error(JSON.stringify(parsed.error.format(), null, 2));
      results.push({
        file,
        expected: "valid",
        passed: false,
        message: `Validation failed: ${parsed.error.message}`,
      });
    }
  } catch (err: any) {
    console.error(`  [FAIL] ${file}: JSON parse error: ${err.message}`);
    results.push({
      file,
      expected: "valid",
      passed: false,
      message: `JSON parse error: ${err.message}`,
    });
  }
}

function matchesExpectedRule(expectedRule: string, issues: z.ZodIssue[]): boolean {
  switch (expectedRule) {
    case "spatial_order_no_overlap":
      return issues.some((i) => i.message.includes("Spatial order / overlap violation"));
    case "needs_review_confidence_floor":
      return issues.some(
        (i) =>
          i.message.includes("Status needs_review requires confidence >=") &&
          i.message.includes("thresholds.review")
      );
    case "no_structure_confidence_cap":
      return issues.some((i) =>
        i.message.includes("Status no_structure requires confidence < thresholds.auto_accept")
      );
    case "thresholds_order":
      return issues.some(
        (i) =>
          i.message.includes("auto_accept") &&
          i.message.includes("must be >") &&
          i.message.includes("review")
      );
    case "confidence_range":
      return issues.some(
        (i) =>
          i.path.includes("confidence") &&
          (i.code === "too_big" ||
            i.code === "too_small" ||
            i.message.includes("less than or equal to 1"))
      );
    case "contiguity":
      return issues.some((i) => i.message.includes("Contiguity violation"));
    case "non_empty_title":
      return issues.some(
        (i) => i.path.includes("title") && i.message.includes("Segment title must not be empty")
      );
    case "failed_empty_segments":
      return issues.some((i) => i.message.includes("Failed extraction must contain 0 segments"));
    case "invalid_status":
      return issues.some((i) => i.path.includes("status"));
    case "leading_edge":
      return issues.some((i) => i.message.includes("Leading gap"));
    case "needs_review_uncertainty_or_flags":
      return issues.some((i) =>
        i.message.includes(
          "Status needs_review requires at least one uncertain_boundary or at least one flag"
        )
      );
    case "segment_order":
      return issues.some((i) => i.message.includes("Segments out of order"));
    case "status_confidence_agreement":
      return issues.some(
        (i) =>
          i.message.includes("Status auto_accepted requires confidence >=") ||
          i.message.includes("Status needs_review requires confidence <")
      );
    case "trailing_edge":
      return issues.some((i) => i.message.includes("Trailing gap"));
    case "auto_accepted_no_uncertainty":
      return issues.some((i) =>
        i.message.includes("auto_accepted status must not have uncertain_boundaries")
      );
    case "boundary_order":
      return issues.some((i) =>
        i.message.includes("start_boundary page_index must be <= end_boundary page_index")
      );
    case "boundary_monotonicity":
      return issues.some((i) => i.message.includes("start_boundary y must be < end_boundary y"));
    default:
      return false;
  }
}

function getMatchedRule(expectedRule: string, issues: z.ZodIssue[]): string {
  if (matchesExpectedRule(expectedRule, issues)) {
    return expectedRule;
  }
  for (const rule of [
    "spatial_order_no_overlap",
    "needs_review_confidence_floor",
    "no_structure_confidence_cap",
    "thresholds_order",
    "confidence_range",
    "contiguity",
    "non_empty_title",
    "failed_empty_segments",
    "invalid_status",
    "leading_edge",
    "needs_review_uncertainty_or_flags",
    "segment_order",
    "status_confidence_agreement",
    "trailing_edge",
    "auto_accepted_no_uncertainty",
    "boundary_order",
    "boundary_monotonicity",
  ]) {
    if (matchesExpectedRule(rule, issues)) return rule;
  }
  return "unrecognized_rule";
}

console.log("\n>>> Validating Expected INVALID Examples (Must Fail with Asserted Rule Match)...");
const invalidFiles = fs
  .readdirSync(invalidDir)
  .filter((f) => f.endsWith(".json"))
  .sort();

for (const file of invalidFiles) {
  const filePath = path.join(invalidDir, file);
  const raw = fs.readFileSync(filePath, "utf-8");
  try {
    const json = JSON.parse(raw);
    const expectedRule: string | undefined = json.expected_rule;
    const parsed = ExtractionResultSchema.safeParse(json);
    if (!parsed.success) {
      const issueSummary = parsed.error.issues
        .map((i) => `path=[${i.path.join(".")}] code=${i.code} msg=${i.message}`)
        .join("; ");

      if (expectedRule) {
        const actualRule = getMatchedRule(expectedRule, parsed.error.issues);
        if (actualRule === expectedRule) {
          console.log(
            `  [PASS] ${file}: expected_rule='${expectedRule}', actual_rule='${actualRule}' (MATCH)`
          );
          console.log(`         -> ${issueSummary}`);
          results.push({
            file,
            expected: "invalid",
            passed: true,
            message: `Correctly rejected matching expected_rule '${expectedRule}'`,
          });
        } else {
          console.error(
            `  [FAIL] ${file}: expected_rule='${expectedRule}', actual_rule='${actualRule}' (MISMATCH)`
          );
          console.error(`         Issues were: ${issueSummary}`);
          results.push({
            file,
            expected: "invalid",
            passed: false,
            message: `Rule assertion failed: expected '${expectedRule}', got '${actualRule}' (${issueSummary})`,
          });
        }
      } else {
        console.log(`  [PASS] ${file}: Correctly rejected (no expected_rule specified)`);
        console.log(`         -> ${issueSummary}`);
        results.push({
          file,
          expected: "invalid",
          passed: true,
          message: `Correctly rejected: ${issueSummary}`,
        });
      }
    } else {
      console.error(`  [FAIL] ${file}: Unexpectedly PASSED validation! Should have failed.`);
      results.push({
        file,
        expected: "invalid",
        passed: false,
        message: "Should have failed but passed",
      });
    }
  } catch (err: any) {
    console.error(`  [FAIL] ${file}: JSON parse error: ${err.message}`);
    results.push({
      file,
      expected: "invalid",
      passed: false,
      message: `JSON parse error: ${err.message}`,
    });
  }
}

console.log("\n================================================================================");
console.log("VALIDATION SUMMARY");
console.log("================================================================================");

const allPassed = results.every((r) => r.passed);
const totalPassed = results.filter((r) => r.passed).length;
console.log(`Total fixtures tested: ${results.length}`);
console.log(`Passed: ${totalPassed} / ${results.length}`);
console.log(`Status: ${allPassed ? "ALL TESTS PASSED (100%)" : "FAILURES DETECTED"}`);

if (!allPassed) {
  process.exit(1);
}
