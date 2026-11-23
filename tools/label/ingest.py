"""tools/label/ingest.py

CLI and library tool to ingest real PDFs into the local chapter corpus.
Computes SHA-256 checksums, registers document metadata in index.json,
and stores the PDF under pdfs/{sha256}.pdf.

Ensures no PDF or document text enters git. Refuses duplicates.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
import shutil
import sys
from typing import Any, Dict, Optional

import pypdfium2 as pdfium


def compute_sha256(filepath: str, chunk_size: int = 65536) -> str:
    """Computes SHA-256 hex digest of a file in streaming chunks."""
    h = hashlib.sha256()
    with open(filepath, "rb") as f:
        while True:
            chunk = f.read(chunk_size)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def get_pdf_page_count(filepath: str) -> int:
    """Determines total pages using PDFium and always releases the document handle."""
    try:
        doc = pdfium.PdfDocument(filepath)
    except Exception as e:
        error_message = str(e)
        if "password" in error_message.lower() or "encrypted" in error_message.lower():
            raise ValueError(f"PDF document '{filepath}' is password protected.") from e
        raise ValueError(f"Failed to read PDF '{filepath}': {error_message}") from e

    try:
        page_count = len(doc)
    except Exception as e:
        error_message = str(e)
        if "password" in error_message.lower() or "encrypted" in error_message.lower():
            raise ValueError(f"PDF document '{filepath}' is password protected.") from e
        raise ValueError(f"Failed to read PDF '{filepath}': {error_message}") from e
    finally:
        try:
            doc.close()
        except Exception:
            pass

    if page_count < 1:
        raise ValueError(f"PDF document '{filepath}' has no pages.")
    return page_count


def get_corpus_dir(custom_corpus_dir: Optional[str] = None) -> str:
    """Resolves the corpus directory from argument, environment, or default."""
    if custom_corpus_dir:
        return os.path.abspath(custom_corpus_dir)
    env_dir = os.environ.get("CHAPTER_CORPUS_DIR")
    if env_dir:
        return os.path.abspath(env_dir)
    return os.path.abspath(os.path.join(".", "corpus"))


def load_corpus_index(corpus_dir: str) -> Dict[str, Any]:
    """Loads index.json from corpus directory, returning empty dict if missing."""
    index_file = os.path.join(corpus_dir, "index.json")
    if not os.path.exists(index_file):
        return {}
    with open(index_file, "r", encoding="utf-8") as f:
        try:
            data = json.load(f)
            if isinstance(data, dict):
                return data
            return {}
        except Exception:
            return {}


def save_corpus_index(corpus_dir: str, index: Dict[str, Any]) -> None:
    """Saves corpus index atomically using a temporary file."""
    os.makedirs(corpus_dir, exist_ok=True)
    index_file = os.path.join(corpus_dir, "index.json")
    tmp_file = index_file + ".tmp"
    with open(tmp_file, "w", encoding="utf-8") as f:
        json.dump(index, f, indent=2, sort_keys=True)
    os.replace(tmp_file, index_file)


def ingest_pdf(
    pdf_path: str,
    source: str,
    license_type: str,
    doc_type: str,
    scanned: bool = False,
    language: str = "en",
    script: str = "latin",
    consent: bool = False,
    corpus_dir: Optional[str] = None,
) -> Dict[str, Any]:
    """Ingests a PDF into the corpus index and copies the binary.

    Raises FileNotFoundError if pdf_path does not exist.
    Raises ValueError if PDF is invalid or already ingested.
    """
    if not os.path.isfile(pdf_path):
        raise FileNotFoundError(f"PDF file not found: '{pdf_path}'")

    target_corpus = get_corpus_dir(corpus_dir)
    pdfs_dir = os.path.join(target_corpus, "pdfs")
    os.makedirs(pdfs_dir, exist_ok=True)

    sha256 = compute_sha256(pdf_path)
    page_count = get_pdf_page_count(pdf_path)

    index = load_corpus_index(target_corpus)
    if sha256 in index:
        existing = index[sha256]
        rel_path = existing.get("relative_path", f"pdfs/{sha256}.pdf")
        raise ValueError(
            f"Duplicate PDF refused: SHA-256 '{sha256}' is already registered in corpus index (at '{rel_path}')."
        )

    dest_filename = f"{sha256}.pdf"
    dest_path = os.path.join(pdfs_dir, dest_filename)
    shutil.copyfile(pdf_path, dest_path)

    record = {
        "sha256": sha256,
        "relative_path": f"pdfs/{dest_filename}",
        "original_filename": os.path.basename(pdf_path),
        "source": source,
        "license": license_type,
        "doc_type": doc_type,
        "scanned": bool(scanned),
        "language": language,
        "script": script,
        "page_count": page_count,
        "consent": bool(consent),
        "ingested_at": datetime.now(timezone.utc).isoformat(),
    }

    index[sha256] = record
    save_corpus_index(target_corpus, index)

    return record


def add_ingest_parser(subparsers: argparse._SubParsersAction) -> argparse.ArgumentParser:
    """Configures the ingest CLI argument parser."""
    parser = subparsers.add_parser("ingest", help="Ingest a PDF into the local corpus")
    parser.add_argument("path", help="Path to the PDF file to ingest")
    parser.add_argument("--source", required=True, help="Origin or provenance of the document (e.g. arxiv, manual_download)")
    parser.add_argument("--license", required=True, help="Document license (e.g. cc-by-4.0, public_domain, unknown)")
    parser.add_argument("--doc-type", required=True, help="Document type category (e.g. book, technical_report, manual)")
    parser.add_argument("--scanned", action="store_true", default=False, help="Flag if the document is scanned / raster pages")
    parser.add_argument("--language", default="en", help="Primary language ISO code (default: en)")
    parser.add_argument("--script", default="latin", help="Primary script (default: latin)")
    parser.add_argument("--consent", action="store_true", default=False, help="Explicit consent flag for restricted documents")
    parser.add_argument("--corpus-dir", default=None, help="Target corpus directory (defaults to CHAPTER_CORPUS_DIR or ./corpus)")
    return parser


def run_ingest_cli(args: argparse.Namespace) -> None:
    """Executes ingest command from CLI arguments."""
    try:
        record = ingest_pdf(
            pdf_path=args.path,
            source=args.source,
            license_type=args.license,
            doc_type=args.doc_type,
            scanned=args.scanned,
            language=args.language,
            script=args.script,
            consent=args.consent,
            corpus_dir=args.corpus_dir,
        )
        print("Ingestion successful:")
        print(f"  SHA-256:       {record['sha256']}")
        print(f"  Relative Path: {record['relative_path']}")
        print(f"  Page Count:    {record['page_count']}")
        print(f"  Doc Type:      {record['doc_type']}")
        print(f"  License:       {record['license']}")
    except Exception as e:
        print(f"Error during ingestion: {e}", file=sys.stderr)
        sys.exit(1)
