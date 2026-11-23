"""
tests.engine.measure_signals

Measurement harness and determinism verification for candidate signals
(bookmarks and printed_toc) across all 171 corpus documents (168 synthetic + 3 dev).

Usage:
    # Determinism verification (outputs pure JSON of all candidate records, NO timing fields):
    PYTHONHASHSEED=1 .venv/bin/python tests/engine/measure_signals.py --json > /tmp/eval_hashseed_1.json
    PYTHONHASHSEED=2 .venv/bin/python tests/engine/measure_signals.py --json > /tmp/eval_hashseed_2.json

    # Performance and hit-rate table:
    .venv/bin/python tests/engine/measure_signals.py
"""

from __future__ import annotations

import argparse
import json
import os
import statistics
import sys
import time
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List

sys.path.insert(0, os.getcwd())

from chapter_engine.doc_model import DocModel
from chapter_engine.headers_footers import HeaderFooterModel
from chapter_engine.page_map import PageMapModel
from chapter_engine.signals.bookmarks import extract_bookmarks
from chapter_engine.signals.printed_toc import extract_printed_toc


def load_corpus_documents() -> List[Dict[str, Any]]:
    """Loads all 171 documents (168 synthetic + 3 dev fixtures)."""
    docs: List[Dict[str, Any]] = []

    # 1. Synthetic corpus (168 variants)
    manifest_path = Path("gold/synth/manifest.json")
    if manifest_path.exists():
        with open(manifest_path, "r", encoding="utf-8") as f:
            manifest = json.load(f)
            for m in manifest:
                docs.append({
                    "doc_id": m["variant_id"],
                    "pattern": m["pattern"],
                    "split": "synth",
                    "pdf_path": m["pdf_path"],
                    "label_path": m["label_path"],
                })

    # 2. Dev fixtures (3 documents)
    dev_dir = Path("fixtures/eval/dev")
    corpus_pdfs_dir = Path(os.path.expanduser(os.environ.get("CHAPTER_CORPUS_DIR", "~/chapter-corpus/pdfs")))
    if not corpus_pdfs_dir.exists():
        # Fallback to local corpus if exists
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
                "pattern": "dev_real",
                "split": "dev",
                "pdf_path": str(pdf_path),
                "label_path": str(lf),
            })

    return docs


def run_json_dump(docs: List[Dict[str, Any]]) -> None:
    """
    Extracts all candidates across all documents and prints a deterministic JSON dump.
    Crucial: The dump contains ONLY candidate and evidence fields conforming to chapter_schemas.
    Zero timing fields, zero timestamps, zero memory addresses are present.
    """
    output: Dict[str, Any] = {}

    for doc_info in sorted(docs, key=lambda x: x["doc_id"]):
        doc_id = doc_info["doc_id"]
        pdf_path = doc_info["pdf_path"]
        if not os.path.exists(pdf_path):
            continue

        model = DocModel.from_pdf(pdf_path)
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)

        bm_cands = extract_bookmarks(pdf_path, total_pages=model.total_pages)
        toc_cands = extract_printed_toc(model, pm)

        # Dump candidates via Pydantic model_dump
        bm_dump = [c.model_dump() for c in bm_cands]
        toc_dump = [c.model_dump() for c in toc_cands]

        output[doc_id] = {
            "bookmarks": bm_dump,
            "printed_toc": toc_dump,
        }

    # Print pure deterministic JSON with sorted keys
    json.dump(output, sys.stdout, sort_keys=True, indent=2)


def run_table_report(docs: List[Dict[str, Any]]) -> None:
    """Computes hit rates and execution timings across synthetic patterns and dev fixtures."""
    pattern_stats = defaultdict(lambda: {
        "variants": 0,
        "total_pages": 0,
        "total_gold_boundaries": 0,
        "bm_emitted_docs": 0,
        "bm_candidates": 0,
        "bm_hits": 0,
        "bm_times_ms_page": [],
        "toc_emitted_docs": 0,
        "toc_candidates": 0,
        "toc_hits": 0,
        "toc_times_ms_page": [],
        "total_times_ms_page": [],
    })

    all_bm_ms = []
    all_toc_ms = []

    dev_docs_info = []

    for doc_info in docs:
        pname = doc_info["pattern"]
        pdf_path = doc_info["pdf_path"]
        label_path = doc_info["label_path"]
        if not os.path.exists(pdf_path) or not os.path.exists(label_path):
            continue

        with open(label_path, "r", encoding="utf-8") as lf:
            label = json.load(lf)

        t0 = time.perf_counter()
        model = DocModel.from_pdf(pdf_path)
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)

        t_bm0 = time.perf_counter()
        bm_cands = extract_bookmarks(pdf_path, total_pages=model.total_pages)
        t_bm = time.perf_counter() - t_bm0

        t_toc0 = time.perf_counter()
        toc_cands = extract_printed_toc(model, pm)
        t_toc = time.perf_counter() - t_toc0

        total_t = time.perf_counter() - t0
        pages = max(1, model.total_pages)

        # Internal gold boundaries (page_index > 0)
        gold_starts = {s["start_boundary"]["page_index"] for s in label["segments"] if s["start_boundary"]["page_index"] > 0}
        num_gold = len(gold_starts)

        # Bookmark hits
        bm_pages = {c.candidate_page_index for c in bm_cands}
        bm_hits = len(gold_starts.intersection(bm_pages))

        # TOC hits (chapter kind only)
        toc_pages = {c.candidate_page_index for c in toc_cands if c.signals[0].details.get("candidate_kind") == "chapter"}
        toc_hits = len(gold_starts.intersection(toc_pages))

        if doc_info["split"] == "dev":
            dev_docs_info.append({
                "doc_id": doc_info["doc_id"],
                "pages": pages,
                "gold": num_gold,
                "bm_cands": len(bm_cands),
                "bm_hits": bm_hits,
                "bm_ms_page": round((t_bm / pages) * 1000.0, 3),
                "toc_cands": len(toc_cands),
                "toc_hits": toc_hits,
                "toc_ms_page": round((t_toc / pages) * 1000.0, 3),
                "total_ms_page": round((total_t / pages) * 1000.0, 2),
            })
            continue

        ps = pattern_stats[pname]
        ps["variants"] += 1
        ps["total_pages"] += pages
        ps["total_gold_boundaries"] += num_gold

        if bm_cands:
            ps["bm_emitted_docs"] += 1
        ps["bm_candidates"] += len(bm_cands)
        ps["bm_hits"] += bm_hits
        bm_rate = (t_bm / pages) * 1000.0
        ps["bm_times_ms_page"].append(bm_rate)
        all_bm_ms.append(bm_rate)

        if toc_cands:
            ps["toc_emitted_docs"] += 1
        ps["toc_candidates"] += len(toc_cands)
        ps["toc_hits"] += toc_hits
        toc_rate = (t_toc / pages) * 1000.0
        ps["toc_times_ms_page"].append(toc_rate)
        all_toc_ms.append(toc_rate)

        tot_rate = (total_t / pages) * 1000.0
        ps["total_times_ms_page"].append(tot_rate)

    print("\n" + "=" * 115)
    print(f"REAL DEV CORPUS SUMMARY ({len(dev_docs_info)} documents)")
    print("=" * 115)
    print(f"{'Document':<30} | {'Pages':<5} | {'Gold':<5} | {'BM Cands':<8} | {'BM Hits':<7} | {'BM ms/pg':<8} | {'TOC Cands':<9} | {'TOC Hits':<8} | {'TOC ms/pg':<9} | {'Tot ms/pg':<9}")
    print("-" * 115)
    for d in dev_docs_info:
        print(f"{d['doc_id']:30} | {d['pages']:5} | {d['gold']:5} | {d['bm_cands']:8} | {d['bm_hits']:7} | {d['bm_ms_page']:8.3f} | {d['toc_cands']:9} | {d['toc_hits']:8} | {d['toc_ms_page']:9.3f} | {d['total_ms_page']:9.2f}")

    print("\n" + "=" * 115)
    print(f"SYNTHETIC CORPUS SUMMARY ({sum(ps['variants'] for ps in pattern_stats.values())} variants across {len(pattern_stats)} patterns)")
    print(f"Median Bookmarks time/page:   {statistics.median(all_bm_ms):.3f} ms")
    print(f"Median Printed TOC time/page: {statistics.median(all_toc_ms):.3f} ms")
    print("=" * 115)

    hdr = f"{'Pattern':<28} | {'Gold':<5} | {'BM Docs':<7} | {'BM Hit%':<8} | {'TOC Docs':<8} | {'TOC Hit%':<9} | {'ms/page':<7}"
    print(hdr)
    print("-" * len(hdr))

    total_gold = sum(ps["total_gold_boundaries"] for ps in pattern_stats.values())
    total_bm_hits = sum(ps["bm_hits"] for ps in pattern_stats.values())
    total_toc_hits = sum(ps["toc_hits"] for ps in pattern_stats.values())

    toc_bearing_patterns = ["roman_numeral_front_matter", "offset_page_numbers", "toc_with_offset"]
    toc_bearing_gold = sum(ps["total_gold_boundaries"] for pname, ps in pattern_stats.items() if pname in toc_bearing_patterns)
    toc_bearing_hits = sum(ps["toc_hits"] for pname, ps in pattern_stats.items() if pname in toc_bearing_patterns)

    for pname, ps in sorted(pattern_stats.items()):
        v_cnt = ps["variants"]
        gold_cnt = ps["total_gold_boundaries"]
        bm_hit_pct = (ps["bm_hits"] / gold_cnt * 100.0) if gold_cnt else 0.0
        toc_hit_pct = (ps["toc_hits"] / gold_cnt * 100.0) if gold_cnt else 0.0
        bm_docs_str = f"{ps['bm_emitted_docs']}/{v_cnt}"
        toc_docs_str = f"{ps['toc_emitted_docs']}/{v_cnt}"
        print(f"{pname:28} | {gold_cnt:5} | {bm_docs_str:7} | {bm_hit_pct:7.1f}% | {toc_docs_str:8} | {toc_hit_pct:8.1f}% | {statistics.median(ps['total_times_ms_page']):7.2f}")

    print("-" * len(hdr))
    print(f"TOC-BEARING DOCUMENTS HIT RATE: Printed TOC = {(toc_bearing_hits / toc_bearing_gold * 100.0):.1f}% ({toc_bearing_hits}/{toc_bearing_gold}) across {len(toc_bearing_patterns) * 8} documents in the 3 TOC patterns")


def main() -> None:
    parser = argparse.ArgumentParser(description="Candidate signals benchmark and determinism harness.")
    parser.add_argument("--json", action="store_true", help="Dump deterministic JSON of all candidates without timings.")
    args = parser.parse_args()

    docs = load_corpus_documents()
    if args.json:
        run_json_dump(docs)
    else:
        run_table_report(docs)


if __name__ == "__main__":
    main()
