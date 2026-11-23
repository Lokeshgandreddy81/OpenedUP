"""
tests.engine.test_page_map

Unit tests for PageMapModel:
1. Roman front matter (i, ii, iii, iv) followed by Arabic body (1, 2, 3, 4).
2. A chapter opener with no folio between numbered pages (correctly interpolated).
3. A document with no page numbers at all (low score <= 0.2, no hallucination).
"""

import tempfile
import unittest
from pathlib import Path

import fitz

from chapter_engine.doc_model import DocModel
from chapter_engine.headers_footers import HeaderFooterModel
from chapter_engine.page_map import PageMapModel, PageMapResult


class TestPageMap(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()

    def tearDown(self):
        self.temp_dir.cleanup()

    def test_roman_front_matter_then_arabic(self):
        """Tests parsing a document with Roman front matter (i, ii, iii) then Arabic (1, 2, 3, 4)."""
        doc = fitz.open()
        # Pages 0, 1, 2: Roman front matter
        for i, rom in enumerate(["i", "ii", "iii"]):
            p = doc.new_page(width=612, height=792)
            p.insert_text(fitz.Point(54, 100), f"Front matter content {rom}", fontname="helv", fontsize=11)
            p.insert_text(fitz.Point(300, 750), rom, fontname="helv", fontsize=10)

        # Pages 3, 4, 5, 6: Arabic body
        for j, arab in enumerate(["1", "2", "3", "4"]):
            p = doc.new_page(width=612, height=792)
            p.insert_text(fitz.Point(54, 100), f"Body chapter text on page {arab}", fontname="helv", fontsize=11)
            p.insert_text(fitz.Point(300, 750), arab, fontname="helv", fontsize=10)

        b = doc.tobytes()
        doc.close()

        doc_model = DocModel.from_pdf(b, cache_dir=None)
        hf_result = HeaderFooterModel.analyze(doc_model)
        page_map = PageMapModel.build(doc_model, hf_result)

        self.assertTrue(page_map.has_roman_front_matter)
        self.assertAlmostEqual(page_map.consistency_score, 1.0, delta=0.05)
        self.assertEqual(page_map.detected_arabic_offset, 2)  # physical page 3 - printed 1 = 2

        # Check mapping entries
        self.assertEqual(page_map.mapping[0].printed_label, "i")
        self.assertEqual(page_map.mapping[0].style, "roman")
        self.assertEqual(page_map.mapping[2].printed_label, "iii")
        self.assertEqual(page_map.mapping[3].printed_label, "1")
        self.assertEqual(page_map.mapping[3].style, "arabic")
        self.assertEqual(page_map.mapping[6].printed_label, "4")

    def test_chapter_opener_without_folio_interpolation(self):
        """Tests that an unnumbered chapter opener page between folios is linearly interpolated."""
        doc = fitz.open()
        # Page 0: folio '1'
        p0 = doc.new_page(width=612, height=792)
        p0.insert_text(fitz.Point(54, 100), "Chapter 1 text", fontname="helv", fontsize=11)
        p0.insert_text(fitz.Point(300, 750), "1", fontname="helv", fontsize=10)

        # Page 1: Chapter 2 Opener (NO folio, dropped by design)
        p1 = doc.new_page(width=612, height=792)
        p1.insert_text(fitz.Point(54, 120), "Chapter 2: New Section", fontname="hebo", fontsize=18)
        p1.insert_text(fitz.Point(54, 160), "Opening body text without bottom folio.", fontname="helv", fontsize=11)

        # Page 2: folio '3'
        p2 = doc.new_page(width=612, height=792)
        p2.insert_text(fitz.Point(54, 100), "Chapter 2 continued", fontname="helv", fontsize=11)
        p2.insert_text(fitz.Point(300, 750), "3", fontname="helv", fontsize=10)

        b = doc.tobytes()
        doc.close()

        doc_model = DocModel.from_pdf(b, cache_dir=None)
        hf_result = HeaderFooterModel.analyze(doc_model)
        page_map = PageMapModel.build(doc_model, hf_result)

        # Opener on physical page 1 should be interpolated as printed page '2'
        p1_entry = page_map.mapping[1]
        self.assertTrue(p1_entry.is_interpolated)
        self.assertEqual(p1_entry.source, "interpolated")
        self.assertEqual(p1_entry.printed_label, "2")
        self.assertEqual(p1_entry.numeric_value, 2)
        self.assertEqual(p1_entry.style, "arabic")

        self.assertEqual(page_map.mapping[0].printed_label, "1")
        self.assertEqual(page_map.mapping[2].printed_label, "3")
        self.assertAlmostEqual(page_map.consistency_score, 1.0, delta=0.01)

    def test_document_with_no_page_numbers_at_all(self):
        """Tests that a document lacking page numbers entirely has consistency score 0.0 and no hallucination."""
        doc = fitz.open()
        for i in range(5):
            p = doc.new_page(width=500, height=700)
            p.insert_text(fitz.Point(50, 150), f"Unnumbered essay text page {i+1}", fontname="helv", fontsize=11)
        b = doc.tobytes()
        doc.close()

        doc_model = DocModel.from_pdf(b, cache_dir=None)
        hf_result = HeaderFooterModel.analyze(doc_model)
        page_map = PageMapModel.build(doc_model, hf_result)

        self.assertEqual(page_map.consistency_score, 0.0, "Score must be 0.0 when no folios exist")
        self.assertFalse(page_map.has_roman_front_matter)
        self.assertIsNone(page_map.detected_arabic_offset)

        # Confirm zero hallucination: all printed labels are None
        for p_idx in range(5):
            entry = page_map.mapping[p_idx]
            self.assertIsNone(entry.printed_label, f"Must not hallucinate printed label on page {p_idx}")
            self.assertIsNone(entry.numeric_value)
            self.assertEqual(entry.source, "none")
            self.assertFalse(entry.is_interpolated)


if __name__ == "__main__":
    unittest.main()
