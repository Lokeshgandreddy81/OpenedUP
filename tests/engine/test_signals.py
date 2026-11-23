"""
tests.engine.test_signals

Unit tests for Chapter Engine candidate signals:
- Bookmarks / outline signal (chapter_engine.signals.bookmarks)
- Printed-TOC signal (chapter_engine.signals.printed_toc)
- Unified extractor and single-open verification (chapter_engine.signals.extract_all_signals)
"""

from __future__ import annotations

import io
import json
import os
import subprocess
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

import fitz

from chapter_engine.doc_model import DocModel
from chapter_engine.headers_footers import HeaderFooterModel
from chapter_engine.page_map import PageMapModel
from chapter_engine.signals.bookmarks import extract_bookmarks
from chapter_engine.signals.printed_toc import extract_printed_toc
from chapter_engine.signals import extract_all_signals


class TestBookmarkSignal(unittest.TestCase):
    """Tests for outline / bookmark signal extraction."""

    def test_bookmarks_normal(self):
        """Normal outline with valid pages and hierarchy levels."""
        doc = fitz.open()
        for _ in range(5):
            doc.new_page()

        toc = [
            [1, "Chapter 1: Foundations", 1],
            [2, "Section 1.1: Background", 2],
            [1, "Chapter 2: Methods", 4],
        ]
        doc.set_toc(toc)

        cands = extract_bookmarks(doc)
        self.assertEqual(len(cands), 3)

        self.assertEqual(cands[0].title, "Chapter 1: Foundations")
        self.assertEqual(cands[0].candidate_page_index, 0)
        self.assertEqual(cands[0].detected_level, 1)
        self.assertGreaterEqual(cands[0].confidence, 0.90)
        self.assertEqual(cands[0].signals[0].signal, "outline_bookmark")

        self.assertEqual(cands[1].title, "Section 1.1: Background")
        self.assertEqual(cands[1].candidate_page_index, 1)
        self.assertEqual(cands[1].detected_level, 2)

        self.assertEqual(cands[2].title, "Chapter 2: Methods")
        self.assertEqual(cands[2].candidate_page_index, 3)
        self.assertEqual(cands[2].detected_level, 1)

    def test_bookmarks_pointing_to_wrong_pages(self):
        """Outline pointing to out-of-range page numbers."""
        doc = fitz.open()
        for _ in range(3):
            doc.new_page()

        # Page 99 in a 3-page document (clamped to 2, flagged dest_out_of_range)
        raw_toc = [
            [1, "Chapter 1", 1],
            [1, "Chapter 2", 99],
        ]

        cands = extract_bookmarks(raw_toc, total_pages=3)
        self.assertEqual(len(cands), 2)
        self.assertEqual(cands[1].candidate_page_index, 2)
        evidence = cands[1].signals[0]
        self.assertIn("dest_out_of_range", evidence.details["anomalies"])
        self.assertLessEqual(cands[1].confidence, 0.20)

    def test_bookmarks_no_outline(self):
        """Document with zero bookmarks returns empty list."""
        doc = fitz.open()
        doc.new_page()
        cands = extract_bookmarks(doc)
        self.assertEqual(cands, [])

    def test_bookmarks_corrupt_entries(self):
        """Corrupt or malformed TOC entries handled without crashing."""
        raw_toc = [
            ["invalid", "Bad Level", 1],  # Invalid level
            [1, "Valid", "bad_page"],     # Invalid page
            [1, "Valid Chapter", 2],      # Valid
            None,                         # Non-list
            [1],                          # Incomplete tuple
        ]
        cands = extract_bookmarks(raw_toc, total_pages=5)
        self.assertEqual(len(cands), 1)
        self.assertEqual(cands[0].title, "Valid Chapter")

    def test_bookmarks_suspicious_all_same_page(self):
        """All entries pointing to the exact same page flagged as all_same_page."""
        raw_toc = [
            [1, "Chapter 1", 1],
            [1, "Chapter 2", 1],
            [1, "Chapter 3", 1],
        ]
        cands = extract_bookmarks(raw_toc, total_pages=10)
        self.assertEqual(len(cands), 3)
        for c in cands:
            self.assertIn("all_same_page", c.signals[0].details["anomalies"])
            self.assertLessEqual(c.confidence, 0.20)

    def test_bookmarks_suspicious_level_jump(self):
        """Level jumping from 1 to 3 flagged as level_jump."""
        raw_toc = [
            [1, "Chapter 1", 1],
            [3, "Subsection Deep", 2],
        ]
        cands = extract_bookmarks(raw_toc, total_pages=5)
        self.assertEqual(len(cands), 2)
        self.assertIn("level_jump", cands[1].signals[0].details["anomalies"])

    def test_bookmarks_suspicious_untitled(self):
        """Empty or whitespace title flagged as untitled_entry."""
        raw_toc = [
            [1, "   ", 1],
        ]
        cands = extract_bookmarks(raw_toc, total_pages=5)
        self.assertEqual(len(cands), 1)
        self.assertEqual(cands[0].title, "[Untitled]")
        self.assertIn("untitled_entry", cands[0].signals[0].details["anomalies"])

    def test_bookmarks_suspicious_duplicate_titles(self):
        """Repeated duplicate titles flagged as duplicate_title."""
        raw_toc = [
            [1, "Introduction", 1],
            [1, "Introduction", 3],
        ]
        cands = extract_bookmarks(raw_toc, total_pages=5)
        self.assertEqual(len(cands), 2)
        self.assertIn("duplicate_title", cands[0].signals[0].details["anomalies"])
        self.assertIn("duplicate_title", cands[1].signals[0].details["anomalies"])


class TestPrintedTocSignal(unittest.TestCase):
    """Tests for printed Table of Contents signal extraction."""

    def test_printed_toc_single_page(self):
        """Standard single-page TOC with dot leaders and Arabic page numbers."""
        doc = fitz.open()
        p0 = doc.new_page()
        p0.insert_text((72, 80), "Contents", fontsize=18)
        p0.insert_text((72, 130), "Chapter 1: Algorithmic Foundations .................... 2", fontsize=11)
        p0.insert_text((72, 160), "Chapter 2: Distributed Systems ........................ 3", fontsize=11)

        p1 = doc.new_page()
        p1.insert_text((72, 100), "Chapter 1: Algorithmic Foundations", fontsize=16)
        p1.insert_text((72, 720), "2", fontsize=10)

        p2 = doc.new_page()
        p2.insert_text((72, 100), "Chapter 2: Distributed Systems", fontsize=16)
        p2.insert_text((72, 720), "3", fontsize=10)

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)

        cands = extract_printed_toc(model, pm)
        self.assertEqual(len(cands), 2)

        self.assertEqual(cands[0].title, "Chapter 1: Algorithmic Foundations")
        self.assertEqual(cands[0].candidate_page_index, 1)
        self.assertEqual(cands[0].detected_level, 1)
        self.assertGreaterEqual(cands[0].confidence, 0.85)

        self.assertEqual(cands[1].title, "Chapter 2: Distributed Systems")
        self.assertEqual(cands[1].candidate_page_index, 2)
        self.assertEqual(cands[1].detected_level, 1)

    def test_printed_toc_multi_page(self):
        """Multi-page TOC spanning across two consecutive pages."""
        doc = fitz.open()
        # Page 0: TOC page 1
        p0 = doc.new_page()
        p0.insert_text((72, 80), "Table of Contents", fontsize=18)
        p0.insert_text((72, 120), "Chapter 1: Foundations ................................ 3", fontsize=11)
        p0.insert_text((72, 150), "Chapter 2: Architecture ............................... 4", fontsize=11)

        # Page 1: TOC page 2
        p1 = doc.new_page()
        p1.insert_text((72, 120), "Chapter 3: Verification ............................... 5", fontsize=11)
        p1.insert_text((72, 150), "Chapter 4: Synthesis .................................. 6", fontsize=11)

        # Pages 2-5: Chapter content
        for i in range(4):
            p = doc.new_page()
            p.insert_text((72, 100), f"Chapter {i+1} Content", fontsize=16)
            p.insert_text((72, 720), str(i + 3), fontsize=10)

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)

        cands = extract_printed_toc(model, pm)
        self.assertEqual(len(cands), 4)
        titles = [c.title for c in cands]
        self.assertIn("Chapter 1: Foundations", titles)
        self.assertIn("Chapter 2: Architecture", titles)
        self.assertIn("Chapter 3: Verification", titles)
        self.assertIn("Chapter 4: Synthesis", titles)

    def test_printed_toc_roman_page_numbers(self):
        """TOC with Roman numeral page references in front matter."""
        doc = fitz.open()
        p0 = doc.new_page()
        p0.insert_text((72, 80), "Table of Contents", fontsize=18)
        p0.insert_text((72, 120), "Foreword .............................................. iii", fontsize=11)
        p0.insert_text((72, 150), "Preface ............................................... v", fontsize=11)
        p0.insert_text((72, 180), "Chapter 1: Start ...................................... 1", fontsize=11)

        # Page 1: Foreword (folio iii)
        p1 = doc.new_page()
        p1.insert_text((72, 100), "Foreword", fontsize=16)
        p1.insert_text((72, 720), "iii", fontsize=10)

        # Page 2: Preface (folio v)
        p2 = doc.new_page()
        p2.insert_text((72, 100), "Preface", fontsize=16)
        p2.insert_text((72, 720), "v", fontsize=10)

        # Page 3: Chapter 1 (folio 1)
        p3 = doc.new_page()
        p3.insert_text((72, 100), "Chapter 1: Start", fontsize=16)
        p3.insert_text((72, 720), "1", fontsize=10)

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)

        cands = extract_printed_toc(model, pm)
        self.assertEqual(len(cands), 3)
        self.assertEqual(cands[0].title, "Foreword")
        self.assertEqual(cands[0].candidate_page_index, 1)
        self.assertEqual(cands[1].title, "Preface")
        self.assertEqual(cands[1].candidate_page_index, 2)
        self.assertEqual(cands[2].title, "Chapter 1: Start")
        self.assertEqual(cands[2].candidate_page_index, 3)

    def test_printed_toc_wrapped_titles(self):
        """TOC entries where the chapter title wraps across two lines before the page number."""
        doc = fitz.open()
        p0 = doc.new_page()
        p0.insert_text((72, 80), "Contents", fontsize=18)
        # Line 1: unwrapped start of title
        p0.insert_text((72, 120), "Chapter 1: Comprehensive Architectural Analysis and", fontsize=11)
        # Line 2: continuation with dot leaders and page number
        p0.insert_text((72, 135), "Distributed Systems Engineering ....................... 2", fontsize=11)

        p1 = doc.new_page()
        p1.insert_text((72, 100), "Chapter 1", fontsize=16)
        p1.insert_text((72, 720), "2", fontsize=10)

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)

        cands = extract_printed_toc(model, pm)
        self.assertEqual(len(cands), 1)
        expected_title = "Chapter 1: Comprehensive Architectural Analysis and Distributed Systems Engineering"
        self.assertEqual(cands[0].title, expected_title)
        self.assertEqual(cands[0].candidate_page_index, 1)

    def test_printed_toc_list_of_figures_not_chapters(self):
        """List of Figures must emit distinct candidate kind and never be classified as chapters."""
        doc = fitz.open()
        p0 = doc.new_page()
        p0.insert_text((72, 80), "List of Figures", fontsize=18)
        p0.insert_text((72, 120), "Figure 1.1 Structural Topology Diagram ................. 3", fontsize=11)
        p0.insert_text((72, 150), "Figure 2.1 Concurrency Flow Graph ...................... 4", fontsize=11)

        p1 = doc.new_page()
        p2 = doc.new_page()

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)

        cands = extract_printed_toc(model, pm)
        self.assertGreaterEqual(len(cands), 2)

        # Assert no candidate is emitted as chapter
        for c in cands:
            kind = c.signals[0].details.get("candidate_kind")
            self.assertEqual(kind, "list_of_figures")
            self.assertEqual(c.detected_level, 99)

    def test_candidate_kind_round_trip_serialization(self):
        """Verify candidate_kind carried in Evidence.details survives serialization and model round trip."""
        doc = fitz.open()
        p0 = doc.new_page()
        p0.insert_text((72, 80), "List of Figures", fontsize=18)
        p0.insert_text((72, 120), "Figure 1.1 System Architecture ........................ 2", fontsize=11)
        doc.new_page()

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)

        cands = extract_printed_toc(model, pm)
        self.assertEqual(len(cands), 1)
        cand = cands[0]

        # In-memory assertions
        self.assertEqual(cand.signals[0].details.get("candidate_kind"), "list_of_figures")
        self.assertEqual(cand.detected_level, 99)

        # Dictionary round trip
        dumped_dict = cand.model_dump()
        rt_cand = cand.model_validate(dumped_dict)
        self.assertEqual(rt_cand.signals[0].details.get("candidate_kind"), "list_of_figures")
        self.assertEqual(rt_cand.detected_level, 99)

        # JSON round trip
        dumped_json = cand.model_dump_json()
        rt_json_cand = cand.model_validate_json(dumped_json)
        self.assertEqual(rt_json_cand.signals[0].details.get("candidate_kind"), "list_of_figures")
        self.assertEqual(rt_json_cand.detected_level, 99)

    def test_printed_toc_with_offset(self):
        """TOC in a document with offset printed folios resolves candidate physical page correctly."""
        doc = fitz.open()
        # Page 0: Cover / Title
        p0 = doc.new_page()
        p0.insert_text((72, 100), "Book Title", fontsize=20)

        # Page 1: TOC page (lists Chapter 1 on printed page 1)
        p1 = doc.new_page()
        p1.insert_text((72, 80), "Contents", fontsize=18)
        p1.insert_text((72, 120), "Chapter 1: Intro ...................................... 1", fontsize=11)

        # Page 2: Chapter 1 opener (has printed folio "1")
        p2 = doc.new_page()
        p2.insert_text((72, 100), "Chapter 1: Intro", fontsize=16)
        p2.insert_text((72, 720), "1", fontsize=10)

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)

        cands = extract_printed_toc(model, pm)
        self.assertEqual(len(cands), 1)
        self.assertEqual(cands[0].title, "Chapter 1: Intro")
        self.assertEqual(cands[0].candidate_page_index, 2)
        self.assertEqual(cands[0].signals[0].details["offset"], 1)

    def test_printed_toc_no_toc_emits_no_candidates(self):
        """Document with ordinary body text and no TOC emits zero candidates."""
        doc = fitz.open()
        for i in range(3):
            p = doc.new_page()
            p.insert_text((72, 100), f"Regular paragraph text on page {i+1}.", fontsize=11)
            p.insert_text((72, 130), "More sentences with no dot leaders or trailing numbers.", fontsize=11)

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)

        cands = extract_printed_toc(model, pm)
        self.assertEqual(cands, [])

    def test_printed_toc_cjk_titles(self):
        """TOC with Chinese and Japanese chapter titles."""
        doc = fitz.open()
        p0 = doc.new_page()
        p0.insert_text((72, 80), "目录", fontname="china-s", fontsize=18)
        p0.insert_text((72, 120), "第一章 算法与分布式系统 .................... 2", fontname="china-s", fontsize=11)
        p0.insert_text((72, 150), "第二章 数据一致性模型 ...................... 3", fontname="china-s", fontsize=11)

        p1 = doc.new_page()
        p1.insert_text((72, 100), "第一章 算法与分布式系统", fontname="china-s", fontsize=16)
        p1.insert_text((72, 720), "2", fontsize=10)

        p2 = doc.new_page()
        p2.insert_text((72, 100), "第二章 数据一致性模型", fontname="china-s", fontsize=16)
        p2.insert_text((72, 720), "3", fontsize=10)

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)

        cands = extract_printed_toc(model, pm)
        self.assertEqual(len(cands), 2)
        self.assertEqual(cands[0].title, "第一章 算法与分布式系统")
        self.assertEqual(cands[0].candidate_page_index, 1)
        self.assertEqual(cands[1].title, "第二章 数据一致性模型")
        self.assertEqual(cands[1].candidate_page_index, 2)

    def test_printed_toc_keyword_free(self):
        """TOC page detected purely from layout structure without any keyword."""
        doc = fitz.open()
        p0 = doc.new_page()
        # NO keyword heading at all! Just pure structural entries
        p0.insert_text((72, 100), "Section A: Theory ..................................... 2", fontsize=11)
        p0.insert_text((72, 130), "Section B: Implementation ............................. 3", fontsize=11)
        p0.insert_text((72, 160), "Section C: Evaluation ................................. 4", fontsize=11)

        p1 = doc.new_page()
        p1.insert_text((72, 720), "2", fontsize=10)
        p2 = doc.new_page()
        p2.insert_text((72, 720), "3", fontsize=10)
        p3 = doc.new_page()
        p3.insert_text((72, 720), "4", fontsize=10)

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)

        cands = extract_printed_toc(model, pm)
        self.assertEqual(len(cands), 3)
        self.assertEqual(cands[0].title, "Section A: Theory")
        self.assertEqual(cands[0].candidate_page_index, 1)

    def test_decimal_numbered_table_emits_zero_toc_candidates(self):
        """Regression test for B3: A page with a decimal-numbered table (1.0, 1.1) must emit 0 TOC candidates,
        while a real TOC whose page numbers follow dot leaders must still be detected."""
        doc = fitz.open()

        # Page 0: WBS decimal-numbered table (NOT a TOC)
        p0 = doc.new_page()
        p0.insert_text((72, 80), "CHAPTER 8", fontsize=16)
        p0.insert_text((72, 105), "The Work Breakdown Structure (WBS)", fontsize=14)
        p0.insert_text((72, 140), "WBS Level        Example                  Owner Type", fontsize=10)
        p0.insert_text((72, 160), "1.0              Password Reset Feature   Product / Eng Lead", fontsize=10)
        p0.insert_text((72, 180), "1.1              Backend token issuance   Engineering team", fontsize=10)
        p0.insert_text((72, 200), "1.1.1            Generate signed token    Individual engineer", fontsize=10)
        p0.insert_text((72, 220), "1.1.2            Expire token in 15m      Individual engineer", fontsize=10)
        p0.insert_text((72, 240), "1.2              Email delivery           Engineering team", fontsize=10)
        p0.insert_text((72, 260), "1.3              Frontend reset flow      Engineering team", fontsize=10)

        # Page 1: Real TOC with dot leaders
        p1 = doc.new_page()
        p1.insert_text((72, 80), "Table of Contents", fontsize=18)
        p1.insert_text((72, 120), "Chapter 1: Foundations ................................ 3", fontsize=11)
        p1.insert_text((72, 150), "Chapter 2: Methods .................................... 4", fontsize=11)

        # Page 2: Chapter 1 body
        p2 = doc.new_page()
        p2.insert_text((72, 100), "Chapter 1: Foundations", fontsize=16)
        p2.insert_text((72, 720), "3", fontsize=10)

        # Page 3: Chapter 2 body
        p3 = doc.new_page()
        p3.insert_text((72, 100), "Chapter 2: Methods", fontsize=16)
        p3.insert_text((72, 720), "4", fontsize=10)

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)

        cands = extract_printed_toc(model, pm)

        # Must detect exactly the 2 real TOC entries from Page 1
        self.assertEqual(len(cands), 2)
        self.assertEqual(cands[0].title, "Chapter 1: Foundations")
        self.assertEqual(cands[0].candidate_page_index, 2)
        self.assertEqual(cands[1].title, "Chapter 2: Methods")
        self.assertEqual(cands[1].candidate_page_index, 3)

        # Zero candidates originate from Page 0 (table page)
        for c in cands:
            origin_page = c.signals[0].details.get("toc_page_index")
            self.assertEqual(origin_page, 1, f"Candidate originated from non-TOC page {origin_page}")

    def test_chapter_vs_list_level_guard(self):
        """Guard test for Decision D1: Chapter candidates never have level 99; list candidates always do."""
        doc = fitz.open()

        # Page 0: Mixed front matter with TOC and List of Figures
        p0 = doc.new_page()
        p0.insert_text((72, 80), "Contents", fontsize=18)
        p0.insert_text((72, 120), "Chapter 1: Introduction ............................... 3", fontsize=11)
        p0.insert_text((72, 140), "Chapter 2: Core Concepts .............................. 4", fontsize=11)

        p1 = doc.new_page()
        p1.insert_text((72, 80), "List of Figures", fontsize=18)
        p1.insert_text((72, 120), "Figure 1.1 Architecture Overview ...................... 3", fontsize=11)

        p2 = doc.new_page()
        p2.insert_text((72, 720), "3", fontsize=10)

        p3 = doc.new_page()
        p3.insert_text((72, 720), "4", fontsize=10)

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)

        cands = extract_printed_toc(model, pm)
        self.assertEqual(len(cands), 3)

        chapter_cands = [c for c in cands if c.signals[0].details.get("candidate_kind") == "chapter"]
        fig_cands = [c for c in cands if c.signals[0].details.get("candidate_kind") == "list_of_figures"]

        self.assertEqual(len(chapter_cands), 2)
        self.assertEqual(len(fig_cands), 1)

        # Invariant: chapter candidates NEVER have level 99
        for c in chapter_cands:
            self.assertNotEqual(c.detected_level, 99)
            self.assertIn(c.detected_level, (1, 2, 3))

        # Invariant: list candidates ALWAYS have level 99
        for c in fig_cands:
            self.assertEqual(c.detected_level, 99)

    def test_roman_numeral_strict_validation_and_rejections(self):
        """Strict validation rejects English words ('mix', 'civil', 'did') and accepts canonical Roman ('iv', 'XII')."""
        from chapter_engine.signals.printed_toc import _validate_page_label, is_canonical_roman
        # English words must fail canonical Roman check or page bounds check
        self.assertFalse(is_canonical_roman("civil"))
        self.assertFalse(is_canonical_roman("did"))
        self.assertFalse(is_canonical_roman("word"))
        # Canonical Roman numerals must pass
        self.assertTrue(is_canonical_roman("iv"))
        self.assertTrue(is_canonical_roman("XII"))
        self.assertTrue(is_canonical_roman("ix"))
        self.assertTrue(is_canonical_roman("xiv"))

        # _validate_page_label behavior: rejects out-of-bounds numerals ('mix' = 1009) and non-numerals
        self.assertEqual(_validate_page_label("mix", 50), (None, None))
        self.assertEqual(_validate_page_label("civil", 50), (None, None))
        self.assertEqual(_validate_page_label("did", 50), (None, None))
        self.assertEqual(_validate_page_label("iv", 50), ("iv", "roman"))
        self.assertEqual(_validate_page_label("XII", 50), ("XII", "roman"))
        self.assertEqual(_validate_page_label("12", 50), ("12", "arabic"))

        # In TOC text: leaderless entry ending in English word is not treated as a page entry
        doc = fitz.open()
        p0 = doc.new_page()
        p0.insert_text((72, 80), "Contents", fontsize=18)
        p0.insert_text((72, 120), "What the Civil War did", fontsize=11)
        p0.insert_text((72, 150), "Chapter 1: Reconstruction ............................. 2", fontsize=11)
        p1 = doc.new_page()
        p1.insert_text((72, 100), "Chapter 1: Reconstruction", fontsize=16)
        p1.insert_text((72, 720), "2", fontsize=10)

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)
        cands = extract_printed_toc(model, pm)

        # 'What the Civil War did' should NOT be extracted as a candidate pointing to page 'did'
        self.assertEqual(len(cands), 1)
        self.assertEqual(cands[0].title, "Chapter 1: Reconstruction")

    def test_style_consistency_drops_subsequent_roman_after_arabic(self):
        """Style consistency: allows at most one roman -> arabic switch, drops subsequent roman numerals."""
        doc = fitz.open()
        p0 = doc.new_page()
        p0.insert_text((72, 80), "Contents", fontsize=18)
        p0.insert_text((72, 120), "Foreword .............................................. iii", fontsize=11)
        p0.insert_text((72, 140), "Introduction .......................................... v", fontsize=11)
        p0.insert_text((72, 160), "Chapter 1: Foundations ................................ 1", fontsize=11)
        p0.insert_text((72, 180), "Spurious Entry ........................................ iv", fontsize=11)
        p0.insert_text((72, 200), "Chapter 2: Methods .................................... 15", fontsize=11)

        p1 = doc.new_page()
        p1.insert_text((72, 100), "Foreword", fontsize=16)
        p1.insert_text((72, 720), "iii", fontsize=10)
        p2 = doc.new_page()
        p2.insert_text((72, 100), "Introduction", fontsize=16)
        p2.insert_text((72, 720), "v", fontsize=10)
        p3 = doc.new_page()
        p3.insert_text((72, 100), "Chapter 1: Foundations", fontsize=16)
        p3.insert_text((72, 720), "1", fontsize=10)
        p4 = doc.new_page()
        p4.insert_text((72, 100), "Chapter 2: Methods", fontsize=16)
        p4.insert_text((72, 720), "15", fontsize=10)

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)
        cands = extract_printed_toc(model, pm)

        titles = [c.title for c in cands]
        self.assertIn("Foreword", titles)
        self.assertIn("Introduction", titles)
        self.assertIn("Chapter 1: Foundations", titles)
        self.assertIn("Chapter 2: Methods", titles)
        self.assertNotIn("Spurious Entry", titles)

    def test_two_column_toc_page_level_detection(self):
        """Two-column TOC page where right-column entries get same detected_level as left-column entries."""
        doc = fitz.open()
        p0 = doc.new_page(width=612, height=792)
        p0.insert_text((72, 60), "Table of Contents", fontsize=18)
        # Column 0: Left column (base x ~ 72, indented x ~ 95)
        p0.insert_text((72, 120), "Part I: Foundations ................................... 1", fontsize=10)
        p0.insert_text((95, 140), "Chapter 1: Basic Principles ........................... 2", fontsize=10)
        p0.insert_text((72, 160), "Part II: Core Architecture ............................ 5", fontsize=10)
        # Column 1: Right column (base x ~ 320, indented x ~ 345)
        p0.insert_text((320, 120), "Part III: Distributed Systems ......................... 10", fontsize=10)
        p0.insert_text((345, 140), "Chapter 5: Distributed Core ........................... 12", fontsize=10)
        p0.insert_text((320, 160), "Part IV: Verification ................................. 20", fontsize=10)

        # Target pages
        for p_num in [1, 2, 5, 10, 12, 20]:
            p = doc.new_page(width=612, height=792)
            p.insert_text((72, 100), f"Page for {p_num}", fontsize=14)
            p.insert_text((72, 720), str(p_num), fontsize=10)

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)
        cands = extract_printed_toc(model, pm)

        cand_map = {c.title: c for c in cands}
        # Left column
        self.assertEqual(cand_map["Part I: Foundations"].detected_level, 1)
        self.assertEqual(cand_map["Chapter 1: Basic Principles"].detected_level, 2)
        # Right column: unindented should be level 1, indented should be level 2!
        self.assertEqual(cand_map["Part III: Distributed Systems"].detected_level, 1)
        self.assertEqual(cand_map["Chapter 5: Distributed Core"].detected_level, 2)

    def test_printed_toc_self_match_guard_invariant(self):
        """Self-match guard invariant: candidate evidence never matches lines on candidate's own TOC page."""
        doc = fitz.open()
        p0 = doc.new_page(width=612, height=792)
        p0.insert_text((72, 60), "Table of Contents", fontsize=18)
        p0.insert_text((72, 120), "Table of Contents ..................................... 1", fontsize=10)
        p0.insert_text((72, 150), "Chapter 1: Actual Content ............................. 2", fontsize=10)

        p1 = doc.new_page(width=612, height=792)
        p1.insert_text((72, 100), "Chapter 1: Actual Content", fontsize=16)
        p1.insert_text((72, 720), "2", fontsize=10)

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)
        cands = extract_printed_toc(model, pm)

        # For all candidates, self_matched must be False
        for c in cands:
            details = c.signals[0].details
            self.assertFalse(details["self_matched"])
            # If candidate points to page 0 (TOC page itself), heading line on page 0 must have been excluded
            if c.candidate_page_index == 0:
                self.assertGreaterEqual(details["self_page_matches_excluded"], 1)
                self.assertIsNone(details["matched_heading_line_id"])

        # Also verify on a real synthetic list-of-figures PDF (synth_153..160)
        manifest_path = Path("gold/synth/manifest.json")
        if manifest_path.exists():
            with open(manifest_path, "r", encoding="utf-8") as f:
                manifest = json.load(f)
            item = next((m for m in manifest if m["pattern"] == "list_of_figures"), None)
            if item and os.path.exists(item["pdf_path"]):
                m_lof = DocModel.from_pdf(item["pdf_path"])
                hf_lof = HeaderFooterModel.analyze(m_lof)
                pm_lof = PageMapModel.build(m_lof, hf_lof)
                cands_lof = extract_printed_toc(m_lof, pm_lof)
                for c in cands_lof:
                    dt = c.signals[0].details
                    self.assertFalse(dt["self_matched"])
                    self.assertNotEqual(dt.get("matched_heading_line_id"), "p1_l1")
                    if c.candidate_page_index == 1:
                        self.assertGreaterEqual(dt.get("self_page_matches_excluded", 0), 1)
                        self.assertIsNone(dt.get("matched_heading_line_id"))

    def test_printed_toc_self_match_guard_mutation_fails_when_bypassed(self):
        """Mutation test: bypassing _filter_target_heading_lines causes self_matched check to fail with AssertionError."""
        doc = fitz.open()
        p0 = doc.new_page(width=612, height=792)
        p0.insert_text((72, 60), "Table of Contents", fontsize=18)
        p0.insert_text((72, 120), "Table of Contents ..................................... 1", fontsize=10)
        p0.insert_text((72, 150), "Chapter 1: Actual Content ............................. 2", fontsize=10)

        p1 = doc.new_page(width=612, height=792)
        p1.insert_text((72, 100), "Chapter 1: Actual Content", fontsize=16)
        p1.insert_text((72, 720), "2", fontsize=10)

        model = DocModel.from_pdf(doc.tobytes())
        hf = HeaderFooterModel.analyze(model)
        pm = PageMapModel.build(model, hf)

        import chapter_engine.signals.printed_toc as pt_mod
        orig_filter = pt_mod._filter_target_heading_lines
        try:
            # Bypass guard filter
            pt_mod._filter_target_heading_lines = lambda lines, own_toc_page: (lines, 0)
            cands_mutant = extract_printed_toc(model, pm)
            # Find the candidate that pointed to page 0
            cand_p0 = next((c for c in cands_mutant if c.candidate_page_index == 0), None)
            self.assertIsNotNone(cand_p0)
            details = cand_p0.signals[0].details
            # Under the mutant, self_matched is True, so asserting False raises AssertionError
            with self.assertRaises(AssertionError):
                assert details["self_matched"] is False
        finally:
            pt_mod._filter_target_heading_lines = orig_filter


class TestSafetyAndDeterminism(unittest.TestCase):
    """Determinism, single-open guarantee, and network safety tests."""

    def test_single_open_for_both_signals(self):
        """Verify that fitz.open is invoked exactly once when extracting both signals."""
        doc = fitz.open()
        p0 = doc.new_page()
        p0.insert_text((72, 80), "Contents", fontsize=18)
        p0.insert_text((72, 120), "Chapter 1 ............................................. 2", fontsize=11)
        doc.new_page()
        doc.set_toc([[1, "Chapter 1", 2]])
        pdf_bytes = doc.tobytes()

        import pypdfium2 as pdfium
        real_open = pdfium.PdfDocument
        open_count = 0

        def spy_open(*args, **kwargs):
            nonlocal open_count
            open_count += 1
            return real_open(*args, **kwargs)

        with patch("chapter_engine.doc_model.pdfium.PdfDocument", side_effect=spy_open):
            signals = extract_all_signals(pdf_bytes)

        self.assertEqual(open_count, 1, f"Expected exactly 1 pdfium.PdfDocument call, got {open_count}")
        self.assertEqual(len(signals["bookmarks"]), 1)
        self.assertEqual(len(signals["printed_toc"]), 1)

    def test_signals_determinism(self):
        """Verify byte-identical JSON output across runs."""
        doc = fitz.open()
        p0 = doc.new_page()
        p0.insert_text((72, 80), "Contents", fontsize=18)
        p0.insert_text((72, 120), "Chapter 1: Intro ...................................... 2", fontsize=11)
        p0.insert_text((72, 150), "Chapter 2: Methods .................................... 3", fontsize=11)
        p1 = doc.new_page()
        p1.insert_text((72, 720), "2", fontsize=10)
        p2 = doc.new_page()
        p2.insert_text((72, 720), "3", fontsize=10)
        doc.set_toc([[1, "Chapter 1: Intro", 2], [1, "Chapter 2: Methods", 3]])
        pdf_bytes = doc.tobytes()

        res1 = extract_all_signals(pdf_bytes)
        json1 = json.dumps([c.model_dump() for c in res1["bookmarks"] + res1["printed_toc"]], sort_keys=True, indent=2)

        res2 = extract_all_signals(pdf_bytes)
        json2 = json.dumps([c.model_dump() for c in res2["bookmarks"] + res2["printed_toc"]], sort_keys=True, indent=2)

        self.assertEqual(json1, json2)

    def test_no_network_or_llm_imports(self):
        """Verify chapter_engine/signals has zero network or LLM imports."""
        signals_dir = os.path.join(os.path.dirname(__file__), "..", "..", "chapter_engine", "signals")
        disallowed = ["urllib", "requests", "httpx", "socket", "http.client", "aiohttp", "openai", "anthropic"]

        for root, _, files in os.walk(signals_dir):
            for file in files:
                if file.endswith(".py"):
                    full_path = os.path.join(root, file)
                    with open(full_path, "r", encoding="utf-8") as f:
                        content = f.read()
                    for term in disallowed:
                        self.assertNotIn(f"import {term}", content, f"Disallowed import {term} in {file}")
                        self.assertNotIn(f"from {term}", content, f"Disallowed import from {term} in {file}")

    def test_caption_regex_table_of_contents_not_caption(self):
        """Fix for defect N1 and regression: caption regex correctly matches captions and rejects TOC/words."""
        from chapter_engine.signals.typography import _is_caption
        # Positives
        self.assertTrue(_is_caption("Table 3"))
        self.assertTrue(_is_caption("Table 3.1"))
        self.assertTrue(_is_caption("Table A-2"))
        self.assertTrue(_is_caption("Table 3.1 Results"))
        self.assertTrue(_is_caption("Table II"))
        self.assertTrue(_is_caption("TABLE IV: Results"))
        self.assertTrue(_is_caption("Figure IV"))
        self.assertTrue(_is_caption("Fig. 3a"))
        self.assertTrue(_is_caption("Figure 12a Layout"))
        self.assertTrue(_is_caption("Table A1"))
        self.assertTrue(_is_caption("Table B2 Summary"))
        self.assertTrue(_is_caption("Figure 1:"))
        self.assertTrue(_is_caption("Listing 4"))
        self.assertTrue(_is_caption("Chart 2"))
        self.assertTrue(_is_caption("Table 1-2"))
        # Negatives
        self.assertFalse(_is_caption("Table of Contents"))
        self.assertFalse(_is_caption("Table of Figures"))
        self.assertFalse(_is_caption("Tables and Figures"))
        self.assertFalse(_is_caption("Table Mix"))
        self.assertFalse(_is_caption("Table Did"))
        self.assertFalse(_is_caption("Figure Did"))


if __name__ == "__main__":
    unittest.main()
