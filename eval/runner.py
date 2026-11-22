"""eval/runner.py

Orchestration runner for Chapter Extraction evaluation.
Executes registered pipelines across corpus splits, computes Playbook metrics,
and generates deterministic JSON and Markdown reports.
"""

from __future__ import annotations

import glob
import json
import os
import sys
import time
from typing import Any, Callable, Dict, List, Optional, Tuple

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "python", "src")))
from chapter_schemas import ExtractionResult

from eval.adapters.legacy import map_legacy_to_extraction_result, run_legacy_pipeline
from eval.adapters.oracle import run_oracle_pipeline
from eval.metrics.document_metrics import (
    CorpusEvaluationSummary,
    SingleDocEvaluation,
    StratumMetrics,
    evaluate_corpus,
    evaluate_single_document,
)
from eval.schema import GoldDocumentLabel

PipelineCallable = Callable[[GoldDocumentLabel], ExtractionResult]


def legacy_pipeline_wrapper(gold: GoldDocumentLabel) -> ExtractionResult:
    """Invokes legacy pipeline on the PDF pointed to by gold.source.

    Must run the actual Phase 0 legacy extractor on an existing PDF.
    Fails loudly if the PDF does not exist or the extractor fails.
    Never falls back to gold or synthetic data.
    """
    if not os.path.exists(gold.source):
        raise FileNotFoundError(
            f"PDF file not found for legacy extractor at '{gold.source}'. "
            "The legacy pipeline requires an actual PDF file and never falls back to gold data."
        )
    return run_legacy_pipeline(gold.source)


PIPELINES: Dict[str, PipelineCallable] = {
    "oracle": run_oracle_pipeline,
    "legacy": legacy_pipeline_wrapper,
}


def find_labels_for_split(split: str, custom_dir: Optional[str] = None) -> List[Tuple[str, GoldDocumentLabel]]:
    """Loads all GoldDocumentLabel files for a given split (dev or test)."""
    search_dirs = []
    if custom_dir:
        search_dirs.append(custom_dir)
    else:
        # Standard paths: gold/{split}/ followed by fixtures/eval/{split}/
        search_dirs.append(os.path.join("gold", split))
        search_dirs.append(os.path.join("fixtures", "eval", split))

    label_files: List[str] = []
    for d in search_dirs:
        if os.path.exists(d):
            found = glob.glob(os.path.join(d, "*.json"))
            if found:
                label_files = found
                break

    if not label_files:
        raise FileNotFoundError(f"No label files found for split '{split}' in search paths: {search_dirs}")

    # Deterministic sorting by filename
    label_files.sort()

    loaded: List[Tuple[str, GoldDocumentLabel]] = []
    for fpath in label_files:
        with open(fpath, "r", encoding="utf-8") as f:
            data = json.load(f)
        label = GoldDocumentLabel.model_validate(data)
        loaded.append((fpath, label))

    return loaded


def serialize_summary_to_dict(summary: CorpusEvaluationSummary) -> Dict[str, Any]:
    """Converts CorpusEvaluationSummary into a clean, deterministic dictionary."""
    def stratum_metrics_dict(s: StratumMetrics) -> Dict[str, Any]:
        return {
            "name": s.name,
            "n_docs": s.n_docs,
            "boundary_f1_t0_primary": {
                "f1": round(s.f1_t0_title.value, 4),
                "ci_95": [round(s.f1_t0_title.lower, 4), round(s.f1_t0_title.upper, 4)],
                "precision": s.precision_t0_title,
                "recall": s.recall_t0_title,
            },
            "boundary_f1_t0_notitle": {
                "f1": round(s.f1_t0_notitle.value, 4),
                "ci_95": [round(s.f1_t0_notitle.lower, 4), round(s.f1_t0_notitle.upper, 4)],
            },
            "boundary_f1_t1_with_title": {
                "f1": round(s.f1_t1_title.value, 4),
                "ci_95": [round(s.f1_t1_title.lower, 4), round(s.f1_t1_title.upper, 4)],
            },
            "type_accuracy": s.type_accuracy,
            "document_exact_rate": {
                "rate": round(s.document_exact_rate.value, 4),
                "ci_95": [round(s.document_exact_rate.lower, 4), round(s.document_exact_rate.upper, 4)],
                "n": s.document_exact_rate.n,
            },
            "auto_accept_rate": {
                "rate": round(s.auto_accept_rate.value, 4),
                "ci_95": [round(s.auto_accept_rate.lower, 4), round(s.auto_accept_rate.upper, 4)],
                "n": s.auto_accept_rate.n,
            },
            "silent_wrong_rate": {
                "rate": round(s.silent_wrong_rate.value, 4),
                "ci_95": [round(s.silent_wrong_rate.lower, 4), round(s.silent_wrong_rate.upper, 4)],
                "n": s.silent_wrong_rate.n,
                "rule_of_three_bound": s.silent_wrong_rate.rule_of_three_bound,
            },
            "error_detection_recall": {
                "rate": round(s.error_detection_recall.value, 4) if s.error_detection_recall.n > 0 else None,
                "ci_95": [round(s.error_detection_recall.lower, 4), round(s.error_detection_recall.upper, 4)] if s.error_detection_recall.n > 0 else None,
                "n": s.error_detection_recall.n,
            },
            "no_structure_misroute_rate": {
                "rate": round(s.no_structure_misroute_rate.value, 4) if s.no_structure_misroute_rate.n > 0 else None,
                "ci_95": [round(s.no_structure_misroute_rate.lower, 4), round(s.no_structure_misroute_rate.upper, 4)] if s.no_structure_misroute_rate.n > 0 else None,
                "n": s.no_structure_misroute_rate.n,
            },
            "llm_usage": {
                "avg_calls_per_doc": s.avg_llm_calls,
                "avg_tokens_per_doc": s.avg_llm_tokens,
            },
        }

    def stratum_timing_dict(s: StratumMetrics) -> Dict[str, Any]:
        return {
            "p50_ms": round(s.latency_p50_ms, 2),
            "p95_ms": round(s.latency_p95_ms, 2),
        }

    return {
        "evaluation_protocol": "Chapter Extraction Playbook Phase 2",
        "pipeline_name": summary.pipeline_name,
        "split": summary.split,
        "total_documents": summary.total_docs,
        "metrics": {
            "overall": stratum_metrics_dict(summary.overall),
            "by_doc_type": {k: stratum_metrics_dict(v) for k, v in sorted(summary.by_doc_type.items())},
            "by_scanned": {k: stratum_metrics_dict(v) for k, v in sorted(summary.by_scanned.items())},
            "by_language": {k: stratum_metrics_dict(v) for k, v in sorted(summary.by_language.items())},
            "by_script": {k: stratum_metrics_dict(v) for k, v in sorted(summary.by_script.items())},
            "reliability_table": [
                {
                    "bucket": f"[{b.low:.1f}, {b.high:.1f})",
                    "doc_count": b.doc_count,
                    "mean_confidence": b.mean_confidence,
                    "observed_exact_rate": b.observed_exact_rate,
                    "mean_boundary_f1": b.mean_boundary_f1,
                    "errors": b.n_errors,
                }
                for b in summary.calibration_table
            ],
            "failing_documents": summary.failing_documents,
        },
        "runtime_timings": {
            "overall": stratum_timing_dict(summary.overall),
            "by_doc_type": {k: stratum_timing_dict(v) for k, v in sorted(summary.by_doc_type.items())},
            "by_scanned": {k: stratum_timing_dict(v) for k, v in sorted(summary.by_scanned.items())},
            "by_language": {k: stratum_timing_dict(v) for k, v in sorted(summary.by_language.items())},
            "by_script": {k: stratum_timing_dict(v) for k, v in sorted(summary.by_script.items())},
        },
    }


def format_markdown_summary(summary: CorpusEvaluationSummary) -> str:
    """Renders comprehensive Markdown report conforming to the Playbook reporting specification."""
    lines: List[str] = []
    lines.append(f"# Chapter Extraction Evaluation Report: `{summary.pipeline_name}` on `{summary.split}` split\n")
    lines.append(f"**Total Documents Evaluated ($n$):** {summary.total_docs}\n")

    # Primary Playbook Table
    ov = summary.overall
    lines.append("## 1. Primary Playbook Measures\n")
    lines.append("| Measure | Value | 95% Interval | Sample Size ($n$) |")
    lines.append("|:---|:---:|:---:|:---:|")

    # Silent-wrong rate
    sw = ov.silent_wrong_rate
    sw_bound = f" (Rule of 3: $\\le {sw.rule_of_three_bound:.4f}$)" if sw.rule_of_three_bound else ""
    lines.append(f"| **Silent-wrong rate** | **{sw.value * 100:.2f}%** | [{sw.lower * 100:.2f}%, {sw.upper * 100:.2f}%]{sw_bound} | $n = {sw.n}$ auto-accepted |")

    # Auto-accept rate
    aa = ov.auto_accept_rate
    lines.append(f"| **Auto-accept rate** | **{aa.value * 100:.2f}%** | [{aa.lower * 100:.2f}%, {aa.upper * 100:.2f}%] | $n = {aa.n}$ docs |")

    # Error-detection recall (n/a when 0 boundary errors)
    ed = ov.error_detection_recall
    if ed.n == 0:
        lines.append("| **Error-detection recall** | **n/a** | n/a | $n = 0$ boundary errors |")
    else:
        lines.append(f"| **Error-detection recall** | **{ed.value * 100:.2f}%** | [{ed.lower * 100:.2f}%, {ed.upper * 100:.2f}%] | $n = {ed.n}$ boundary errors |")

    # no_structure-misroute rate (n/a when 0 no_structure docs)
    ns = ov.no_structure_misroute_rate
    if ns.n == 0:
        lines.append("| **no_structure-misroute rate** | **n/a** | n/a | $n = 0$ no_structure docs |")
    else:
        lines.append(f"| **no_structure-misroute rate** | **{ns.value * 100:.2f}%** | [{ns.lower * 100:.2f}%, {ns.upper * 100:.2f}%] | $n = {ns.n}$ no_structure docs |")

    # Boundary F1 at exact page (t=0)
    bf1 = ov.f1_t0_title
    lines.append(f"| **Boundary F1 at $t=0$ (with title)** | **{bf1.value:.4f}** | [{bf1.lower:.4f}, {bf1.upper:.4f}] | $n = {bf1.n}$ docs (bootstrap) |")

    # Boundary F1 without title
    bf1_notitle = ov.f1_t0_notitle
    lines.append(f"| Boundary F1 at $t=0$ (no title) | {bf1_notitle.value:.4f} | [{bf1_notitle.lower:.4f}, {bf1_notitle.upper:.4f}] | $n = {bf1_notitle.n}$ docs |")

    # Slack tolerance t=1
    bf1_t1 = ov.f1_t1_title
    lines.append(f"| Boundary F1 at $t=1$ (with title) | {bf1_t1.value:.4f} | [{bf1_t1.lower:.4f}, {bf1_t1.upper:.4f}] | $n = {bf1_t1.n}$ docs |")

    # Type accuracy
    lines.append(f"| Type accuracy (matched $t=0$) | {ov.type_accuracy * 100:.2f}% | — | over matched boundaries |")

    # Document exact
    de = ov.document_exact_rate
    lines.append(f"| Document-exact rate | {de.value * 100:.2f}% | [{de.lower * 100:.2f}%, {de.upper * 100:.2f}%] | $n = {de.n}$ docs |")

    # Latency and LLM
    lines.append(f"| p50 / p95 latency | {ov.latency_p50_ms:.1f} ms / {ov.latency_p95_ms:.1f} ms | — | born-digital & scans |")
    lines.append(f"| Average LLM calls / tokens | {ov.avg_llm_calls:.2f} calls / {ov.avg_llm_tokens:.1f} tokens | — | per document |")

    lines.append("\n> [!NOTE]\n> *Boundary metrics strictly exclude document opening (0, 0.0) and terminating (last page, 1.0) edges per SPEC §4.1 / §5.*")
    if sw.rule_of_three_bound:
        lines.append(f"> *Statistical property: Zero errors in $n = {sw.n}$ auto-accepted documents bounds the silent-wrong rate at approximately $3/n = {sw.rule_of_three_bound:.4f}$ ($3/n$ rule).*")

    # Strata breakdown
    lines.append("\n## 2. Strata Performance Breakdown\n")
    lines.append("| Stratum | Documents ($n$) | Boundary F1 ($t=0$, title) | Document-Exact Rate | Silent-Wrong Rate |")
    lines.append("|:---|:---:|:---:|:---:|:---:|")

    for k, s in sorted(summary.by_doc_type.items()):
        lines.append(f"| `{k}` | {s.n_docs} | {s.f1_t0_title.value:.4f} | {s.document_exact_rate.value * 100:.1f}% | {s.silent_wrong_rate.value * 100:.1f}% |")

    for k, s in sorted(summary.by_scanned.items()):
        lines.append(f"| `{k}` | {s.n_docs} | {s.f1_t0_title.value:.4f} | {s.document_exact_rate.value * 100:.1f}% | {s.silent_wrong_rate.value * 100:.1f}% |")

    for k, s in sorted(summary.by_language.items()):
        lines.append(f"| `lang={k}` | {s.n_docs} | {s.f1_t0_title.value:.4f} | {s.document_exact_rate.value * 100:.1f}% | {s.silent_wrong_rate.value * 100:.1f}% |")

    # Reliability / Calibration Table
    lines.append("\n## 3. Reliability & Calibration Table\n")
    lines.append("| Confidence Decile | Documents ($n$) | Mean Confidence | Observed Exact Rate | Mean Boundary F1 | Error Count |")
    lines.append("|:---|:---:|:---:|:---:|:---:|:---:|")
    for b in summary.calibration_table:
        lines.append(f"| `[{b.low:.1f}, {b.high:.1f})` | {b.doc_count} | {b.mean_confidence:.2f} | {b.observed_exact_rate * 100:.1f}% | {b.mean_boundary_f1:.4f} | {b.n_errors} |")

    # Failing documents list
    lines.append("\n## 4. Failing Documents List\n")
    if not summary.failing_documents:
        lines.append("Zero failing documents in this evaluation run (100% document-exact).\n")
    else:
        for f in summary.failing_documents:
            reasons_str = "; ".join(f["reasons"]) or "None reported"
            lines.append(f"- **`{f['doc_id'][:16]}...`** (`{f['doc_type']}`, status=`{f['status']}`, conf={f['confidence']}): {reasons_str}")

    return "\n".join(lines)


def run_eval(
    split: str,
    pipeline_name: str,
    output_path: str,
    final_run_flag: bool = False,
    custom_labels_dir: Optional[str] = None,
) -> CorpusEvaluationSummary:
    """Top-level entry point executing pipeline evaluation over a split."""
    # Split gate: test split requires explicit confirmation
    if split == "test" and not final_run_flag:
        print("=" * 80)
        print("GATE REFUSAL: The 'test' split is locked to prevent test-set contamination.")
        print("Evaluation on 'test' is permitted only once as a final release check.")
        print("Pass --i-know-this-is-the-final-run to override, with explicit stakeholder authorization.")
        print("=" * 80)
        sys.exit(1)

    if split == "test":
        print("=" * 80)
        print("WARNING: Evaluating on the final locked test split! This run will be permanently recorded.")
        print("=" * 80)

    if pipeline_name not in PIPELINES:
        raise ValueError(f"Unknown pipeline '{pipeline_name}'. Registered: {list(PIPELINES.keys())}")

    pipeline_fn = PIPELINES[pipeline_name]

    # Load labels
    labels = find_labels_for_split(split, custom_dir=custom_labels_dir)
    print(f"Loaded {len(labels)} label file(s) for split '{split}'")

    doc_evals: List[SingleDocEvaluation] = []
    for fpath, label in labels:
        # Run pipeline with wall-clock timing
        t0 = time.perf_counter()
        pred = pipeline_fn(label)
        wall_ms = (time.perf_counter() - t0) * 1000.0
        # Evaluate document with measured wall time
        evaluation = evaluate_single_document(label, pred, wall_elapsed_ms=wall_ms)
        doc_evals.append(evaluation)

    # Aggregate
    summary = evaluate_corpus(pipeline_name, split, doc_evals)

    # Save JSON report
    data_dict = serialize_summary_to_dict(summary)
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data_dict, f, indent=2, sort_keys=True)
    print(f"Saved evaluation JSON: {output_path}")

    # Save Markdown report
    md_path = output_path.replace(".json", ".md") if output_path.endswith(".json") else output_path + ".md"
    md_content = format_markdown_summary(summary)
    with open(md_path, "w", encoding="utf-8") as f:
        f.write(md_content)
    print(f"Saved evaluation Markdown: {md_path}")

    return summary
