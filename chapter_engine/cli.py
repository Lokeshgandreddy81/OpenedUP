"""
chapter_engine.cli

Thin, standalone CLI entry point for the Phase 8 hardened chapter extraction engine.
Invoked by backend/src/domains/documents/application/pdf.service.ts when
CHAPTER_ENGINE_V2_ENABLED=true.

Leaves python/src/pdf_chapter_extractor.py 100% intact.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

# Ensure repository root is on sys.path
_REPO_ROOT = Path(__file__).resolve().parent.parent
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

from chapter_engine.hardening import extract_chapters_hardened


def _clean_for_zod(obj: Any) -> Any:
    """Recursively omits None for optional non-nullable fields so TypeScript Zod parses cleanly."""
    if isinstance(obj, dict):
        cleaned: Dict[str, Any] = {}
        for k, v in obj.items():
            if v is None:
                # Keep null only for explicitly nullable SPEC fields
                if k in ("display_number", "parent_part_id", "secondary_model"):
                    cleaned[k] = None
                continue
            cleaned[k] = _clean_for_zod(v)
        return cleaned
    elif isinstance(obj, list):
        return [_clean_for_zod(item) for item in obj]
    return obj


def run_cli() -> int:
    raw_args = sys.argv[1:]
    flags = [a for a in raw_args if a.startswith("--")]
    args = [a for a in raw_args if not a.startswith("--")]

    ocr_enabled = "--ocr" in flags or os.environ.get("CHAPTER_ENGINE_OCR_ENABLED", "").lower() in ("true", "1", "yes")
    if ocr_enabled:
        os.environ["CHAPTER_ENGINE_OCR_ENABLED"] = "true"

    if len(args) < 1:
        err_payload = {
            "error": "Usage: python3 -m chapter_engine.cli <pdf_path> [fallback_title] [--ocr]",
            "status": "failed",
            "chapters": [],
        }
        print(json.dumps(err_payload, ensure_ascii=False))
        return 1

    pdf_path = args[0]
    fallback_title = args[1] if len(args) > 1 else ""

    if not os.path.exists(pdf_path):
        err_payload = {
            "error": f"PDF file not found at: {pdf_path}",
            "status": "failed",
            "chapters": [],
        }
        print(json.dumps(err_payload, ensure_ascii=False))
        return 1

    try:
        # Run production-hardened extraction
        res = extract_chapters_hardened(pdf_path, isolate_process=True)
        res_dict = _clean_for_zod(res.model_dump())

        doc_title = res.document_title or fallback_title or Path(pdf_path).stem or "Untitled Document"

        # Synthesize backward-compatible chapters[] for legacy consumers & validateAndRepairChapters
        legacy_chapters = []
        for idx, seg in enumerate(res.segments, start=1):
            title = seg.title.strip() or f"Section {idx}"
            legacy_chapters.append(
                {
                    "chapter_number": idx,
                    "title": title,
                    "chapter_title": title,
                    "start_page": seg.start_page,
                    "end_page": seg.end_page,
                    "content": f"Section {idx}: {title}",
                    "extracted_text": f"Section {idx}: {title}",
                    "summary": f"Section {idx} covering {title} from page {seg.start_page} to {seg.end_page}.",
                    "key_topics": [title],
                    "word_count": 0,
                    "is_explicit_chapter": seg.segment_type in ("chapter", "part"),
                    "section_type": seg.segment_type,
                    "id": seg.id,
                }
            )

        payload = {
            "document_title": doc_title,
            "total_pages": res.total_pages,
            "total_chapters": len(legacy_chapters),
            "has_explicit_structure": res.status in ("auto_accepted", "needs_review"),
            "is_scanned_pdf": "SCANNED_PDF" in (res.flags or []),
            "ocr_recommended": "NEEDS_OCR" in (res.flags or []),
            "total_words": res.total_words,
            "status": res.status,
            "confidence": res.confidence,
            "uncertain_boundaries": [ub.model_dump() for ub in res.uncertain_boundaries],
            "flags": res.flags,
            "pipeline_version": res.pipeline_version,
            "schema_version": res.schema_version,
            "chapters": legacy_chapters,
            "extraction_result": res_dict,
        }

        print(json.dumps(payload, ensure_ascii=False))
        return 0
    except Exception as exc:
        err_payload = {
            "error": f"Unhandled extraction exception: {type(exc).__name__}: {exc}",
            "status": "failed",
            "chapters": [],
        }
        print(json.dumps(err_payload, ensure_ascii=False))
        return 1


if __name__ == "__main__":
    sys.exit(run_cli())
