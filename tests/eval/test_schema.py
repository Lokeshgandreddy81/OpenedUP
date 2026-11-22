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


if __name__ == "__main__":
    unittest.main()
