"""tools/synth/generator.py

Deterministic PyMuPDF synthetic PDF and ground-truth label generator.
Constructs byte-identical PDF binaries and valid GoldDocumentLabel instances
for all 21 structural and layout patterns.
"""

from __future__ import annotations

import hashlib
import io
import os
import random
import sys
from typing import Any, Dict, List, Optional, Tuple

import fitz

# Ensure contracts/python/src is importable
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "python", "src")))
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from chapter_schemas import Boundary, Segment, SegmentType
from eval.schema import GoldDocumentLabel
from tools.synth.patterns import PATTERN_MAP, PatternSpec


SAMPLE_TOPICS = [
    "Algorithmic Foundations",
    "Distributed State Machines",
    "Concurrency Controls",
    "Memory Topologies",
    "Cache Invalidation Protocols",
    "Vectorized Transformations",
    "Heuristic Search Spaces",
    "Formal Verification Methods",
    "Kernel Dispatch Strategies",
    "Probabilistic Graph Models",
    "Fault-Tolerant Consensus",
    "Streaming Pipeline Graphs",
]

CJK_CHAPTER_TITLES = [
    ("第一章 基础概念与架构演进", "引言与系统全景概述"),
    ("第二章 分布式共识与容错机制", "基于状态机的副本协议"),
    ("第三章 高并发内核与内存模型", "无锁队列与向量化执行"),
    ("第四章 形式化验证与边界测试", "不变量证明与模型检验"),
    ("第五章 生产部署与观测工程", "自愈架构与全链路追踪"),
]


def _format_roman(num: int) -> str:
    """Formats 1-indexed integer to lowercase Roman numeral."""
    val = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1]
    syb = ["m", "cm", "d", "cd", "c", "xc", "l", "xl", "x", "ix", "v", "iv", "i"]
    roman_num = ""
    i = 0
    while num > 0:
        for _ in range(num // val[i]):
            roman_num += syb[i]
            num -= val[i]
        i += 1
    return roman_num or "i"


def generate_synthetic_variant(
    pattern_name: str,
    variant_idx: int,
    seed: int,
) -> Tuple[bytes, GoldDocumentLabel, Dict[str, Any]]:
    """Generates a deterministic synthetic PDF and its ground-truth GoldDocumentLabel."""
    if pattern_name not in PATTERN_MAP:
        raise ValueError(f"Unknown pattern '{pattern_name}'. Available: {list(PATTERN_MAP.keys())}")

    spec = PATTERN_MAP[pattern_name]
    pat_seed = int.from_bytes(hashlib.sha256(pattern_name.encode("utf-8")).digest()[:8], "big") % 10007
    rng = random.Random(seed * 10000 + variant_idx * 137 + pat_seed)

    # Document geometry
    page_w, page_h = 595.0, 842.0  # A4 standard points
    doc = fitz.open()

    # Fixed deterministic PDF metadata
    doc.set_metadata({
        "format": "PDF 1.4",
        "title": f"Synthetic Stress Benchmark: {pattern_name} (Variant {variant_idx:03d})",
        "author": "Antigravity Synth Subsystem",
        "subject": f"Layout Trap Benchmark: {spec.category} / {pattern_name}",
        "keywords": f"synthetic, benchmark, chapter-extraction, {pattern_name}",
        "creator": "Antigravity PyMuPDF Synth Engine",
        "producer": "PyMuPDF 1.26.5",
        "creationDate": "D:20260101000000Z",
        "modDate": "D:20260101000000Z",
    })

    # Structural parameters
    num_chapters = rng.randint(3, 5)
    pages_per_ch = rng.randint(2, 3)

    segments_data: List[Dict[str, Any]] = []
    bookmarks: List[List[Any]] = []
    current_page = 0

    # -------------------------------------------------------------------------
    # Case 1: no_structure documents (Paper / Presentation)
    # -------------------------------------------------------------------------
    if pattern_name == "no_structure":
        total_p = rng.randint(4, 8)
        is_slides = (variant_idx % 2 == 1)
        doc_type = "slides" if is_slides else "paper"

        for p_idx in range(total_p):
            p = doc.new_page(width=page_w, height=page_h)
            if is_slides:
                # Slide deck format
                p.insert_text(fitz.Point(54, 72), f"Module Overview: Slide {p_idx+1}", fontsize=18, fontname="hebo")
                p.insert_text(fitz.Point(54, 120), "• Executive System Invariant & Throughput Model", fontsize=12, fontname="helv")
                p.insert_text(fitz.Point(54, 150), "• Distributed Consensus Convergence Guarantees", fontsize=12, fontname="helv")
                p.insert_text(fitz.Point(54, 180), "• Operational Observability and Metric Telemetry", fontsize=12, fontname="helv")
            else:
                # Two-column research paper format
                if p_idx == 0:
                    p.insert_text(fitz.Point(120, 60), "Empirical Evaluation of Autonomous Agent Orchestration", fontsize=14, fontname="hebo")
                    p.insert_text(fitz.Point(220, 85), "DeepMind Systems Laboratory", fontsize=10, fontname="times-roman")
                    p.insert_text(fitz.Point(54, 120), "ABSTRACT", fontsize=10, fontname="hebo")
                    p.insert_textbox(fitz.Rect(54, 130, 541, 190), "This paper explores empirical stability models in multi-agent systems...", fontsize=9, fontname="times-roman")
                    col_top = 210
                else:
                    col_top = 60
                # Two columns of body text
                p.insert_textbox(fitz.Rect(54, col_top, 280, 780), f"Section {p_idx}.1 Analysis and Formal Rigor.\n" * 15, fontsize=9, fontname="times-roman")
                p.insert_textbox(fitz.Rect(315, col_top, 541, 780), f"Section {p_idx}.2 Architectural Boundaries.\n" * 15, fontsize=9, fontname="times-roman")

            p.insert_text(fitz.Point(297, 810), str(p_idx + 1), fontsize=9, fontname="helv")

        # Single 'other' segment covering full document per SPEC
        full_seg = Segment(
            id="seg_full",
            title="Full Document",
            segment_type="other",
            sort_order=1.0,
            start_boundary=Boundary(page_index=0, y=0.0),
            end_boundary=Boundary(page_index=total_p - 1, y=1.0),
            start_page=1,
            end_page=total_p,
            word_count=total_p * 450,
            confidence=1.0,
        )
        gold_segments = [full_seg]
        total_pages = total_p

    # -------------------------------------------------------------------------
    # Case 2: Structured documents (All other 20 patterns)
    # -------------------------------------------------------------------------
    else:
        # Determine front-matter pages (Cover, Preface, or TOC)
        has_front_matter = True
        fm_pages = 2 if pattern_name in ("offset_page_numbers", "roman_numeral_front_matter", "toc_with_offset", "front_matter_mimic", "list_of_figures", "toc_folio_mismatch") else 1
        if pattern_name == "no_toc":
            fm_pages = 1

        # Page 0: Cover / Title leaf
        p0 = doc.new_page(width=page_w, height=page_h)
        book_title = f"Compendium of Systems Engineering: Volume {variant_idx+1}"
        p0.insert_text(fitz.Point(72, 200), book_title, fontsize=18, fontname="hebo")
        p0.insert_text(fitz.Point(72, 230), "Architectural Reference Manual", fontsize=12, fontname="times-roman")
        p0.insert_text(fitz.Point(72, 700), "DeepMind Autonomous Benchmarking Series", fontsize=10, fontname="helv")
        current_page = 1

        # Front-matter page 1: Preface or TOC or List of Figures
        if fm_pages > 1:
            p_fm = doc.new_page(width=page_w, height=page_h)
            if pattern_name == "front_matter_mimic":
                p_fm.insert_text(fitz.Point(72, 90), "Preface & Foreword", fontsize=16, fontname="hebo")
                p_fm.insert_textbox(fitz.Rect(72, 120, 523, 700), "This volume presents rigorous invariants for modern software architectures...\n" * 8, fontsize=10, fontname="times-roman")
            elif pattern_name == "list_of_figures":
                p_fm.insert_text(fitz.Point(72, 90), "List of Figures", fontsize=16, fontname="hebo")
                for fig_idx in range(1, 6):
                    fig_line = f"Figure {fig_idx}.1 Structural Topology Diagram ................................. {fig_idx * 2}"
                    p_fm.insert_text(fitz.Point(72, 130 + fig_idx * 25), fig_line, fontsize=10, fontname="times-roman")
            elif pattern_name == "offset_page_numbers":
                p_fm.insert_text(fitz.Point(72, 90), "Table of Contents", fontsize=16, fontname="hebo")
                for ch_i in range(num_chapters):
                    t_line = f"Chapter {ch_i+1}: {SAMPLE_TOPICS[ch_i % len(SAMPLE_TOPICS)]} .................... {ch_i * pages_per_ch + 1}"
                    p_fm.insert_text(fitz.Point(72, 130 + ch_i * 25), t_line, fontsize=10, fontname="times-roman")
            elif pattern_name == "toc_with_offset":
                p_fm.insert_text(fitz.Point(72, 90), "Table of Contents", fontsize=16, fontname="hebo")
                # Printed TOC lists page numbers matching target page folios (physical + 1)
                for ch_i in range(num_chapters):
                    printed_num = ch_i * pages_per_ch + fm_pages + 1
                    t_line = f"Chapter {ch_i+1}: {SAMPLE_TOPICS[ch_i % len(SAMPLE_TOPICS)]} .................... {printed_num}"
                    p_fm.insert_text(fitz.Point(72, 130 + ch_i * 25), t_line, fontsize=10, fontname="times-roman")
            elif pattern_name == "toc_folio_mismatch":
                p_fm.insert_text(fitz.Point(72, 90), "Table of Contents", fontsize=16, fontname="hebo")
                # Intentionally mismatch: TOC lists ch_i * pages_per_ch + 1, but body folios are p_phys + 1 = ch_i * pages_per_ch + 3
                for ch_i in range(num_chapters):
                    t_line = f"Chapter {ch_i+1}: {SAMPLE_TOPICS[ch_i % len(SAMPLE_TOPICS)]} .................... {ch_i * pages_per_ch + 1}"
                    p_fm.insert_text(fitz.Point(72, 130 + ch_i * 25), t_line, fontsize=10, fontname="times-roman")
            elif pattern_name == "roman_numeral_front_matter":
                p_fm.insert_text(fitz.Point(72, 90), "Table of Contents", fontsize=16, fontname="hebo")
                for ch_i in range(num_chapters):
                    t_line = f"Chapter {ch_i+1}: {SAMPLE_TOPICS[ch_i % len(SAMPLE_TOPICS)]} .................... {ch_i * pages_per_ch + 1}"
                    p_fm.insert_text(fitz.Point(72, 130 + ch_i * 25), t_line, fontsize=10, fontname="times-roman")
                p_fm.insert_text(fitz.Point(297, 800), "ii", fontsize=9, fontname="times-roman")
            else:
                p_fm.insert_text(fitz.Point(72, 90), "Table of Contents", fontsize=16, fontname="hebo")
                for ch_i in range(num_chapters):
                    t_line = f"Chapter {ch_i+1}: {SAMPLE_TOPICS[ch_i % len(SAMPLE_TOPICS)]} .................... {ch_i * pages_per_ch + fm_pages + 1}"
                    p_fm.insert_text(fitz.Point(72, 130 + ch_i * 25), t_line, fontsize=10, fontname="times-roman")
            current_page = fm_pages

        # Front matter segment spanning (0, 0.0) up to first chapter start
        first_ch_page = current_page
        first_ch_y = 0.0

        # Build Chapters
        chapter_starts: List[Tuple[int, float, str, Optional[int]]] = []
        # (page_idx, y_coord, title, chapter_number)

        for ch_idx in range(num_chapters):
            ch_num = ch_idx + 1
            if pattern_name == "multilingual_headings":
                title_main, sub = CJK_CHAPTER_TITLES[ch_idx % len(CJK_CHAPTER_TITLES)]
                full_title = f"{title_main}: {sub}"
            elif pattern_name == "unnumbered_chapters":
                full_title = SAMPLE_TOPICS[ch_idx % len(SAMPLE_TOPICS)]
            elif pattern_name == "restarting_chapter_numbers":
                part_num = (ch_idx // 2) + 1
                local_ch_num = (ch_idx % 2) + 1
                full_title = f"Part {part_num}, Chapter {local_ch_num}: {SAMPLE_TOPICS[ch_idx % len(SAMPLE_TOPICS)]}"
            elif pattern_name == "part_chapter_section":
                full_title = f"Chapter {ch_num}: {SAMPLE_TOPICS[ch_idx % len(SAMPLE_TOPICS)]}"
            else:
                full_title = f"Chapter {ch_num}: {SAMPLE_TOPICS[ch_idx % len(SAMPLE_TOPICS)]}"

            # Layout variations
            ch_start_page = current_page
            ch_start_y = 0.0

            # Mid-page chapter start
            if pattern_name == "mid_page_chapter_start" and ch_idx > 0:
                # Chapter starts on lower half of previous page
                ch_start_page = current_page - 1
                ch_start_y = 0.45  # y / 842 ~ 0.45

            # Sunken chapter opener
            elif pattern_name == "sunken_chapter_opener":
                ch_start_y = 0.32  # sunken down 32% of page height

            # Compute boundary y as the top of the heading line's bounding box as a page fraction (SPEC §4.1).
            # PyMuPDF insert_text Point(x, y) is the font baseline; top of bbox is baseline - (ascender * fontsize).
            if pattern_name == "mid_page_chapter_start" and ch_idx > 0:
                heading_baseline_y = page_h * 0.45
                line_top_pt = heading_baseline_y - (1.07 * 16.0)
            elif pattern_name == "sunken_chapter_opener":
                heading_baseline_y = page_h * 0.32
                line_top_pt = heading_baseline_y - (1.07 * 16.0)
            elif pattern_name == "multilingual_headings":
                heading_baseline_y = 80.0
                line_top_pt = heading_baseline_y - 16.0
            else:
                heading_baseline_y = 80.0
                line_top_pt = heading_baseline_y - (1.07 * 16.0)

            ch_boundary_y = round(line_top_pt / page_h, 4)

            chapter_starts.append((ch_start_page, ch_boundary_y, full_title, ch_num if pattern_name != "unnumbered_chapters" else None))

            # Render chapter pages
            for p_in_ch in range(pages_per_ch):
                # If mid-page start and first page of this chapter, write to already created page
                if pattern_name == "mid_page_chapter_start" and ch_idx > 0 and p_in_ch == 0:
                    page = doc[ch_start_page]
                    heading_y = 842.0 * ch_start_y
                    page.insert_text(fitz.Point(72, heading_y), full_title, fontsize=16, fontname="hebo")
                    page.insert_textbox(
                        fitz.Rect(72, heading_y + 30, 523, 780),
                        f"Opening text for {full_title} starting mid-page.\n" * 6,
                        fontsize=10,
                        fontname="times-roman",
                    )
                    continue

                page = doc.new_page(width=page_w, height=page_h)
                p_phys = current_page
                current_page += 1

                # Running headers
                if pattern_name == "running_headers":
                    if p_phys % 2 == 0:
                        page.insert_text(fitz.Point(72, 40), book_title.upper()[:40], fontsize=8, fontname="helv")
                    else:
                        page.insert_text(fitz.Point(300, 40), full_title.upper()[:35], fontsize=8, fontname="helv")

                # Heading on opener
                if p_in_ch == 0:
                    heading_pt_y = 842.0 * ch_start_y if ch_start_y > 0 else 80.0

                    if pattern_name == "multilingual_headings":
                        page.insert_text(fitz.Point(72, heading_pt_y), full_title, fontsize=16, fontname="china-s")
                    elif pattern_name == "drop_caps":
                        # Large drop cap
                        page.insert_text(fitz.Point(72, heading_pt_y), full_title, fontsize=16, fontname="hebo")
                        page.insert_text(fitz.Point(72, heading_pt_y + 40), "T", fontsize=36, fontname="times-bold")
                        page.insert_textbox(
                            fitz.Rect(105, heading_pt_y + 15, 523, heading_pt_y + 50),
                            "his chapter addresses fundamental system invariants under asynchronous concurrency.",
                            fontsize=10,
                            fontname="times-roman",
                        )
                    else:
                        page.insert_text(fitz.Point(72, heading_pt_y), full_title, fontsize=16, fontname="hebo")

                    # Section header inside part_chapter_section
                    if pattern_name == "part_chapter_section":
                        page.insert_text(fitz.Point(72, heading_pt_y + 40), f"{ch_num}.1 Architectural Decomposition", fontsize=12, fontname="hebo")
                        body_top = heading_pt_y + 65
                    else:
                        body_top = heading_pt_y + 40
                else:
                    body_top = 70.0

                # Two column layout
                if pattern_name == "two_column":
                    page.insert_textbox(fitz.Rect(54, body_top, 280, 780), f"Body paragraph column A on page {p_phys+1}.\n" * 8, fontsize=9, fontname="times-roman")
                    page.insert_textbox(fitz.Rect(315, body_top, 541, 780), f"Body paragraph column B on page {p_phys+1}.\n" * 8, fontsize=9, fontname="times-roman")
                else:
                    page.insert_textbox(fitz.Rect(72, body_top, 523, 780), f"Detailed architectural documentation paragraph on physical page {p_phys+1}.\n" * 10, fontsize=10, fontname="times-roman")

                # Pagination footers
                if pattern_name == "opener_no_page_number" and p_in_ch == 0:
                    pass  # Suppress page number on chapter opener
                elif pattern_name == "offset_page_numbers":
                    # Physical page printed as offset (e.g. p_phys - 1)
                    printed_val = max(1, p_phys - fm_pages + 1)
                    page.insert_text(fitz.Point(297, 805), str(printed_val), fontsize=9, fontname="helv")
                elif pattern_name == "roman_numeral_front_matter":
                    printed_val = p_phys - fm_pages + 1
                    page.insert_text(fitz.Point(297, 805), str(printed_val), fontsize=9, fontname="times-roman")
                elif pattern_name == "per_chapter_numbering":
                    page.insert_text(fitz.Point(297, 805), f"{ch_num}-{p_in_ch+1}", fontsize=9, fontname="courier")
                else:
                    page.insert_text(fitz.Point(297, 805), str(p_phys + 1), fontsize=9, fontname="helv")

            # Bookmarks
            if pattern_name == "no_bookmarks":
                pass
            elif pattern_name == "wrong_bookmarks":
                # Intentionally wrong target page (off by 1 or 2)
                wrong_target = max(1, ch_start_page - 1)
                bookmarks.append([1, full_title, wrong_target])
            else:
                bookmarks.append([1, full_title, ch_start_page + 1])

        # Set bookmarks if applicable
        if bookmarks:
            doc.set_toc(bookmarks)

        total_pages = doc.page_count

        # Build contiguous, perfectly framed GoldDocumentLabel segments
        gold_segments: List[Segment] = []

        # Segment 0: Front matter
        first_cp, first_cy, _, _ = chapter_starts[0]
        fm_seg = Segment(
            id="seg_front_matter",
            title="Front Matter",
            segment_type="front_matter",
            sort_order=1.0,
            start_boundary=Boundary(page_index=0, y=0.0),
            end_boundary=Boundary(page_index=first_cp, y=first_cy),
            start_page=1,
            end_page=first_cp + 1,
            word_count=400,
            confidence=1.0,
        )
        gold_segments.append(fm_seg)

        # Chapter segments
        for i, (cp, cy, title, c_num) in enumerate(chapter_starts):
            if i + 1 < len(chapter_starts):
                next_cp, next_cy, _, _ = chapter_starts[i + 1]
            else:
                next_cp, next_cy = total_pages - 1, 1.0

            seg = Segment(
                id=f"seg_ch_{i+1}",
                title=title,
                segment_type="chapter",
                sort_order=float(i + 2),
                start_boundary=Boundary(page_index=cp, y=cy),
                end_boundary=Boundary(page_index=next_cp, y=next_cy),
                start_page=cp + 1,
                end_page=next_cp + 1,
                word_count=(next_cp - cp + 1) * 550,
                confidence=1.0,
            )
            gold_segments.append(seg)

    # Serialize PDF to byte-identical buffer
    buf = io.BytesIO()
    doc.save(buf, clean=True, deflate=True, garbage=4, no_new_id=1)
    doc.close()
    pdf_bytes = buf.getvalue()
    pdf_sha256 = hashlib.sha256(pdf_bytes).hexdigest()

    # Construct and validate GoldDocumentLabel
    gold_label = GoldDocumentLabel.model_validate({
        "pdf_sha256": pdf_sha256,
        "source": f"synth:{pattern_name}",
        "license": "CC0-1.0",
        "doc_type": spec.doc_type,
        "scanned": False,
        "language": spec.language,
        "script": spec.script,
        "page_count": total_pages,
        "segments": [s.model_dump() for s in gold_segments],
        "label_quality": "synthetic",
        "annotator": "tools.synth.generator",
        "date": "2026-11-22",
    })

    parameters = {
        "variant_idx": variant_idx,
        "seed": seed,
        "pattern": pattern_name,
        "category": spec.category,
        "page_count": total_pages,
        "segment_count": len(gold_segments),
        "doc_type": spec.doc_type,
    }

    return pdf_bytes, gold_label, parameters
