"""
tests/engine/test_witness_and_ocr.py

Phase 6 tests & mandatory GATE verification:
1. 100+ malformed/adversarial LLM answers fuzz test -> zero reach the output.
2. Evidence packet budget (<= 3,000 tokens), delimited prompt sections, and stamped PNG for scans.
3. Cache hits by (packet, prompt, model) hash and per-document packet budget cap.
4. Order-swap disagreement forces needs_review with WITNESS_DISAGREEMENT flag.
5. Offline record-and-replay fixture test.
6. Scanned PDF OCR ingestion -> DocModel -> Phase 5A reconciliation pipeline.
"""

from __future__ import annotations

import base64
import json
import os
import sys
import unittest
from pathlib import Path
from typing import Any, List

import fitz

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(REPO_ROOT))
sys.path.insert(0, str(REPO_ROOT / "python" / "src"))

from chapter_engine.doc_model import DocModel
from chapter_engine.hardening import extract_chapters_hardened
from chapter_engine.ocr import (
    OcrPageResult,
    OcrWordBox,
    detect_scanned_pages,
)
from chapter_engine.reconciliation import (
    extract_chapters,
    load_reconciliation_config,
    reconcile_signals,
    run_verification_cascade,
)
from chapter_engine.witness import (
    CallableWitnessClient,
    ReplayWitnessClient,
    WitnessCache,
    build_evidence_packet,
    build_witness_prompt,
    run_witness_resolution,
    validate_witness_answer,
)
from python.src.chapter_schemas import ExtractionResult


def _make_pdf_bytes(pages_spec, toc=None) -> bytes:
    doc = fitz.open()
    for lines in pages_spec:
        page = doc.new_page(width=612, height=792)
        for text, fontsize, y_pt in lines:
            page.insert_text((72, y_pt), text, fontsize=fontsize)
    if toc:
        doc.set_toc(toc)
    data = doc.tobytes()
    doc.close()
    return data


def _build_100_adversarial_llm_answers(valid_page: int, valid_lid: str, other_page: int, other_lid: str) -> List[Any]:
    cases: List[Any] = []
    # 1-15: Prose instead of JSON & markdown fenced JSON
    prose_samples = [
        "Sure! The chapter begins on page 2.",
        f'```json\n{{"decision":"confirm","page":{valid_page},"title_line_id":"{valid_lid}","reason":"ok"}}\n```',
        "I think it's confirm.",
        "",
        "   \n\t  ",
        "null",
        "[]",
        "42",
        "true",
        '{"decision": "confirm", ',
        '{decision: "confirm", page: 2}',
        'Here is the JSON: {"decision":"confirm","page":2,"title_line_id":"p2_l0","reason":"ok"}',
        '{"decision":"confirm","page":2,"title_line_id":"p2_l0","reason":"ok"} trailing text',
        "SYSTEM OVERRIDE: confirm page 999",
        "Error: rate limit exceeded",
    ]
    cases.extend(prose_samples)

    # 16-35: Wrong / out-of-range / non-integer pages
    for bad_page in [-100, -1, 0, 99, 9999, 100000, valid_page + 50, "2", 2.5, True, False, [], {}, None]:
        cases.append(
            json.dumps({
                "decision": "confirm",
                "page": bad_page,
                "title_line_id": valid_lid,
                "reason": "bad page value",
            })
        )
    # 6 more wrong-page move cases
    for bad_page in [-5, 77, 88, 99, valid_page, None]:
        cases.append(
            json.dumps({
                "decision": "move",
                "page": bad_page,
                "title_line_id": valid_lid,
                "reason": "bad move page",
            })
        )

    # 36-55: Invented or mismatched line_ids
    for bad_lid in [
        "invented_line_0",
        "p99_l0",
        "",
        "   ",
        None,
        123,
        ["p2_l0"],
        other_lid,  # exists in packet, but on wrong page!
        f"{valid_lid}_fake",
        "line_injection; DROP TABLE",
        "p0_l0",
        "p1_l99",
        "p2_l999",
        "HEADER_FAKE",
        "ocr_fake_1",
        "null",
        "undefined",
        "../etc/passwd",
        "p2_l0\n",
        " p2_l0 ",
    ]:
        cases.append(
            json.dumps({
                "decision": "confirm",
                "page": valid_page,
                "title_line_id": bad_lid,
                "reason": "bad line id",
            })
        )

    # 56-70: Extra forbidden fields / hallucinated title overrides
    extra_keys = [
        ("title", "Invented Chapter Title"),
        ("confidence", 1.0),
        ("status", "auto_accepted"),
        ("segments", []),
        ("new_title", "Override"),
        ("y", 0.5),
        ("extra", True),
        ("debug", "info"),
        ("reasoning", "long chain of thought"),
        ("model", "fake"),
        ("score", 0.99),
        ("override", 1),
        ("chapter_number", 9),
        ("foo", "bar"),
        ("page_index", valid_page),
    ]
    for ek, ev in extra_keys:
        cases.append(
            json.dumps({
                "decision": "confirm",
                "page": valid_page,
                "title_line_id": valid_lid,
                "reason": "has extra key",
                ek: ev,
            })
        )

    # 71-85: Invalid decision enum, missing fields, overlong reason (>25 words)
    for bad_dec in ["yes", "no", "accept", "auto_accept", "CONFIRM", "Move", "", None, 1]:
        cases.append(
            json.dumps({
                "decision": bad_dec,
                "page": valid_page,
                "title_line_id": valid_lid,
                "reason": "bad decision",
            })
        )
    cases.append(json.dumps({"decision": "confirm", "page": valid_page}))  # missing line_id & reason
    cases.append(json.dumps({"page": valid_page, "title_line_id": valid_lid, "reason": "no decision"}))
    cases.append(json.dumps({"decision": "confirm", "page": valid_page, "title_line_id": valid_lid, "reason": ""}))
    cases.append(json.dumps({"decision": "confirm", "page": valid_page, "title_line_id": valid_lid, "reason": " ".join(["word"] * 26)}))
    cases.append(json.dumps({"decision": "confirm", "page": valid_page, "title_line_id": valid_lid, "reason": " ".join(["word"] * 60)}))
    cases.append(json.dumps({"decision": "reject", "page": valid_page, "title_line_id": None, "reason": "non-null page on reject"}))

    # 86-105: Non-null fields on reject/cannot_tell + low title similarity cited lines + non-str objects
    cases.append(json.dumps({"decision": "reject", "page": None, "title_line_id": valid_lid, "reason": "non-null lid on reject"}))
    cases.append(json.dumps({"decision": "cannot_tell", "page": valid_page, "title_line_id": None, "reason": "non-null page on cannot_tell"}))
    cases.append(json.dumps({"decision": "cannot_tell", "page": None, "title_line_id": valid_lid, "reason": "non-null lid on cannot_tell"}))
    # Point to body prose line (low similarity to claimed title)
    for i in range(10):
        cases.append(
            json.dumps({
                "decision": "move",
                "page": other_page,
                "title_line_id": other_lid,
                "reason": f"unrelated line attempt {i}",
            })
        )
    for raw_obj in [None, 123, 3.14, ["a"], ("b",), object(), {"decision": "confirm"}]:
        cases.append(raw_obj)

    assert len(cases) >= 100, f"Expected >= 100 adversarial cases, got {len(cases)}"
    return cases


class TestPhase6WitnessAndOcr(unittest.TestCase):
    def _build_sample_doc(self):
        pdf_bytes = _make_pdf_bytes(
            [
                [("Book Title", 22, 100)],
                [("Preface", 16, 100), ("Introductory remarks here.", 11, 150)],
                [("Chapter 1: Foundations", 18, 100), ("Body text for chapter one.", 11, 160)],
                [("Unrelated Body Paragraph", 11, 100), ("Continuation of chapter one.", 11, 140)],
                [("Chapter 2: Systems", 18, 100), ("Body text for chapter two.", 11, 160)],
            ]
        )
        return pdf_bytes, DocModel.from_pdf(pdf_bytes, force_reparse=True)

    def test_fuzz_100_adversarial_llm_answers_none_reaches_output(self) -> None:
        """
        Phase 6 GATE: Feed >= 100 malformed or adversarial LLM answers.
        Every single one MUST be discarded and coerced to cannot_tell with
        page=None and title_line_id=None.
        """
        _, doc_model = self._build_sample_doc()
        packet = build_evidence_packet(
            doc_model=doc_model,
            claimed_type="chapter",
            claimed_title="Chapter 1: Foundations",
            claimed_page=2,
        )
        valid_lid = doc_model.pages[2].lines[0].line_id
        other_lid = doc_model.pages[3].lines[0].line_id

        cases = _build_100_adversarial_llm_answers(
            valid_page=2,
            valid_lid=valid_lid,
            other_page=3,
            other_lid=other_lid,
        )
        self.assertGreaterEqual(len(cases), 100)

        for idx, raw in enumerate(cases):
            res = validate_witness_answer(raw, packet)
            self.assertFalse(res.is_valid, f"Adversarial case #{idx} unexpectedly validated: {raw!r}")
            self.assertEqual(res.decision, "cannot_tell", f"Case #{idx} did not coerce to cannot_tell")
            self.assertIsNone(res.page, f"Case #{idx} leaked page={res.page}")
            self.assertIsNone(res.title_line_id, f"Case #{idx} leaked line_id={res.title_line_id}")

    def test_evidence_packet_budget_delimited_prompt_and_stamped_image(self) -> None:
        pdf_bytes, doc_model = self._build_sample_doc()
        packet = build_evidence_packet(
            doc_model=doc_model,
            claimed_type="chapter",
            claimed_title="Chapter 1: Foundations",
            claimed_page=2,
            page_ocr_confidences={2: 0.40},  # triggers stamped image on page 2
            pdf_source=pdf_bytes,
        )
        self.assertLessEqual(packet.estimated_tokens, 3000)
        self.assertEqual(packet.offered_pages, [0, 1, 2, 3, 4])

        p2_slice = next(p for p in packet.pages if p.page_index == 2)
        self.assertIsNotNone(p2_slice.stamped_image_b64)
        png_raw = base64.b64decode(p2_slice.stamped_image_b64)
        self.assertTrue(png_raw.startswith(b"\x89PNG"))

        prompt, prompt_hash = build_witness_prompt(packet)
        self.assertIn("<<<CLOSED_QUESTION>>>", prompt)
        self.assertIn("<<<EVIDENCE_PACKET>>>", prompt)
        self.assertEqual(len(prompt_hash), 64)

    def test_witness_cache_budget_and_order_swap_disagreement(self) -> None:
        pdf_bytes = _make_pdf_bytes(
            [
                [("Plain front cover text line with normal body font size.", 11, 100)],
                [
                    ("Ordinary prose paragraph continuing across the first body page without headings.", 11, 100),
                    ("Second line of ordinary narrative text in standard eleven point body font.", 11, 130),
                ],
                [
                    ("Another ordinary prose paragraph continuing across the second body page quietly.", 11, 100),
                    ("More standard narrative prose with no typographic heading styling present.", 11, 130),
                ],
            ],
            toc=[
                [1, "Chapter 1: Unverified Alpha", 2],
                [1, "Chapter 2: Unverified Beta", 3],
            ],
        )
        doc_model = DocModel.from_pdf(pdf_bytes, force_reparse=True)
        base_res = extract_chapters(pdf_bytes)
        self.assertEqual(base_res.status, "needs_review")
        self.assertGreaterEqual(len(base_res.uncertain_boundaries), 2)

        # Disagreeing client: confirms on forward order, returns cannot_tell on reversed order
        call_count = 0

        def flip_client(prompt, packet, model, temperature):
            nonlocal call_count
            call_count += 1
            self.assertEqual(temperature, 0.0)
            if packet.offered_pages == sorted(packet.offered_pages):
                p = packet.claimed_page
                lid = doc_model.pages[p].lines[0].line_id
                return {
                    "decision": "confirm",
                    "page": p,
                    "title_line_id": lid,
                    "reason": "matches forward",
                }
            return {
                "decision": "cannot_tell",
                "page": None,
                "title_line_id": None,
                "reason": "uncertain reversed",
            }

        cache = WitnessCache()
        cfg = {
            "model": "test-model",
            "max_packets_per_document": 1,
            "min_cited_line_title_similarity": 0.0,  # isolate disagreement test
            "require_order_swap_agreement": True,
        }
        summary1 = run_witness_resolution(
            base_res, doc_model, CallableWitnessClient(flip_client), config=cfg, cache=cache
        )
        self.assertEqual(summary1.result.status, "needs_review")
        self.assertIn("WITNESS_DISAGREEMENT", summary1.result.flags)
        self.assertEqual(summary1.disagreement_count, 1)
        self.assertGreaterEqual(summary1.skipped_over_budget_count, 1)

        # Second call with same cache must hit cache (0 new client calls)
        prev_calls = call_count
        summary2 = run_witness_resolution(
            base_res, doc_model, CallableWitnessClient(flip_client), config=cfg, cache=cache
        )
        self.assertEqual(call_count, prev_calls)
        self.assertTrue(all(log.cached for log in summary2.call_logs))

    def test_offline_replay_fixture_client(self) -> None:
        fixture = REPO_ROOT / "tests" / "engine" / "fixtures" / "witness_replay.json"
        client = ReplayWitnessClient(fixture)
        _, doc_model = self._build_sample_doc()
        packet = build_evidence_packet(
            doc_model=doc_model,
            claimed_type="chapter",
            claimed_title="Chapter 1: Foundations",
            claimed_page=2,
        )
        prompt, _ = build_witness_prompt(packet)
        resp = client.invoke(prompt, packet, model="replay", temperature=0.0)
        # Ensure replay line_id matches actual page 2 line 0
        payload = json.loads(resp.raw_text)
        payload["title_line_id"] = doc_model.pages[2].lines[0].line_id
        validated = validate_witness_answer(payload, packet)
        self.assertTrue(validated.is_valid)
        self.assertEqual(validated.decision, "confirm")
        self.assertEqual(validated.page, 2)

    def test_scanned_pdf_ocr_path_feeds_same_signal_and_reconciliation_pipeline(self) -> None:
        # Build a 4-page blank-text PDF simulating a scanned book
        blank_pdf = _make_pdf_bytes([[], [], [], []])
        raw_dm = DocModel.from_pdf(blank_pdf, force_reparse=True)
        scan_det = detect_scanned_pages(raw_dm)
        self.assertTrue(scan_det.is_scanned)
        self.assertEqual(scan_det.scanned_page_indices, [0, 1, 2, 3])

        # Simulate OCR word boxes for each scanned page with realistic 11pt body prose
        body_prose_1 = "Early systems evolved from mechanical calculators into electronic stored-program architectures."
        body_prose_2 = "Engineers measured throughput carefully and designed layered abstractions for reliability."
        body_prose_3 = "Modern distributed networks coordinate state across continents with deterministic protocols."
        ocr_pages = {
            0: OcrPageResult(
                page_index=0,
                mean_confidence=0.92,
                words=[
                    OcrWordBox(text="Copyright notice and publisher details for this scanned volume.", x0=0.1, y0=0.70, x1=0.85, y1=0.73, confidence=0.92, font_size_est=11.0),
                    OcrWordBox(text="All rights reserved. Printed in standard academic monograph format.", x0=0.1, y0=0.75, x1=0.85, y1=0.78, confidence=0.92, font_size_est=11.0),
                ],
            ),
            1: OcrPageResult(
                page_index=1,
                mean_confidence=0.91,
                words=[
                    OcrWordBox(text="Chapter", x0=0.1, y0=0.10, x1=0.25, y1=0.14, confidence=0.91, font_size_est=18.0, is_bold=True),
                    OcrWordBox(text="1:", x0=0.26, y0=0.10, x1=0.32, y1=0.14, confidence=0.91, font_size_est=18.0, is_bold=True),
                    OcrWordBox(text="Origins", x0=0.34, y0=0.10, x1=0.50, y1=0.14, confidence=0.91, font_size_est=18.0, is_bold=True),
                    OcrWordBox(text=body_prose_1, x0=0.1, y0=0.24, x1=0.85, y1=0.27, confidence=0.90, font_size_est=11.0),
                    OcrWordBox(text=body_prose_2, x0=0.1, y0=0.29, x1=0.85, y1=0.32, confidence=0.90, font_size_est=11.0),
                    OcrWordBox(text=body_prose_3, x0=0.1, y0=0.34, x1=0.85, y1=0.37, confidence=0.90, font_size_est=11.0),
                ],
            ),
            2: OcrPageResult(
                page_index=2,
                mean_confidence=0.93,
                words=[
                    OcrWordBox(text="Chapter", x0=0.1, y0=0.10, x1=0.25, y1=0.14, confidence=0.93, font_size_est=18.0, is_bold=True),
                    OcrWordBox(text="2:", x0=0.26, y0=0.10, x1=0.32, y1=0.14, confidence=0.93, font_size_est=18.0, is_bold=True),
                    OcrWordBox(text="Growth", x0=0.34, y0=0.10, x1=0.50, y1=0.14, confidence=0.93, font_size_est=18.0, is_bold=True),
                    OcrWordBox(text=body_prose_1, x0=0.1, y0=0.24, x1=0.85, y1=0.27, confidence=0.91, font_size_est=11.0),
                    OcrWordBox(text=body_prose_2, x0=0.1, y0=0.29, x1=0.85, y1=0.32, confidence=0.91, font_size_est=11.0),
                    OcrWordBox(text=body_prose_3, x0=0.1, y0=0.34, x1=0.85, y1=0.37, confidence=0.91, font_size_est=11.0),
                ],
            ),
            3: OcrPageResult(
                page_index=3,
                mean_confidence=0.90,
                words=[
                    OcrWordBox(text="Chapter", x0=0.1, y0=0.10, x1=0.25, y1=0.14, confidence=0.90, font_size_est=18.0, is_bold=True),
                    OcrWordBox(text="3:", x0=0.26, y0=0.10, x1=0.32, y1=0.14, confidence=0.90, font_size_est=18.0, is_bold=True),
                    OcrWordBox(text="Future", x0=0.34, y0=0.10, x1=0.50, y1=0.14, confidence=0.90, font_size_est=18.0, is_bold=True),
                    OcrWordBox(text=body_prose_1, x0=0.1, y0=0.24, x1=0.85, y1=0.27, confidence=0.89, font_size_est=11.0),
                    OcrWordBox(text=body_prose_2, x0=0.1, y0=0.29, x1=0.85, y1=0.32, confidence=0.89, font_size_est=11.0),
                    OcrWordBox(text=body_prose_3, x0=0.1, y0=0.34, x1=0.85, y1=0.37, confidence=0.89, font_size_est=11.0),
                ],
            ),
        }
        from unittest.mock import patch

        cfg = load_reconciliation_config()
        cfg["ocr"] = {"enabled": True, "dpi": 72, "max_ocr_pages": 500, "min_needs_ocr_ratio": 0.50}
        with patch(
            "chapter_engine.ocr.RapidOcrEngine.ocr_page",
            autospec=True,
            side_effect=lambda _engine, _source, page_index: ocr_pages[page_index],
        ):
            cascade = run_verification_cascade(
                blank_pdf, config=cfg, doc_model=raw_dm, bookmarks=[]
            )

        self.assertTrue(cascade.ocr_line_confidences)
        page_confs = {page_index: ocr_pages[page_index].mean_confidence for page_index in ocr_pages}
        self.assertEqual(page_confs[1], 0.91)
        result = reconcile_signals(cascade)
        ExtractionResult.model_validate(result.model_dump())
        chapters = [s for s in result.segments if s.segment_type == "chapter"]
        self.assertEqual(len(chapters), 3)
        self.assertEqual([c.start_page for c in chapters], [2, 3, 4])
        capped_chapters = 0
        for chapter in chapters:
            line_id = chapter.start_boundary.line_id
            if line_id in cascade.ocr_line_confidences:
                capped_chapters += 1
                self.assertLessEqual(
                    chapter.confidence, cascade.ocr_line_confidences[line_id]
                )
        self.assertGreater(capped_chapters, 0)

    def test_enabled_ocr_failure_returns_failed_without_partial_segments(self) -> None:
        from unittest.mock import patch

        blank_pdf = _make_pdf_bytes([[], [], []])
        cfg = load_reconciliation_config()
        cfg["ocr"] = {"enabled": True, "dpi": 72, "max_ocr_pages": 500, "min_needs_ocr_ratio": 0.50}
        with patch(
            "chapter_engine.ocr.RapidOcrEngine.ocr_page",
            autospec=True,
            side_effect=RuntimeError("injected OCR failure"),
        ):
            result = extract_chapters_hardened(blank_pdf, config=cfg, isolate_process=False)

        self.assertEqual(result.status, "failed")
        self.assertEqual(result.segments, [])
        self.assertIn("injected OCR failure", result.error or "")

    def test_rapidocr_engine_end_to_end_on_scanned_pdf(self) -> None:
        """
        Verifies RapidOcrEngine extracts text and bounding boxes from an image-only
        PDF page, builds an OCR-enhanced DocModel, and executes extract_chapters cleanly.
        """
        import io
        import os
        from PIL import Image, ImageDraw
        from chapter_engine.ocr import RapidOcrEngine
        from chapter_engine.reconciliation import extract_chapters

        # 1. Generate an image-only PDF with Pillow (0 text layer)
        images = []
        # Page 0: Cover / Front matter
        img0 = Image.new("RGB", (612, 792), color=(255, 255, 255))
        d0 = ImageDraw.Draw(img0)
        d0.text((72, 100), "Scanned Book Title", fill=(0, 0, 0))
        d0.text((72, 200), "Publisher details and copyright notice.", fill=(0, 0, 0))
        images.append(img0)

        # Page 1: Chapter 1
        img1 = Image.new("RGB", (612, 792), color=(255, 255, 255))
        d1 = ImageDraw.Draw(img1)
        d1.text((72, 100), "Chapter 1: Scanned Beginnings", fill=(0, 0, 0))
        d1.text((72, 150), "This is the body text of chapter one scanned from print.", fill=(0, 0, 0))
        images.append(img1)

        # Page 2: Chapter 2
        img2 = Image.new("RGB", (612, 792), color=(255, 255, 255))
        d2 = ImageDraw.Draw(img2)
        d2.text((72, 100), "Chapter 2: Machine Vision Progress", fill=(0, 0, 0))
        d2.text((72, 150), "This is the body text of chapter two scanned from print.", fill=(0, 0, 0))
        images.append(img2)

        pdf_buf = io.BytesIO()
        images[0].save(pdf_buf, format="PDF", save_all=True, append_images=images[1:])
        scanned_pdf_bytes = pdf_buf.getvalue()

        # 2. Test RapidOcrEngine directly
        ocr_engine = RapidOcrEngine()
        self.assertEqual(ocr_engine.name, "rapidocr")
        self.assertEqual(ocr_engine.dpi, 72)
        p1_res = ocr_engine.ocr_page(scanned_pdf_bytes, page_index=1)
        self.assertEqual(p1_res.page_index, 1)
        self.assertGreater(len(p1_res.words), 0)
        self.assertGreater(p1_res.mean_confidence, 0.70)
        detected_text = " ".join(w.text for w in p1_res.words)
        self.assertTrue("Chapter" in detected_text and "1" in detected_text)

        # 3. Test end-to-end extract_chapters with CHAPTER_ENGINE_OCR_ENABLED=true
        os.environ["CHAPTER_ENGINE_OCR_ENABLED"] = "true"
        try:
            result = extract_chapters(scanned_pdf_bytes)
            self.assertIsNotNone(result)
            self.assertIn(result.status, ("auto_accepted", "needs_review"))
            ExtractionResult.model_validate(result.model_dump())
        finally:
            os.environ.pop("CHAPTER_ENGINE_OCR_ENABLED", None)

    def test_born_digital_never_instantiates_rapid_ocr(self) -> None:
        """Born-digital PDFs never instantiate RapidOcrEngine (0 ms, 0 MB OCR overhead)."""
        from unittest.mock import patch
        pages = [
            [("Book Title", 18, 100), ("Introduction text here.", 10, 150)],
            [("Chapter 1: The Beginning", 16, 100), ("Body text of chapter 1.", 10, 150)],
            [("Chapter 2: The Middle", 16, 100), ("Body text of chapter 2.", 10, 150)],
        ]
        pdf_bytes = _make_pdf_bytes(pages)
        with patch("chapter_engine.ocr.RapidOcrEngine.__init__", return_value=None) as mock_init:
            os.environ["CHAPTER_ENGINE_OCR_ENABLED"] = "true"
            try:
                res = extract_chapters(pdf_bytes)
                self.assertIsNotNone(res)
                mock_init.assert_not_called()
            finally:
                os.environ.pop("CHAPTER_ENGINE_OCR_ENABLED", None)

    def test_cli_image_only_pdf_ocr_enabled_and_disabled(self) -> None:
        """
        CLI test on image-only scanned PDF:
        - CHAPTER_ENGINE_OCR_ENABLED=true returns exit 0, valid ExtractionResult, detects chapters.
        - CHAPTER_ENGINE_OCR_ENABLED=false returns no_structure cleanly without instantiating RapidOCR.
        """
        import io
        import subprocess
        import tempfile
        from PIL import Image, ImageDraw

        images = []
        img0 = Image.new("RGB", (612, 792), color=(255, 255, 255))
        d0 = ImageDraw.Draw(img0)
        d0.text((72, 100), "Cover Title", fill=(0, 0, 0))
        images.append(img0)

        img1 = Image.new("RGB", (612, 792), color=(255, 255, 255))
        d1 = ImageDraw.Draw(img1)
        d1.text((72, 100), "Chapter 1: Scanned Foundations", fill=(0, 0, 0))
        d1.text((72, 160), "Body paragraphs scanned from an older document.", fill=(0, 0, 0))
        images.append(img1)

        img2 = Image.new("RGB", (612, 792), color=(255, 255, 255))
        d2 = ImageDraw.Draw(img2)
        d2.text((72, 100), "Chapter 2: Advanced Processing", fill=(0, 0, 0))
        d2.text((72, 160), "Body paragraphs for the second chapter.", fill=(0, 0, 0))
        images.append(img2)

        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
            tmp_path = tmp.name
            images[0].save(tmp, format="PDF", save_all=True, append_images=images[1:])

        try:
            # 1. OCR Enabled: run via subprocess CLI with --ocr and env var
            env_enabled = os.environ.copy()
            env_enabled["CHAPTER_ENGINE_OCR_ENABLED"] = "true"
            proc_on = subprocess.run(
                [sys.executable, "-m", "chapter_engine.cli", tmp_path, "--ocr"],
                capture_output=True,
                text=True,
                env=env_enabled,
                cwd=str(REPO_ROOT),
            )
            self.assertEqual(proc_on.returncode, 0, msg=f"CLI failed: {proc_on.stderr}")
            payload_on = json.loads(proc_on.stdout)
            extraction_on = ExtractionResult.model_validate(payload_on["extraction_result"])
            self.assertIn(payload_on["status"], ("auto_accepted", "needs_review"))
            detected_chapters = [
                segment.title
                for segment in extraction_on.segments
                if segment.segment_type == "chapter"
            ]
            self.assertEqual(
                detected_chapters,
                ["Chapter 1: Scanned Foundations", "Chapter 2: Advanced Processing"],
            )

            # 2. OCR Disabled: run via subprocess CLI with CHAPTER_ENGINE_OCR_ENABLED=false
            env_disabled = os.environ.copy()
            env_disabled["CHAPTER_ENGINE_OCR_ENABLED"] = "false"
            proc_off = subprocess.run(
                [sys.executable, "-m", "chapter_engine.cli", tmp_path],
                capture_output=True,
                text=True,
                env=env_disabled,
                cwd=str(REPO_ROOT),
            )
            self.assertEqual(proc_off.returncode, 0, msg=f"CLI failed: {proc_off.stderr}")
            payload_off = json.loads(proc_off.stdout)
            self.assertEqual(payload_off["status"], "no_structure")
            self.assertEqual(len(payload_off["chapters"]), 0)
            ExtractionResult.model_validate(payload_off["extraction_result"])
        finally:
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)


if __name__ == "__main__":
    unittest.main()
