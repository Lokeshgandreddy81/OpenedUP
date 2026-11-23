"""
tests/engine/test_reconciliation.py

Unit, invariant, mutation-target, single-parse, and synthetic-corpus tests for
Phase 5A reconciliation (chapter_engine/reconciliation/).
"""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import fitz

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(REPO_ROOT))
sys.path.insert(0, str(REPO_ROOT / "python" / "src"))

from chapter_engine.doc_model import DocModel, EngineLine, EnginePage, NormalizedBBox, PageQuality
from chapter_engine.headers_footers import HeaderFooterModel
from chapter_engine.page_map import PageMapModel
from chapter_engine.reconciliation import (
    AlignedEntry,
    ResolvedEntry,
    align_toc_to_pages,
    build_extraction_result,
    check_boundary_consistency,
    compute_boundary_confidence,
    compute_document_confidence,
    extract_chapters,
    load_reconciliation_config,
    reconcile_signals,
    resolve_structural_levels,
    run_verification_cascade,
    targeted_gap_search,
)
from python.src.chapter_schemas import Candidate, Evidence, ExtractionResult, Y_TOLERANCE


def _make_pdf_bytes(pages_spec, toc=None) -> bytes:
    """
    pages_spec: list of list of (text, fontsize, y_pt)
    toc: optional fitz set_toc list [[lvl, title, page_1based], ...]
    """
    doc = fitz.open()
    for lines in pages_spec:
        page = doc.new_page(width=612, height=792)
        for text, fontsize, y_pt in lines:
            page.insert_text((72, y_pt), text, fontsize=fontsize)
    if toc:
        doc.set_toc(toc)
    data = doc.tobytes()
    doc.close()
    return data


class TestPhase5AReconciliation(unittest.TestCase):
    def test_short_technical_gate_report_is_not_misclassified_as_chapters(self) -> None:
        doc = fitz.open()
        page_one = doc.new_page(width=612, height=792)
        page_one.insert_text((72, 90), "Evaluator Gate Phase 4", fontsize=22, fontname="hebo")
        page_one.insert_text((72, 145), "CRITIC LOOP — EXECUTION ARCHITECTURE", fontsize=17, fontname="hebo")
        for index, title in enumerate(
            [
                "1 INVOCATION",
                "2 ENVIRONMENT CHECK",
                "3 LINT GATE",
                "4 TYPE-CHECK GATE",
                "5 TEST GATE",
                "6 BRANCH DECISION",
            ]
        ):
            page_one.insert_text((72, 205 + index * 70), title, fontsize=15, fontname="hebo")
        page_one.insert_text((72, 650), "95 return", fontsize=11)
        page_one.insert_text((72, 670), "104 return", fontsize=11)

        page_two = doc.new_page(width=612, height=792)
        page_two.insert_text((72, 100), "EXIT CONTRACT", fontsize=17, fontname="hebo")
        page_two.insert_text((72, 145), "Run Lint || Exit", fontsize=13)
        page_two.insert_text((72, 180), "Run Typecheck || Exit", fontsize=13)
        page_two.insert_text((72, 215), "Run Tests || Exit", fontsize=13)
        for _ in range(6):
            doc.new_page(width=612, height=792)
        doc.set_toc(
            [
                [1, "95 return", 1],
                [1, "104 return", 1],
                [1, "113 return", 1],
                [1, "128 return", 1],
                [1, "152 return", 1],
                [1, "161 return", 2],
                [1, "168 Run Lint || Exit", 2],
                [1, "169 Run Typecheck || Exit", 2],
                [1, "170 Run Tests || Exit", 2],
            ]
        )
        pdf_bytes = doc.tobytes()
        doc.close()

        result = extract_chapters(pdf_bytes)

        self.assertEqual(
            result.status,
            "no_structure",
            f"status={result.status} flags={result.flags} signals={result.signals_used} "
            f"segments={[(s.title, s.segment_type, s.start_page) for s in result.segments]} error={result.error}",
        )
        self.assertTrue(result.segments)
        self.assertTrue(all(segment.segment_type == "other" for segment in result.segments))
        self.assertLess(result.confidence, result.thresholds.auto_accept)

    def test_explicit_chapter_labels_preserve_short_book_structure_despite_numbering_gap(self) -> None:
        pdf_bytes = _make_pdf_bytes(
            [
                [("A Short Book", 22, 120)],
                [("Chapter 95: Opening", 18, 100), ("Chapter body text.", 11, 160)],
                [("Chapter content continues.", 11, 120)],
                [("Chapter 104: Continuation", 18, 100), ("More chapter body text.", 11, 160)],
            ],
            toc=[
                [1, "Chapter 95: Opening", 2],
                [1, "Chapter 104: Continuation", 4],
            ],
        )

        result = extract_chapters(pdf_bytes)

        self.assertNotEqual(result.status, "no_structure", result.flags)
        self.assertTrue(any(segment.segment_type == "chapter" for segment in result.segments))

    def test_targeted_gap_search_respects_per_gap_candidate_limit(self) -> None:
        pages = [
            [(f"{page_number} Candidate Heading", 16, 100), ("Body text for this page.", 11, 150)]
            for page_number in range(1, 7)
        ]
        doc_model = DocModel.from_pdf(_make_pdf_bytes(pages), force_reparse=True)

        found = targeted_gap_search(
            doc_model,
            gap_windows=[(0, doc_model.total_pages)],
            existing_pages=set(),
            toc_pages=set(),
            config={"consistency": {"max_candidates_per_gap": 3}},
        )

        self.assertEqual(len(found), 3)
        self.assertEqual([entry.target_page_index for entry in found], [1, 2, 3])

    def test_single_parse_invariant_on_extract_chapters(self) -> None:
        pdf_bytes = _make_pdf_bytes(
            [
                [("My Clean Book", 22, 120), ("Preface", 16, 200), ("Some intro text.", 11, 240)],
                [("Chapter 1: Foundations", 18, 100), ("Body text for chapter one.", 11, 160)],
                [("Chapter 2: Systems", 18, 100), ("Body text for chapter two.", 11, 160)],
                [("Chapter 3: Conclusions", 18, 100), ("Body text for chapter three.", 11, 160)],
            ],
            toc=[
                [1, "Chapter 1: Foundations", 2],
                [1, "Chapter 2: Systems", 3],
                [1, "Chapter 3: Conclusions", 4],
            ],
        )
        import pypdfium2 as pdfium
        real_open = pdfium.PdfDocument
        open_calls = []

        def spy_open(*args, **kwargs):
            open_calls.append((args, kwargs))
            return real_open(*args, **kwargs)

        with patch("chapter_engine.doc_model.pdfium.PdfDocument", side_effect=spy_open):
            result = extract_chapters(pdf_bytes)

        self.assertEqual(len(open_calls), 1, f"Expected 1 pdfium.PdfDocument call, got {len(open_calls)}")
        ExtractionResult.model_validate(result.model_dump())
        self.assertIn(result.status, ("auto_accepted", "needs_review"))

    def test_monotonic_alignment_invariant(self) -> None:
        """
        Production invariant: align_toc_to_pages must produce strictly monotonic
        (target_page_index, target_y) across all matched entries, including mid-page
        chapter starts on the same physical page.
        """
        pdf_bytes = _make_pdf_bytes(
            [
                [("Table of Contents", 18, 80), ("Chapter 1: Alpha ..... 2", 11, 130), ("Chapter 2: Beta ..... 2", 11, 155), ("Chapter 3: Gamma ..... 3", 11, 180)],
                [("Chapter 1: Alpha", 16, 90), ("Short text.", 11, 130), ("Chapter 2: Beta", 16, 420), ("More text.", 11, 460)],
                [("Chapter 3: Gamma", 16, 90), ("Final text.", 11, 130)],
            ]
        )
        doc_model = DocModel.from_pdf(pdf_bytes, force_reparse=True)
        hf = HeaderFooterModel.analyze(doc_model)
        pm = PageMapModel.build(doc_model, hf)

        toc_cands = [
            Candidate(
                candidate_id=f"toc_{i}",
                title=title,
                raw_heading=title,
                candidate_page_index=p,
                y=0.0,
                detected_level=1,
                signals=[Evidence(signal="printed_toc", raw_text=title, page_index=0, confidence=0.85, details={"toc_page_index": 0, "printed_page_label": lbl})],
                confidence=0.85,
            )
            for i, (title, p, lbl) in enumerate([
                ("Chapter 1: Alpha", 1, "2"),
                ("Chapter 2: Beta", 1, "2"),
                ("Chapter 3: Gamma", 2, "3"),
            ])
        ]

        aligned = align_toc_to_pages(toc_cands, doc_model, page_map=pm, toc_page_indices={0})
        matched = [a for a in aligned if a.is_matched]
        self.assertEqual(len(matched), 3)
        # Verify mid-page sharing on page 1 AND strict (page, y) monotonicity
        self.assertEqual(matched[0].target_page_index, 1)
        self.assertEqual(matched[1].target_page_index, 1)
        self.assertGreater(matched[1].target_y - matched[0].target_y, Y_TOLERANCE)
        for i in range(len(matched) - 1):
            a, b = matched[i], matched[i + 1]
            self.assertTrue(
                b.target_page_index > a.target_page_index
                or (b.target_page_index == a.target_page_index and (b.target_y - a.target_y) > Y_TOLERANCE),
                f"Non-monotonic alignment: {a} -> {b}",
            )

    def test_unverified_candidate_cannot_auto_accept_invariant(self) -> None:
        """
        Production invariant: any candidate with matched_line_id=None or is_verified=False
        must NEVER produce status='auto_accepted', and its confidence is capped at <= 0.40.
        """
        pdf_bytes = _make_pdf_bytes(
            [
                [("Book Cover", 20, 100)],
                [("Completely Unrelated Page Text", 11, 100)],
                [("More Unrelated Prose", 11, 100)],
            ],
            toc=[
                [1, "Chapter 1: Missing Heading", 2],
                [1, "Chapter 2: Also Missing", 3],
            ],
        )
        result = extract_chapters(pdf_bytes)
        ExtractionResult.model_validate(result.model_dump())
        self.assertNotEqual(result.status, "auto_accepted")

        # Direct confidence cap check
        unver_entry = AlignedEntry(
            toc_entry_index=0,
            candidate_id="u0",
            title="Ghost Chapter",
            raw_heading="Ghost Chapter",
            target_page_index=1,
            target_y=0.0,
            matched_line_id=None,
            is_matched=False,
            is_verified=False,
        )
        cres = compute_boundary_confidence(unver_entry, agreeing_signal_count=3)
        self.assertLessEqual(cres.confidence, 0.40)
        self.assertGreaterEqual(cres.confidence, 0.0)

    def test_ocr_line_confidence_caps_verified_boundary_confidence(self) -> None:
        entry = AlignedEntry(
            toc_entry_index=0,
            candidate_id="ocr-c1",
            title="Chapter 1: OCR",
            raw_heading="Chapter 1: OCR",
            target_page_index=1,
            target_y=0.1,
            matched_line_id="ocr_p1_l0",
            is_matched=True,
            is_verified=True,
            heading_strength=1.0,
            title_similarity=1.0,
        )

        uncapped = compute_boundary_confidence(entry, agreeing_signal_count=2)
        low_ocr = compute_boundary_confidence(
            entry, agreeing_signal_count=2, ocr_confidence=0.25
        )
        high_ocr = compute_boundary_confidence(
            entry, agreeing_signal_count=2, ocr_confidence=0.99
        )

        self.assertEqual(low_ocr.confidence, 0.25)
        self.assertLess(low_ocr.confidence, uncapped.confidence)
        self.assertEqual(high_ocr.confidence, uncapped.confidence)

    def test_level_99_excluded_and_toc_header_suppressed(self) -> None:
        pdf_bytes = _make_pdf_bytes(
            [
                [("Table of Contents", 18, 80), ("Chapter 1: One", 11, 130), ("Chapter 2: Two", 11, 150)],
                [("Chapter 1: One", 18, 90), ("Body text one.", 11, 150)],
                [("Chapter 2: Two", 18, 90), ("Body text two.", 11, 150)],
            ]
        )
        doc_model = DocModel.from_pdf(pdf_bytes, force_reparse=True)
        cands = [
            Candidate(
                candidate_id="fig_1",
                title="Figure 1: Diagram",
                raw_heading="Figure 1: Diagram",
                candidate_page_index=1,
                y=0.0,
                detected_level=99,
                signals=[Evidence(signal="printed_toc", raw_text="Figure 1", page_index=0, confidence=0.8)],
                confidence=0.8,
            ),
            Candidate(
                candidate_id="ch_1",
                title="Chapter 1: One",
                raw_heading="Chapter 1: One",
                candidate_page_index=1,
                y=0.0,
                detected_level=1,
                signals=[Evidence(signal="printed_toc", raw_text="Chapter 1: One", page_index=0, confidence=0.9, details={"toc_page_index": 0, "printed_page_label": "2"})],
                confidence=0.9,
            ),
        ]
        aligned = align_toc_to_pages(cands, doc_model, toc_page_indices={0})
        self.assertEqual(len(aligned), 1)
        self.assertEqual(aligned[0].candidate_id, "ch_1")
        self.assertNotEqual(aligned[0].target_page_index, 0)

    def test_consistency_flags_and_confidence_clamp(self) -> None:
        entries = [
            ResolvedEntry(
                entry=AlignedEntry(
                    toc_entry_index=0,
                    candidate_id="c1",
                    title="Chapter 1: Intro",
                    raw_heading="Chapter 1: Intro",
                    target_page_index=1,
                    target_y=0.1,
                    matched_line_id="p1_l0",
                    is_matched=True,
                    is_verified=True,
                ),
                segment_type="chapter",
                display_number="1",
            ),
            ResolvedEntry(
                entry=AlignedEntry(
                    toc_entry_index=1,
                    candidate_id="c3",
                    title="Chapter 3: Jump",
                    raw_heading="Chapter 3: Jump",
                    target_page_index=5,
                    target_y=0.1,
                    matched_line_id="p5_l0",
                    is_matched=True,
                    is_verified=True,
                ),
                segment_type="chapter",
                display_number="3",
            ),
        ]
        cons = check_boundary_consistency(entries, total_pages=10, expected_toc_count=3)
        self.assertIn("NUMBERING_GAP", cons.flags)
        self.assertIn("TOC_COUNT_MISMATCH", cons.flags)
        self.assertTrue(len(cons.gap_windows) >= 1)

        # Clamping check under heavy penalties
        doc_c = compute_document_confidence([0.10], ["A", "B", "C", "D", "E", "F"])
        self.assertGreaterEqual(doc_c, 0.0)
        self.assertLessEqual(doc_c, 1.0)

    def test_corrupt_pdf_returns_failed_status(self) -> None:
        res = extract_chapters(b"%PDF-corrupt-garbage-bytes")
        ExtractionResult.model_validate(res.model_dump())
        self.assertEqual(res.status, "failed")
        self.assertEqual(res.segments, [])
        self.assertTrue(res.error)

    def test_all_176_synthetic_variants_schema_and_invariants(self) -> None:
        manifest_path = REPO_ROOT / "gold" / "synth" / "manifest.json"
        if not manifest_path.exists():
            self.skipTest("gold/synth/manifest.json not present")
        with open(manifest_path, "r", encoding="utf-8") as f:
            manifest = json.load(f)
        self.assertGreaterEqual(len(manifest), 150)

        statuses = {}
        for item in manifest:
            pdf_path = REPO_ROOT / item["pdf_path"]
            if not pdf_path.exists():
                continue
            res = extract_chapters(pdf_path)
            # Validate every SPEC invariant via Pydantic ExtractionResult
            ExtractionResult.model_validate(res.model_dump())
            self.assertNotEqual(res.status, "failed", f"Synthetic variant failed: {item['variant_id']} -> {res.error}")
            statuses[res.status] = statuses.get(res.status, 0) + 1

        self.assertGreater(sum(statuses.values()), 0)

    def test_compound_part_chapter_heading_classified_as_chapter(self) -> None:
        entries = [
            AlignedEntry(
                toc_entry_index=0,
                candidate_id="c1",
                title="Part 1, Chapter 1: Algorithmic Foundations",
                raw_heading="Part 1, Chapter 1: Algorithmic Foundations",
                target_page_index=1,
                target_y=0.07,
                matched_line_id="p1_l0",
                is_matched=True,
                is_verified=True,
            ),
            AlignedEntry(
                toc_entry_index=1,
                candidate_id="c2",
                title="Part 1, Chapter 2: Distributed State Machines",
                raw_heading="Part 1, Chapter 2: Distributed State Machines",
                target_page_index=2,
                target_y=0.07,
                matched_line_id="p2_l0",
                is_matched=True,
                is_verified=True,
            ),
        ]
        res = resolve_structural_levels(entries, total_pages=10)
        self.assertEqual([r.segment_type for r in res.resolved], ["chapter", "chapter"])
        self.assertEqual([r.display_number for r in res.resolved], ["1", "2"])


if __name__ == "__main__":
    unittest.main()
