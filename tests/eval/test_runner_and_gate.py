"""tests/eval/test_runner_and_gate.py

Unit tests for eval runner, test split gate, negative prediction fixtures,
and freeze/tamper verification tooling.
"""

from __future__ import annotations

import json
import os
import shutil
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "python", "src")))
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from chapter_schemas import ExtractionResult
from eval.adapters.oracle import run_oracle_pipeline
from eval.freeze import compute_file_sha256, execute_check_frozen, execute_freeze
from eval.metrics.document_metrics import evaluate_single_document
from eval.runner import count_corpus, resolve_pdf_path, run_eval
from eval.schema import GoldDocumentLabel


class TestRunnerAndGate(unittest.TestCase):
    def setUp(self):
        self.tmp_dir = tempfile.mkdtemp()

    def tearDown(self):
        shutil.rmtree(self.tmp_dir, ignore_errors=True)

    def test_oracle_scores_perfect_on_dev_fixtures(self):
        """Oracle pipeline must achieve 1.0 on all accuracy metrics on dev split."""
        out_json = os.path.join(self.tmp_dir, "oracle_dev.json")
        summary = run_eval(
            split="dev",
            pipeline_name="oracle",
            output_path=out_json,
            final_run_flag=False,
            custom_labels_dir=os.path.join("fixtures", "eval", "dev"),
            min_quality="all",
        )

        self.assertEqual(summary.total_docs, 3)
        self.assertEqual(summary.overall.document_exact_rate.value, 1.0)
        self.assertEqual(summary.overall.f1_t0_title.value, 1.0)
        self.assertEqual(summary.overall.precision_t0_title, 1.0)
        self.assertEqual(summary.overall.recall_t0_title, 1.0)
        self.assertEqual(summary.overall.type_accuracy, 1.0)
        self.assertEqual(summary.overall.silent_wrong_rate.value, 0.0)
        self.assertEqual(summary.overall.auto_accept_rate.value, 1.0)
        self.assertEqual(len(summary.failing_documents), 0)

        # Check by doc_type
        for doc_type, stratum in summary.by_doc_type.items():
            self.assertEqual(stratum.f1_t0_title.value, 1.0, f"Stratum {doc_type} F1 not 1.0")
            self.assertEqual(stratum.document_exact_rate.value, 1.0)

    def test_negative_prediction_fixture_fails_boundary_and_is_silent_wrong(self):
        """Negative prediction fixture with 5-page displacement must yield F1 < 1.0 and silent_wrong = True."""
        label_path = os.path.join("fixtures", "eval", "labels", "valid_book_clean.json")
        pred_path = os.path.join("fixtures", "eval", "predictions", "wrong_boundary_book.json")

        with open(label_path, "r", encoding="utf-8") as f:
            gold = GoldDocumentLabel.model_validate(json.load(f))
        with open(pred_path, "r", encoding="utf-8") as f:
            pred = ExtractionResult.model_validate(json.load(f))

        doc_eval = evaluate_single_document(gold, pred)

        self.assertFalse(doc_eval.document_exact)
        self.assertTrue(doc_eval.silent_wrong)
        self.assertGreater(len(doc_eval.failure_reasons), 0)

        # 1 boundary matched out of 2, so precision=0.5, recall=0.5, f1=0.5
        self.assertAlmostEqual(doc_eval.metrics.t0_with_title.f1, 0.5, places=4)
        self.assertAlmostEqual(doc_eval.metrics.t0_with_title.precision, 0.5, places=4)
        self.assertAlmostEqual(doc_eval.metrics.t0_with_title.recall, 0.5, places=4)

        # Even with slack t=1, 5-page displacement fails to match
        self.assertAlmostEqual(doc_eval.metrics.t1_with_title.f1, 0.5, places=4)

    def test_runner_determinism(self):
        """Running eval twice on identical inputs produces identical deterministic metrics JSON."""
        out1 = os.path.join(self.tmp_dir, "run1.json")
        out2 = os.path.join(self.tmp_dir, "run2.json")

        run_eval(
            split="dev",
            pipeline_name="oracle",
            output_path=out1,
            custom_labels_dir=os.path.join("fixtures", "eval", "dev"),
            min_quality="all",
        )
        run_eval(
            split="dev",
            pipeline_name="oracle",
            output_path=out2,
            custom_labels_dir=os.path.join("fixtures", "eval", "dev"),
            min_quality="all",
        )

        with open(out1, "r", encoding="utf-8") as f1:
            data1 = json.load(f1)
        with open(out2, "r", encoding="utf-8") as f2:
            data2 = json.load(f2)

        # Deterministic metrics section must be bit-for-bit identical
        self.assertEqual(data1["metrics"], data2["metrics"])
        # Runtime timings may vary between runs (wall clock), so we only check metrics

    def test_test_split_safety_gate_refusal(self):
        """Evaluating on test split without final run flag must exit with code 1."""
        out_test = os.path.join(self.tmp_dir, "test_eval.json")
        with self.assertRaises(SystemExit) as cm:
            run_eval(
                split="test",
                pipeline_name="oracle",
                output_path=out_test,
                final_run_flag=False,
                custom_labels_dir=os.path.join("fixtures", "eval", "test"),
            )
        self.assertEqual(cm.exception.code, 1)

        # Confirm that with flag, it executes successfully
        summary = run_eval(
            split="test",
            pipeline_name="oracle",
            output_path=out_test,
            final_run_flag=True,
            custom_labels_dir=os.path.join("fixtures", "eval", "test"),
        )
        self.assertEqual(summary.total_docs, 3)

    def test_freeze_tooling_on_temp_directory(self):
        """Freeze tool must freeze files, verify unmodified files, and detect tampering."""
        eval_copy = os.path.join(self.tmp_dir, "eval_copy")
        os.makedirs(eval_copy, exist_ok=True)
        file_a = os.path.join(eval_copy, "metrics.py")
        with open(file_a, "w", encoding="utf-8") as f:
            f.write("# original code\n")

        frozen_hash_file = os.path.join(eval_copy, "FROZEN.sha256")
        sha = compute_file_sha256(file_a)
        with open(frozen_hash_file, "w", encoding="utf-8") as f:
            f.write(f"{sha}  {file_a}\n")

        # Check passes initially
        self.assertEqual(execute_check_frozen(frozen_hash_file), 0)

        # Tamper: modify file_a
        with open(file_a, "a", encoding="utf-8") as f:
            f.write("# tampered code\n")

        # Check must fail
        self.assertEqual(execute_check_frozen(frozen_hash_file), 1)

    def test_dev_and_test_splits_disjoint_by_pdf_sha256(self):
        """dev and test splits must have zero overlap in pdf_sha256 values."""
        dev_dir = os.path.join("fixtures", "eval", "dev")
        test_dir = os.path.join("fixtures", "eval", "test")

        dev_hashes = set()
        test_hashes = set()

        if os.path.exists(dev_dir):
            for fname in os.listdir(dev_dir):
                if fname.endswith(".json"):
                    with open(os.path.join(dev_dir, fname), "r", encoding="utf-8") as f:
                        data = json.load(f)
                    dev_hashes.add(data["pdf_sha256"])

        if os.path.exists(test_dir):
            for fname in os.listdir(test_dir):
                if fname.endswith(".json"):
                    with open(os.path.join(test_dir, fname), "r", encoding="utf-8") as f:
                        data = json.load(f)
                    test_hashes.add(data["pdf_sha256"])

        overlap = dev_hashes & test_hashes
        self.assertEqual(len(overlap), 0,
                         f"dev and test splits share pdf_sha256 values: {overlap}")

    def test_quality_filter_excludes_agent_draft_unreviewed(self):
        """When min_quality='reviewed', agent_draft_unreviewed documents are excluded."""
        out_json = os.path.join(self.tmp_dir, "filtered_eval.json")
        summary = run_eval(
            split="dev",
            pipeline_name="oracle",
            output_path=out_json,
            custom_labels_dir=os.path.join("fixtures", "eval", "dev"),
            min_quality="reviewed",
        )
        # All 3 dev fixtures have label_quality='agent_draft_unreviewed', so 0 should remain
        self.assertEqual(summary.total_docs, 0)

    def test_corpus_count_breakdown(self):
        """count_corpus correctly calculates label quality breakdown and checks Phase 3 gate."""
        stats = count_corpus(split="dev", custom_dir=os.path.join("fixtures", "eval", "dev"))
        self.assertEqual(stats["total_documents"], 3)
        self.assertEqual(stats["breakdown"].get("agent_draft_unreviewed"), 3)
        self.assertEqual(stats["reviewed_documents"], 0)
        self.assertEqual(stats["gold_documents"], 0)
        self.assertEqual(stats["silver_documents"], 0)
        self.assertEqual(stats["synthetic_documents"], 0)
        self.assertEqual(stats["agent_draft_documents"], 3)
        self.assertFalse(stats["gate_met"])

    def test_synthetic_label_in_test_split_raises(self):
        """Synthetic labels must NEVER be accepted in gold/test."""
        from eval.runner import find_labels_for_split
        test_dir = os.path.join(self.tmp_dir, "gold", "test")
        os.makedirs(test_dir, exist_ok=True)

        fake_label = {
            "pdf_sha256": "0" * 64,
            "source": "synth:offset_page_numbers",
            "license": "synthetic",
            "doc_type": "book",
            "scanned": False,
            "language": "en",
            "script": "Latin",
            "page_count": 5,
            "segments": [
                {
                    "id": "seg_0",
                    "title": "Intro",
                    "segment_type": "chapter",
                    "sort_order": 1.0,
                    "start_boundary": {"page_index": 0, "y": 0.0},
                    "end_boundary": {"page_index": 4, "y": 1.0},
                    "start_page": 1,
                    "end_page": 5,
                    "word_count": 100,
                    "confidence": 1.0,
                }
            ],
            "label_quality": "synthetic",
            "annotator": "synth_gen",
            "date": "2026-11-22",
        }
        with open(os.path.join(test_dir, "synth_sample.json"), "w", encoding="utf-8") as f:
            json.dump(fake_label, f)

        with self.assertRaises(ValueError) as ctx:
            find_labels_for_split(split="test", custom_dir=test_dir)
        self.assertIn("Synthetic documents are strictly prohibited from entering gold/test/", str(ctx.exception))

    def test_resolve_pdf_path(self):
        """resolve_pdf_path resolves via index.json, standard direct pdfs/, source_hint, and raises on missing."""
        corpus_dir = os.path.join(self.tmp_dir, "test_corpus")
        pdfs_dir = os.path.join(corpus_dir, "pdfs")
        os.makedirs(pdfs_dir, exist_ok=True)

        fake_sha1 = "a" * 64
        fake_sha2 = "b" * 64
        fake_pdf1 = os.path.join(pdfs_dir, f"{fake_sha1}.pdf")
        fake_pdf2 = os.path.join(pdfs_dir, f"{fake_sha2}.pdf")
        with open(fake_pdf1, "wb") as f:
            f.write(b"%PDF-1.4 sample")
        with open(fake_pdf2, "wb") as f:
            f.write(b"%PDF-1.4 sample2")

        # 1. From index.json
        index = {
            fake_sha1: {"relative_path": f"pdfs/{fake_sha1}.pdf"}
        }
        with open(os.path.join(corpus_dir, "index.json"), "w", encoding="utf-8") as f:
            json.dump(index, f)

        res1 = resolve_pdf_path(fake_sha1, corpus_dir=corpus_dir)
        self.assertEqual(res1, os.path.abspath(fake_pdf1))

        # 2. Direct pdfs/ path (not in index)
        res2 = resolve_pdf_path(fake_sha2, corpus_dir=corpus_dir)
        self.assertEqual(res2, os.path.abspath(fake_pdf2))

        # 3. Fallback to existing source_hint
        source_hint = os.path.join(self.tmp_dir, "hint.pdf")
        with open(source_hint, "wb") as f:
            f.write(b"%PDF-1.4 hint")
        res3 = resolve_pdf_path("c" * 64, source_hint=source_hint, corpus_dir=corpus_dir)
        self.assertEqual(res3, os.path.abspath(source_hint))

        # 4. Loud failure when missing everywhere
        with self.assertRaises(FileNotFoundError):
            resolve_pdf_path("d" * 64, source_hint="/nonexistent/hint.pdf", corpus_dir=corpus_dir)

    def test_check_eval_frozen_script_behavior(self):
        """scripts/check-eval-frozen.sh must pass when eval/FROZEN.sha256 is absent, and guard when present."""
        import subprocess
        script_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "scripts", "check-eval-frozen.sh"))

        # Case 1: When eval/FROZEN.sha256 is absent, script must exit 0 with clear message
        res = subprocess.run(["bash", script_path], capture_output=True, text=True)
        self.assertEqual(res.returncode, 0)
        self.assertIn("eval/FROZEN.sha256 does not exist", res.stdout)
        self.assertIn("not yet frozen", res.stdout)

        # Case 2: When eval/FROZEN.sha256 was committed in HEAD but deleted in working tree
        git_test_repo = os.path.join(self.tmp_dir, "test_repo")
        os.makedirs(os.path.join(git_test_repo, "eval"), exist_ok=True)
        os.makedirs(os.path.join(git_test_repo, "scripts"), exist_ok=True)
        shutil.copy(script_path, os.path.join(git_test_repo, "scripts", "check-eval-frozen.sh"))
        
        subprocess.run(["git", "init"], cwd=git_test_repo, capture_output=True, check=True)
        subprocess.run(["git", "config", "user.email", "test@test.com"], cwd=git_test_repo, capture_output=True, check=True)
        subprocess.run(["git", "config", "user.name", "Tester"], cwd=git_test_repo, capture_output=True, check=True)
        
        # Commit eval/FROZEN.sha256
        with open(os.path.join(git_test_repo, "eval", "FROZEN.sha256"), "w") as f:
            f.write("dummy-checksum  eval/runner.py\n")
        subprocess.run(["git", "add", "."], cwd=git_test_repo, capture_output=True, check=True)
        subprocess.run(["git", "commit", "-m", "Initial freeze"], cwd=git_test_repo, capture_output=True, check=True)

        # Delete from working tree
        os.remove(os.path.join(git_test_repo, "eval", "FROZEN.sha256"))
        
        # Run guard in the repo
        res_del = subprocess.run(["bash", "scripts/check-eval-frozen.sh"], cwd=git_test_repo, capture_output=True, text=True)
        self.assertEqual(res_del.returncode, 1)
        self.assertIn("committed in git HEAD but is missing from working tree", res_del.stdout)


if __name__ == "__main__":
    unittest.main()
