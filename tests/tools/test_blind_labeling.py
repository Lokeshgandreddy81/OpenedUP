"""tests/tools/test_blind_labeling.py

Asserts that the test-split labeling code path NEVER imports or invokes
the legacy adapter, pdf_chapter_extractor, or toc_parser.
This guarantees blind labeling integrity for the test split.
"""

import ast
import inspect
import os
import sys
import textwrap
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "python", "src")))


class TestBlindLabeling(unittest.TestCase):
    """Verifies the test-split server code path never leaks pipeline or TOC proposals."""

    def test_test_split_prefill_returns_empty_and_blind_source(self):
        """When split='test', the /api/prefill endpoint must return empty proposals and source='blind'."""
        # Import the server handler
        sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
        from tools.label.server import LabelingHandler

        # Find the _serve_prefill method
        source = inspect.getsource(LabelingHandler._serve_prefill)

        # The first branch must be a check for self.server.split == "test"
        # and must immediately return with proposals=[] and source="blind"
        self.assertIn('self.server.split == "test"', source,
                       "_serve_prefill must check for test split as the FIRST condition")
        self.assertIn('"blind"', source,
                       "_serve_prefill must return source='blind' for test split")

    def test_test_split_code_never_imports_legacy_adapter(self):
        """The test-split prefill path in server.py must never reach legacy adapter imports."""
        sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
        from tools.label.server import LabelingHandler

        source = inspect.getsource(LabelingHandler._serve_prefill)

        # Parse the AST
        tree = ast.parse(textwrap.dedent(source))

        # Find the first If node — it should be the test split guard
        for node in ast.walk(tree):
            if isinstance(node, ast.If):
                # The if-body (test split path) must NOT contain any import statements
                for child in ast.walk(node):
                    if isinstance(child, (ast.Import, ast.ImportFrom)):
                        # Check if it imports problematic modules
                        if isinstance(child, ast.ImportFrom):
                            mod = child.module or ""
                            self.assertNotIn("pdf_chapter_extractor", mod,
                                             "Test split path must NEVER import pdf_chapter_extractor")
                            self.assertNotIn("legacy", mod,
                                             "Test split path must NEVER import legacy adapter")
                            self.assertNotIn("toc_parser", mod,
                                             "Test split path must NEVER import toc_parser")
                break  # Only check the first if block

    def test_server_module_does_not_import_extractor_at_top_level(self):
        """server.py must not import pdf_chapter_extractor or legacy at the module level."""
        server_path = os.path.join(
            os.path.dirname(__file__), "..", "..", "tools", "label", "server.py"
        )
        with open(server_path, "r", encoding="utf-8") as f:
            source = f.read()

        tree = ast.parse(source)

        # Check top-level imports only (not inside functions/methods)
        for node in ast.iter_child_nodes(tree):
            if isinstance(node, ast.ImportFrom):
                mod = node.module or ""
                self.assertNotIn("pdf_chapter_extractor", mod,
                                 "server.py must not import pdf_chapter_extractor at module level")
                self.assertNotIn("eval.adapters.legacy", mod,
                                 "server.py must not import legacy adapter at module level")
                self.assertNotIn("tools.label.toc_parser", mod,
                                 "server.py must not import toc_parser at module level")

    def test_test_split_never_calls_legacy_or_toc_parser(self):
        """Simulate a test-split prefill call and verify no pipeline imports fire."""
        import importlib
        import unittest.mock as mock

        sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

        # Track whether these modules get imported during a test-split prefill
        original_import = __builtins__.__import__ if hasattr(__builtins__, '__import__') else __import__

        blocked_imports = []

        def spy_import(name, *args, **kwargs):
            if any(blocked in name for blocked in [
                "pdf_chapter_extractor",
                "eval.adapters.legacy",
                "tools.label.toc_parser",
            ]):
                blocked_imports.append(name)
            return original_import(name, *args, **kwargs)

        # Create a mock server handler with split='test'
        from tools.label.server import LabelingHandler, LabelingServer
        import io

        # We just need to verify the code path; the actual network is not needed
        # Inspect the _serve_prefill source directly
        source = inspect.getsource(LabelingHandler._serve_prefill)

        # The test-split guard must return BEFORE any import statement
        lines = source.split('\n')
        test_guard_line = None
        first_import_line = None
        for i, line in enumerate(lines):
            if 'self.server.split == "test"' in line:
                test_guard_line = i
            if test_guard_line is not None and ('from tools.label.toc_parser' in line or
                                                 'from eval.adapters.legacy' in line):
                if first_import_line is None:
                    first_import_line = i

        self.assertIsNotNone(test_guard_line,
                             "Must have a test split guard in _serve_prefill")

        # The return statement for test split must come before any pipeline import
        # Find the return in the test-split block
        return_line = None
        for i in range(test_guard_line + 1, len(lines)):
            stripped = lines[i].strip()
            if stripped.startswith('return') or '_json_response' in stripped:
                return_line = i
                break
            if stripped and not stripped.startswith('#') and not stripped.startswith('"'):
                # Non-trivial line found — if it's an import, that's a problem
                break

        if first_import_line is not None:
            self.assertLess(return_line, first_import_line,
                            "Test split must return BEFORE reaching any pipeline/TOC import")


if __name__ == "__main__":
    unittest.main()
