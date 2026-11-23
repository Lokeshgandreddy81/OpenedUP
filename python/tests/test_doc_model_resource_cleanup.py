import unittest
from unittest.mock import MagicMock, patch

from chapter_engine.doc_model import DocModel
from chapter_engine.ocr import RapidOcrEngine


class DocModelResourceCleanupTests(unittest.TestCase):
    def test_closes_page_handles_when_text_extraction_raises(self) -> None:
        text_page = MagicMock()
        text_page.get_text_range.side_effect = RuntimeError("broken text page")

        page = MagicMock()
        page.get_width.return_value = 612
        page.get_height.return_value = 792
        page.get_rotation.return_value = 0
        page.get_textpage.return_value = text_page

        document = MagicMock()
        document.__len__.return_value = 1
        document.__getitem__.return_value = page
        document.get_page_label.return_value = None

        with self.assertRaisesRegex(RuntimeError, "broken text page"):
            DocModel._build_from_open_doc(document, sha256="0" * 64)

        text_page.close.assert_called_once_with()
        page.close.assert_called_once_with()

    def test_ocr_closes_page_when_rendering_raises_on_shared_document(self) -> None:
        page = MagicMock()
        page.get_width.return_value = 612
        page.get_height.return_value = 792
        page.render.side_effect = RuntimeError("render failed")

        document = MagicMock()
        document.__len__.return_value = 1
        document.__getitem__.return_value = page

        with patch.dict("sys.modules", {"numpy": MagicMock()}):
            with self.assertRaisesRegex(RuntimeError, "render failed"):
                RapidOcrEngine().ocr_page(document, page_index=0)

        page.close.assert_called_once_with()


if __name__ == "__main__":
    unittest.main()
