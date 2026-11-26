"""Behavioral checks for labeler corpus split isolation."""

import json
import os
import sys
import tempfile
import threading
import unittest
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from unittest.mock import patch

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from tools.label.server import LabelingServer


class TestLabelServerIsolation(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.corpus_dir = os.path.join(self.temp_dir.name, "corpus")
        self.labels_dir = os.path.join(self.temp_dir.name, "labels")
        os.makedirs(self.corpus_dir)
        self.dev_sha = "a" * 64
        self.test_sha = "b" * 64
        self.legacy_sha = "c" * 64
        self.outside_pdf = os.path.join(self.temp_dir.name, "outside.pdf")
        os.makedirs(os.path.join(self.corpus_dir, "pdfs"))
        with open(os.path.join(self.corpus_dir, "index.json"), "w", encoding="utf-8") as index_file:
            json.dump({
                self.dev_sha: {"split": "dev", "page_count": 2},
                self.test_sha: {"split": "test", "page_count": 3},
                self.legacy_sha: {"page_count": 1},
            }, index_file)
        self.server = LabelingServer("127.0.0.1", 0, "dev", self.corpus_dir, self.labels_dir)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.base_url = f"http://127.0.0.1:{self.server.server_address[1]}"

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)
        self.temp_dir.cleanup()

    def get_json(self, path):
        with urlopen(self.base_url + path) as response:
            return response.status, json.loads(response.read())

    def post_json(self, path, payload):
        request = Request(
            self.base_url + path,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urlopen(request) as response:
                return response.status, json.loads(response.read())
        except HTTPError as error:
            return error.code, json.loads(error.read())

    def test_dev_listing_excludes_other_and_unclassified_splits(self):
        status, documents = self.get_json("/api/documents")

        self.assertEqual(status, 200)
        self.assertEqual([document["sha256"] for document in documents], [self.dev_sha])

    @patch("tools.label.server.fitz")
    def test_dev_bookmark_route_does_not_resolve_test_pdf(self, mock_fitz):
        with open(os.path.join(self.corpus_dir, "pdfs", f"{self.test_sha}.pdf"), "wb") as pdf_file:
            pdf_file.write(b"test split document")
        mock_fitz.open.return_value.get_toc.return_value = [[1, "held-out title", 1]]

        status, result = self.get_json(f"/api/bookmarks?sha256={self.test_sha}")

        self.assertEqual(status, 200)
        self.assertEqual(result, {"bookmarks": [], "note": "PDF not found"})

    @patch("tools.label.server.fitz")
    def test_thumbnail_route_rejects_hash_path_traversal(self, mock_fitz):
        with open(self.outside_pdf, "wb") as pdf_file:
            pdf_file.write(b"outside corpus")
        mock_fitz.open.return_value.get_toc.return_value = [[1, "outside title", 1]]
        query = urlencode({"sha256": "../../outside"})

        try:
            with urlopen(self.base_url + f"/api/thumbnail?{query}") as response:
                status = response.status
        except HTTPError as error:
            status = error.code

        mock_fitz.open.assert_not_called()
        self.assertEqual(status, 404)

    @patch("tools.label.server.fitz")
    def test_index_relative_path_cannot_escape_corpus(self, mock_fitz):
        with open(self.outside_pdf, "wb") as pdf_file:
            pdf_file.write(b"outside corpus")
        index_path = os.path.join(self.corpus_dir, "index.json")
        with open(index_path, "r", encoding="utf-8") as index_file:
            index = json.load(index_file)
        index[self.dev_sha]["relative_path"] = "../../outside.pdf"
        with open(index_path, "w", encoding="utf-8") as index_file:
            json.dump(index, index_file)

        status, result = self.get_json(f"/api/bookmarks?sha256={self.dev_sha}")

        mock_fitz.open.assert_not_called()
        self.assertEqual(status, 200)
        self.assertEqual(result, {"bookmarks": [], "note": "PDF not found"})

    def test_save_rejects_document_without_split_metadata(self):
        fixture_path = os.path.join(
            os.path.dirname(__file__), "..", "..", "gold", "synth",
            "b47ae687d3ee350f287b38d7e6e1087e90d8f36e669e190c6d40e4b86fbd47bd.json",
        )
        with open(fixture_path, "r", encoding="utf-8") as fixture_file:
            label = json.load(fixture_file)
        label["pdf_sha256"] = self.legacy_sha

        status, result = self.post_json("/api/save-label", label)

        self.assertEqual(status, 400)
        self.assertIn("matching corpus split", result["error"])
        self.assertFalse(os.path.exists(os.path.join(self.labels_dir, f"{self.legacy_sha[:16]}_gold.json")))


if __name__ == "__main__":
    unittest.main()
