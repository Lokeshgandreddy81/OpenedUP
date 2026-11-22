"""
tests/engine/measure_all_signals.py

Cross-process determinism benchmark and full 5-signal dump for all 179 corpus documents
(176 synthetic variants + 3 real dev fixtures) using extract_all_signals_v2.

Outputs all five signals:
1. Bookmarks (Candidate)
2. Printed TOC (Candidate)
3. Typography (Candidate, augmented with sequence evidence)
4. Page Shape (PageShapeModel)
5. Sequence Analysis (SequenceAnalysisResult)

Usage:
    PYTHONHASHSEED=1 .venv/bin/python tests/engine/measure_all_signals.py --json > /tmp/all_signals_1.json
    PYTHONHASHSEED=2 .venv/bin/python tests/engine/measure_all_signals.py --json > /tmp/all_signals_2.json
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path
from typing import Any, Dict, List

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent / "python" / "src"))

from chapter_engine.doc_model import DocModel
from chapter_engine.headers_footers import HeaderFooterModel
from chapter_engine.page_map import PageMapModel
from chapter_engine.signals.combined import extract_all_signals_v2

try:
    from python.src.chapter_schemas import Candidate
except ImportError:
    from chapter_schemas import Candidate


def load_all_179_corpus_docs() -> List[Dict[str, Any]]:
    docs: List[Dict[str, Any]] = []

    # 1. Dev fixtures (3 real documents)
    dev_dir = Path("fixtures/eval/dev")
    corpus_pdfs_dir = Path(os.path.expanduser(os.environ.get("CHAPTER_CORPUS_DIR", "~/chapter-corpus/pdfs")))
    if not corpus_pdfs_dir.exists():
        corpus_pdfs_dir = Path("corpus/pdfs")

    if dev_dir.exists():
        for lf in sorted(dev_dir.glob("*.json")):
            with open(lf, "r", encoding="utf-8") as f:
                data = json.load(f)
            sha = data.get("pdf_sha256", "")
            pdf_path = corpus_pdfs_dir / f"{sha}.pdf"
            if not pdf_path.exists():
                pdf_path = Path(data.get("pdf_path", ""))
            docs.append({
                "doc_id": lf.stem,
                "pattern": f"dev_{lf.stem}",
                "split": "dev",
                "pdf_path": str(pdf_path),
                "label_path": str(lf),
            })

    # 2. Synthetic corpus (176 variants across 22 patterns)
    manifest_path = Path("gold/synth/manifest.json")
    if manifest_path.exists():
        with open(manifest_path, "r", encoding="utf-8") as f:
            manifest = json.load(f)
        for m in manifest:
            docs.append({
                "doc_id": m["variant_id"],
                "split": "synth",
                "pattern": m["pattern"],
                "pdf_path": m["pdf_path"],
                "label_path": m["label_path"],
            })
    return docs


def run_full_json_dump(docs: List[Dict[str, Any]]) -> None:
    """
    Emits pure deterministic JSON of all 5 extracted signals across all 179 documents.
    Contains strictly zero timing, timestamp, or memory fields.
    """
    output: Dict[str, Any] = {}

    for doc_info in sorted(docs, key=lambda x: x["doc_id"]):
        doc_id = doc_info["doc_id"]
        pdf_path = doc_info["pdf_path"]
        if not os.path.exists(pdf_path):
            continue

        res = extract_all_signals_v2(pdf_path)

        bm_dump = [c.model_dump() for c in res["bookmarks"]]
        toc_dump = [c.model_dump() for c in res["printed_toc"]]
        typo_dump = [c.model_dump() for c in res["typography"]]
        shape_dump = {str(p): f.model_dump() for p, f in res["page_shape"].pages.items()}
        seq_dump = res["sequence_analysis"].model_dump()

        output[doc_id] = {
            "bookmarks": bm_dump,
            "printed_toc": toc_dump,
            "typography": typo_dump,
            "page_shape": shape_dump,
            "sequence_analysis": seq_dump,
        }

    json.dump(output, sys.stdout, sort_keys=True, indent=2)


def main() -> None:
    parser = argparse.ArgumentParser(description="Full 5-signal extraction measurement and determinism dump.")
    parser.add_argument("--json", action="store_true", help="Emit full 5-signal deterministic JSON dump.")
    args = parser.parse_args()

    docs = load_all_179_corpus_docs()
    if args.json:
        run_full_json_dump(docs)
    else:
        print(f"Loaded {len(docs)} documents. Pass --json to dump pure signals.")


if __name__ == "__main__":
    main()
