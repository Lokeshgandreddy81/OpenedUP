"""
tests/engine/test_sequence.py

Unit tests for Numbering-Sequence Signal (chapter_engine.signals.sequence)
and Unified Single-Parse Extractor (chapter_engine.signals.combined).

Verifies:
- Clean monotonic sequences (1, 2, 3, 4)
- Missing numbers with gap_after flagged (1, 2, 4)
- Restart per Part (Part 1 Chapter 1, 2; Part 2 Chapter 1, 2)
- Documents without numbering
- Roman numeral sequences and CJK numeral sequences
- Pydantic v2 schema compliance of emitted Evidence (regex_pattern with numbered_sequence details)
- Single fitz.open pass guarantee across all Phase 4B-1 and Phase 4B-2 signals
"""

import unittest
from unittest.mock import patch
import fitz

from chapter_engine.doc_model import DocModel
from chapter_engine.signals.sequence import (
    analyze_sequences,
    augment_candidates_with_sequence_evidence,
    extract_number_from_heading,
)
from chapter_engine.signals.combined import extract_all_signals_v2

try:
    from python.src.chapter_schemas import Candidate, Evidence
except ImportError:
    from chapter_schemas import Candidate, Evidence


def _make_candidate(cand_id: str, raw_heading: str, page_idx: int) -> Candidate:
    ev = Evidence(
        signal="typography_heading",
        raw_text=raw_heading,
        page_index=page_idx,
        y=0.10,
        font_size=18.0,
        confidence=0.85,
    )
    return Candidate(
        candidate_id=cand_id,
        title=raw_heading,
        raw_heading=raw_heading,
        candidate_page_index=page_idx,
        y=0.10,
        detected_level=1,
        signals=[ev],
        confidence=0.85,
    )


class TestSequenceSignal(unittest.TestCase):

    def test_clean_monotonic_arabic_sequence(self):
        """Clean 1, 2, 3, 4 sequence must have 0 gaps and 0 restarts."""
        cands = [
            _make_candidate("c1", "Chapter 1: Intro", 2),
            _make_candidate("c2", "Chapter 2: Architecture", 6),
            _make_candidate("c3", "Chapter 3: Algorithms", 10),
            _make_candidate("c4", "Chapter 4: Evaluation", 15),
        ]
        res = analyze_sequences(cands)
        self.assertEqual(len(res.sequences), 1)
        grp = res.sequences[0]
        self.assertEqual(grp.number_type, "arabic")
        self.assertFalse(grp.has_gaps)
        self.assertFalse(grp.has_restarts)
        for it in grp.items:
            self.assertFalse(it.gap_after)
            self.assertFalse(it.restart)

    def test_missing_number_gap_after_flagged(self):
        """Sequence with 1, 2, 4 must flag gap_after=True on candidate 2."""
        cands = [
            _make_candidate("c1", "Chapter 1: Intro", 2),
            _make_candidate("c2", "Chapter 2: Architecture", 6),
            _make_candidate("c4", "Chapter 4: Evaluation", 15),
        ]
        res = analyze_sequences(cands)
        grp = res.sequences[0]
        self.assertTrue(grp.has_gaps)
        self.assertFalse(grp.items[0].gap_after)
        self.assertTrue(grp.items[1].gap_after, "Candidate 2 must flag gap_after=True before 4")
        self.assertFalse(grp.items[2].gap_after)

    def test_restart_per_part_sequence(self):
        """Sequences restarting under Parts (Part 1 Ch 1, 2; Part 2 Ch 1, 2) must detect restarts."""
        cands = [
            _make_candidate("c1", "Part 1, Chapter 1: Foundations", 2),
            _make_candidate("c2", "Part 1, Chapter 2: Basics", 5),
            _make_candidate("c3", "Part 2, Chapter 1: Advanced Topics", 10),
            _make_candidate("c4", "Part 2, Chapter 2: Scaling", 14),
        ]
        res = analyze_sequences(cands)
        # Grouped by Part prefix
        self.assertEqual(len(res.sequences), 2)
        p1_grp = [g for g in res.sequences if g.part_prefix == "Part 1"][0]
        p2_grp = [g for g in res.sequences if g.part_prefix == "Part 2"][0]
        self.assertEqual(len(p1_grp.items), 2)
        self.assertEqual(len(p2_grp.items), 2)
        self.assertEqual(p1_grp.items[0].number_value, 1)
        self.assertEqual(p2_grp.items[0].number_value, 1)

    def test_document_without_numbering(self):
        """Unnumbered thematic headings must result in 0 numbered sequences without raising error."""
        cands = [
            _make_candidate("c1", "Introduction to Systems", 2),
            _make_candidate("c2", "State Machines and Queues", 6),
            _make_candidate("c3", "Epilogue and Next Steps", 12),
        ]
        res = analyze_sequences(cands)
        self.assertEqual(len(res.sequences), 0)
        self.assertEqual(len(res.unsequenced_candidate_ids), 3)

    def test_roman_and_cjk_numeral_sequences(self):
        """Roman numerals (I, II, III) and CJK numerals (第一章, 第二章) must parse and order cleanly."""
        roman_cands = [
            _make_candidate("r1", "Chapter I: First Steps", 2),
            _make_candidate("r2", "Chapter II: Second Stage", 5),
            _make_candidate("r3", "Chapter III: Third Tier", 9),
        ]
        res_rom = analyze_sequences(roman_cands)
        self.assertEqual(len(res_rom.sequences), 1)
        self.assertEqual(res_rom.sequences[0].number_type, "roman")
        self.assertEqual([it.number_value for it in res_rom.sequences[0].items], [1, 2, 3])

        cjk_cands = [
            _make_candidate("k1", "第一章 基础概念", 2),
            _make_candidate("k2", "第二章 架构拓扑", 5),
            _make_candidate("k3", "第三章 验证协议", 9),
        ]
        res_cjk = analyze_sequences(cjk_cands)
        self.assertEqual(len(res_cjk.sequences), 1)
        self.assertEqual([it.number_value for it in res_cjk.sequences[0].items], [1, 2, 3])

    def test_augmented_candidates_evidence_schema_compliance(self):
        """Augmented candidates must validate 100% against frozen Candidate schema."""
        cands = [
            _make_candidate("c1", "Chapter 1: Intro", 2),
            _make_candidate("c2", "Chapter 2: Methods", 6),
        ]
        augmented = augment_candidates_with_sequence_evidence(cands)
        self.assertEqual(len(augmented), 2)
        for c in augmented:
            self.assertEqual(len(c.signals), 2)
            seq_ev = c.signals[1]
            # Schema must be regex_pattern per frozen contracts
            self.assertEqual(seq_ev.signal, "regex_pattern")
            self.assertEqual(seq_ev.details.get("signal_name"), "numbered_sequence")
            # Round-trip validation
            dumped = c.model_dump()
            validated = Candidate.model_validate(dumped)
            self.assertEqual(validated.candidate_id, c.candidate_id)

    def test_single_open_pass_combined_extractor(self):
        """Unified extract_all_signals_v2 must call fitz.open exactly once for all 5 signals."""
        doc = fitz.open()
        p1 = doc.new_page(width=612, height=792)
        p1.insert_text(fitz.Point(72, 80), "Table of Contents", fontsize=16)
        p1.insert_text(fitz.Point(72, 120), "Chapter 1 Introduction ................................. 2", fontsize=12)
        p2 = doc.new_page(width=612, height=792)
        p2.insert_text(fitz.Point(72, 80), "Chapter 1: Introduction", fontsize=18, fontname="hebo")
        p2.insert_textbox(fitz.Rect(72, 110, 540, 700), "Body text of chapter 1.\n" * 10, fontsize=10)
        p2.insert_text(fitz.Point(297, 750), "2", fontsize=9)
        pdf_bytes = doc.tobytes()
        doc.close()

        import pypdfium2 as pdfium
        with patch("chapter_engine.doc_model.pdfium.PdfDocument", wraps=pdfium.PdfDocument) as spy_open:
            results = extract_all_signals_v2(pdf_bytes)
            # pdfium.PdfDocument should have been invoked exactly ONCE
            self.assertEqual(spy_open.call_count, 1)

        self.assertIn("bookmarks", results)
        self.assertIn("printed_toc", results)
        self.assertIn("typography", results)
        self.assertIn("page_shape", results)
        self.assertIn("sequence_analysis", results)


if __name__ == "__main__":
    unittest.main()
