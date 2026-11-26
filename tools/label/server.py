"""tools/label/server.py

Local labeling helper web server for creating gold chapter extraction labels.
Serves a minimal HTML UI with page thumbnails, bookmark display, and boundary input.

Split divergence:
- dev: Offers prefill from bookmarks, printed-TOC parse, legacy pipeline (in that order)
- test: NEVER prefills; blind labeling only (page images, raw bookmarks, TOC page images)

Binds strictly to 127.0.0.1. Logs HTTP requests and status; never logs document text.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import html
import io
import json
import os
import re
import sys
from http.server import HTTPServer, BaseHTTPRequestHandler
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse, parse_qs

try:
    import fitz  # PyMuPDF
except ImportError:
    fitz = None

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "python", "src")))

from eval.schema import GoldDocumentLabel, derive_segment_ends
from tools.label.ingest import compute_sha256, get_corpus_dir, load_corpus_index


class LabelingHandler(BaseHTTPRequestHandler):
    """HTTP handler for the labeling helper UI."""

    def log_message(self, format, *args):
        """Override to log requests without document text."""
        sys.stderr.write(f"[labeler] {self.address_string()} - {format % args}\n")

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        params = parse_qs(parsed.query)

        if path == "/":
            self._serve_index()
        elif path == "/api/documents":
            self._serve_documents()
        elif path == "/api/thumbnail":
            sha = params.get("sha256", [None])[0]
            page = int(params.get("page", [0])[0])
            self._serve_thumbnail(sha, page)
        elif path == "/api/bookmarks":
            sha = params.get("sha256", [None])[0]
            self._serve_bookmarks(sha)
        elif path == "/api/prefill":
            sha = params.get("sha256", [None])[0]
            self._serve_prefill(sha)
        elif path == "/api/label":
            sha = params.get("sha256", [None])[0]
            self._serve_existing_label(sha)
        else:
            self.send_error(404, "Not Found")

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/save-label":
            content_len = int(self.headers.get("Content-Length", 0))
            body = self.rfile.read(content_len)
            self._save_label(body)
        else:
            self.send_error(404, "Not Found")

    def _json_response(self, data: Any, status: int = 200):
        body = json.dumps(data, indent=2).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _serve_index(self):
        split = self.server.split
        blind_banner = ""
        if split == "test":
            blind_banner = '<div style="background:#cc0000;color:white;padding:12px;font-weight:bold;text-align:center">🔒 BLIND LABELING MODE — Test Split — No Prefill Available</div>'

        page = f"""<!DOCTYPE html>
<html>
<head><title>Chapter Label Helper ({split})</title>
<style>
body {{ font-family: system-ui, sans-serif; margin: 0; padding: 20px; }}
.doc-card {{ border: 1px solid #ccc; padding: 12px; margin: 8px 0; cursor: pointer; border-radius: 4px; }}
.doc-card:hover {{ background: #f0f4ff; }}
.thumb {{ max-width: 200px; border: 1px solid #ddd; margin: 4px; }}
</style>
</head>
<body>
{blind_banner}
<h1>Chapter Labeling Helper — <code>{split}</code> split</h1>
<p>Use the API endpoints to browse documents, view thumbnails, and save labels.</p>
<h2>API Endpoints</h2>
<ul>
<li><code>GET /api/documents</code> — List ingested documents</li>
<li><code>GET /api/thumbnail?sha256=X&amp;page=N</code> — Page thumbnail</li>
<li><code>GET /api/bookmarks?sha256=X</code> — Raw embedded bookmarks</li>
<li><code>GET /api/prefill?sha256=X</code> — Prefill proposals (dev only)</li>
<li><code>GET /api/label?sha256=X</code> — Existing label</li>
<li><code>POST /api/save-label</code> — Save label JSON</li>
</ul>
<div id="docs"></div>
</body></html>"""
        body = page.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _serve_documents(self):
        index = load_corpus_index(self.server.corpus_dir)
        docs = []
        for sha, entry in sorted(index.items()):
            if not isinstance(entry, dict) or entry.get("split") != self.server.split:
                continue
            docs.append({
                "sha256": sha,
                "original_filename": entry.get("original_filename", ""),
                "page_count": entry.get("page_count", 0),
                "doc_type": entry.get("doc_type", ""),
                "source": entry.get("source", ""),
                "split": self.server.split,
            })
        self._json_response(docs)

    def _split_entry(self, sha256: Optional[str]) -> Optional[Dict[str, Any]]:
        if not isinstance(sha256, str) or not re.fullmatch(r"[0-9a-f]{64}", sha256):
            return None
        entry = load_corpus_index(self.server.corpus_dir).get(sha256)
        if not isinstance(entry, dict) or entry.get("split") != self.server.split:
            return None
        return entry

    def _corpus_path(self, relative_path: str) -> Optional[str]:
        corpus_root = os.path.realpath(self.server.corpus_dir)
        candidate = os.path.realpath(os.path.join(corpus_root, relative_path))
        try:
            if os.path.commonpath((corpus_root, candidate)) != corpus_root:
                return None
        except ValueError:
            return None
        return candidate

    def _resolve_pdf(self, sha256: str) -> Optional[str]:
        entry = self._split_entry(sha256)
        if entry is None:
            return None
        relative_paths = [entry.get("relative_path"), os.path.join("pdfs", f"{sha256}.pdf")]
        for relative_path in relative_paths:
            if not isinstance(relative_path, str) or not relative_path:
                continue
            full_path = self._corpus_path(relative_path)
            if full_path and os.path.isfile(full_path):
                return full_path
        return None

    def _serve_thumbnail(self, sha256: Optional[str], page: int):
        if not sha256:
            self.send_error(400, "Missing sha256 parameter")
            return
        pdf_path = self._resolve_pdf(sha256)
        if not pdf_path:
            self.send_error(404, f"PDF not found for sha256={sha256[:16]}...")
            return
        try:
            doc = fitz.open(pdf_path)
            if page < 0 or page >= len(doc):
                doc.close()
                self.send_error(400, f"Page {page} out of range (0-{len(doc)-1})")
                return
            pix = doc[page].get_pixmap(dpi=96)
            img_data = pix.tobytes("png")
            doc.close()

            self.send_response(200)
            self.send_header("Content-Type", "image/png")
            self.send_header("Content-Length", str(len(img_data)))
            self.end_headers()
            self.wfile.write(img_data)
        except Exception as e:
            self.send_error(500, f"Thumbnail error: {e}")

    def _serve_bookmarks(self, sha256: Optional[str]):
        if not sha256:
            self.send_error(400, "Missing sha256")
            return
        pdf_path = self._resolve_pdf(sha256)
        if not pdf_path:
            self._json_response({"bookmarks": [], "note": "PDF not found"})
            return
        try:
            doc = fitz.open(pdf_path)
            toc = doc.get_toc()
            doc.close()
            bookmarks = [{"level": lvl, "title": title, "page": pg} for lvl, title, pg in toc]
            self._json_response({"bookmarks": bookmarks})
        except Exception as e:
            self._json_response({"bookmarks": [], "error": str(e)})

    def _serve_prefill(self, sha256: Optional[str]):
        """Serves prefill proposals. Test split ALWAYS returns empty."""
        if self.server.split == "test":
            self._json_response({
                "proposals": [],
                "source": "blind",
                "message": "Test split: blind labeling mode. No prefill available.",
            }, status=403)
            return

        if not sha256:
            self.send_error(400, "Missing sha256")
            return

        pdf_path = self._resolve_pdf(sha256)
        if not pdf_path:
            self._json_response({"proposals": [], "source": "none", "error": "PDF not found"})
            return

        # Priority 1: Embedded bookmarks
        try:
            doc = fitz.open(pdf_path)
            toc = doc.get_toc()
            doc.close()
            if toc:
                from tools.silver.build import infer_segment_type
                proposals = []
                for lvl, title, page_1based in toc:
                    if lvl <= 2:
                        stype = infer_segment_type(title, page_1based - 1, 0)
                        proposals.append({
                            "title": title,
                            "page_1based": page_1based,
                            "page_0based": page_1based - 1,
                            "segment_type": stype,
                        })
                if proposals:
                    self._json_response({
                        "proposals": proposals,
                        "source": "bookmarks",
                        "message": "Pre-filled from embedded bookmarks. Verify every boundary.",
                    })
                    return
        except Exception:
            pass

        # Priority 2: Printed TOC parse
        try:
            from tools.label.toc_parser import parse_toc_from_pdf
            proposals = parse_toc_from_pdf(pdf_path)
            if proposals:
                self._json_response({
                    "proposals": proposals,
                    "source": "printed_toc",
                    "message": "Pre-filled from printed TOC parse. Verify every boundary.",
                })
                return
        except Exception:
            pass

        # Priority 3: Legacy pipeline (last resort, noisiest)
        try:
            from eval.adapters.legacy import run_legacy_pipeline
            result = run_legacy_pipeline(pdf_path)
            proposals = []
            for seg in result.segments:
                proposals.append({
                    "title": seg.title,
                    "page_1based": seg.start_page,
                    "page_0based": seg.start_boundary.page_index,
                    "segment_type": seg.segment_type,
                })
            if proposals:
                self._json_response({
                    "proposals": proposals,
                    "source": "legacy_pipeline",
                    "message": "Pre-filled from legacy pipeline. Output is noisy — verify every boundary carefully.",
                })
                return
        except Exception:
            pass

        self._json_response({"proposals": [], "source": "none", "message": "No prefill source available."})

    def _serve_existing_label(self, sha256: Optional[str]):
        if not isinstance(sha256, str) or not re.fullmatch(r"[0-9a-f]{64}", sha256):
            self.send_error(400, "Missing sha256")
            return
        if self._split_entry(sha256) is None:
            self.send_error(404, "Document not found in this split")
            return
        label_dir = os.path.join(self.server.labels_dir)
        if os.path.exists(label_dir):
            for fname in os.listdir(label_dir):
                if fname.endswith(".json"):
                    fpath = os.path.join(label_dir, fname)
                    try:
                        with open(fpath, "r", encoding="utf-8") as f:
                            data = json.load(f)
                        if data.get("pdf_sha256") == sha256:
                            self._json_response(data)
                            return
                    except Exception:
                        pass
        self._json_response({"exists": False, "message": "No existing label found."})

    def _save_label(self, body: bytes):
        try:
            data = json.loads(body)
        except Exception as e:
            self._json_response({"error": f"Invalid JSON: {e}"}, status=400)
            return

        target_sha = data.get("pdf_sha256")
        entry = self._split_entry(target_sha)
        if entry is None:
            indexed_entry = (
                load_corpus_index(self.server.corpus_dir).get(target_sha)
                if isinstance(target_sha, str) and re.fullmatch(r"[0-9a-f]{64}", target_sha)
                else None
            )
            if isinstance(indexed_entry, dict) and indexed_entry.get("split") in ("dev", "test"):
                error = (
                    f"Split mismatch: document {target_sha[:16]} belongs to "
                    f"'{indexed_entry['split']}' split, cannot save in '{self.server.split}' server."
                )
            else:
                error = "Document must have a valid SHA-256 and an explicit matching corpus split."
            self._json_response({"error": error}, status=400)
            return

        # Missing quality metadata must stay out of reviewed evaluation sets.
        label_quality = data.get("label_quality") or "agent_draft_unreviewed"
        supplied_annotator = data.get("annotator")
        has_explicit_annotator = isinstance(supplied_annotator, str) and bool(supplied_annotator.strip())
        if label_quality == "gold" and not has_explicit_annotator:
            self._json_response({"error": "Gold labels require an explicit annotator."}, status=400)
            return
        data["label_quality"] = label_quality
        data["annotator"] = supplied_annotator.strip() if has_explicit_annotator else "agent_unattributed"
        data.setdefault("date", datetime.now(timezone.utc).strftime("%Y-%m-%d"))
        annotator = data.get("annotator")
        if data["label_quality"] == "gold":
            if re.match(r"^(?:agent|model|pipeline|bot)(?:[-_ ]|$)", annotator.strip(), re.IGNORECASE):
                self._json_response({"error": "Automated annotations cannot be saved as gold labels."}, status=400)
                return

        # Support raw_segments auto-derivation
        if "raw_segments" in data and "segments" not in data:
            try:
                data["segments"] = derive_segment_ends(data.pop("raw_segments"), total_pages=data.get("page_count", 1))
            except Exception as e:
                self._json_response({"error": f"Failed to derive segment ends: {e}"}, status=400)
                return

        try:
            label = GoldDocumentLabel.model_validate(data)
        except Exception as e:
            self._json_response({"error": f"Validation failed: {e}"}, status=400)
            return

        sha = label.pdf_sha256
        out_path = os.path.join(self.server.labels_dir, f"{sha[:16]}_{label.label_quality}.json")
        os.makedirs(self.server.labels_dir, exist_ok=True)
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(label.model_dump(), f, indent=2)

        self.log_message("Saved label for %s to %s", sha[:16], out_path)
        self._json_response({"saved": True, "path": out_path})


class LabelingServer(HTTPServer):
    """Extended HTTPServer carrying split and corpus configuration."""
    def __init__(self, host, port, split, corpus_dir, labels_dir):
        super().__init__((host, port), LabelingHandler)
        self.split = split
        self.corpus_dir = corpus_dir
        self.labels_dir = labels_dir


def add_server_parser(subparsers: argparse._SubParsersAction) -> argparse.ArgumentParser:
    parser = subparsers.add_parser("serve", help="Start the labeling helper web server")
    parser.add_argument("--split", choices=["dev", "test"], required=True, help="Corpus split to label")
    parser.add_argument("--port", type=int, default=8080, help="Port to bind (default: 8080)")
    parser.add_argument("--corpus-dir", default=None, help="Corpus directory")
    parser.add_argument("--labels-dir", default=None, help="Output labels directory")
    return parser


def run_server_cli(args: argparse.Namespace) -> None:
    corpus_dir = get_corpus_dir(args.corpus_dir)
    labels_dir = args.labels_dir or os.path.join("gold", args.split)

    server = LabelingServer("127.0.0.1", args.port, args.split, corpus_dir, labels_dir)
    print(f"Labeling server started on http://127.0.0.1:{args.port}")
    print(f"  Split: {args.split}")
    print(f"  Corpus: {corpus_dir}")
    print(f"  Labels: {labels_dir}")
    if args.split == "test":
        print("  ⚠️  BLIND LABELING MODE — No prefill available")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
        server.server_close()
