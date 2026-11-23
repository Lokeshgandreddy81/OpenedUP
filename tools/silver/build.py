"""tools/silver/build.py

Silver Bootstrap Tool:
Extracts embedded PDF bookmarks (TOC) to generate silver-quality ground truth labels,
strips the bookmarks from the PDF to prevent pipeline data leakage during evaluation,
and registers the stripped PDF in the corpus index.

Refuses output targeting gold/test (test split requires blind manual labeling).
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
import shutil
import sys
import tempfile
from typing import Any, Dict, List, Optional

try:
    import fitz  # PyMuPDF
except ImportError:
    fitz = None

from eval.schema import GoldDocumentLabel, derive_segment_ends
from tools.label.ingest import compute_sha256, get_corpus_dir, load_corpus_index, save_corpus_index


def infer_segment_type(title: str, page_index: int, total_pages: int) -> str:
    """Heuristic classifier assigning SPEC segment types to bookmark titles."""
    t_low = title.lower().strip()
    if any(w in t_low for w in ["part ", "part-", "book ", "volume "]):
        return "part"
    if any(w in t_low for w in ["index", "bibliography", "references", "glossary", "appendix", "afterword", "colophon"]):
        return "back_matter"
    if any(w in t_low for w in ["contents", "table of contents", "preface", "foreword", "acknowledgment", "prologue"]):
        return "front_matter"
    if page_index < 5 and any(w in t_low for w in ["cover", "title page", "copyright"]):
        return "front_matter"
    return "chapter"


def build_silver_label(
    pdf_path: str,
    out_dir: str,
    level: int = 1,
    corpus_dir: Optional[str] = None,
    doc_type: str = "book",
) -> Dict[str, Any]:
    """Builds a silver-quality label and stripped PDF from a bookmarked PDF.

    Refuses execution if out_dir targets the test split.
    """
    if fitz is None:
        raise ImportError("PyMuPDF (fitz) is required for silver bootstrap.")

    # Guard: strictly refuse test split
    abs_out = os.path.abspath(out_dir)
    norm_parts = os.path.normpath(abs_out).split(os.sep)
    if "test" in norm_parts:
        raise ValueError(
            f"Silver bootstrap tool is strictly forbidden for the test split ('{out_dir}'). "
            "The test split requires blind visual labeling with zero automated prefill."
        )

    if not os.path.isfile(pdf_path):
        raise FileNotFoundError(f"PDF file not found: '{pdf_path}'")

    doc = fitz.open(pdf_path)
    total_pages = len(doc)
    if total_pages == 0:
        doc.close()
        raise ValueError(f"PDF '{pdf_path}' has 0 pages.")

    toc = doc.get_toc()
    if not toc:
        doc.close()
        raise ValueError(f"No embedded bookmarks found in PDF: '{pdf_path}'.")

    # Filter bookmarks by maximum hierarchy level
    filtered = [item for item in toc if item[0] <= level]
    if not filtered:
        doc.close()
        raise ValueError(f"No bookmarks found at or below level {level} in PDF '{pdf_path}'.")

    # Deduplicate bookmarks starting on the exact same page, preserving highest level
    unique_starts: List[tuple[int, str, int]] = []
    seen_pages = set()
    for lvl, title, page_1based in filtered:
        p = max(1, min(page_1based, total_pages))
        if p not in seen_pages:
            seen_pages.add(p)
            unique_starts.append((lvl, title.strip() or f"Section p.{p}", p))

    unique_starts.sort(key=lambda x: x[2])

    # Construct raw segment dictionary list
    raw_segments: List[Dict[str, Any]] = []
    first_page_1based = unique_starts[0][2]
    seg_index = 0
    if first_page_1based > 1:
        # Preceding pages are front matter
        seg_index += 1
        raw_segments.append({
            "id": f"seg_{seg_index:03d}",
            "title": "Front Matter",
            "start_boundary": {"page_index": 0, "y": 0.0},
            "segment_type": "front_matter",
            "confidence": 1.0,
            "word_count": 0,
        })

    for lvl, title, page_1based in unique_starts:
        start_page_0 = page_1based - 1
        stype = infer_segment_type(title, start_page_0, total_pages)
        seg_index += 1
        raw_segments.append({
            "id": f"seg_{seg_index:03d}",
            "title": title,
            "start_boundary": {"page_index": start_page_0, "y": 0.0},
            "segment_type": stype,
            "confidence": 1.0,
            "word_count": 0,
        })

    # Derive segment ends with framing and contiguity
    derived_segments = derive_segment_ends(raw_segments, total_pages=total_pages)

    # Prepare corpus directory
    target_corpus = get_corpus_dir(corpus_dir)
    pdfs_dir = os.path.join(target_corpus, "pdfs")
    os.makedirs(pdfs_dir, exist_ok=True)

    # Strip bookmarks to prevent pipeline data leakage
    doc.set_toc([])
    tmp_fd, tmp_stripped_path = tempfile.mkstemp(suffix=".pdf")
    os.close(tmp_fd)
    try:
        doc.save(tmp_stripped_path)
    finally:
        doc.close()

    stripped_sha256 = compute_sha256(tmp_stripped_path)
    dest_pdf_path = os.path.join(pdfs_dir, f"{stripped_sha256}.pdf")
    shutil.move(tmp_stripped_path, dest_pdf_path)

    # Register stripped PDF in corpus index
    index = load_corpus_index(target_corpus)
    index[stripped_sha256] = {
        "sha256": stripped_sha256,
        "relative_path": f"pdfs/{stripped_sha256}.pdf",
        "original_filename": os.path.basename(pdf_path),
        "source": "silver_bootstrap_stripped",
        "license": "unknown",
        "doc_type": doc_type,
        "scanned": False,
        "language": "en",
        "script": "latin",
        "page_count": total_pages,
        "consent": False,
        "ingested_at": datetime.now(timezone.utc).isoformat(),
        "bookmarks_stripped_from_original_sha256": compute_sha256(pdf_path),
    }
    save_corpus_index(target_corpus, index)

    # Extract document title
    doc_title = os.path.splitext(os.path.basename(pdf_path))[0].replace("_", " ").title()

    label_dict = {
        "pdf_sha256": stripped_sha256,
        "page_count": total_pages,
        "doc_type": doc_type,
        "scanned": False,
        "language": "en",
        "script": "latin",
        "source": f"corpus/pdfs/{stripped_sha256}.pdf",
        "license": "unknown",
        "label_quality": "silver",
        "annotator": "tools.silver",
        "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "segments": derived_segments,
    }

    # Validate against GoldDocumentLabel
    validated_label = GoldDocumentLabel.model_validate(label_dict)

    # Save to out_dir
    os.makedirs(out_dir, exist_ok=True)
    out_filename = f"{stripped_sha256[:16]}_silver.json"
    out_file_path = os.path.join(out_dir, out_filename)
    with open(out_file_path, "w", encoding="utf-8") as f:
        json.dump(validated_label.model_dump(), f, indent=2)

    return {
        "label_path": out_file_path,
        "stripped_sha256": stripped_sha256,
        "total_segments": len(derived_segments),
        "total_pages": total_pages,
    }


def add_silver_parser(subparsers: argparse._SubParsersAction) -> argparse.ArgumentParser:
    """Adds CLI argument parser for silver bootstrap."""
    parser = subparsers.add_parser("build", help="Extract embedded bookmarks into a silver label and stripped PDF")
    parser.add_argument("--pdf", required=True, help="Path to input PDF with embedded bookmarks")
    parser.add_argument("--out", required=True, help="Output directory to write silver label JSON")
    parser.add_argument("--level", type=int, default=1, help="Maximum bookmark hierarchy level to extract (default: 1)")
    parser.add_argument("--corpus-dir", default=None, help="Corpus directory (defaults to CHAPTER_CORPUS_DIR or ./corpus)")
    parser.add_argument("--doc-type", default="book", help="Document type category (default: book)")
    return parser


def run_silver_cli(args: argparse.Namespace) -> None:
    """Executes silver build CLI command."""
    try:
        res = build_silver_label(
            pdf_path=args.pdf,
            out_dir=args.out,
            level=args.level,
            corpus_dir=args.corpus_dir,
            doc_type=args.doc_type,
        )
        print("Silver Bootstrap Successful:")
        print(f"  Stripped PDF SHA-256: {res['stripped_sha256']}")
        print(f"  Total Pages:          {res['total_pages']}")
        print(f"  Total Segments:       {res['total_segments']}")
        print(f"  Output Label:         {res['label_path']}")
    except Exception as e:
        print(f"Error during silver bootstrap: {e}", file=sys.stderr)
        sys.exit(1)
