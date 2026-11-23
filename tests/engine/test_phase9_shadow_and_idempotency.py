"""
tests/engine/test_phase9_shadow_and_idempotency.py

Phase 9 test suite:
1. Extraction Idempotency & Determinism:
   - Calling extract_chapters_hardened twice on the same PDF produces byte-identical
     results (excluding per-run execution timings).
2. Shadow Mode Audit Helper (tools/audit_shadow.py):
   - Deterministic sampling reproducible via seed.
   - Accurate verdict tallying (v2_better, legacy_better, tie).
   - Correct Phase 9 gate evaluation (gate_passed == True iff v2_better > legacy_better).
   - Clean CLI execution and template generation.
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

from chapter_engine.hardening import extract_chapters_hardened
from tools.audit_shadow import audit_shadow, sample_disagreements


def _build_test_pdf(num_pages: int = 5) -> bytes:
    doc = fitz.open()
    for i in range(num_pages):
        page = doc.new_page(width=612.0, height=792.0)
        if i == 0:
            page.insert_text((72, 100), "Sample Title", fontsize=22)
            page.insert_text((72, 140), "Preliminary text on page 1.", fontsize=11)
        else:
            page.insert_text((72, 100), f"Chapter {i}: Topic {i}", fontsize=18)
            page.insert_text((72, 150), f"Body paragraph for chapter {i} on page {i + 1}.", fontsize=11)
    data = doc.tobytes()
    doc.close()
    return data


class TestPhase9DeterminismAndIdempotency(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.temp_dir = tempfile.TemporaryDirectory()
        cls.pdf_path = Path(cls.temp_dir.name) / "idempotent_test.pdf"
        cls.pdf_path.write_bytes(_build_test_pdf(5))

    @classmethod
    def tearDownClass(cls) -> None:
        cls.temp_dir.cleanup()

    def test_extract_chapters_hardened_is_strictly_idempotent(self) -> None:
        # First extraction run (uncached)
        res1 = extract_chapters_hardened(self.pdf_path)
        dump1 = res1.model_dump()
        dump1.pop("timings", None)

        # Second extraction run (uncached)
        res2 = extract_chapters_hardened(self.pdf_path)
        dump2 = res2.model_dump()
        dump2.pop("timings", None)

        json1 = json.dumps(dump1, sort_keys=True, ensure_ascii=False)
        json2 = json.dumps(dump2, sort_keys=True, ensure_ascii=False)

        # Byte-identical JSON assertion
        self.assertEqual(json1, json2)
        self.assertEqual(res1.status, res2.status)
        self.assertEqual(res1.confidence, res2.confidence)
        self.assertEqual(len(res1.segments), len(res2.segments))


class TestPhase9AuditShadowTool(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.log_file = Path(self.temp_dir.name) / "shadow_disagreements.jsonl"
        self.verdicts_file = Path(self.temp_dir.name) / "verdicts.json"

        # Create 10 synthetic shadow records
        records = []
        for i in range(10):
            h = f"{i:02x}" * 32
            records.append(
                {
                    "timestamp": "2026-11-23T00:00:00Z",
                    "document_hash": h,
                    "document_title": f"Book {i + 1}",
                    "total_pages": 50 + i * 10,
                    "pipeline_version": "5a.1.0",
                    "legacy": {
                        "chapter_count": 5,
                        "chapters": [{"chapter_number": 1, "title": "C1", "start_page": 1, "end_page": 10}],
                        "latency_ms": 150,
                    },
                    "v2": {
                        "chapter_count": 6,
                        "status": "auto_accepted",
                        "confidence": 0.92,
                        "chapters": [{"chapter_number": 1, "title": "C1", "start_page": 1, "end_page": 9}],
                        "latency_ms": 45,
                    },
                    "boundary_diffs": [{"chapter_index": 1, "legacy_start": 1, "v2_start": 1}],
                }
            )

        with open(self.log_file, "w", encoding="utf-8") as f:
            for r in records:
                f.write(json.dumps(r) + "\n")

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def test_sampling_is_deterministic_and_seeded(self) -> None:
        from tools.audit_shadow import load_shadow_log

        records = load_shadow_log(self.log_file)
        sample1 = sample_disagreements(records, sample_size=5, seed=42)
        sample2 = sample_disagreements(records, sample_size=5, seed=42)
        sample3 = sample_disagreements(records, sample_size=5, seed=99)

        hashes1 = [r["document_hash"] for r in sample1]
        hashes2 = [r["document_hash"] for r in sample2]
        hashes3 = [r["document_hash"] for r in sample3]

        self.assertEqual(hashes1, hashes2, "Same seed must produce identical sample order")
        self.assertNotEqual(hashes1, hashes3, "Different seed should produce different sample")
        self.assertEqual(len(sample1), 5)

    def test_audit_shadow_verdict_tallies_and_gate_pass(self) -> None:
        from tools.audit_shadow import load_shadow_log

        records = load_shadow_log(self.log_file)
        sample = sample_disagreements(records, sample_size=5, seed=42)

        # Build verdicts favoring v2: 4 v2_better, 1 legacy_better
        verdicts = {}
        for idx, rec in enumerate(sample):
            h = rec["document_hash"]
            verdicts[h] = "v2_better" if idx < 4 else "legacy_better"

        self.verdicts_file.write_text(json.dumps(verdicts), encoding="utf-8")

        summary = audit_shadow(
            self.log_file,
            sample_size=5,
            seed=42,
            verdicts_path=self.verdicts_file,
        )

        self.assertEqual(summary["total_disagreements"], 10)
        self.assertEqual(summary["sampled_count"], 5)
        self.assertEqual(summary["counts"]["v2_better"], 4)
        self.assertEqual(summary["counts"]["legacy_better"], 1)
        self.assertEqual(summary["gate_passed"], True)

    def test_audit_shadow_cli_execution(self) -> None:
        template_out = Path(self.temp_dir.name) / "template.json"
        proc = subprocess.run(
            [
                sys.executable,
                "tools/audit_shadow.py",
                "--input",
                str(self.log_file),
                "--sample-size",
                "4",
                "--seed",
                "42",
                "--output-template",
                str(template_out),
            ],
            capture_output=True,
            text=True,
            cwd=str(REPO_ROOT),
        )

        self.assertEqual(proc.returncode, 0)
        self.assertIn("Shadow Audit Summary", proc.stdout)
        self.assertIn("Total Disagreements in Log: 10", proc.stdout)
        self.assertIn("Sampled Count:              4", proc.stdout)
        self.assertTrue(template_out.exists())

        template_data = json.loads(template_out.read_text(encoding="utf-8"))
        self.assertEqual(len(template_data), 4)
        self.assertTrue(all("document_title" not in item for item in template_data))


if __name__ == "__main__":
    unittest.main()
