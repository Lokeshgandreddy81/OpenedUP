"""
tests/engine/measure_typography.py

Descriptive measurements harness and cross-process determinism benchmark for
Typography Heading, Chapter-Opener Page-Shape, and Numbering-Sequence signals.

Usage:
    .venv/bin/python tests/engine/measure_typography.py          # Prints descriptive tables
    .venv/bin/python tests/engine/measure_typography.py --json   # Pure deterministic JSON dump
    .venv/bin/python tests/engine/measure_typography.py --cold   # Explicit cold-cache timing run
    .venv/bin/python tests/engine/measure_typography.py --warm   # Explicit warm-cache timing run
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

from chapter_engine.doc_model import DocModel
from chapter_engine.headers_footers import HeaderFooterModel
from chapter_engine.page_map import PageMapModel
from chapter_engine.signals.combined import extract_all_signals_v2
from chapter_engine.signals.typography import extract_typography_candidates
from chapter_engine.signals.page_shape import analyze_page_shape
from chapter_engine.signals.sequence import analyze_sequences

from eval.metrics.matching import compute_title_similarity

try:
    from python.src.chapter_schemas import Candidate
except ImportError:
    from chapter_schemas import Candidate


def load_all_corpus_docs() -> List[Dict[str, Any]]:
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


def run_json_dump(docs: List[Dict[str, Any]]) -> None:
    """
    Emits pure deterministic JSON of all extracted typography candidates and page shape models.
    Strictly contains ZERO timing, timestamp, or memory fields.
    """
    output: Dict[str, Any] = {}

    for doc_info in sorted(docs, key=lambda x: x["doc_id"]):
        doc_id = doc_info["doc_id"]
        pdf_path = doc_info["pdf_path"]
        if not os.path.exists(pdf_path):
            continue

        model = DocModel.from_pdf(pdf_path, cache_dir=None, force_reparse=True)
        hf = HeaderFooterModel.analyze(model)
        typo_cands = extract_typography_candidates(model, hf)
        page_shape = analyze_page_shape(model, hf)

        # Dump candidates via Pydantic model_dump
        typo_dump = [c.model_dump() for c in typo_cands]
        shape_dump = {str(p): f.model_dump() for p, f in page_shape.pages.items()}

        output[doc_id] = {
            "typography_candidates": typo_dump,
            "page_shape": shape_dump,
        }

    json.dump(output, sys.stdout, sort_keys=True, indent=2)


def run_table_report(docs: List[Dict[str, Any]], timing_mode: Optional[str] = None) -> None:
    """
    Computes and formats descriptive accuracy, hit rate, and timing measurements.
    """
    pattern_stats = defaultdict(lambda: {
        "variants": 0,
        "total_gold": 0,
        "total_pages": 0,
        "typo_candidates": 0,
        "non_boundary_candidates": 0,
        "page_hits": 0,
        "title_hits": 0,
        "top_cand_matches": 0,
        "top_y_within_001": 0,
        "times_ms_page": [],
    })

    dev_doc_reports = []

    for doc_info in docs:
        pname = doc_info["pattern"]
        pdf_path = doc_info["pdf_path"]
        label_path = doc_info["label_path"]

        if not os.path.exists(pdf_path) or not os.path.exists(label_path):
            continue

        with open(label_path, "r", encoding="utf-8") as lf:
            label = json.load(lf)

        # Timing controls
        t0 = time.perf_counter()
        if timing_mode == "cold":
            model = DocModel.from_pdf(pdf_path, cache_dir=None, force_reparse=True)
        else:
            model = DocModel.from_pdf(pdf_path)

        hf = HeaderFooterModel.analyze(model)
        typo_cands = extract_typography_candidates(model, hf)
        page_shape = analyze_page_shape(model, hf)
        total_time = time.perf_counter() - t0

        pages = max(1, model.total_pages)
        ms_per_page = (total_time / pages) * 1000.0

        # Internal gold segments (page_index > 0 or whole doc)
        gold_segs = [s for s in label.get("segments", []) if s["start_boundary"]["page_index"] > 0]
        gold_starts = {s["start_boundary"]["page_index"]: s for s in gold_segs}
        num_gold = len(gold_segs)

        # Candidate mapping
        cand_pages = {c.candidate_page_index for c in typo_cands}
        non_boundary_cands = sum(1 for c in typo_cands if c.candidate_page_index not in gold_starts)

        # Hits
        page_hits = 0
        title_hits = 0
        top_cand_matches = 0
        top_y_within_001 = 0

        for gp, gs in gold_starts.items():
            gt = gs["title"]
            gy = gs["start_boundary"]["y"]

            page_cands = [c for c in typo_cands if c.candidate_page_index == gp]
            if page_cands:
                page_hits += 1

                # Check if merely present on page
                for c in page_cands:
                    sim = compute_title_similarity(c.title, gt)
                    if sim >= 0.85:
                        title_hits += 1
                        break

                # Check if top candidate on page matches title and y
                top_cand_on_page = sorted(page_cands, key=lambda c: (c.confidence, -c.y), reverse=True)[0]
                top_sim = compute_title_similarity(top_cand_on_page.title, gt)
                if top_sim >= 0.85:
                    top_cand_matches += 1
                    if abs(top_cand_on_page.y - gy) <= 0.01:
                        top_y_within_001 += 1

        if doc_info["split"] == "dev":
            # Dev documents: report candidate volume and sequences; do NOT quote hit rates
            seq_analysis = analyze_sequences(typo_cands)
            num_seq_chapters = 0
            for grp in seq_analysis.sequences:
                if grp.number_type in ("arabic", "roman"):
                    num_seq_chapters += len(grp.items)

            dev_doc_reports.append({
                "doc_id": doc_info["doc_id"],
                "pages": pages,
                "gold_internal": num_gold,
                "typo_candidates": len(typo_cands),
                "seq_chapters": num_seq_chapters,
                "ms_per_page": round(ms_per_page, 2),
            })
            continue

        ps = pattern_stats[pname]
        ps["variants"] += 1
        ps["total_gold"] += num_gold
        ps["total_pages"] += pages
        ps["typo_candidates"] += len(typo_cands)
        ps["non_boundary_candidates"] += non_boundary_cands
        ps["page_hits"] += page_hits
        ps["title_hits"] += title_hits
        ps["top_cand_matches"] += top_cand_matches
        ps["top_y_within_001"] += top_y_within_001
        ps["times_ms_page"].append(ms_per_page)

    # -------------------------------------------------------------------------
    # PRINT REPORT TABLES (Marked DESCRIPTIVE)
    # -------------------------------------------------------------------------
    timing_label = f" ({timing_mode.upper()} TIMING)" if timing_mode else ""
    print("\n" + "=" * 115)
    print(f"DESCRIPTIVE MEASUREMENTS: REAL DEV CORPUS (3 documents){timing_label}")
    print("=" * 115)
    print(f"{'Document':<26} | {'Pages':>5} | {'Internal Segs':>13} | {'Typo Cands':>10} | {'Seq Chapters':>12} | {'ms/page':>7}")
    print("-" * 115)
    for d in dev_doc_reports:
        print(f"{d['doc_id']:<26} | {d['pages']:>5} | {d['gold_internal']:>13} | {d['typo_candidates']:>10} | {d['seq_chapters']:>12} | {d['ms_per_page']:>7.2f}")

    print("\n" + "=" * 115)
    print(f"DESCRIPTIVE MEASUREMENTS: SYNTHETIC STRESS CORPUS (176 variants across 22 patterns){timing_label}")
    print("=" * 115)
    print(f"{'Pattern':<28} | {'Gold':>4} | {'Cands':>5} | {'False%':>6} | {'Present%':>9} | {'TopMatch%':>10} | {'TopY<=0.01%':>11} | {'ms/pg':>6}")
    print("-" * 115)

    tot_gold = 0
    tot_cands = 0
    tot_false = 0
    tot_present = 0
    tot_top_match = 0
    tot_top_y = 0
    all_ms: List[float] = []

    standard_patterns = sorted([p for p in pattern_stats if p != "toc_folio_mismatch"])
    all_ordered = standard_patterns + (["toc_folio_mismatch"] if "toc_folio_mismatch" in pattern_stats else [])

    for pat in all_ordered:
        ps = pattern_stats[pat]
        g = ps["total_gold"]
        c = ps["typo_candidates"]
        fb = ps["non_boundary_candidates"]
        pr = ps["title_hits"]
        tm = ps["top_cand_matches"]
        ty = ps["top_y_within_001"]
        ms = sum(ps["times_ms_page"]) / max(1, len(ps["times_ms_page"]))
        all_ms.extend(ps["times_ms_page"])

        false_rate = (fb / c * 100.0) if c > 0 else 0.0
        present_rate = (pr / g * 100.0) if g > 0 else 0.0
        top_match_rate = (tm / g * 100.0) if g > 0 else 0.0
        top_y_rate = (ty / g * 100.0) if g > 0 else 0.0

        if pat != "toc_folio_mismatch":
            tot_gold += g
            tot_cands += c
            tot_false += fb
            tot_present += pr
            tot_top_match += tm
            tot_top_y += ty

        marker = " (ADVERSARIAL)" if pat == "toc_folio_mismatch" else ""
        print(f"{pat + marker:<28} | {g:>4} | {c:>5} | {false_rate:>5.1f}% | {present_rate:>8.1f}% | {top_match_rate:>9.1f}% | {top_y_rate:>10.1f}% | {ms:>6.2f}")

    print("-" * 115)
    mean_ms = sum(all_ms) / max(1, len(all_ms))
    tot_false_rate = (tot_false / tot_cands * 100.0) if tot_cands > 0 else 0.0
    tot_present_rate = (tot_present / tot_gold * 100.0) if tot_gold > 0 else 0.0
    tot_top_match_rate = (tot_top_match / tot_gold * 100.0) if tot_gold > 0 else 0.0
    tot_top_y_rate = (tot_top_y / tot_gold * 100.0) if tot_gold > 0 else 0.0

    print(f"{'OVERALL (Excl. Adversarial)':<28} | {tot_gold:>4} | {tot_cands:>5} | {tot_false_rate:>5.1f}% | {tot_present_rate:>8.1f}% | {tot_top_match_rate:>9.1f}% | {tot_top_y_rate:>10.1f}% | {mean_ms:>6.2f}")
    print("=" * 115)


def main() -> None:
    parser = argparse.ArgumentParser(description="Typography signal measurement and benchmark.")
    parser.add_argument("--json", action="store_true", help="Emit pure deterministic JSON dump without timings.")
    parser.add_argument("--cold", action="store_true", help="Run cold timing with cache disabled and forced reparse.")
    parser.add_argument("--warm", action="store_true", help="Run warm timing with default cache enabled.")
    args = parser.parse_args()

    docs = load_all_corpus_docs()

    if args.json:
        run_json_dump(docs)
    elif args.cold:
        run_table_report(docs, timing_mode="cold")
    elif args.warm:
        run_table_report(docs, timing_mode="warm")
    else:
        run_table_report(docs)


if __name__ == "__main__":
    main()
