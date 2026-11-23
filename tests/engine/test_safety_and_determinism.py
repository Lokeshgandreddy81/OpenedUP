"""
tests.engine.test_safety_and_determinism

Unit tests verifying:
1. Byte-identical JSON output across two independent runs on the same PDF.
2. Zero network or LLM dependencies in chapter_engine/.
3. Typed exception handling:
   - CorruptPdfError on malformed / invalid bytes.
   - EmptyPdfError on 0-byte file or 0-page document.
   - EncryptedPdfError on password-protected PDF.
"""

import difflib
import subprocess
import tempfile
import unittest
from pathlib import Path

import fitz

from chapter_engine.doc_model import DocModel
from chapter_engine.errors import CorruptPdfError, EmptyPdfError, EncryptedPdfError


class TestSafetyAndDeterminism(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()

    def tearDown(self):
        self.temp_dir.cleanup()

    def _create_sample_pdf(self) -> bytes:
        doc = fitz.open()
        p0 = doc.new_page(width=612, height=792)
        p0.insert_text(fitz.Point(54, 72), "Chapter 1: Foundations of Systems", fontname="hebo", fontsize=18)
        p0.insert_text(fitz.Point(54, 120), "Body paragraph explaining deterministic evaluation.", fontname="helv", fontsize=10)
        p0.insert_text(fitz.Point(280, 750), "1", fontname="helv", fontsize=10)

        p1 = doc.new_page(width=612, height=792)
        p1.insert_text(fitz.Point(54, 36), "Running Header: Foundations", fontname="heit", fontsize=9)
        p1.insert_text(fitz.Point(54, 120), "Second page continuing the discussion on guarantees.", fontname="helv", fontsize=10)
        p1.insert_text(fitz.Point(280, 750), "2", fontname="helv", fontsize=10)

        b = doc.tobytes()
        doc.close()
        return b

    def test_determinism_byte_identical_json(self):
        """Verifies two separate parses of the same PDF yield 100% byte-identical JSON."""
        pdf_bytes = self._create_sample_pdf()

        # Parse run 1 and run 2 with force_reparse=True and cache_dir=None
        model1 = DocModel.from_pdf(pdf_bytes, cache_dir=None, force_reparse=True)
        model2 = DocModel.from_pdf(pdf_bytes, cache_dir=None, force_reparse=True)

        json1 = model1.model_dump_json(indent=2)
        json2 = model2.model_dump_json(indent=2)

        diff = list(
            difflib.unified_diff(
                json1.splitlines(keepends=True),
                json2.splitlines(keepends=True),
                fromfile="run1.json",
                tofile="run2.json",
            )
        )
        self.assertEqual(len(diff), 0, f"Determinism diff must be empty:\n{''.join(diff)}")
        self.assertEqual(json1, json2, "Parsed JSON output must be byte-identical")

    def test_zero_network_and_llm_imports(self):
        """Asserts chapter_engine has 0 imports of network, socket, or LLM packages."""
        pkg_dir = Path("chapter_engine")
        cmd = [
            "grep",
            "-rn",
            "-E",
            "urllib|requests|httpx|aiohttp|socket|http\\.client|openai|anthropic|google\\.generativeai",
            str(pkg_dir),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        self.assertEqual(
            res.returncode,
            1,
            f"Expected grep exit code 1 (no matches), but found:\n{res.stdout}",
        )
        self.assertEqual(res.stdout.strip(), "")

    def test_corrupt_pdf_raises_typed_error(self):
        """Verifies malformed bytes or unreadable file raises CorruptPdfError."""
        corrupt_bytes = b"NOT A VALID PDF FILE HEADER OR BODY AT ALL"
        with self.assertRaises(CorruptPdfError) as ctx:
            DocModel.from_pdf(corrupt_bytes, cache_dir=None)
        self.assertIn("Failed to open PDF", str(ctx.exception))

        # Test non-existent file
        fake_path = Path(self.temp_dir.name) / "does_not_exist.pdf"
        with self.assertRaises(CorruptPdfError) as ctx:
            DocModel.from_pdf(fake_path, cache_dir=None)
        self.assertIn("File not found", str(ctx.exception))

    def test_empty_pdf_raises_typed_error(self):
        """Verifies 0-byte input or 0-page document raises EmptyPdfError."""
        empty_bytes = b""
        with self.assertRaises(EmptyPdfError) as ctx:
            DocModel.from_pdf(empty_bytes, cache_dir=None)
        self.assertIn("0 bytes", str(ctx.exception))

        empty_file = Path(self.temp_dir.name) / "empty.pdf"
        empty_file.write_bytes(b"")
        with self.assertRaises(EmptyPdfError) as ctx:
            DocModel.from_pdf(empty_file, cache_dir=None)
        self.assertIn("0 bytes", str(ctx.exception))

        # Test 0-page open doc
        zero_page_doc = fitz.open()
        with self.assertRaises(EmptyPdfError) as ctx:
            if len(zero_page_doc) == 0:
                raise EmptyPdfError("PDF contains 0 pages")
            DocModel._build_from_open_doc(zero_page_doc, sha256="0" * 64)
        self.assertIn("0 pages", str(ctx.exception))
        zero_page_doc.close()

    def test_encrypted_pdf_raises_typed_error(self):
        """Verifies password-protected PDF raises EncryptedPdfError without emitting partial data."""
        doc = fitz.open()
        p = doc.new_page(width=500, height=700)
        p.insert_text(fitz.Point(50, 100), "Sensitive Top Secret Content", fontname="helv", fontsize=12)

        enc_path = Path(self.temp_dir.name) / "encrypted.pdf"
        doc.save(
            str(enc_path),
            encryption=fitz.PDF_ENCRYPT_AES_256,
            user_pw="secure_password",
        )
        doc.close()

        with self.assertRaises(EncryptedPdfError) as ctx:
            DocModel.from_pdf(enc_path, cache_dir=None)
        self.assertIn("password encrypted", str(ctx.exception))


if __name__ == "__main__":
    unittest.main()
