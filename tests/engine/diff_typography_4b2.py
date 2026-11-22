"""
tests/engine/diff_typography_4b2.py

Compares typography candidate extraction between engine-4b2 baseline (/tmp/typo_4b2.py)
and current engine-4b11 typography implementation across all 179 corpus documents.
"""

from __future__ import annotations

import importlib.util
import json
import os
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Set, Tuple

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

# Load old typography from /tmp/typo_4b2.py
spec = importlib.util.spec_from_file_location("typo_4b2", "/tmp/typo_4b2.py")
old_typo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(old_typo)

# Load current typography
import chapter_engine.signals.typography as new_typo

from chapter_engine.doc_model import DocModel
from chapter_engine.headers_footers import HeaderFooterModel
from tests.engine.measure_all_signals import load_all_179_corpus_docs


def main() -> None:
    docs = load_all_179_corpus_docs()
    print(f"Loaded {len(docs)} documents for comparison.")

    total_old_cands = 0
    total_new_cands = 0
    total_added = 0
    total_removed = 0

    pattern_diffs: Dict[str, Dict[str, Any]] = defaultdict(lambda: {
        "docs_changed": 0,
        "delta": 0,
        "added": [],
        "removed": [],
    })

    for doc_info in docs:
        doc_id = doc_info["doc_id"]
        pattern = doc_info["pattern"]
        pdf_path = doc_info["pdf_path"]

        if not os.path.exists(pdf_path):
            continue

        model = DocModel.from_pdf(pdf_path)
        hf = HeaderFooterModel.analyze(model)

        old_cands = old_typo.extract_typography_candidates(model, hf)
        new_cands = new_typo.extract_typography_candidates(model, hf)

        total_old_cands += len(old_cands)
        total_new_cands += len(new_cands)

        old_set = {(c.candidate_page_index, c.title) for c in old_cands}
        new_set = {(c.candidate_page_index, c.title) for c in new_cands}

        added = sorted(new_set - old_set)
        removed = sorted(old_set - new_set)

        if added or removed:
            pattern_diffs[pattern]["docs_changed"] += 1
            pattern_diffs[pattern]["delta"] += (len(new_cands) - len(old_cands))
            for p, t in added:
                pattern_diffs[pattern]["added"].append((doc_id, p, t))
                total_added += 1
            for p, t in removed:
                pattern_diffs[pattern]["removed"].append((doc_id, p, t))
                total_removed += 1

    print("\n" + "=" * 100)
    print("TYPOGRAPHY CANDIDATE DELTA BY PATTERN (engine-4b2 vs engine-4b11)")
    print("=" * 100)
    print(f"{'Pattern':<32} | {'Docs Changed':<12} | {'Delta':<8} | {'Added':<6} | {'Removed':<8}")
    print("-" * 100)

    for pat in sorted(pattern_diffs.keys()):
        pinfo = pattern_diffs[pat]
        print(f"{pat:<32} | {pinfo['docs_changed']:<12} | {pinfo['delta']:<+8} | {len(pinfo['added']):<6} | {len(pinfo['removed']):<8}")

    print("-" * 100)
    net_delta = total_new_cands - total_old_cands
    print(f"TOTAL: Old={total_old_cands}, New={total_new_cands}, Delta={net_delta:+d} (Added: {total_added}, Removed: {total_removed})")
    print("=" * 100)

    print("\nDETAILED CANDIDATE CHANGES (doc_id, page_index, title):")
    for pat in sorted(pattern_diffs.keys()):
        pinfo = pattern_diffs[pat]
        print(f"\n--- Pattern: {pat} (delta {pinfo['delta']:+d}) ---")
        for doc_id, p, t in pinfo["added"]:
            print(f"  + ADDED:   ({doc_id}, p{p}, {t!r})")
        for doc_id, p, t in pinfo["removed"]:
            print(f"  - REMOVED: ({doc_id}, p{p}, {t!r})")

    if net_delta == 33:
        print("\nRECONCILIATION RESULT: Delta is EXACTLY +33. 100% reconciled.")
    else:
        print(f"\nRECONCILIATION RESULT: Delta is {net_delta:+d} (does NOT equal +33).")


if __name__ == "__main__":
    main()
