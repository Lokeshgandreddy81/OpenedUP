#!/usr/bin/env python3
"""
tools/export_corrections.py

Reads human correction records (from API/DB exports or JSONL streams) and
converts them into candidate ground-truth label files for human review.

Safety Invariants:
1. NEVER writes directly into gold/dev/ or gold/test/.
2. Completely strips body text / content to ensure privacy.
3. Formats candidates matching SPEC v1.0.0 and eval/schema.py schemas with
   label_quality="user_corrected" and annotator="user_correction_pending_review".
"""

from __future__ import annotations

import argparse
import datetime
import json
import os
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

_REPO_ROOT = Path(__file__).resolve().parent.parent
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

try:
    from eval.schema import GoldDocumentLabel, Segment
except ImportError:
    from python.src.chapter_schemas import Segment


def sanitize_segments_for_label(raw_segments: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Strips all body text and ensures valid SPEC v1.0.0 Segment structures."""
    clean_segments: List[Dict[str, Any]] = []
    for idx, raw in enumerate(raw_segments):
        start_p = max(1, int(raw.get("start_page", 1)))
        end_p = max(start_p, int(raw.get("end_page", start_p)))

        start_b = raw.get("start_boundary") or {}
        end_b = raw.get("end_boundary") or {}

        sb_page = int(start_b.get("page_index", start_p - 1))
        sb_y = float(start_b.get("y", 0.0))
        eb_page = int(end_b.get("page_index", end_p - 1))
        eb_y = float(end_b.get("y", 1.0))

        seg_dict: Dict[str, Any] = {
            "id": str(raw.get("id") or f"seg_{idx + 1}"),
            "title": str(raw.get("title") or f"Section {idx + 1}").strip(),
            "segment_type": str(raw.get("segment_type") or "chapter"),
            "sort_order": int(raw.get("sort_order", idx)),
            "display_number": str(raw["display_number"]) if raw.get("display_number") is not None else None,
            "parent_part_id": None,
            "start_page": start_p,
            "end_page": end_p,
            "start_boundary": {
                "page_index": sb_page,
                "y": round(max(0.0, min(1.0, sb_y)), 4),
                "line_id": start_b.get("line_id"),
            },
            "end_boundary": {
                "page_index": eb_page,
                "y": round(max(0.0, min(1.0, eb_y)), 4),
                "line_id": end_b.get("line_id"),
            },
            "start_line_id": raw.get("start_line_id"),
            "end_line_id": raw.get("end_line_id"),
            "source_signals": [],
            "confidence": float(raw.get("confidence", 1.0)),
            "word_count": max(0, int(raw.get("word_count", 0))),
        }
        # Validate segment schema
        seg_obj = Segment.model_validate(seg_dict)
        clean_segments.append(seg_obj.model_dump())

    return clean_segments


def convert_correction_to_candidate_label(
    correction: Dict[str, Any],
    fallback_doc_type: str = "book",
) -> Dict[str, Any]:
    """Converts a single saved correction record into candidate gold label structure."""
    doc_hash = str(correction.get("document_hash", "")).lower().strip()
    if not doc_hash or len(doc_hash) != 64:
        raise ValueError(f"Invalid document_hash: {doc_hash}")

    user_out = correction.get("user_output") or {}
    machine_out = correction.get("machine_output") or {}

    raw_segments = user_out.get("segments") or machine_out.get("segments") or []
    if not raw_segments:
        raise ValueError(f"No segments found in correction record for {doc_hash}")

    clean_segments = sanitize_segments_for_label(raw_segments)
    page_count = max(seg["end_page"] for seg in clean_segments) if clean_segments else 1

    date_str = datetime.date.today().isoformat()
    if correction.get("created_at"):
        try:
            ts = int(correction["created_at"]) / 1000.0
            date_str = datetime.datetime.fromtimestamp(ts, tz=datetime.timezone.utc).strftime("%Y-%m-%d")
        except Exception:
            pass

    label = {
        "pdf_sha256": doc_hash,
        "source": "user_correction",
        "license": "proprietary_candidate",
        "doc_type": fallback_doc_type,
        "scanned": False,
        "language": "en",
        "script": "Latin",
        "page_count": page_count,
        "segments": clean_segments,
        "label_quality": "user_corrected",
        "annotator": "user_correction_pending_review",
        "date": date_str,
    }
    return label


def export_corrections(
    input_path: Path,
    output_dir: Path,
    doc_type: str = "book",
) -> List[Path]:
    """Reads corrections from input_path and writes candidate gold label files to output_dir."""
    output_dir = Path(output_dir)
    # Protection invariant: Never write into gold/dev or gold/test
    resolved_out = output_dir.resolve()
    for forbidden in ["gold/dev", "gold/test"]:
        if str(_REPO_ROOT / forbidden) in str(resolved_out):
            raise PermissionError(f"Forbidden destination: export_corrections cannot write directly to {forbidden}")

    output_dir.mkdir(parents=True, exist_ok=True)
    records: List[Dict[str, Any]] = []

    content = input_path.read_text(encoding="utf-8").strip()
    if content.startswith("["):
        records = json.loads(content)
    elif content.startswith("{"):
        # Could be single record or JSONL
        try:
            single = json.loads(content)
            records = [single]
        except json.JSONDecodeError:
            for line in content.splitlines():
                line = line.strip()
                if line:
                    records.append(json.loads(line))
    else:
        for line in content.splitlines():
            line = line.strip()
            if line:
                records.append(json.loads(line))

    written: List[Path] = []
    for rec in records:
        candidate = convert_correction_to_candidate_label(rec, fallback_doc_type=doc_type)
        stem = candidate["pdf_sha256"][:16]
        out_file = output_dir / f"{stem}_candidate.json"
        out_file.write_text(json.dumps(candidate, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        written.append(out_file)

    return written


def main() -> int:
    parser = argparse.ArgumentParser(description="Export chapter corrections as candidate gold labels.")
    parser.add_argument("--input", required=True, type=Path, help="Input JSON or JSONL corrections file")
    parser.add_argument("--output-dir", required=True, type=Path, help="Output directory for candidate label files")
    parser.add_argument("--doc-type", default="book", help="Document type stratum (book, textbook, paper, manual)")
    args = parser.parse_args()

    try:
        exported = export_corrections(args.input, args.output_dir, doc_type=args.doc_type)
        print(f"Successfully exported {len(exported)} candidate label(s) to {args.output_dir}")
        for p in exported:
            print(f"  -> {p.name}")
        return 0
    except Exception as exc:
        print(f"Error exporting corrections: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
