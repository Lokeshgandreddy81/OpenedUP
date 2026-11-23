"""
tests.engine.test_doc_model

Unit tests for DocModel extraction, coordinate normalization, derived metrics,
two-column reading order, caching, and single-open guarantee.
"""

import hashlib
import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import fitz

from chapter_engine.config import PARSER_VERSION
from chapter_engine.doc_model import DocModel, EngineLine, EnginePage
from chapter_engine.errors import CorruptPdfError, EmptyPdfError, EncryptedPdfError


class TestDocModel(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.cache_dir = Path(self.temp_dir.name) / "cache"

    def tearDown(self):
        self.temp_dir.cleanup()

    def _create_simple_pdf(self) -> bytes:
        doc = fitz.open()
        p0 = doc.new_page(width=612, height=792)
        p0.insert_text(fitz.Point(54, 72), "Chapter 1: The Beginning", fontname="hebo", fontsize=18)
        p0.insert_text(fitz.Point(54, 120), "This is the first body paragraph.", fontname="helv", fontsize=11)
        p0.insert_text(fitz.Point(54, 140), "Second line of body paragraph.", fontname="helv", fontsize=11)
        p0.insert_text(fitz.Point(280, 750), "1", fontname="helv", fontsize=10)

        p1 = doc.new_page(width=612, height=792)
        p1.insert_text(fitz.Point(54, 50), "Header Title", fontname="heit", fontsize=9)
        p1.insert_text(fitz.Point(54, 120), "More body text continuing on page 2.", fontname="helv", fontsize=11)
        p1.insert_text(fitz.Point(280, 750), "2", fontname="helv", fontsize=10)

        doc.set_page_labels([{"startpage": 0, "style": "D", "firstpagenum": 1}])
        b = doc.tobytes()
        doc.close()
        return b

    def _create_two_column_pdf(self) -> bytes:
        doc = fitz.open()
        p = doc.new_page(width=600, height=800)
        # Full width title at top
        p.insert_text(fitz.Point(50, 60), "Two-Column Research Article", fontname="hebo", fontsize=16)
        # Left column (x from 50 to 270)
        p.insert_text(fitz.Point(50, 120), "Left column line 1", fontname="helv", fontsize=10)
        p.insert_text(fitz.Point(50, 150), "Left column line 2", fontname="helv", fontsize=10)
        p.insert_text(fitz.Point(50, 180), "Left column line 3", fontname="helv", fontsize=10)
        p.insert_text(fitz.Point(50, 210), "Left column line 4", fontname="helv", fontsize=10)
        # Right column (x from 330 to 550)
        p.insert_text(fitz.Point(330, 120), "Right column line 1", fontname="helv", fontsize=10)
        p.insert_text(fitz.Point(330, 150), "Right column line 2", fontname="helv", fontsize=10)
        p.insert_text(fitz.Point(330, 180), "Right column line 3", fontname="helv", fontsize=10)
        p.insert_text(fitz.Point(330, 210), "Right column line 4", fontname="helv", fontsize=10)

        b = doc.tobytes()
        doc.close()
        return b

    def test_single_open_guarantee(self):
        """Asserts pypdfium2.PdfDocument is called exactly once per document during DocModel parsing."""
        pdf_bytes = self._create_simple_pdf()
        pdf_path = Path(self.temp_dir.name) / "test_single_open.pdf"
        pdf_path.write_bytes(pdf_bytes)

        import pypdfium2 as pdfium
        original_open = pdfium.PdfDocument
        open_count = 0

        def counted_open(*args, **kwargs):
            nonlocal open_count
            open_count += 1
            return original_open(*args, **kwargs)

        with patch("chapter_engine.doc_model.pdfium.PdfDocument", side_effect=counted_open):
            model = DocModel.from_pdf(pdf_path, cache_dir=None)

        self.assertEqual(open_count, 1, "pdfium.PdfDocument must be invoked exactly once during parsing")
        self.assertEqual(model.total_pages, 2)

    def test_page_and_line_normalization(self):
        """Verifies coordinates are strictly normalized [0.0, 1.0] and line attributes are extracted."""
        pdf_bytes = self._create_simple_pdf()
        model = DocModel.from_pdf(pdf_bytes, cache_dir=None)

        self.assertEqual(model.total_pages, 2)
        self.assertAlmostEqual(model.body_font_size, 11.0, delta=0.5)
        self.assertGreater(model.text_density, 0.0)

        for page in model.pages:
            self.assertEqual(page.width, 612.0)
            self.assertEqual(page.height, 792.0)
            self.assertGreater(len(page.lines), 0)
            for line in page.lines:
                # Bounding box invariants
                self.assertGreaterEqual(line.bbox.x0, 0.0)
                self.assertLessEqual(line.bbox.x1, 1.0)
                self.assertGreaterEqual(line.bbox.y0, 0.0)
                self.assertLessEqual(line.bbox.y1, 1.0)
                self.assertLessEqual(line.bbox.x0, line.bbox.x1)
                self.assertLessEqual(line.bbox.y0, line.bbox.y1)
                self.assertTrue(line.line_id.startswith(f"p{page.page_index}_l"))

        # Verify page 0 title line
        p0_lines = model.pages[0].lines
        heading_line = p0_lines[0]
        self.assertIn("Chapter 1", heading_line.text)
        self.assertTrue(heading_line.is_bold)
        self.assertAlmostEqual(heading_line.font_size, 18.0, delta=0.5)

    def test_two_column_reading_order(self):
        """Verifies two-column layout detection and column-by-column reading order."""
        pdf_bytes = self._create_two_column_pdf()
        model = DocModel.from_pdf(pdf_bytes, cache_dir=None)

        page = model.pages[0]
        self.assertTrue(page.is_two_column, "Page must be detected as two-column")

        texts = [line.text for line in page.lines]
        # Title must come first
        self.assertEqual(texts[0], "Two-Column Research Article")

        # Left column lines must appear sequentially before right column lines
        left_indices = [i for i, t in enumerate(texts) if "Left column" in t]
        right_indices = [i for i, t in enumerate(texts) if "Right column" in t]

        self.assertEqual(len(left_indices), 4)
        self.assertEqual(len(right_indices), 4)
        self.assertLess(max(left_indices), min(right_indices), "All left column lines must precede right column lines")

        # Within left column, must be sorted top to bottom
        self.assertEqual(texts[left_indices[0]], "Left column line 1")
        self.assertEqual(texts[left_indices[3]], "Left column line 4")
        # Within right column, must be sorted top to bottom
        self.assertEqual(texts[right_indices[0]], "Right column line 1")
        self.assertEqual(texts[right_indices[3]], "Right column line 4")

    def test_caching_and_version_invalidation(self):
        """Verifies caching by sha256 + PARSER_VERSION, and invalidation on version change."""
        pdf_bytes = self._create_simple_pdf()
        sha256 = hashlib.sha256(pdf_bytes).hexdigest()

        # Parse with caching
        model1 = DocModel.from_pdf(pdf_bytes, cache_dir=self.cache_dir)
        cache_file = self.cache_dir / f"{sha256}_{PARSER_VERSION}.json"
        self.assertTrue(cache_file.exists(), "Cache file must be created")

        # Re-parse should hit cache
        with patch.object(DocModel, "_build_from_open_doc") as mock_build:
            model2 = DocModel.from_pdf(pdf_bytes, cache_dir=self.cache_dir)
            mock_build.assert_not_called()
            self.assertEqual(model1.sha256, model2.sha256)

        # Version bump must invalidate cache
        with patch("chapter_engine.doc_model.PARSER_VERSION", "2.0.0"):
            with patch("chapter_engine.config.PARSER_VERSION", "2.0.0"):
                new_cache_file = self.cache_dir / f"{sha256}_2.0.0.json"
                self.assertFalse(new_cache_file.exists())
                model3 = DocModel.from_pdf(pdf_bytes, cache_dir=self.cache_dir)
                self.assertTrue(new_cache_file.exists())
                self.assertEqual(model3.parser_version, "2.0.0")


if __name__ == "__main__":
    unittest.main()
