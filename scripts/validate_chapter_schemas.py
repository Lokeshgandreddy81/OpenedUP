"""
Chapter Extraction Schema Validation Suite (Python / Pydantic)
Validates all valid and invalid JSON fixtures using chapter_schemas.py,
asserting that all invalid fixtures are rejected and match their expected_rule.
"""

import json
import os
import sys

# Add python/src to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../python/src")))

from chapter_schemas import ExtractionResult

valid_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../docs/chapters/examples/valid"))
invalid_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../docs/chapters/examples/invalid"))

results = []

def matches_expected_rule(expected_rule: str, error_str: str) -> bool:
    err_lower = error_str.lower()
    if expected_rule == "spatial_order_no_overlap":
        return "spatial order / overlap violation" in err_lower
    elif expected_rule == "needs_review_confidence_floor":
        return "status needs_review requires confidence >=" in err_lower and "thresholds.review" in err_lower
    elif expected_rule == "no_structure_confidence_cap":
        return "status no_structure requires confidence < thresholds.auto_accept" in err_lower
    elif expected_rule == "thresholds_order":
        return "auto_accept" in err_lower and "must be >" in err_lower and "review" in err_lower
    elif expected_rule == "confidence_range":
        return "confidence" in err_lower and ("less than or equal to 1" in err_lower or "input should be less than" in err_lower)
    elif expected_rule == "contiguity":
        return "contiguity violation" in err_lower
    elif expected_rule == "non_empty_title":
        return "segment title must not be empty" in err_lower
    elif expected_rule == "failed_empty_segments":
        return "failed extraction must contain 0 segments" in err_lower
    elif expected_rule == "invalid_status":
        return "status" in err_lower and ("input should be" in err_lower or "pattern" in err_lower)
    elif expected_rule == "leading_edge":
        return "leading gap" in err_lower
    elif expected_rule == "needs_review_uncertainty_or_flags":
        return "status needs_review requires at least one uncertain_boundary or at least one flag" in err_lower
    elif expected_rule == "segment_order":
        return "segments out of order" in err_lower
    elif expected_rule == "status_confidence_agreement":
        return "status auto_accepted requires confidence >=" in err_lower or "status needs_review requires confidence <" in err_lower
    elif expected_rule == "trailing_edge":
        return "trailing gap" in err_lower
    elif expected_rule == "auto_accepted_no_uncertainty":
        return "auto_accepted status must not have uncertain_boundaries" in err_lower
    elif expected_rule == "boundary_order":
        return "start_boundary.page_index" in err_lower and "must be <=" in err_lower
    elif expected_rule == "boundary_monotonicity":
        return "start_boundary.y" in err_lower and "must be <" in err_lower
    return False

def get_matched_rule(expected_rule: str, error_str: str) -> str:
    if matches_expected_rule(expected_rule, error_str):
        return expected_rule
    for rule in [
        "spatial_order_no_overlap", "needs_review_confidence_floor",
        "no_structure_confidence_cap", "thresholds_order",
        "confidence_range", "contiguity", "non_empty_title", "failed_empty_segments",
        "invalid_status", "leading_edge", "needs_review_uncertainty_or_flags",
        "segment_order", "status_confidence_agreement", "trailing_edge",
        "auto_accepted_no_uncertainty", "boundary_order", "boundary_monotonicity"
    ]:
        if matches_expected_rule(rule, error_str):
            return rule
    return "unrecognized_rule"

print("=" * 80)
print("CHAPTER EXTRACTION SCHEMA VALIDATION SUITE (Python / Pydantic v2)")
print("=" * 80 + "\n")

print(">>> Validating Expected VALID Examples (Must Pass)...")
for filename in sorted(os.listdir(valid_dir)):
    if not filename.endswith(".json"):
        continue
    filepath = os.path.join(valid_dir, filename)
    with open(filepath, "r", encoding="utf-8") as f:
        data = json.load(f)
    try:
        model = ExtractionResult.model_validate(data)
        print(f"  [PASS] {filename}: expected='valid', actual='valid'")
        results.append((filename, "valid", True, "Passed"))
    except Exception as e:
        print(f"  [FAIL] {filename}: Unexpectedly failed validation: {e}")
        results.append((filename, "valid", False, str(e)))

print("\n>>> Validating Expected INVALID Examples (Must Fail with Asserted Rule Match)...")
for filename in sorted(os.listdir(invalid_dir)):
    if not filename.endswith(".json"):
        continue
    filepath = os.path.join(invalid_dir, filename)
    with open(filepath, "r", encoding="utf-8") as f:
        data = json.load(f)
    expected_rule = data.get("expected_rule")
    try:
        model = ExtractionResult.model_validate(data)
        print(f"  [FAIL] {filename}: Unexpectedly PASSED validation! Should have failed.")
        results.append((filename, "invalid", False, "Should have failed but passed"))
    except Exception as e:
        issue_str = str(e).replace("\n", " ")
        if expected_rule:
            actual_rule = get_matched_rule(expected_rule, issue_str)
            if actual_rule == expected_rule:
                print(f"  [PASS] {filename}: expected_rule='{expected_rule}', actual_rule='{actual_rule}' (MATCH)")
                print(f"         -> {issue_str[:120]}...")
                results.append((filename, "invalid", True, f"Correctly rejected matching '{expected_rule}'"))
            else:
                print(f"  [FAIL] {filename}: expected_rule='{expected_rule}', actual_rule='{actual_rule}' (MISMATCH)")
                print(f"         Issue: {issue_str[:150]}")
                results.append((filename, "invalid", False, f"Rule assertion failed for '{expected_rule}'"))
        else:
            print(f"  [PASS] {filename}: Correctly rejected (no expected_rule specified)")
            print(f"         -> {issue_str[:120]}...")
            results.append((filename, "invalid", True, issue_str))

print("\n" + "=" * 80)
print("VALIDATION SUMMARY")
print("=" * 80)

total_passed = sum(1 for r in results if r[2])
all_passed = total_passed == len(results)
print(f"Total fixtures tested: {len(results)}")
print(f"Passed: {total_passed} / {len(results)}")
print(f"Status: {'ALL TESTS PASSED (100%)' if all_passed else 'FAILURES DETECTED'}")

if not all_passed:
    sys.exit(1)
