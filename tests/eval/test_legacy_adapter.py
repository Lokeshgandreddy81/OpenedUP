"""tests/eval/test_legacy_adapter.py

Unit tests for eval/adapters/legacy.py ensuring legacy extractor output
is correctly converted to a valid SPEC v1.0.0 ExtractionResult, runs on real PDFs,
and fails loudly without falling back to gold data.
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "python", "src")))
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from chapter_schemas import Boundary, ExtractionResult, Segment
from eval.adapters.legacy import map_legacy_to_extraction_result, run_legacy_pipeline
from eval.runner import legacy_pipeline_wrapper
from eval.schema import GoldDocumentLabel


class TestLegacyAdapter(unittest.TestCase):

    def test_legacy_conversion_invariants(self):
        """Converts legacy dict with 3 chapters to ExtractionResult and verifies invariants."""
        legacy_dict = {
            "document_title": "Legacy Test Book",
            "total_pages": 30,
            "total_chapters": 3,
            "has_explicit_structure": True,
            "is_scanned_pdf": False,
            "total_words": 15000,
            "chapters": [
                {
                    "chapter_number": 1,
                    "title": "Introduction",
                    "start_page": 1,
                    "end_page": 5,
                    "word_count": 2000,
                    "section_type": "front_matter",
                },
                {
                    "chapter_number": 2,
                    "title": "Core Foundations",
                    "start_page": 6,
                    "end_page": 18,
                    "word_count": 7000,
                    "section_type": "chapter",
                },
                {
                    "chapter_number": 3,
                    "title": "Conclusion & References",
                    "start_page": 19,
                    "end_page": 30,
                    "word_count": 6000,
                    "section_type": "back_matter",
                },
            ],
        }

        result = map_legacy_to_extraction_result(legacy_dict, elapsed_ms=150.0)

        # Status & confidence agreement
        self.assertEqual(result.status, "auto_accepted")
        self.assertGreaterEqual(result.confidence, result.thresholds.auto_accept)

        # Segments count
        self.assertEqual(len(result.segments), 3)

        # Leading edge
        self.assertEqual(result.segments[0].start_boundary.page_index, 0)
        self.assertEqual(result.segments[0].start_boundary.y, 0.0)

        # Trailing edge
        self.assertEqual(result.segments[-1].end_boundary.page_index, 29)
        self.assertEqual(result.segments[-1].end_boundary.y, 1.0)

        # Contiguity: seg1.end == seg2.start, seg2.end == seg3.start
        self.assertEqual(result.segments[0].end_boundary.page_index, result.segments[1].start_boundary.page_index)
        self.assertEqual(result.segments[0].end_boundary.y, result.segments[1].start_boundary.y)
        self.assertEqual(result.segments[1].end_boundary.page_index, result.segments[2].start_boundary.page_index)
        self.assertEqual(result.segments[1].end_boundary.y, result.segments[2].start_boundary.y)

        # 1-based page compatibility
        for seg in result.segments:
            self.assertEqual(seg.start_page, seg.start_boundary.page_index + 1)
            self.assertLessEqual(seg.start_page, seg.end_page)
            self.assertLessEqual(seg.end_page, seg.end_boundary.page_index + 1)

    def test_legacy_conversion_handles_multiple_chapters_on_same_page(self):
        """Legacy output with multiple chapters on the exact same page maps to contiguous, monotonic segments."""
        legacy_dict = {
            "document_title": "Shared Page Book",
            "total_pages": 10,
            "total_chapters": 4,
            "has_explicit_structure": True,
            "is_scanned_pdf": False,
            "total_words": 5000,
            "chapters": [
                {"title": "Intro", "start_page": 1, "end_page": 1, "word_count": 500, "section_type": "front_matter"},
                {"title": "Section A", "start_page": 2, "end_page": 2, "word_count": 1000, "section_type": "chapter"},
                {"title": "Section B", "start_page": 2, "end_page": 2, "word_count": 1200, "section_type": "chapter"},
                {"title": "Section C", "start_page": 2, "end_page": 2, "word_count": 800, "section_type": "chapter"},
            ],
        }

        result = map_legacy_to_extraction_result(legacy_dict)
        self.assertEqual(len(result.segments), 4)

        # Contiguity across all segments
        for i in range(len(result.segments) - 1):
            cur = result.segments[i]
            nxt = result.segments[i + 1]
            self.assertEqual(cur.end_boundary.page_index, nxt.start_boundary.page_index)
            self.assertAlmostEqual(cur.end_boundary.y, nxt.start_boundary.y, places=4)
            # Within same page, monotonicity
            if cur.start_boundary.page_index == cur.end_boundary.page_index:
                self.assertLess(cur.start_boundary.y, cur.end_boundary.y)

    def test_fails_loudly_on_missing_pdf_without_falling_back_to_gold(self):
        """run_legacy_pipeline must raise FileNotFoundError if the PDF is missing."""
        missing_path = "/tmp/completely_missing_nonexistent_pdf_12345.pdf"
        with self.assertRaises(FileNotFoundError) as cm:
            run_legacy_pipeline(missing_path)
        self.assertIn("PDF file not found", str(cm.exception))

    def test_wrapper_fails_loudly_on_missing_pdf_in_gold_label(self):
        """legacy_pipeline_wrapper must raise FileNotFoundError and never consume gold data as fallback."""
        fake_gold = GoldDocumentLabel(
            pdf_sha256="0000000000000000000000000000000000000000000000000000000000000000",
            source="/nonexistent/fake_book.pdf",
            license="MIT",
            doc_type="book",
            scanned=False,
            language="en",
            script="Latin",
            page_count=10,
            label_quality="gold",
            annotator="tester",
            date="2026-11-22",
            segments=[
                Segment(
                    id="seg_01",
                    title="Chapter 1",
                    segment_type="chapter",
                    display_number="1",
                    sort_order=1.0,
                    parent_part_id=None,
                    start_boundary=Boundary(page_index=0, y=0.0),
                    end_boundary=Boundary(page_index=9, y=1.0),
                    start_page=1,
                    end_page=10,
                    word_count=500,
                    confidence=1.0,
                )
            ],
        )
        with self.assertRaises(FileNotFoundError) as cm:
            legacy_pipeline_wrapper(fake_gold)
        self.assertIn("PDF file not found", str(cm.exception))

    def test_runs_on_real_pdf_file(self):
        """Executes real legacy extractor on loki resume PDF."""
        resume_pdf = "loki/PDF Library/00_Individual_References/Lokesh_resume/Lokesh_resume.pdf"
        if os.path.exists(resume_pdf):
            result = run_legacy_pipeline(resume_pdf)
            self.assertIsInstance(result, ExtractionResult)
            self.assertEqual(result.total_pages, 1)
            self.assertGreaterEqual(len(result.segments), 1)


if __name__ == "__main__":
    unittest.main()
