"""tests/tools/test_synth.py

Unit tests for Phase 2B-2 synthetic generator, determinism, schema validity,
split gates, and per-pattern reporting.
"""

from __future__ import annotations

import json
import os
import shutil
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "python", "src")))
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from chapter_schemas import Boundary, Segment, SegmentType
from eval.adapters.oracle import run_oracle_pipeline
from eval.runner import compute_pattern_breakdown, count_corpus, find_labels_for_split, run_eval
from eval.schema import GoldDocumentLabel
from tools.synth.builder import build_synthetic_corpus, verify_reproducibility
from tools.synth.generator import generate_synthetic_variant
from tools.synth.patterns import ALL_PATTERNS, PATTERN_MAP
from tools.synth.probe import probe_pymupdf


class TestSyntheticSubsystem(unittest.TestCase):
    def setUp(self):
        self.tmp_dir = tempfile.mkdtemp()

    def tearDown(self):
        shutil.rmtree(self.tmp_dir, ignore_errors=True)

    def test_probe_pymupdf_capabilities(self):
        """Probes installed PyMuPDF version and confirms key layout capabilities."""
        res = probe_pymupdf()
        self.assertTrue(res["coordinates"], "PyMuPDF must support exact coordinate placement")
        self.assertTrue(res["fonts"], "PyMuPDF must support standard font setting")
        self.assertTrue(res["page_numbers"], "PyMuPDF must support page numbering")
        self.assertTrue(res["bookmarks"], "PyMuPDF must support outline/TOC bookmarks")
        self.assertTrue(res["metadata"], "PyMuPDF must support fixed document metadata")
        self.assertTrue(res["cjk_fonts"], "PyMuPDF must support built-in CJK fonts (china-s, japan)")
        # RTL status is recorded
        self.assertIn("rtl_shaping", res)

    def test_byte_identical_reproducibility(self):
        """Rebuilding across fresh processes with different PYTHONHASHSEED must produce identical SHA-256."""
        is_identical, mismatches = verify_reproducibility(seed=42, count_per_pattern=2, hash_seeds=(1, 2))
        self.assertTrue(is_identical, f"Cross-process reproducibility failure across PYTHONHASHSEED: {mismatches}")

    def test_all_22_patterns_schema_invariants(self):
        """Every pattern must produce a schema-valid GoldDocumentLabel satisfying SPEC framing and contiguity."""
        self.assertEqual(len(ALL_PATTERNS), 22, "Must define exactly 22 layout patterns")

        for pat in ALL_PATTERNS:
            pdf_bytes, label, params = generate_synthetic_variant(pat.name, variant_idx=0, seed=100)
            self.assertEqual(label.label_quality, "synthetic")
            self.assertEqual(label.source, f"synth:{pat.name}")
            self.assertGreater(label.page_count, 0)
            self.assertGreater(len(label.segments), 0)

            # Framing
            self.assertEqual(label.segments[0].start_boundary.page_index, 0)
            self.assertEqual(label.segments[0].start_boundary.y, 0.0)
            self.assertEqual(label.segments[-1].end_boundary.page_index, label.page_count - 1)
            self.assertEqual(label.segments[-1].end_boundary.y, 1.0)

            # Contiguity
            for i in range(len(label.segments) - 1):
                cur_end = label.segments[i].end_boundary
                nxt_start = label.segments[i + 1].start_boundary
                self.assertEqual(cur_end.page_index, nxt_start.page_index, f"Contiguity break in {pat.name} at seg {i}")
                self.assertAlmostEqual(cur_end.y, nxt_start.y, places=4, msg=f"Contiguity break in {pat.name} at seg {i}")

    def test_boundary_y_matches_heading_line_top(self):
        """Verifies boundary y values reflect the top of the heading line bounding box rather than 0.0 or baseline."""
        # 1. Standard whole-page chapter opener (should be ~0.0747)
        _, label_std, _ = generate_synthetic_variant("offset_page_numbers", 0, 42)
        ch1_std = label_std.segments[1]
        self.assertAlmostEqual(ch1_std.start_boundary.y, 0.0747, delta=0.001)

        # 2. Sunken chapter opener (should be ~0.2997)
        _, label_sunken, _ = generate_synthetic_variant("sunken_chapter_opener", 0, 42)
        ch1_sunken = label_sunken.segments[1]
        self.assertAlmostEqual(ch1_sunken.start_boundary.y, 0.2997, delta=0.001)

        # 3. Mid-page chapter opener (ch 2 should be ~0.4297)
        _, label_mid, _ = generate_synthetic_variant("mid_page_chapter_start", 0, 42)
        ch2_mid = label_mid.segments[2]
        self.assertAlmostEqual(ch2_mid.start_boundary.y, 0.4297, delta=0.001)

        # 4. Multilingual CJK heading (should be ~0.0760)
        _, label_cjk, _ = generate_synthetic_variant("multilingual_headings", 0, 42)
        ch1_cjk = label_cjk.segments[1]
        self.assertAlmostEqual(ch1_cjk.start_boundary.y, 0.0760, delta=0.001)

    def test_split_refusal_for_synthetic_in_gold_test(self):
        """Synthetic labels must NEVER be accepted in gold/test directory."""
        test_dir = os.path.join(self.tmp_dir, "gold", "test")
        os.makedirs(test_dir, exist_ok=True)

        _, label, _ = generate_synthetic_variant("offset_page_numbers", 0, 42)
        label_path = os.path.join(test_dir, f"{label.pdf_sha256}.json")
        with open(label_path, "w", encoding="utf-8") as f:
            json.dump(label.model_dump(), f)

        with self.assertRaises(ValueError) as ctx:
            find_labels_for_split(split="test", custom_dir=test_dir)
        self.assertIn("Synthetic documents are strictly prohibited from entering gold/test/", str(ctx.exception))

    def test_count_corpus_separate_counts_and_gate(self):
        """eval count must print separate counts for gold, silver, synthetic, and agent_draft, and check gate."""
        labels_dir = os.path.join(self.tmp_dir, "gold", "synth")
        os.makedirs(labels_dir, exist_ok=True)

        # Generate 3 synthetic labels into temporary labels dir
        for i in range(3):
            _, label, _ = generate_synthetic_variant("two_column", i, 42)
            with open(os.path.join(labels_dir, f"{label.pdf_sha256}.json"), "w", encoding="utf-8") as f:
                json.dump(label.model_dump(), f)

        stats = count_corpus(split="synth", custom_dir=labels_dir)
        self.assertEqual(stats["total_documents"], 3)
        self.assertEqual(stats["synthetic_documents"], 3)
        self.assertEqual(stats["gold_documents"], 0)
        self.assertEqual(stats["silver_documents"], 0)
        self.assertEqual(stats["agent_draft_documents"], 0)
        # Phase 3 gate requires >= 50 reviewed real docs (gold+silver) with >= 25 gold
        self.assertFalse(stats["gate_met"])

    def test_per_pattern_breakdown_computation(self):
        """compute_pattern_breakdown groups evaluations by pattern and computes F1 and document-exact rate."""
        _, label1, _ = generate_synthetic_variant("offset_page_numbers", 0, 42)
        _, label2, _ = generate_synthetic_variant("offset_page_numbers", 1, 42)

        # Oracle evaluation on these two
        pred1 = run_oracle_pipeline(label1)
        pred2 = run_oracle_pipeline(label2)

        from eval.metrics.document_metrics import evaluate_single_document
        ev1 = evaluate_single_document(label1, pred1)
        ev2 = evaluate_single_document(label2, pred2)

        pairs = [("f1.json", label1), ("f2.json", label2)]
        evals = [ev1, ev2]

        breakdown = compute_pattern_breakdown(pairs, evals)
        self.assertIn("offset_page_numbers", breakdown)
        pat_stat = breakdown["offset_page_numbers"]
        self.assertEqual(pat_stat["n_docs"], 2)
        self.assertEqual(pat_stat["document_exact_rate"], 1.0)
        self.assertEqual(pat_stat["boundary_f1_t0_title"], 1.0)
        self.assertEqual(pat_stat["silent_wrong_rate"], 0.0)

    def test_toc_page_folio_alignment_and_mismatch(self):
        """Phase 2B-4: Verify TOC page labels match target folios in offset_page_numbers and toc_with_offset,
        and differ in toc_folio_mismatch."""
        import fitz

        # 1. offset_page_numbers: TOC label == printed folio on target page
        pdf_bytes, label, _ = generate_synthetic_variant("offset_page_numbers", 0, 42)
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        toc_text = doc[1].get_text()
        self.assertIn("Chapter 1: Algorithmic Foundations .................... 1", toc_text)
        self.assertIn("\n1\n", doc[2].get_text())
        doc.close()

        # 2. toc_with_offset: TOC label == printed folio on target page
        pdf_bytes, label, _ = generate_synthetic_variant("toc_with_offset", 0, 42)
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        toc_text = doc[1].get_text()
        self.assertIn("Chapter 1: Algorithmic Foundations .................... 3", toc_text)
        self.assertIn("\n3\n", doc[2].get_text())
        doc.close()

        # 3. toc_folio_mismatch: TOC label != printed folio on target page
        pdf_bytes, label, _ = generate_synthetic_variant("toc_folio_mismatch", 0, 42)
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        toc_text = doc[1].get_text()
        self.assertIn("Chapter 1: Algorithmic Foundations .................... 1", toc_text)
        self.assertIn("\n3\n", doc[2].get_text())
        doc.close()


if __name__ == "__main__":
    unittest.main()
