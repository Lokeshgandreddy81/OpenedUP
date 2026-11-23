"""tests/tools/test_ingest.py

Unit tests for tools.label.ingest verifying SHA-256 computation,
index creation, file copying, and duplicate rejection.
"""

import json
import os
import shutil
import tempfile
import unittest
from unittest.mock import MagicMock, patch

import fitz
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "python", "src")))

from tools.label.ingest import compute_sha256, get_pdf_page_count, ingest_pdf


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

    def test_page_count_rejects_invalid_pdf(self):
        invalid_pdf = os.path.join(self.temp_dir, "invalid.pdf")
        with open(invalid_pdf, "wb") as pdf_file:
            pdf_file.write(b"not a pdf")

        with self.assertRaisesRegex(ValueError, "Failed to read PDF"):
            get_pdf_page_count(invalid_pdf)

    def test_page_count_reports_encrypted_pdf(self):
        encrypted_pdf = os.path.join(self.temp_dir, "encrypted.pdf")
        doc = fitz.open()
        doc.new_page()
        doc.save(
            encrypted_pdf,
            encryption=fitz.PDF_ENCRYPT_AES_256,
            user_pw="reader-password",
            owner_pw="owner-password",
        )
        doc.close()

        with self.assertRaisesRegex(ValueError, "password protected"):
            get_pdf_page_count(encrypted_pdf)

    def test_page_count_closes_pdfium_document_when_inspection_fails(self):
        document = MagicMock()
        document.__len__.side_effect = RuntimeError("page count failed")

        with patch("tools.label.ingest.pdfium.PdfDocument", return_value=document):
            with self.assertRaisesRegex(ValueError, "page count failed"):
                get_pdf_page_count(self.sample_pdf)

        document.close.assert_called_once_with()


if __name__ == "__main__":
    unittest.main()
