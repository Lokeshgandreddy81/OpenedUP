"""tests/tools/test_silver.py

Unit tests for the silver bootstrap tool verifying bookmark extraction,
bookmark stripping, label validation, and test-split refusal.
"""

import json
import os
import shutil
import tempfile
import unittest

import fitz
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "python", "src")))

from tools.silver.build import build_silver_label, infer_segment_type
from eval.schema import GoldDocumentLabel


class TestSilverBootstrap(unittest.TestCase):

    def setUp(self):
        self.temp_dir = tempfile.mkdtemp()
        self.corpus_dir = os.path.join(self.temp_dir, "corpus")
        self.out_dir = os.path.join(self.temp_dir, "gold", "dev")

        # Create a 10-page PDF with bookmarks
        self.bookmarked_pdf = os.path.join(self.temp_dir, "bookmarked.pdf")
        doc = fitz.open()
        for i in range(10):
            page = doc.new_page()
            page.insert_text((72, 72), f"Page {i+1} content")

        # Set a TOC with level-1 and level-2 entries
        toc = [
            [1, "Preface", 1],
            [1, "Chapter 1: Introduction", 2],
            [2, "1.1 Background", 3],
            [1, "Chapter 2: Methods", 5],
            [1, "Chapter 3: Results", 7],
            [1, "Bibliography", 9],
        ]
        doc.set_toc(toc)
        doc.save(self.bookmarked_pdf)
        doc.close()

    def tearDown(self):
        shutil.rmtree(self.temp_dir, ignore_errors=True)

    def test_build_silver_success(self):
        """Silver bootstrap extracts level-1 bookmarks and produces a valid label."""
        result = build_silver_label(
            pdf_path=self.bookmarked_pdf,
            out_dir=self.out_dir,
            level=1,
            corpus_dir=self.corpus_dir,
        )

        self.assertTrue(os.path.exists(result["label_path"]))
        self.assertEqual(result["total_pages"], 10)
        self.assertGreater(result["total_segments"], 0)

        # Validate label is a valid GoldDocumentLabel
        with open(result["label_path"], "r", encoding="utf-8") as f:
            label_data = json.load(f)
        label = GoldDocumentLabel.model_validate(label_data)
        self.assertEqual(label.label_quality, "silver")
        self.assertEqual(label.page_count, 10)

        # Check stripped PDF exists in corpus
        stripped_pdf = os.path.join(self.corpus_dir, "pdfs", f"{result['stripped_sha256']}.pdf")
        self.assertTrue(os.path.exists(stripped_pdf))

        # Verify bookmarks were stripped
        stripped_doc = fitz.open(stripped_pdf)
        self.assertEqual(len(stripped_doc.get_toc()), 0, "Stripped PDF must have zero bookmarks")
        stripped_doc.close()

    def test_build_silver_level2(self):
        """Silver bootstrap with level=2 includes sub-headings."""
        result = build_silver_label(
            pdf_path=self.bookmarked_pdf,
            out_dir=self.out_dir,
            level=2,
            corpus_dir=self.corpus_dir,
        )

        with open(result["label_path"], "r", encoding="utf-8") as f:
            label_data = json.load(f)
        label = GoldDocumentLabel.model_validate(label_data)
        # Level 2 includes "1.1 Background" on page 3, so more segments
        self.assertGreaterEqual(len(label.segments), 5)

    def test_refuses_test_split(self):
        """Silver bootstrap must raise ValueError for output targeting test split."""
        test_out = os.path.join(self.temp_dir, "gold", "test")
        with self.assertRaises(ValueError) as ctx:
            build_silver_label(
                pdf_path=self.bookmarked_pdf,
                out_dir=test_out,
                level=1,
                corpus_dir=self.corpus_dir,
            )
        self.assertIn("test split", str(ctx.exception).lower())

    def test_refuses_no_bookmarks(self):
        """Silver bootstrap must raise ValueError when PDF has no bookmarks."""
        bare_pdf = os.path.join(self.temp_dir, "bare.pdf")
        doc = fitz.open()
        page = doc.new_page()
        page.insert_text((72, 72), "No bookmarks")
        doc.save(bare_pdf)
        doc.close()

        with self.assertRaises(ValueError) as ctx:
            build_silver_label(
                pdf_path=bare_pdf,
                out_dir=self.out_dir,
                level=1,
                corpus_dir=self.corpus_dir,
            )
        self.assertIn("No embedded bookmarks", str(ctx.exception))

    def test_refuses_missing_pdf(self):
        """Silver bootstrap must raise FileNotFoundError for missing PDF."""
        with self.assertRaises(FileNotFoundError):
            build_silver_label(
                pdf_path="/nonexistent/book.pdf",
                out_dir=self.out_dir,
                level=1,
                corpus_dir=self.corpus_dir,
            )

    def test_infer_segment_type_heuristics(self):
        """Heuristic type classifier categorizes common titles correctly."""
        self.assertEqual(infer_segment_type("Part I: Foundations", 10, 100), "part")
        self.assertEqual(infer_segment_type("Chapter 5: Analysis", 50, 100), "chapter")
        self.assertEqual(infer_segment_type("Bibliography", 95, 100), "back_matter")
        self.assertEqual(infer_segment_type("Appendix A", 90, 100), "back_matter")
        self.assertEqual(infer_segment_type("Preface", 2, 100), "front_matter")
        self.assertEqual(infer_segment_type("Table of Contents", 1, 100), "front_matter")
        self.assertEqual(infer_segment_type("Random Section", 50, 100), "chapter")

    def test_corpus_index_updated(self):
        """Silver bootstrap registers the stripped PDF in corpus index.json."""
        build_silver_label(
            pdf_path=self.bookmarked_pdf,
            out_dir=self.out_dir,
            level=1,
            corpus_dir=self.corpus_dir,
        )
        index_path = os.path.join(self.corpus_dir, "index.json")
        self.assertTrue(os.path.exists(index_path))
        with open(index_path, "r", encoding="utf-8") as f:
            index = json.load(f)
        self.assertEqual(len(index), 1)
        entry = list(index.values())[0]
        self.assertEqual(entry["source"], "silver_bootstrap_stripped")
        self.assertIn("bookmarks_stripped_from_original_sha256", entry)


if __name__ == "__main__":
    unittest.main()
