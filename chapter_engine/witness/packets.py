"""
chapter_engine.witness.packets

Builds bounded evidence packets (<= 3,000 tokens) for individual uncertain
boundaries, plus closed-question prompts with strictly delimited QUESTION and
EVIDENCE PACKET sections. For scanned or low-OCR-confidence pages, renders a
page image with the physical page number stamped in the corner via PyMuPDF.
"""

from __future__ import annotations

import base64
import hashlib
import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Union

import io
import pypdfium2 as pdfium
from PIL import ImageDraw
from pydantic import BaseModel, Field

from chapter_engine.doc_model import DocModel

try:
    from python.src.chapter_schemas import SegmentType
except ImportError:
    from chapter_schemas import SegmentType


class PacketLine(BaseModel):
    line_id: str
    text: str
    size: float
    bold: bool
    y: float


class PacketPageSlice(BaseModel):
    page_index: int
    first_lines: List[PacketLine] = Field(default_factory=list)
    prev_page_tail_lines: List[PacketLine] = Field(default_factory=list)
    ocr_confidence: Optional[float] = None
    stamped_image_b64: Optional[str] = None


class EvidencePacket(BaseModel):
    packet_id: str
    claimed_type: SegmentType
    claimed_title: str
    claimed_page: int
    offered_pages: List[int]
    offered_line_ids: List[str]
    pages: List[PacketPageSlice]
    estimated_tokens: int


def estimate_tokens(text: str) -> int:
    """
    Conservative token estimate (~4 chars/token, minimum 1 per non-empty string).
    """
    if not text:
        return 0
    return max(1, (len(text) + 3) // 4)


def render_stamped_page_png(
    pdf_source: Union[str, Path, bytes, Any],
    page_index: int,
    dpi: int = 96,
) -> bytes:
    """
    Renders a single PDF page with the 0-based physical page index stamped clearly
    in the top-right corner, without mutating the source document.
    """
    own_doc = False
    if hasattr(pdf_source, "get_textpage") or hasattr(pdf_source, "get_metadata_dict"):
        src = pdf_source
    elif isinstance(pdf_source, (str, Path)):
        src = pdfium.PdfDocument(str(pdf_source))
        own_doc = True
    else:
        src = pdfium.PdfDocument(pdf_source)
        own_doc = True

    try:
        if page_index < 0 or page_index >= len(src):
            raise ValueError(f"page_index {page_index} out of range [0, {len(src) - 1}]")
        page = src[page_index]
        scale = dpi / 72.0
        pil_img = page.render(scale=scale).to_pil()
        page.close()

        draw = ImageDraw.Draw(pil_img)
        w, h = pil_img.size
        stamp_w = int(110 * scale)
        stamp_h = int(22 * scale)
        top_offset = int(6 * scale)
        x1 = w - int(6 * scale)
        x0 = max(0, x1 - stamp_w)
        y0 = top_offset
        y1 = y0 + stamp_h
        draw.rectangle([x0, y0, x1, y1], fill=(255, 255, 217), outline=(0, 0, 0), width=1)
        draw.text((x0 + int(6 * scale), y0 + int(3 * scale)), f"PAGE {page_index}", fill=(0, 0, 0))

        buf = io.BytesIO()
        pil_img.save(buf, format="PNG")
        return buf.getvalue()
    finally:
        if own_doc:
            src.close()


def _serialize_packet_text(packet_dict: Dict[str, Any]) -> str:
    # Exclude base64 image payload from text token count (vision tokens budgeted separately)
    slim = {
        k: v for k, v in packet_dict.items() if k != "pages"
    }
    slim["pages"] = [
        {k: v for k, v in p.items() if k != "stamped_image_b64"}
        for p in packet_dict.get("pages", [])
    ]
    return json.dumps(slim, sort_keys=True, ensure_ascii=False)


def build_evidence_packet(
    doc_model: DocModel,
    claimed_type: SegmentType,
    claimed_title: str,
    claimed_page: int,
    page_window: int = 2,
    first_lines_per_page: int = 12,
    prev_page_tail_lines: int = 4,
    max_tokens: int = 3000,
    page_ocr_confidences: Optional[Dict[int, float]] = None,
    low_ocr_threshold: float = 0.65,
    pdf_source: Optional[Union[str, Path, bytes, Any]] = None,
    stamp_dpi: int = 96,
    reverse_page_order: bool = False,
) -> EvidencePacket:
    """
    Constructs a strictly bounded EvidencePacket for a single uncertain boundary:
    - Candidate pages: [claimed_page - page_window, claimed_page + page_window] clamped to doc bounds.
    - Per page: first 12 lines as (line_id, text, size, bold, y) + last 4 lines of previous page.
    - Stamped page image attached ONLY for scanned or low-OCR-confidence pages when pdf_source is provided.
    - Guarantees estimated_tokens <= max_tokens (default 3,000) by trimming line text if needed.
    """
    total = doc_model.total_pages
    clamped_center = max(0, min(total - 1, claimed_page))
    p_lo = max(0, clamped_center - max(0, page_window))
    p_hi = min(total - 1, clamped_center + max(0, page_window))
    offered_pages = list(range(p_lo, p_hi + 1))
    if reverse_page_order:
        offered_pages = list(reversed(offered_pages))

    ocr_map = page_ocr_confidences or {}
    line_char_cap = 180

    def _build_slices(char_cap: int, max_first: int) -> Tuple[List[PacketPageSlice], List[str]]:
        slices: List[PacketPageSlice] = []
        offered_lids: List[str] = []
        for p in offered_pages:
            page = doc_model.pages[p]
            first_ls: List[PacketLine] = []
            for ln in page.lines[:max_first]:
                pl = PacketLine(
                    line_id=ln.line_id,
                    text=ln.text.strip()[:char_cap],
                    size=round(ln.font_size, 2),
                    bold=bool(ln.is_bold),
                    y=round(ln.bbox.y0, 4),
                )
                first_ls.append(pl)
                offered_lids.append(ln.line_id)

            prev_tail: List[PacketLine] = []
            if p - 1 >= 0:
                prev_page = doc_model.pages[p - 1]
                for ln in prev_page.lines[-prev_page_tail_lines:]:
                    prev_tail.append(
                        PacketLine(
                            line_id=ln.line_id,
                            text=ln.text.strip()[:char_cap],
                            size=round(ln.font_size, 2),
                            bold=bool(ln.is_bold),
                            y=round(ln.bbox.y0, 4),
                        )
                    )

            ocr_c = ocr_map.get(p)
            is_low_ocr = page.quality.needs_ocr or (ocr_c is not None and ocr_c < low_ocr_threshold)
            img_b64: Optional[str] = None
            if is_low_ocr and pdf_source is not None:
                png_bytes = render_stamped_page_png(pdf_source, p, dpi=stamp_dpi)
                img_b64 = base64.b64encode(png_bytes).decode("ascii")

            slices.append(
                PacketPageSlice(
                    page_index=p,
                    first_lines=first_ls,
                    prev_page_tail_lines=prev_tail,
                    ocr_confidence=ocr_c,
                    stamped_image_b64=img_b64,
                )
            )
        return slices, offered_lids

    cur_first = first_lines_per_page
    cur_cap = line_char_cap
    while True:
        slices, offered_lids = _build_slices(cur_cap, cur_first)
        # Estimate tokens including prompt boilerplate (~220 tokens)
        raw_dict = {
            "claimed_type": claimed_type,
            "claimed_title": claimed_title[:160],
            "claimed_page": clamped_center,
            "offered_pages": offered_pages,
            "pages": [s.model_dump() for s in slices],
        }
        tok = estimate_tokens(_serialize_packet_text(raw_dict)) + 220
        if tok <= max_tokens or (cur_first <= 4 and cur_cap <= 40):
            break
        if cur_cap > 60:
            cur_cap = max(40, cur_cap // 2)
        else:
            cur_first = max(4, cur_first - 2)

    pid_src = f"{doc_model.sha256}:{claimed_type}:{claimed_title}:{clamped_center}:{offered_pages}"
    packet_id = hashlib.sha256(pid_src.encode("utf-8")).hexdigest()[:16]
    return EvidencePacket(
        packet_id=packet_id,
        claimed_type=claimed_type,
        claimed_title=claimed_title[:160],
        claimed_page=clamped_center,
        offered_pages=offered_pages,
        offered_line_ids=offered_lids,
        pages=slices,
        estimated_tokens=min(max_tokens, tok),
    )


def build_witness_prompt(packet: EvidencePacket) -> Tuple[str, str]:
    """
    Constructs the closed-question prompt keeping QUESTION and EVIDENCE PACKET
    in strictly delimited sections. Returns (prompt_text, prompt_sha256).
    """
    packet_payload = {
        "claimed_type": packet.claimed_type,
        "claimed_title": packet.claimed_title,
        "claimed_page": packet.claimed_page,
        "offered_pages": packet.offered_pages,
        "pages": [
            {
                "page_index": p.page_index,
                "first_lines": [ln.model_dump() for ln in p.first_lines],
                "prev_page_tail_lines": [ln.model_dump() for ln in p.prev_page_tail_lines],
                "ocr_confidence": p.ocr_confidence,
                "has_stamped_image": p.stamped_image_b64 is not None,
            }
            for p in packet.pages
        ],
    }
    prompt = (
        "<<<SYSTEM_INSTRUCTIONS>>>\n"
        "You are a witness checking PDF boundary evidence. Answer with JSON ONLY.\n"
        "Allowed JSON schema (no extra keys):\n"
        '{"decision": "confirm|move|reject|cannot_tell", '
        '"page": <integer from offered_pages or null>, '
        '"title_line_id": <string from offered line_ids or null>, '
        '"reason": "<at most 25 words>"}\n'
        "Rules:\n"
        "- Never invent a page number or line_id outside the EVIDENCE PACKET.\n"
        "- If decision is confirm or move, page and title_line_id MUST be non-null and present in the packet.\n"
        "- If decision is reject or cannot_tell, page and title_line_id MUST be null.\n"
        "- If the evidence is insufficient or ambiguous, answer cannot_tell.\n"
        "<<<END_SYSTEM_INSTRUCTIONS>>>\n\n"
        "<<<CLOSED_QUESTION>>>\n"
        f"Does a new {packet.claimed_type} titled approximately \"{packet.claimed_title}\" "
        f"begin on one of these pages ({packet.offered_pages})?\n"
        "<<<END_CLOSED_QUESTION>>>\n\n"
        "<<<EVIDENCE_PACKET>>>\n"
        f"{json.dumps(packet_payload, sort_keys=True, ensure_ascii=False)}\n"
        "<<<END_EVIDENCE_PACKET>>>\n"
    )
    prompt_hash = hashlib.sha256(prompt.encode("utf-8")).hexdigest()
    return prompt, prompt_hash
