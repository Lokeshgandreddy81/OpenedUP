#!/usr/bin/env python3
"""Render a small, bounded set of PDF pages as JPEGs for multimodal OCR."""

from __future__ import annotations

import json
import sys
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
from typing import Any

import pypdfium2 as pdfium


@dataclass(frozen=True)
class RenderLimits:
    max_pages: int = 8
    max_edge: int = 1600
    max_image_base64_chars: int = 1_500_000
    max_total_base64_chars: int = 8_000_000


DEFAULT_LIMITS = RenderLimits()


class RenderError(Exception):
    """A bounded, user-safe PDF rendering failure."""


def _render_pages(pdf_path: Path, output_dir: Path, limits: RenderLimits) -> list[dict[str, Any]]:
    try:
        document = pdfium.PdfDocument(str(pdf_path))
    except Exception as exc:
        raise RenderError("invalid_pdf") from exc

    try:
        page_count = len(document)
        if page_count < 1:
            raise RenderError("empty_pdf")
        if page_count > limits.max_pages:
            raise RenderError("page_limit_exceeded")

        render_options = (
            (limits.max_edge, 70),
            (limits.max_edge, 55),
            (min(limits.max_edge, 1280), 60),
            (min(limits.max_edge, 1024), 50),
            (min(limits.max_edge, 768), 40),
        )
        for edge, quality in render_options:
            rendered: list[tuple[int, bytes, int, int]] = []
            total_base64_chars = 0
            fits = True
            for page_index in range(page_count):
                page = document[page_index]
                bitmap = None
                source_image = None
                image = None
                try:
                    page_width, page_height = page.get_size()
                    if page_width <= 0 or page_height <= 0:
                        raise RenderError("invalid_page_size")
                    scale = min(edge / page_width, edge / page_height) * 0.999
                    bitmap = page.render(scale=scale)
                    source_image = bitmap.to_pil()
                    image = source_image if source_image.mode == "RGB" else source_image.convert("RGB")
                    with BytesIO() as image_buffer:
                        image.save(image_buffer, format="JPEG", quality=quality)
                        jpeg_bytes = image_buffer.getvalue()
                    width, height = image.size
                finally:
                    if image is not None:
                        image.close()
                    if source_image is not None and source_image is not image:
                        source_image.close()
                    if bitmap is not None:
                        bitmap.close()
                    page.close()

                encoded_size = 4 * ((len(jpeg_bytes) + 2) // 3)
                if (
                    max(width, height) > limits.max_edge
                    or encoded_size > limits.max_image_base64_chars
                ):
                    fits = False
                    break
                total_base64_chars += encoded_size
                if total_base64_chars > limits.max_total_base64_chars:
                    fits = False
                    break
                rendered.append((page_index + 1, jpeg_bytes, width, height))

            if fits and len(rendered) == page_count:
                output_dir.mkdir(parents=True, exist_ok=True)
                result = []
                for page_number, jpeg_bytes, width, height in rendered:
                    file_name = f"page-{page_number:04d}.jpg"
                    (output_dir / file_name).write_bytes(jpeg_bytes)
                    result.append(
                        {
                            "pageNumber": page_number,
                            "mimeType": "image/jpeg",
                            "fileName": file_name,
                            "width": width,
                            "height": height,
                            "encodedByteCount": 4 * ((len(jpeg_bytes) + 2) // 3),
                        }
                    )
                return result

        raise RenderError("image_budget_exceeded")
    finally:
        document.close()


def main(argv: list[str]) -> int:
    if len(argv) != 3:
        sys.stderr.write("usage: pdf_page_renderer.py <input.pdf> <output-directory>\n")
        return 2

    output_dir = Path(argv[2])
    try:
        pages = _render_pages(Path(argv[1]), output_dir, DEFAULT_LIMITS)
    except RenderError as exc:
        sys.stderr.write(f"{exc}\n")
        return 1
    except Exception:
        sys.stderr.write("render_failed\n")
        return 1

    sys.stdout.write(json.dumps({"pages": pages}, separators=(",", ":")) + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
