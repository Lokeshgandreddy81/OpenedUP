"""tools/synth/probe.py

Probes the installed PDF engine (PyMuPDF) for exact coordinate placement,
font styling, page numbering, bookmarks (TOC), metadata setting, and CJK/RTL text support.
"""

from __future__ import annotations

import io
import os
import sys
from typing import Any, Dict

import fitz


def probe_pymupdf() -> Dict[str, Any]:
    """Inspects installed PyMuPDF version and tests layout / font / language capabilities."""
    results: Dict[str, Any] = {
        "pymupdf_version": fitz.__version__,
        "mupdf_version": getattr(fitz, "mupdf_version", "unknown"),
        "coordinates": False,
        "fonts": False,
        "page_numbers": False,
        "bookmarks": False,
        "metadata": False,
        "cjk_fonts": False,
        "rtl_shaping": False,
        "rtl_notes": "",
    }

    doc = fitz.open()
    try:
        page = doc.new_page(width=595, height=842)

        # 1. Coordinate placement
        page.insert_text(fitz.Point(72, 72), "Coordinate Test", fontsize=14, fontname="helv")
        results["coordinates"] = True

        # 2. Font setting (Base-14 standard fonts)
        page.insert_text(fitz.Point(72, 100), "Times Text", fontsize=11, fontname="times-roman")
        page.insert_text(fitz.Point(72, 120), "Courier Text", fontsize=10, fontname="courier")
        results["fonts"] = True

        # 3. Page numbers
        page.insert_text(fitz.Point(297, 800), "1", fontsize=9, fontname="helv")
        results["page_numbers"] = True

        # 4. Bookmarks (outlines / TOC)
        doc.set_toc([[1, "Probe Section", 1]])
        toc = doc.get_toc()
        results["bookmarks"] = len(toc) == 1 and toc[0][1] == "Probe Section"

        # 5. Metadata setting
        doc.set_metadata({
            "title": "Probe Doc",
            "author": "Antigravity Probe",
            "creationDate": "D:20260101000000Z",
            "modDate": "D:20260101000000Z",
            "creator": "PyMuPDF Probe",
            "producer": f"PyMuPDF {fitz.__version__}",
        })
        meta = doc.metadata
        results["metadata"] = meta.get("title") == "Probe Doc"

        # 6. CJK rendering (built-in CJK fonts: china-s, china-t, japan, korea)
        try:
            page.insert_text(fitz.Point(72, 150), "第一章 引言", fontname="china-s", fontsize=14)
            page.insert_text(fitz.Point(72, 175), "第1章 はじめに", fontname="japan", fontsize=14)
            extracted = page.get_text()
            if "第一章 引言" in extracted and "第1章 はじめに" in extracted:
                results["cjk_fonts"] = True
        except Exception as e:
            results["cjk_fonts"] = False
            results["cjk_error"] = str(e)

        # 7. Right-to-Left (Arabic / Hebrew)
        # Check whether native standard fonts or Story support RTL shaping out-of-the-box
        try:
            p2 = doc.new_page(width=595, height=842)
            p2.insert_text(fitz.Point(72, 72), "الفصل الأول", fontsize=14)
            p2_text = p2.get_text().strip()
            # If default font replaces with dots '···', native RTL shaping is not available out-of-the-box
            if "الفصل الأول" in p2_text:
                results["rtl_shaping"] = True
            else:
                results["rtl_shaping"] = False
                results["rtl_notes"] = (
                    "PyMuPDF Base-14 fonts do not contain Arabic/Hebrew glyphs or OpenType shaping tables. "
                    "Glyphs render as unmapped bullet points ('···'). TrueType/OpenType font embedding "
                    "plus a shaping engine (e.g. uharfbuzz, arabic-reshaper + python-bidi) is required."
                )
        except Exception as e:
            results["rtl_shaping"] = False
            results["rtl_notes"] = str(e)

    finally:
        doc.close()

    return results


def main():
    res = probe_pymupdf()
    print("=" * 80)
    print("PyMuPDF Engine Capabilities Probe")
    print("=" * 80)
    for k, v in res.items():
        print(f"  - {k:20s}: {v}")
    print("=" * 80)


if __name__ == "__main__":
    main()
