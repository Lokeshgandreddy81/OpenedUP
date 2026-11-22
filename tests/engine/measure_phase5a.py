"""
tests/engine/measure_phase5a.py

Evaluates Phase 5A extract_chapters() against the frozen eval/ metrics
on the 176 synthetic variants (and any available real dev fixtures), without
modifying eval/ or gold/.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from typing import Any, Dict, List

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(REPO_ROOT))
sys.path.insert(0, str(REPO_ROOT / "python" / "src"))

from chapter_engine.reconciliation import extract_chapters
from eval.metrics.document_metrics import evaluate_corpus, evaluate_single_document
from eval.schema import GoldDocumentLabel
from python.src.chapter_schemas import ExtractionResult


def load_synth_items() -> List[Dict[str, str]]:
    manifest_path = REPO_ROOT / "gold" / "synth" / "manifest.json"
    with open(manifest_path, "r", encoding="utf-8") as f:
        return json.load(f)


def main() -> None:
    items = load_synth_items()
    evals = []
    status_counts: Dict[str, int] = {}
    for item in sorted(items, key=lambda x: x["variant_id"]):
        pdf_path = REPO_ROOT / item["pdf_path"]
        label_path = REPO_ROOT / item["label_path"]
        if not pdf_path.exists() or not label_path.exists():
            continue
        with open(label_path, "r", encoding="utf-8") as f:
            gold = GoldDocumentLabel.model_validate(json.load(f))
        pred = extract_chapters(pdf_path)
        ExtractionResult.model_validate(pred.model_dump())
        status_counts[pred.status] = status_counts.get(pred.status, 0) + 1
        ev = evaluate_single_document(gold, pred)
        evals.append(ev)

    summary = evaluate_corpus("phase5a", "synth", evals)
    # Also compute per-pattern breakdown and collect failing auto_accepted (silent-wrong) doc ids
    silent_wrong_docs = [
        {
            "doc_id": e.doc_id if hasattr(e, "doc_id") else getattr(e, "pdf_sha256", ""),
            "doc_type": getattr(e, "doc_type", ""),
            "status": getattr(e, "status", ""),
            "document_exact": getattr(e, "document_exact", None),
            "f1_t0": getattr(getattr(e, "t0_with_title", None), "f1", None),
        }
        for e in evals
        if getattr(e, "status", "") == "auto_accepted" and not getattr(e, "document_exact", False)
    ]
    out = {
        "n_docs": len(evals),
        "status_counts": status_counts,
        "silent_wrong_count": len(silent_wrong_docs),
        "silent_wrong_sample": silent_wrong_docs[:15],
        "overall": summary.overall.model_dump() if hasattr(summary.overall, "model_dump") else summary.overall.__dict__,
    }
    print(json.dumps(out, indent=2, default=str))


if __name__ == "__main__":
    main()
