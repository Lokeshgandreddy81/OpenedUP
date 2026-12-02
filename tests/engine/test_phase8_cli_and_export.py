"""
tests/engine/test_phase8_cli_and_export.py

Phase 8 CLI entry point and ground-truth corrections export test suite:
1. chapter_engine/cli.py standalone invocation:
   - Validates JSON output structure (status, confidence, chapters, extraction_result).
   - Validates extraction_result conforms to SPEC ExtractionResult schema.
   - Validates backward-compatible legacy chapters[] array.
   - Validates clean error handling on missing args and non-existent PDF.
2. tools/export_corrections.py candidate ground-truth export:
   - Validates conversion from correction records into candidate gold labels.
   - Enforces privacy: completely strips body text / content from output.
   - Enforces safety invariant: refuses export into gold/dev/ or gold/test/.
   - Validates candidate segments against SPEC Segment schema.
"""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import fitz

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from python.src.chapter_schemas import ExtractionResult, Segment
from python.src.pdf_chapter_extractor import parse_with_raw_bytes
from chapter_engine.cli import _resolve_cli_witness
from chapter_engine.hardening import extract_chapters_hardened
from chapter_engine.witness.adapter import CallableWitnessClient
from tools.export_corrections import (
    convert_correction_to_candidate_label,
    export_corrections,
    sanitize_segments_for_label,
)


def _build_test_pdf(num_pages: int = 4) -> bytes:
    doc = fitz.open()
    for i in range(num_pages):
        page = doc.new_page(width=612.0, height=792.0)
        if i == 0:
            page.insert_text((72, 100), "Sample Book Title", fontsize=22)
            page.insert_text((72, 140), "Introduction text on page 1.", fontsize=11)
        else:
            page.insert_text((72, 100), f"Chapter {i}: Topic {i}", fontsize=18)
            page.insert_text((72, 150), f"Body paragraph for chapter {i} on page {i + 1}.", fontsize=11)
    data = doc.tobytes()
    doc.close()
    return data


class TestPhase8Cli(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.temp_dir = tempfile.TemporaryDirectory()
        cls.pdf_path = Path(cls.temp_dir.name) / "test_book.pdf"
        cls.pdf_path.write_bytes(_build_test_pdf(4))

    @classmethod
    def tearDownClass(cls) -> None:
        cls.temp_dir.cleanup()

    def test_cli_success_and_schema_conformance(self) -> None:
        proc = subprocess.run(
            [sys.executable, "-m", "chapter_engine.cli", str(self.pdf_path), "Fallback Title"],
            capture_output=True,
            text=True,
            cwd=str(REPO_ROOT),
        )
        self.assertEqual(proc.returncode, 0, f"CLI failed: {proc.stderr}")
        data = json.loads(proc.stdout)

        # Top-level required keys
        self.assertIn("document_title", data)
        self.assertIn("total_pages", data)
        self.assertIn("total_chapters", data)
        self.assertIn("status", data)
        self.assertIn("confidence", data)
        self.assertIn("extraction_result", data)
        self.assertIn("chapters", data)

        # Validate extraction_result against SPEC schema
        spec_result = ExtractionResult.model_validate(data["extraction_result"])
        self.assertGreaterEqual(spec_result.total_pages, 1)
        self.assertIn(spec_result.status, ("auto_accepted", "needs_review", "failed"))

        # Validate legacy chapters array
        self.assertEqual(data["total_chapters"], len(data["chapters"]))
        for ch in data["chapters"]:
            self.assertIn("chapter_number", ch)
            self.assertIn("title", ch)
            self.assertIn("start_page", ch)
            self.assertIn("end_page", ch)
            self.assertIn("extracted_text", ch)

    def test_cli_missing_args(self) -> None:
        proc = subprocess.run(
            [sys.executable, "-m", "chapter_engine.cli"],
            capture_output=True,
            text=True,
            cwd=str(REPO_ROOT),
        )
        self.assertEqual(proc.returncode, 1)
        data = json.loads(proc.stdout)
        self.assertEqual(data["status"], "failed")
        self.assertIn("error", data)

    def test_cli_nonexistent_pdf(self) -> None:
        proc = subprocess.run(
            [sys.executable, "-m", "chapter_engine.cli", "/nonexistent/path/doc.pdf"],
            capture_output=True,
            text=True,
            cwd=str(REPO_ROOT),
        )
        self.assertEqual(proc.returncode, 1)
        data = json.loads(proc.stdout)
        self.assertEqual(data["status"], "failed")
        self.assertIn("not found", data["error"])

    def test_witness_wiring_and_raw_bytes_fallback(self) -> None:
        pdf_bytes = _build_test_pdf(5)
        witness_calls = 0

        def fake_witness(prompt: str, packet: object, model: str, temp: float) -> dict:
            nonlocal witness_calls
            witness_calls += 1
            return {
                "decision": "cannot_tell",
                "page": None,
                "title_line_id": None,
                "reason": "Synthetic test ambiguity",
            }

        client = CallableWitnessClient(fake_witness)
        res = extract_chapters_hardened(
            pdf_bytes,
            isolate_process=False,
            witness_client=client,
            witness_config={"enabled": True, "require_order_swap_agreement": False},
        )
        if res.status == "needs_review" and res.uncertain_boundaries:
            self.assertGreaterEqual(witness_calls, 1)
            self.assertIsNotNone(res.llm_usage)

        with tempfile.TemporaryDirectory() as tmp:
            replay = Path(tmp) / "replay.json"
            replay.write_text("{}", encoding="utf-8")
            resolved_client, resolved_cfg = _resolve_cli_witness(["--witness"], str(replay))
            self.assertIsNotNone(resolved_client)
            self.assertTrue((resolved_cfg or {}).get("enabled"))

            fake_pdf = Path(tmp) / "unreadable.pdf"
            fake_pdf.write_bytes(b"%PDF-1.4\n/Count 4\n%%EOF")
            raw_res = parse_with_raw_bytes(str(fake_pdf), "unreadable.pdf")
            self.assertEqual(raw_res["chapters"], [])
            self.assertEqual(raw_res["total_chapters"], 0)
            self.assertEqual(raw_res["ocr_recommended"], True)
            self.assertEqual(raw_res["status"], "failed")

            not_pdf = Path(tmp) / "corrupt.bin"
            not_pdf.write_bytes(b"not a pdf")
            with self.assertRaises(ValueError):
                parse_with_raw_bytes(str(not_pdf), "corrupt.bin")


class TestPhase8ExportCorrections(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.out_dir = Path(self.temp_dir.name) / "candidate_gold"

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def test_forbidden_gold_directories_raise_permission_error(self) -> None:
        dummy_input = Path(self.temp_dir.name) / "dummy.json"
        dummy_input.write_text("[]", encoding="utf-8")

        for forbidden in ["gold/dev", "gold/test"]:
            forbidden_path = REPO_ROOT / forbidden
            with self.assertRaises(PermissionError):
                export_corrections(dummy_input, forbidden_path)

    def test_export_corrections_strips_body_text_and_matches_spec(self) -> None:
        sample_hash = "a" * 64
        secret_body = "SUPER_CONFIDENTIAL_CUSTOMER_PROSE_12345"
        correction_record = {
            "id": "corr-uuid-1",
            "document_hash": sample_hash,
            "pipeline_version": "1.0.0",
            "user_output": {
                "segments": [
                    {
                        "id": "seg_1",
                        "title": "Front Matter",
                        "segment_type": "front_matter",
                        "start_page": 1,
                        "end_page": 1,
                        "body_text": secret_body,
                        "raw_content": secret_body,
                    },
                    {
                        "id": "seg_2",
                        "title": "Chapter 1: The Beginning",
                        "segment_type": "chapter",
                        "start_page": 2,
                        "end_page": 4,
                        "body_text": secret_body,
                    },
                ]
            },
            "created_at": 1700000000000,
        }

        input_json = Path(self.temp_dir.name) / "corrections.json"
        input_json.write_text(json.dumps([correction_record]), encoding="utf-8")

        exported_paths = export_corrections(input_json, self.out_dir, doc_type="book")
        self.assertEqual(len(exported_paths), 1)

        candidate_file = exported_paths[0]
        candidate_content = candidate_file.read_text(encoding="utf-8")

        # Privacy assertion: sensitive body text must never leak into exported candidate label
        self.assertNotIn(secret_body, candidate_content)

        label_data = json.loads(candidate_content)
        self.assertEqual(label_data["pdf_sha256"], sample_hash)
        self.assertEqual(label_data["label_quality"], "user_corrected")
        self.assertEqual(label_data["annotator"], "user_correction_pending_review")
        self.assertEqual(label_data["doc_type"], "book")
        self.assertEqual(len(label_data["segments"]), 2)

        # Validate each segment conforms to SPEC Segment model
        for seg in label_data["segments"]:
            Segment.model_validate(seg)

    def test_invalid_hash_raises_value_error(self) -> None:
        bad_record = {
            "document_hash": "short_hash",
            "user_output": {"segments": [{"id": "s1", "title": "C1", "start_page": 1, "end_page": 1}]},
        }
        with self.assertRaises(ValueError):
            convert_correction_to_candidate_label(bad_record)


if __name__ == "__main__":
    unittest.main()
