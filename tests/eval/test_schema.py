"""tests/eval/test_schema.py

Tests for eval/schema.py validating GoldDocumentLabel against hand-made valid and invalid fixtures.
Uses Python standard library unittest.
"""

import json
import os
import unittest
from pydantic import ValidationError

from eval.schema import GoldDocumentLabel

FIXTURES_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "fixtures", "eval", "labels"))


class TestLabelSchema(unittest.TestCase):

    def test_valid_fixtures(self):
        valid_files = [
            "valid_book_clean.json",
            "valid_scanned_silver.json",
            "valid_synthetic_deck.json",
        ]
        for fname in valid_files:
            fpath = os.path.join(FIXTURES_DIR, fname)
            with open(fpath, "r", encoding="utf-8") as f:
                data = json.load(f)
            label = GoldDocumentLabel.model_validate(data)
            self.assertGreater(label.page_count, 0)
            self.assertEqual(len(label.pdf_sha256), 64)
            self.assertIn(label.label_quality, ("gold", "silver", "synthetic"))

    def test_invalid_fixtures(self):
        invalid_cases = [
            ("invalid_bad_quality.json", "label_quality"),
            ("invalid_missing_sha256.json", "pdf_sha256"),
            ("invalid_negative_pages.json", "page_count"),
        ]
        for fname, expected_error_field in invalid_cases:
            fpath = os.path.join(FIXTURES_DIR, fname)
            with open(fpath, "r", encoding="utf-8") as f:
                data = json.load(f)
            with self.assertRaises(ValidationError) as ctx:
                GoldDocumentLabel.model_validate(data)
            errors = ctx.exception.errors()
            err_locs = [str(e["loc"][0]) for e in errors]
            self.assertIn(expected_error_field, err_locs)

    def test_agent_draft_unreviewed_label_quality(self):
        """GoldDocumentLabel must accept label_quality='agent_draft_unreviewed'."""
        # Load a known-valid fixture and override label_quality
        fpath = os.path.join(FIXTURES_DIR, "valid_book_clean.json")
        with open(fpath, "r", encoding="utf-8") as f:
            data = json.load(f)
        data["label_quality"] = "agent_draft_unreviewed"
        label = GoldDocumentLabel.model_validate(data)
        self.assertEqual(label.label_quality, "agent_draft_unreviewed")

    def test_rejects_gapped_label_contiguity_violation(self):
        """GoldDocumentLabel must reject a label with a gap between segments."""
        fpath = os.path.join(FIXTURES_DIR, "valid_book_clean.json")
        with open(fpath, "r", encoding="utf-8") as f:
            data = json.load(f)

        # Introduce gap: segment 1 ends at page 10, y=1.0; segment 2 starts at page 12, y=0.0
        data["segments"][1]["start_boundary"] = {"page_index": 12, "y": 0.0}
        data["segments"][1]["start_page"] = 13
        data["segments"][1]["end_page"] = 25
        with self.assertRaises(ValidationError) as ctx:
            GoldDocumentLabel.model_validate(data)
        err_msg = str(ctx.exception)
        self.assertIn("Contiguity violation", err_msg)

    def test_rejects_leading_gap(self):
        """GoldDocumentLabel must reject a label where segment 1 does not start at (0, 0.0)."""
        fpath = os.path.join(FIXTURES_DIR, "valid_book_clean.json")
        with open(fpath, "r", encoding="utf-8") as f:
            data = json.load(f)

        data["segments"][0]["start_boundary"] = {"page_index": 1, "y": 0.0}
        data["segments"][0]["start_page"] = 2
        with self.assertRaises(ValidationError) as ctx:
            GoldDocumentLabel.model_validate(data)
        self.assertIn("Leading gap", str(ctx.exception))

    def test_rejects_trailing_gap(self):
        """GoldDocumentLabel must reject a label where the last segment does not end at (pages-1, 1.0)."""
        fpath = os.path.join(FIXTURES_DIR, "valid_book_clean.json")
        with open(fpath, "r", encoding="utf-8") as f:
            data = json.load(f)

        # Last segment ends at page 40 instead of 49
        data["segments"][-1]["end_boundary"] = {"page_index": 40, "y": 1.0}
        data["segments"][-1]["end_page"] = 41
        with self.assertRaises(ValidationError) as ctx:
            GoldDocumentLabel.model_validate(data)
        self.assertIn("Trailing gap", str(ctx.exception))

    def test_derive_segment_ends(self):
        """derive_segment_ends must compute contiguous, framed end boundaries from starts."""
        from eval.schema import derive_segment_ends

        raw_starts = [
            {"id": "s1", "title": "Ch 1", "segment_type": "chapter", "start_boundary": {"page_index": 0, "y": 0.0}},
            {"id": "s2", "title": "Ch 2", "segment_type": "chapter", "start_boundary": {"page_index": 5, "y": 0.0}},
            {"id": "s3", "title": "Ch 3", "segment_type": "chapter", "start_boundary": {"page_index": 15, "y": 0.5}},
        ]

        derived = derive_segment_ends(raw_starts, total_pages=20)
        self.assertEqual(len(derived), 3)

        # s1 ends where s2 starts: (5, 0.0)
        self.assertEqual(derived[0]["end_boundary"], {"page_index": 5, "y": 0.0})
        # s2 ends where s3 starts: (15, 0.5)
        self.assertEqual(derived[1]["end_boundary"], {"page_index": 15, "y": 0.5})
        # s3 ends at document edge: (19, 1.0)
        self.assertEqual(derived[2]["end_boundary"], {"page_index": 19, "y": 1.0})

        # Validate as a complete GoldDocumentLabel
        label_data = {
            "pdf_sha256": "0" * 64,
            "source": "synthetic",
            "license": "unknown",
            "doc_type": "book",
            "scanned": False,
            "language": "en",
            "script": "Latin",
            "page_count": 20,
            "label_quality": "synthetic",
            "annotator": "tester",
            "date": "2026-11-22",
            "segments": derived,
        }
        label = GoldDocumentLabel.model_validate(label_data)
        self.assertEqual(len(label.segments), 3)


if __name__ == "__main__":
    unittest.main()
