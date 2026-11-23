"""
tests.engine.test_headers_footers

Unit tests for HeaderFooterModel:
- Alternating verso/recto running header detection.
- Sunken chapter opener heading at y=0.06 remains content (never classified as header).
- Dynamic band cutoffs derivation.
- Running header text transition detection.
- Emission of Evidence objects.
"""

import tempfile
import unittest
from pathlib import Path

import fitz

from chapter_engine.doc_model import DocModel
from chapter_engine.headers_footers import HeaderFooterModel, HeaderFooterResult


class TestHeadersFooters(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()

    def tearDown(self):
        self.temp_dir.cleanup()

    def _build_book_with_alternating_headers(self) -> bytes:
        """
        Creates an 8-page book with:
        - Verso (even pages 0, 2, 4, 6): Book title 'The Principles of Architecture' at y=35 (y~0.044)
        - Recto (odd pages 1, 3): Chapter 1 title 'Chapter 1: Overview' at y=35 (y~0.044)
        - Recto (odd pages 5, 7): Chapter 2 title 'Chapter 2: Deep Dive' at y=35 (y~0.044)
        - Page 0 has a sunken chapter opener at y=48 (y~0.060) in 20pt bold: 'Chapter 1: Overview'
        - Bottom folios: '1', '2', '3', etc. at y=750 (y~0.947)
        """
        doc = fitz.open()
        for p_idx in range(8):
            p = doc.new_page(width=612, height=792)
            # Verso vs Recto headers
            if p_idx % 2 == 0:
                if p_idx == 0:
                    # Sunken chapter opener at y=48 (y~0.06) with 20pt bold font
                    p.insert_text(fitz.Point(54, 48), "Chapter 1: Overview", fontname="hebo", fontsize=20)
                else:
                    # Running header: book title
                    p.insert_text(fitz.Point(54, 35), "The Principles of Architecture", fontname="heit", fontsize=9)
            else:
                if p_idx < 4:
                    p.insert_text(fitz.Point(350, 35), "Chapter 1: Overview", fontname="heit", fontsize=9)
                else:
                    p.insert_text(fitz.Point(350, 35), "Chapter 2: Deep Dive", fontname="heit", fontsize=9)

            # Body lines (10pt font)
            p.insert_text(fitz.Point(54, 150), f"Body paragraph line on page {p_idx + 1}.", fontname="helv", fontsize=10)
            p.insert_text(fitz.Point(54, 200), f"Additional body content continuing here.", fontname="helv", fontsize=10)

            # Folio at bottom
            p.insert_text(fitz.Point(300, 750), str(p_idx + 1), fontname="helv", fontsize=10)

        b = doc.tobytes()
        doc.close()
        return b

    def test_alternating_headers_and_sunken_opener_preservation(self):
        """
        Tests that:
        1. Alternating verso/recto headers are detected.
        2. Sunken chapter opener heading at y=0.06 remains content (is_header=False).
        3. Dynamic margin bands are computed.
        4. Header text transition (Ch 1 -> Ch 2) is captured.
        """
        pdf_bytes = self._build_book_with_alternating_headers()
        doc_model = DocModel.from_pdf(pdf_bytes, cache_dir=None)

        result = HeaderFooterModel.analyze(doc_model)

        # 1. Sunken chapter opener on page 0 must NOT be classified as header
        p0 = doc_model.pages[0]
        opener_line = next(l for l in p0.lines if "Chapter 1: Overview" in l.text and l.font_size >= 18)
        self.assertFalse(opener_line.is_header, "Sunken chapter opener at y=0.06 must NOT be classified as header")
        self.assertFalse(opener_line.is_footer)

        # 2. Alternating verso headers on pages 2, 4, 6 must be detected
        for p_idx in (2, 4, 6):
            p = doc_model.pages[p_idx]
            v_hdr = next(l for l in p.lines if "Principles of Architecture" in l.text)
            self.assertTrue(v_hdr.is_header, f"Verso header on page {p_idx} must be classified as header")

        # 3. Alternating recto headers on pages 1, 3, 5, 7 must be detected
        for p_idx in (1, 3, 5, 7):
            p = doc_model.pages[p_idx]
            r_hdr = next(l for l in p.lines if "Chapter" in l.text and l.font_size <= 11)
            self.assertTrue(r_hdr.is_header, f"Recto header on page {p_idx} must be classified as header")

        # 4. Folios on pages 1-8 must be detected
        self.assertGreaterEqual(len(result.folios), 7, "At least 7 folios must be detected across 8 pages")

        # 5. Dynamic band boundaries
        self.assertGreater(result.header_band_y, 0.04)
        self.assertLess(result.header_band_y, 0.15)
        self.assertGreater(result.footer_band_y, 0.85)

        # 6. Header text transition between Chapter 1 and Chapter 2 on recto pages
        self.assertEqual(len(result.header_transitions), 1, "Must detect exactly 1 header text transition")
        trans = result.header_transitions[0]
        self.assertEqual(trans.from_text, "Chapter 1: Overview")
        self.assertEqual(trans.to_text, "Chapter 2: Deep Dive")
        self.assertEqual(trans.page_index, 5)

        # 7. Evidence emission
        self.assertGreater(len(result.evidence_list), 0, "Evidence objects must be emitted")
        roles = [e.details.get("role") for e in result.evidence_list if e.details]
        self.assertIn("running_header", roles)
        self.assertIn("folio", roles)
        self.assertIn("header_transition", roles)

        # 8. Lines are NEVER dropped from doc_model
        total_lines = sum(len(page.lines) for page in doc_model.pages)
        self.assertGreaterEqual(total_lines, 24, "All lines must be preserved in doc_model")

    def test_document_with_no_headers_or_footers(self):
        """Verifies default bounds on a document with plain prose and zero headers/footers."""
        doc = fitz.open()
        for i in range(4):
            p = doc.new_page(width=500, height=700)
            p.insert_text(fitz.Point(50, 300), f"Unstructured plain text line {i+1}", fontname="helv", fontsize=11)
        b = doc.tobytes()
        doc.close()

        doc_model = DocModel.from_pdf(b, cache_dir=None)
        result = HeaderFooterModel.analyze(doc_model)

        self.assertEqual(result.header_band_y, 0.0)
        self.assertEqual(result.footer_band_y, 1.0)
        self.assertEqual(result.header_count, 0)
        self.assertEqual(result.footer_count, 0)
        self.assertEqual(len(result.folios), 0)

    def test_top_corner_folios(self):
        """Verifies detection of page numbers situated in the top outer margins."""
        doc = fitz.open()
        for i in range(4):
            p = doc.new_page(width=500, height=700)
            # Top right corner folio
            p.insert_text(fitz.Point(450, 30), str(i + 1), fontname="helv", fontsize=9)
            p.insert_text(fitz.Point(50, 200), f"Body line on page {i + 1}", fontname="helv", fontsize=11)
        b = doc.tobytes()
        doc.close()

        doc_model = DocModel.from_pdf(b, cache_dir=None)
        result = HeaderFooterModel.analyze(doc_model)

        self.assertGreaterEqual(len(result.folios), 3)
        self.assertEqual(result.folios.get(0), "1")
        self.assertEqual(result.folios.get(3), "4")


if __name__ == "__main__":
    unittest.main()
