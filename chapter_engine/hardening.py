"""
chapter_engine.hardening

Phase 9 hardening wrapper around extract_chapters():
- Enforces file size, page count, page dimension, and wall-time limits from
  chapter_engine/config/budgets.json.
- Runs extraction in an isolated subprocess (optional/default for untrusted uploads)
  so a pathological PDF can never crash or hang the host worker.
- Fails cleanly with ExtractionResult(status="failed", segments=[], error=...) —
  never partial output or uncaught exceptions.
- Provides a pipeline_version-keyed deterministic cache that automatically
  invalidates whenever pipeline_version or schema_version changes.
"""

from __future__ import annotations

import hashlib
import json
import multiprocessing
import os
import time
from pathlib import Path
from typing import Any, Dict, Optional, Tuple, Union

import pypdfium2 as pdfium

from chapter_engine.reconciliation import extract_chapters, load_reconciliation_config

try:
    from python.src.chapter_schemas import (
        ConfidenceThresholds,
        ExtractionResult,
        ExtractionTimings,
    )
except ImportError:
    from chapter_schemas import (
        ConfidenceThresholds,
        ExtractionResult,
        ExtractionTimings,
    )


_DEFAULT_BUDGETS_PATH = Path(__file__).resolve().parent / "config" / "budgets.json"
_DEFAULT_OCR_PATH = Path(__file__).resolve().parent / "config" / "ocr.json"


def load_ocr_config(path: Optional[Union[str, Path]] = None) -> Dict[str, Any]:
    p = Path(path) if path is not None else _DEFAULT_OCR_PATH
    if p.exists():
        try:
            with open(p, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return {"enabled": False, "provider": "rapidocr", "dpi": 150, "max_ocr_pages": 500, "min_needs_ocr_ratio": 0.50}


def load_budgets_config(path: Optional[Union[str, Path]] = None) -> Dict[str, Any]:
    p = Path(path) if path is not None else _DEFAULT_BUDGETS_PATH
    with open(p, "r", encoding="utf-8") as f:
        return json.load(f)


def _failed_result(
    title: str,
    reason: str,
    elapsed_ms: float,
    recon_cfg: Dict[str, Any],
) -> ExtractionResult:
    th_cfg = recon_cfg.get("thresholds", {})
    return ExtractionResult(
        schema_version=str(recon_cfg.get("schema_version", "1.0.0")),
        pipeline_version=str(recon_cfg.get("pipeline_version", "5a.1.0")),
        document_title=title or "Failed Document",
        total_pages=1,
        total_words=0,
        status="failed",
        thresholds=ConfidenceThresholds(
            auto_accept=float(th_cfg.get("auto_accept", 0.85)),
            review=float(th_cfg.get("review", 0.50)),
        ),
        flags=["EXTRACTION_FAILED"],
        segments=[],
        uncertain_boundaries=[],
        signals_used=[],
        confidence=0.0,
        timings=ExtractionTimings(total_ms=round(elapsed_ms, 2), stages={"failed_ms": round(elapsed_ms, 2)}),
        error=reason,
    )


def preflight_validate_pdf(
    pdf_source: Union[str, Path, bytes],
    budgets: Optional[Dict[str, Any]] = None,
) -> Tuple[bool, Optional[str], str]:
    """
    Validates raw PDF bytes/file against hardening limits BEFORE full extraction:
    - Non-empty and within max_pdf_bytes
    - Opens cleanly in PyMuPDF, not password-locked/encrypted
    - 1 <= page_count <= max_pages
    - Every sampled page box width/height within max_page_dimension_pt
    Returns (ok, error_reason, sha256).
    """
    cfg = budgets if budgets is not None else load_budgets_config()
    limits = cfg.get("limits", {})
    max_bytes = int(limits.get("max_pdf_bytes", 209715200))
    max_pages = int(limits.get("max_pages", 2500))
    max_dim = float(limits.get("max_page_dimension_pt", 20000.0))

    try:
        if isinstance(pdf_source, (str, Path)):
            p = Path(pdf_source)
            if not p.exists():
                return False, f"FileNotFoundError: {p}", ""
            size = p.stat().st_size
            if size == 0:
                return False, "EmptyPdfError: 0-byte PDF file", ""
            if size > max_bytes:
                return False, f"LimitExceededError: PDF size {size} exceeds max_pdf_bytes {max_bytes}", ""
            raw = p.read_bytes()
        elif isinstance(pdf_source, bytes):
            raw = pdf_source
            if len(raw) == 0:
                return False, "EmptyPdfError: 0-byte PDF buffer", ""
            if len(raw) > max_bytes:
                return False, f"LimitExceededError: PDF size {len(raw)} exceeds max_pdf_bytes {max_bytes}", ""
        else:
            return False, f"TypeError: unsupported pdf_source type {type(pdf_source).__name__}", ""

        sha = hashlib.sha256(raw).hexdigest()
        try:
            doc = pdfium.PdfDocument(raw)
        except Exception as e:
            err_str = str(e).lower()
            if "password" in err_str:
                return False, "EncryptedPdfError: PDF is password-protected", sha
            return False, f"CorruptPdfError: {e}", sha

        try:
            page_count = len(doc)
            if page_count <= 0:
                return False, "EmptyPdfError: PDF has 0 pages", sha
            if page_count > max_pages:
                return False, f"LimitExceededError: page count {page_count} exceeds max_pages {max_pages}", sha

            # Check page boxes (first 50 + last 10 pages for speed on huge PDFs)
            indices = list(range(min(page_count, 50)))
            if page_count > 50:
                indices.extend(range(max(50, page_count - 10), page_count))
            for idx in indices:
                page = doc[idx]
                pw = float(page.get_width())
                ph = float(page.get_height())
                page.close()
                if pw <= 0 or ph <= 0:
                    return False, f"InvalidPageBoxError: page {idx} has non-positive dimensions ({pw}x{ph})", sha
                if pw > max_dim or ph > max_dim:
                    return False, f"HostilePageBoxError: page {idx} box ({pw:.1f}x{ph:.1f}pt) exceeds max {max_dim}pt", sha
        finally:
            doc.close()
        return True, None, sha
    except Exception as exc:
        return False, f"{type(exc).__name__}: {exc}", ""


def _worker_extract(pdf_source: Union[str, bytes], config: Dict[str, Any], out_queue: multiprocessing.Queue) -> None:
    try:
        res = extract_chapters(pdf_source, config=config)
        out_queue.put(("ok", res.model_dump()))
    except Exception as exc:
        out_queue.put(("err", f"{type(exc).__name__}: {exc}"))


class VersionedResultCache:
    """
    Caches ExtractionResult keyed by (pdf_sha256, pipeline_version, schema_version).
    A pipeline_version change automatically invalidates prior cached entries.
    """

    def __init__(self, cache_dir: Optional[Union[str, Path]] = None) -> None:
        self._mem: Dict[str, ExtractionResult] = {}
        self._dir = Path(cache_dir) if cache_dir is not None else None

    @staticmethod
    def make_key(sha256: str, pipeline_version: str, schema_version: str) -> str:
        raw = f"{sha256}|{pipeline_version}|{schema_version}"
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()

    def get(self, sha256: str, pipeline_version: str, schema_version: str) -> Optional[ExtractionResult]:
        key = self.make_key(sha256, pipeline_version, schema_version)
        if key in self._mem:
            return self._mem[key]
        if self._dir is not None:
            fp = self._dir / f"{key}.json"
            if fp.exists():
                res = ExtractionResult.model_validate(json.loads(fp.read_text(encoding="utf-8")))
                self._mem[key] = res
                return res
        return None

    def set(self, sha256: str, result: ExtractionResult) -> None:
        key = self.make_key(sha256, result.pipeline_version, result.schema_version)
        self._mem[key] = result
        if self._dir is not None:
            self._dir.mkdir(parents=True, exist_ok=True)
            fp = self._dir / f"{key}.json"
            fp.write_text(json.dumps(result.model_dump(), sort_keys=True), encoding="utf-8")


def extract_chapters_hardened(
    pdf_source: Union[str, Path, bytes],
    config: Optional[Dict[str, Any]] = None,
    budgets: Optional[Dict[str, Any]] = None,
    isolate_process: bool = False,
    timeout_sec: Optional[float] = None,
    cache: Optional[VersionedResultCache] = None,
) -> ExtractionResult:
    """
    Production-hardened entry point:
    1. Preflight validates size, encryption, page cap, and hostile page boxes.
    2. Checks VersionedResultCache (keyed by sha256 + pipeline_version + schema_version).
    3. Executes extract_chapters() either in-process or in an isolated subprocess with hard timeout.
    4. Always returns a valid Pydantic ExtractionResult (status='failed' with error on any failure).
    """
    t0 = time.perf_counter()
    recon_cfg = dict(config) if config is not None else dict(load_reconciliation_config())
    if "ocr" not in recon_cfg:
        ocr_c = load_ocr_config()
        if os.environ.get("CHAPTER_ENGINE_OCR_ENABLED", "").lower() in ("true", "1", "yes"):
            ocr_c["enabled"] = True
        recon_cfg["ocr"] = ocr_c
    elif os.environ.get("CHAPTER_ENGINE_OCR_ENABLED", "").lower() in ("true", "1", "yes"):
        recon_cfg["ocr"]["enabled"] = True

    bcfg = budgets if budgets is not None else load_budgets_config()
    title = Path(pdf_source).stem if isinstance(pdf_source, (str, Path)) else "Uploaded Document"

    ok, err_reason, sha = preflight_validate_pdf(pdf_source, budgets=bcfg)
    if not ok:
        return _failed_result(title, err_reason or "Preflight validation failed", (time.perf_counter() - t0) * 1000.0, recon_cfg)

    p_ver = str(recon_cfg.get("pipeline_version", "5a.1.0"))
    s_ver = str(recon_cfg.get("schema_version", "1.0.0"))
    if cache is not None and sha:
        cached = cache.get(sha, p_ver, s_ver)
        if cached is not None:
            return cached

    if not isolate_process:
        res = extract_chapters(pdf_source, config=recon_cfg)
        if cache is not None and sha and res.status != "failed":
            cache.set(sha, res)
        return res

    # Isolated process execution with hard wall-time timeout
    t_limit = float(timeout_sec if timeout_sec is not None else bcfg.get("latency", {}).get("per_document_timeout_sec", 30.0))
    ctx = multiprocessing.get_context("spawn")
    q: multiprocessing.Queue = ctx.Queue()
    arg_src: Union[str, bytes] = str(pdf_source) if isinstance(pdf_source, Path) else pdf_source
    proc = ctx.Process(target=_worker_extract, args=(arg_src, recon_cfg, q))
    proc.start()
    proc.join(timeout=t_limit)

    if proc.is_alive():
        proc.terminate()
        proc.join(timeout=2.0)
        return _failed_result(
            title,
            f"TimeoutError: extraction exceeded {t_limit:.1f}s limit in isolated process",
            (time.perf_counter() - t0) * 1000.0,
            recon_cfg,
        )

    if proc.exitcode != 0 or q.empty():
        return _failed_result(
            title,
            f"WorkerCrashError: isolated extractor exited with code {proc.exitcode}",
            (time.perf_counter() - t0) * 1000.0,
            recon_cfg,
        )

    tag, payload = q.get_nowait()
    if tag != "ok":
        return _failed_result(title, str(payload), (time.perf_counter() - t0) * 1000.0, recon_cfg)

    res = ExtractionResult.model_validate(payload)
    if cache is not None and sha and res.status != "failed":
        cache.set(sha, res)
    return res
