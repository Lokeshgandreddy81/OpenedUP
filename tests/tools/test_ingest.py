"""tests/tools/test_ingest.py

Unit tests for tools.label.ingest verifying SHA-256 computation,
index creation, file copying, and duplicate rejection.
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

from tools.label.ingest import compute_sha256, ingest_pdf


class TestIngest(unittest.TestCase):

    def setUp(self):
        self.temp_dir = tempfile.mkdtemp()
        self.corpus_dir = os.path.join(self.temp_dir, "corpus")

        # Create a simple 2-page test PDF
        self.sample_pdf = os.path.join(self.temp_dir, "sample.pdf")
        doc = fitz.open()
        p1 = doc.new_page()
        p1.insert_text((72, 72), "Chapter 1: The Beginning")
        p2 = doc.new_page()
        p2.insert_text((72, 72), "Chapter 2: The Middle")
        doc.save(self.sample_pdf)
        doc.close()

    def tearDown(self):
        shutil.rmtree(self.temp_dir, ignore_errors=True)

    def test_ingest_success(self):
        expected_sha = compute_sha256(self.sample_pdf)
        record = ingest_pdf(
            pdf_path=self.sample_pdf,
            source="test_source",
            license_type="cc-by-4.0",
            doc_type="book",
            scanned=False,
            language="en",
            script="latin",
            consent=True,
            corpus_dir=self.corpus_dir,
        )

        self.assertEqual(record["sha256"], expected_sha)
        self.assertEqual(record["page_count"], 2)
        self.assertEqual(record["doc_type"], "book")
        self.assertEqual(record["license"], "cc-by-4.0")
        self.assertTrue(record["consent"])

        # Check copied file
        target_path = os.path.join(self.corpus_dir, "pdfs", f"{expected_sha}.pdf")
        self.assertTrue(os.path.exists(target_path))

        # Check index.json
        index_file = os.path.join(self.corpus_dir, "index.json")
        self.assertTrue(os.path.exists(index_file))
        with open(index_file, "r", encoding="utf-8") as f:
            index = json.load(f)
        self.assertIn(expected_sha, index)
        self.assertEqual(index[expected_sha]["page_count"], 2)

    def test_ingest_refuses_duplicate(self):
        ingest_pdf(
            pdf_path=self.sample_pdf,
            source="test_source",
            license_type="cc-by-4.0",
            doc_type="book",
            corpus_dir=self.corpus_dir,
        )

        # Ingesting the same PDF again must raise ValueError
        with self.assertRaises(ValueError) as ctx:
            ingest_pdf(
                pdf_path=self.sample_pdf,
                source="test_source",
                license_type="cc-by-4.0",
                doc_type="book",
                corpus_dir=self.corpus_dir,
            )
        self.assertIn("Duplicate PDF refused", str(ctx.exception))

    def test_ingest_missing_file_raises_not_found(self):
        missing_path = os.path.join(self.temp_dir, "nonexistent.pdf")
        with self.assertRaises(FileNotFoundError):
            ingest_pdf(
                pdf_path=missing_path,
                source="test_source",
                license_type="unknown",
                doc_type="paper",
                corpus_dir=self.corpus_dir,
            )


if __name__ == "__main__":
    unittest.main()
