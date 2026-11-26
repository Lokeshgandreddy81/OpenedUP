"""tests/tools/test_server.py

Integration and unit tests for tools.label.server verifying:
- Thumbnail endpoint returns valid PNG image
- Prefill hierarchy order (bookmarks, printed TOC, legacy) on dev split
- Valid label save via POST /api/save-label
- Rejection of deliberately gapped labels with UI-visible validation error (400)
- Blind mode enforcement on test split (403 with source="blind")
"""

import json
import os
import shutil
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.parse
import urllib.request

import fitz

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "python", "src")))

from eval.schema import GoldDocumentLabel
from tools.label.ingest import compute_sha256, ingest_pdf, load_corpus_index, save_corpus_index
from tools.label.server import LabelingServer


class TestLabelingServer(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.root_temp = tempfile.mkdtemp()
        cls.corpus_dir = os.path.join(cls.root_temp, "corpus")
        cls.dev_labels_dir = os.path.join(cls.root_temp, "gold", "dev")
        cls.test_labels_dir = os.path.join(cls.root_temp, "gold", "test")
        os.makedirs(cls.dev_labels_dir, exist_ok=True)
        os.makedirs(cls.test_labels_dir, exist_ok=True)

        # Create sample PDF 1: with bookmarks
        cls.pdf_with_bookmarks = os.path.join(cls.root_temp, "bookmarked.pdf")
        doc = fitz.open()
        p1 = doc.new_page()
        p1.insert_text((72, 72), "Title Page")
        p2 = doc.new_page()
        p2.insert_text((72, 72), "Chapter 1 Content")
        doc.set_toc([
            [1, "Front Matter", 1],
            [1, "Chapter 1", 2],
        ])
        doc.save(cls.pdf_with_bookmarks)
        doc.close()

        # Ingest PDF 1 into corpus
        cls.rec1 = ingest_pdf(
            pdf_path=cls.pdf_with_bookmarks,
            source="test_bookmarked",
            license_type="unknown",
            doc_type="book",
            corpus_dir=cls.corpus_dir,
        )
        cls.sha1 = cls.rec1["sha256"]

        # Create sample PDF 2: printed TOC, no bookmarks
        cls.pdf_with_toc = os.path.join(cls.root_temp, "printed_toc.pdf")
        doc2 = fitz.open()
        p1 = doc2.new_page()
        p1.insert_text((72, 72), "Chapter 1 ......... 1\nChapter 2 ......... 2\nChapter 3 ......... 3")
        p2 = doc2.new_page()
        p2.insert_text((72, 72), "Chapter 1 text")
        p3 = doc2.new_page()
        p3.insert_text((72, 72), "Chapter 2 text")
        doc2.save(cls.pdf_with_toc)
        doc2.close()

        cls.rec2 = ingest_pdf(
            pdf_path=cls.pdf_with_toc,
            source="test_printed_toc",
            license_type="unknown",
            doc_type="book",
            corpus_dir=cls.corpus_dir,
        )
        cls.sha2 = cls.rec2["sha256"]

        # Labeling servers fail closed for records without a split. These two
        # fixture PDFs belong to the dev corpus used by the prefill/save tests.
        index = load_corpus_index(cls.corpus_dir)
        index[cls.sha1]["split"] = "dev"
        index[cls.sha2]["split"] = "dev"
        save_corpus_index(cls.corpus_dir, index)

        # Start dev server on ephemeral port (e.g. 18081)
        cls.dev_port = 18081
        cls.dev_server = LabelingServer("127.0.0.1", cls.dev_port, "dev", cls.corpus_dir, cls.dev_labels_dir)
        cls.dev_thread = threading.Thread(target=cls.dev_server.serve_forever, daemon=True)
        cls.dev_thread.start()

        # Start test server on ephemeral port (e.g. 18082)
        cls.test_port = 18082
        cls.test_server = LabelingServer("127.0.0.1", cls.test_port, "test", cls.corpus_dir, cls.test_labels_dir)
        cls.test_thread = threading.Thread(target=cls.test_server.serve_forever, daemon=True)
        cls.test_thread.start()

        time.sleep(0.1)  # Brief warm up

    @classmethod
    def tearDownClass(cls):
        cls.dev_server.shutdown()
        cls.dev_server.server_close()
        cls.test_server.shutdown()
        cls.test_server.server_close()
        shutil.rmtree(cls.root_temp, ignore_errors=True)

    def test_thumbnail_endpoint_returns_image(self):
        """GET /api/thumbnail returns HTTP 200 with Content-Type image/png and valid PNG header."""
        url = f"http://127.0.0.1:{self.dev_port}/api/thumbnail?sha256={self.sha1}&page=0"
        req = urllib.request.Request(url)
        with urllib.request.urlopen(req) as resp:
            self.assertEqual(resp.status, 200)
            self.assertEqual(resp.headers.get("Content-Type"), "image/png")
            content = resp.read()
            # PNG signature is \x89PNG\r\n\x1a\n
            self.assertTrue(content.startswith(b"\x89PNG\r\n\x1a\n"), "Must be a valid PNG image")

    def test_prefill_order_on_dev(self):
        """Dev split prefill hierarchy prioritizes bookmarks, then printed TOC."""
        # 1. Bookmarked document -> source="bookmarks"
        url1 = f"http://127.0.0.1:{self.dev_port}/api/prefill?sha256={self.sha1}"
        with urllib.request.urlopen(url1) as resp1:
            self.assertEqual(resp1.status, 200)
            data1 = json.loads(resp1.read().decode("utf-8"))
            self.assertEqual(data1["source"], "bookmarks")
            self.assertGreater(len(data1["proposals"]), 0)

        # 2. Printed TOC without bookmarks -> source="printed_toc"
        url2 = f"http://127.0.0.1:{self.dev_port}/api/prefill?sha256={self.sha2}"
        with urllib.request.urlopen(url2) as resp2:
            self.assertEqual(resp2.status, 200)
            data2 = json.loads(resp2.read().decode("utf-8"))
            self.assertEqual(data2["source"], "printed_toc")
            self.assertGreater(len(data2["proposals"]), 0)

    def test_save_without_review_metadata_stays_unreviewed(self):
        fixture_path = os.path.join(
            os.path.dirname(__file__), "..", "..", "gold", "synth",
            "b47ae687d3ee350f287b38d7e6e1087e90d8f36e669e190c6d40e4b86fbd47bd.json",
        )
        with open(fixture_path, "r", encoding="utf-8") as fixture_file:
            payload = json.load(fixture_file)
        payload["pdf_sha256"] = self.sha1
        payload.pop("annotator", None)
        payload.pop("label_quality", None)

        req = urllib.request.Request(
            f"http://127.0.0.1:{self.dev_port}/api/save-label",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req) as resp:
            result = json.loads(resp.read().decode("utf-8"))

        self.assertTrue(result["saved"])
        self.assertTrue(result["path"].endswith("_agent_draft_unreviewed.json"))
        with open(result["path"], "r", encoding="utf-8") as saved_file:
            saved = json.load(saved_file)
        self.assertEqual(saved["label_quality"], "agent_draft_unreviewed")
        self.assertEqual(saved["annotator"], "agent_unattributed")

        for annotator in (None, "agent_prefill"):
            gold_payload = dict(payload, label_quality="gold")
            if annotator is None:
                gold_payload.pop("annotator", None)
            else:
                gold_payload["annotator"] = annotator
            gold_request = urllib.request.Request(
                f"http://127.0.0.1:{self.dev_port}/api/save-label",
                data=json.dumps(gold_payload).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with self.subTest(annotator=annotator), self.assertRaises(urllib.error.HTTPError) as error:
                urllib.request.urlopen(gold_request)
            self.assertEqual(error.exception.code, 400)

    def test_valid_save_and_validation(self):
        """POST /api/save-label with contiguous segments succeeds and validates with GoldDocumentLabel."""
        payload = {
            "pdf_sha256": self.sha1,
            "source": "test_corpus",
            "license": "unknown",
            "doc_type": "book",
            "scanned": False,
            "language": "en",
            "script": "latin",
            "page_count": 2,
            "segments": [
                {
                    "id": "seg_001",
                    "title": "Front Matter",
                    "segment_type": "front_matter",
                    "start_boundary": {"page_index": 0, "y": 0.0},
                    "end_boundary": {"page_index": 1, "y": 0.0},
                    "start_page": 1,
                    "end_page": 1,
                    "sort_order": 1.0,
                    "word_count": 5,
                    "confidence": 1.0,
                },
                {
                    "id": "seg_002",
                    "title": "Chapter 1",
                    "segment_type": "chapter",
                    "start_boundary": {"page_index": 1, "y": 0.0},
                    "end_boundary": {"page_index": 1, "y": 1.0},
                    "start_page": 2,
                    "end_page": 2,
                    "sort_order": 2.0,
                    "word_count": 10,
                    "confidence": 1.0,
                },
            ],
        }

        req = urllib.request.Request(
            f"http://127.0.0.1:{self.dev_port}/api/save-label",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req) as resp:
            self.assertEqual(resp.status, 200)
            res_data = json.loads(resp.read().decode("utf-8"))
            self.assertTrue(res_data["saved"])
            out_file = res_data["path"]
            self.assertTrue(os.path.exists(out_file))

            # Validate the saved file directly with GoldDocumentLabel
            with open(out_file, "r", encoding="utf-8") as f:
                saved_json = json.load(f)
            validated = GoldDocumentLabel.model_validate(saved_json)
            self.assertEqual(validated.pdf_sha256, self.sha1)
            self.assertEqual(len(validated.segments), 2)

    def test_rejected_gapped_save(self):
        """POST /api/save-label with gapped segments is rejected with HTTP 400 and validation message."""
        payload = {
            "pdf_sha256": self.sha1,
            "source": "test_corpus",
            "license": "unknown",
            "doc_type": "book",
            "scanned": False,
            "language": "en",
            "script": "latin",
            "page_count": 2,
            "segments": [
                {
                    "id": "seg_001",
                    "title": "Front Matter",
                    "segment_type": "front_matter",
                    "start_boundary": {"page_index": 0, "y": 0.0},
                    "end_boundary": {"page_index": 0, "y": 0.5},  # Gap from (0, 0.5) to (1, 0.0)
                    "start_page": 1,
                    "end_page": 1,
                    "sort_order": 1.0,
                    "word_count": 5,
                    "confidence": 1.0,
                },
                {
                    "id": "seg_002",
                    "title": "Chapter 1",
                    "segment_type": "chapter",
                    "start_boundary": {"page_index": 1, "y": 0.0},
                    "end_boundary": {"page_index": 1, "y": 1.0},
                    "start_page": 2,
                    "end_page": 2,
                    "sort_order": 2.0,
                    "word_count": 10,
                    "confidence": 1.0,
                },
            ],
        }

        req = urllib.request.Request(
            f"http://127.0.0.1:{self.dev_port}/api/save-label",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            urllib.request.urlopen(req)
            self.fail("Expected HTTP 400 Bad Request for gapped segments, but succeeded.")
        except urllib.error.HTTPError as err:
            self.assertEqual(err.code, 400)
            err_body = json.loads(err.read().decode("utf-8"))
            self.assertIn("error", err_body)
            self.assertIn("Contiguity violation", err_body["error"])

    def test_blind_mode_on_test(self):
        """When server split is 'test', GET /api/prefill returns HTTP 403 with source='blind'."""
        url = f"http://127.0.0.1:{self.test_port}/api/prefill?sha256={self.sha1}"
        try:
            urllib.request.urlopen(url)
            self.fail("Expected HTTP 403 Forbidden on test split prefill, but succeeded.")
        except urllib.error.HTTPError as err:
            self.assertEqual(err.code, 403)
            data = json.loads(err.read().decode("utf-8"))
            self.assertEqual(data["source"], "blind")
            self.assertEqual(data["proposals"], [])
            self.assertIn("blind labeling mode", data["message"])

    def test_backward_compatible_documents_without_split(self):
        """Unclassified legacy documents are hidden from both splits."""
        index = load_corpus_index(self.corpus_dir)
        index[self.sha1].pop("split")
        save_corpus_index(self.corpus_dir, index)
        try:
            for port, expected_sha in ((self.dev_port, self.sha2), (self.test_port, None)):
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/documents") as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                    shas = [d["sha256"] for d in data]
                    self.assertNotIn(self.sha1, shas)
                    if expected_sha is not None:
                        self.assertIn(expected_sha, shas)
        finally:
            index = load_corpus_index(self.corpus_dir)
            index[self.sha1]["split"] = "dev"
            save_corpus_index(self.corpus_dir, index)

    def test_split_isolation_filtering_and_save_rejection(self):
        """When entries specify 'split', GET /api/documents isolates splits and POST /api/save-label rejects mismatches."""
        from tools.label.ingest import load_corpus_index, save_corpus_index
        index = load_corpus_index(self.corpus_dir)
        dev_sha = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
        test_sha = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
        index[dev_sha] = {
            "sha256": dev_sha,
            "relative_path": "pdfs/dev_dummy.pdf",
            "original_filename": "dev_doc.pdf",
            "split": "dev",
            "page_count": 5,
        }
        index[test_sha] = {
            "sha256": test_sha,
            "relative_path": "pdfs/test_dummy.pdf",
            "original_filename": "test_doc.pdf",
            "split": "test",
            "page_count": 10,
        }
        save_corpus_index(self.corpus_dir, index)

        try:
            # 1. Verify --split dev server includes dev_sha and excludes test_sha
            with urllib.request.urlopen(f"http://127.0.0.1:{self.dev_port}/api/documents") as resp:
                dev_docs = json.loads(resp.read().decode("utf-8"))
                dev_doc_shas = [d["sha256"] for d in dev_docs]
                self.assertIn(dev_sha, dev_doc_shas)
                self.assertNotIn(test_sha, dev_doc_shas)

            # 2. Verify --split test server includes test_sha and excludes dev_sha
            with urllib.request.urlopen(f"http://127.0.0.1:{self.test_port}/api/documents") as resp:
                test_docs = json.loads(resp.read().decode("utf-8"))
                test_doc_shas = [d["sha256"] for d in test_docs]
                self.assertIn(test_sha, test_doc_shas)
                self.assertNotIn(dev_sha, test_doc_shas)

            # 3. Verify POST /api/save-label on dev server rejects test-split document with HTTP 400
            cross_save_payload = {
                "pdf_sha256": test_sha,
                "source": "pure_real:test",
                "license": "unknown",
                "doc_type": "book",
                "scanned": False,
                "language": "en",
                "script": "latin",
                "page_count": 10,
                "label_quality": "gold",
                "annotator": "cross_test",
                "date": "2026-11-23",
                "segments": [
                    {
                        "id": "seg1",
                        "title": "Ch 1",
                        "segment_type": "chapter",
                        "start_page": 1,
                        "end_page": 10,
                        "sort_order": 1.0,
                        "start_boundary": {"page_index": 0, "page_label": "1"},
                        "end_boundary": {"page_index": 9, "page_label": "10"},
                        "word_count": 50,
                        "confidence": 1.0,
                    }
                ],
            }
            req = urllib.request.Request(
                f"http://127.0.0.1:{self.dev_port}/api/save-label",
                data=json.dumps(cross_save_payload).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            try:
                urllib.request.urlopen(req)
                self.fail("Expected HTTP 400 Bad Request when saving test-split doc on dev server.")
            except urllib.error.HTTPError as err:
                self.assertEqual(err.code, 400)
                err_body = json.loads(err.read().decode("utf-8"))
                self.assertIn("Split mismatch", err_body["error"])

        finally:
            index = load_corpus_index(self.corpus_dir)
            index.pop(dev_sha, None)
            index.pop(test_sha, None)
            save_corpus_index(self.corpus_dir, index)


if __name__ == "__main__":
    unittest.main()
