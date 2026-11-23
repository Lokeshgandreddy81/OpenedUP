import ast
import unittest
from pathlib import Path


class ChapterEngineDependencyTests(unittest.TestCase):
    def test_source_tree_does_not_import_fitz(self) -> None:
        engine_root = Path(__file__).parents[2] / "chapter_engine"
        violations = []
        for source_path in engine_root.rglob("*.py"):
            tree = ast.parse(source_path.read_text(encoding="utf-8"), filename=str(source_path))
            for node in ast.walk(tree):
                imported_names = []
                if isinstance(node, ast.Import):
                    imported_names = [alias.name for alias in node.names]
                elif isinstance(node, ast.ImportFrom) and node.module:
                    imported_names = [node.module]
                elif (
                    isinstance(node, ast.Call)
                    and isinstance(node.func, ast.Name)
                    and node.func.id == "__import__"
                    and node.args
                    and isinstance(node.args[0], ast.Constant)
                    and isinstance(node.args[0].value, str)
                ):
                    imported_names = [node.args[0].value]
                violations.extend(
                    f"{source_path.relative_to(engine_root)}:{node.lineno}: {name}"
                    for name in imported_names
                    if name == "fitz" or name.startswith("fitz.")
                )

        self.assertEqual(violations, [])


if __name__ == "__main__":
    unittest.main()
