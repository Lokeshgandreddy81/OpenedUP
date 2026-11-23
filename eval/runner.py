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


def resolve_pdf_path(
    sha256: str,
    source_hint: Optional[str] = None,
    corpus_dir: Optional[str] = None,
) -> str:
    """Resolves the absolute path to a PDF from its SHA-256 or source hint.

    1. Checks corpus index (<CHAPTER_CORPUS_DIR>/index.json) for relative_path.
    2. Checks direct standard path (<CHAPTER_CORPUS_DIR>/pdfs/{sha256}.pdf).
    3. Falls back to source_hint if source_hint exists on disk.
    4. Fails loudly with FileNotFoundError if the PDF cannot be located.
    """
    corpus_root = os.path.abspath(corpus_dir or os.environ.get("CHAPTER_CORPUS_DIR", "./corpus"))
    index_path = os.path.join(corpus_root, "index.json")

    # 1. Corpus index lookup
    if os.path.exists(index_path):
        try:
            with open(index_path, "r", encoding="utf-8") as f:
                index = json.load(f)
            if isinstance(index, dict) and sha256 in index:
                rel = index[sha256].get("relative_path")
                if rel:
                    cand = os.path.abspath(os.path.join(corpus_root, rel))
                    if os.path.exists(cand):
                        return cand
        except Exception:
            pass

    # 2. Direct standard corpus location
    cand_direct = os.path.join(corpus_root, "pdfs", f"{sha256}.pdf")
    if os.path.exists(cand_direct):
        return os.path.abspath(cand_direct)

    # 3. Fallback to source_hint if provided and exists
    if source_hint and os.path.exists(source_hint):
        return os.path.abspath(source_hint)

    # 4. Loud failure
    raise FileNotFoundError(
        f"PDF file not found: SHA-256 '{sha256}' not found in corpus at '{corpus_root}' "
        f"and source hint '{source_hint}' is missing or invalid. "
        "Real PDF binary is required; no fallback to gold or synthetic data permitted."
    )


def legacy_pipeline_wrapper(gold: GoldDocumentLabel) -> ExtractionResult:
    """Invokes legacy pipeline on the PDF resolved from gold.pdf_sha256 / gold.source.

    Must run the actual Phase 0 legacy extractor on an existing PDF.
    Fails loudly if the PDF does not exist or the extractor fails.
    Never falls back to gold or synthetic data.
    """
    pdf_path = resolve_pdf_path(gold.pdf_sha256, source_hint=gold.source)
    return run_legacy_pipeline(pdf_path)


PIPELINES: Dict[str, PipelineCallable] = {
    "oracle": run_oracle_pipeline,
    "legacy": legacy_pipeline_wrapper,
}


def find_labels_for_split(split: str, custom_dir: Optional[str] = None) -> List[Tuple[str, GoldDocumentLabel]]:
    """Loads all GoldDocumentLabel files for a given split (dev, test, or synth)."""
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
            found = [f for f in glob.glob(os.path.join(d, "*.json")) if not os.path.basename(f).startswith("manifest")]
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

        # STRICT GATE: Synthetic labels must NEVER be accepted in gold/test/
        if ("gold/test" in fpath or fpath.startswith(os.path.join("gold", "test"))) or (split == "test" and not custom_dir and "fixtures" not in fpath):
            if label.label_quality == "synthetic" or label.source.startswith("synth:") or label.source == "synthetic":
                raise ValueError(
                    f"CRITICAL TEST-SPLIT VIOLATION: Synthetic label found in gold/test: {fpath} ({label.pdf_sha256}). "
                    "Synthetic documents are strictly prohibited from entering gold/test/."
                )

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


def compute_pattern_breakdown(
    labels: List[Tuple[str, GoldDocumentLabel]],
    doc_evals: List[SingleDocEvaluation],
) -> Dict[str, Dict[str, Any]]:
    """Groups evaluations by layout pattern and computes document-exact and boundary F1 per pattern."""
    pattern_groups: Dict[str, List[Tuple[GoldDocumentLabel, SingleDocEvaluation]]] = {}
    for (_, label), evaluation in zip(labels, doc_evals):
        if label.source.startswith("synth:"):
            pat = label.source.split("synth:", 1)[1]
        else:
            pat = label.doc_type
        pattern_groups.setdefault(pat, []).append((label, evaluation))

    breakdown: Dict[str, Dict[str, Any]] = {}
    for pat, pairs in sorted(pattern_groups.items()):
        n = len(pairs)
        exact_count = sum(1 for _, ev in pairs if ev.document_exact)
        auto_accept_count = sum(1 for _, ev in pairs if ev.status == "auto_accepted")
        silent_wrong_count = sum(1 for _, ev in pairs if ev.silent_wrong)

        # Micro F1 at t=0 with title
        tp = sum(ev.metrics.t0_with_title.tp for _, ev in pairs)
        fp = sum(ev.metrics.t0_with_title.fp for _, ev in pairs)
        fn = sum(ev.metrics.t0_with_title.fn for _, ev in pairs)
        if tp + fp + fn == 0:
            f1 = 1.0
        else:
            denom = 2 * tp + fp + fn
            f1 = (2.0 * tp) / denom if denom > 0 else 0.0

        breakdown[pat] = {
            "pattern": pat,
            "n_docs": n,
            "boundary_f1_t0_title": round(f1, 4),
            "document_exact_rate": round(exact_count / n, 4) if n > 0 else 0.0,
            "auto_accept_rate": round(auto_accept_count / n, 4) if n > 0 else 0.0,
            "silent_wrong_rate": round(silent_wrong_count / auto_accept_count, 4) if auto_accept_count > 0 else 0.0,
        }
    return breakdown


def format_markdown_summary(
    summary: CorpusEvaluationSummary,
    pattern_breakdown: Optional[Dict[str, Dict[str, Any]]] = None,
) -> str:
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

    # Synthetic pattern performance table
    if pattern_breakdown:
        lines.append("\n## 2b. Synthetic Pattern Performance Breakdown\n")
        lines.append("| Pattern | Documents ($n$) | Boundary F1 ($t=0$, title) | Document-Exact Rate | Auto-Accept Rate | Silent-Wrong Rate |")
        lines.append("|:---|:---:|:---:|:---:|:---:|:---:|")
        for pat, pdata in sorted(pattern_breakdown.items()):
            lines.append(
                f"| `{pat}` | {pdata['n_docs']} | {pdata['boundary_f1_t0_title']:.4f} | "
                f"{pdata['document_exact_rate'] * 100:.1f}% | {pdata['auto_accept_rate'] * 100:.1f}% | "
                f"{pdata['silent_wrong_rate'] * 100:.1f}% |"
            )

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
    min_quality: str = "reviewed",
    include_synthetic: bool = False,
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

    # Synthetic document gate: excluded from headline metrics by default
    if split == "synth":
        if not include_synthetic:
            print("Notice: Synthetic documents are excluded from headline metrics by default.")
            print("Pass --include-synthetic to evaluate the 'synth' split.")
            labels = []
        else:
            print(f"Including {len(labels)} synthetic document(s) in evaluation.")

    # Quality filter: agent_draft_unreviewed excluded by default from headline metrics
    if min_quality == "reviewed":
        filtered = [(fpath, label) for fpath, label in labels if label.label_quality != "agent_draft_unreviewed"]
        excluded = len(labels) - len(filtered)
        if excluded > 0:
            print(
                f"Label-quality filter: excluded {excluded} unreviewed document(s) "
                "(label_quality='agent_draft_unreviewed') from headline metrics."
            )
        labels = filtered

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

    # Compute per-pattern breakdown for synthetic stress analysis
    pattern_breakdown = None
    if split == "synth" or any(l.label_quality == "synthetic" for _, l in labels):
        pattern_breakdown = compute_pattern_breakdown(labels, doc_evals)

    # Save JSON report
    data_dict = serialize_summary_to_dict(summary)
    if pattern_breakdown:
        data_dict["by_pattern"] = pattern_breakdown

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data_dict, f, indent=2, sort_keys=True)
    print(f"Saved evaluation JSON: {output_path}")

    # Save Markdown report
    md_path = output_path.replace(".json", ".md") if output_path.endswith(".json") else output_path + ".md"
    md_content = format_markdown_summary(summary, pattern_breakdown=pattern_breakdown)
    with open(md_path, "w", encoding="utf-8") as f:
        f.write(md_content)
    print(f"Saved evaluation Markdown: {md_path}")

    return summary


def count_corpus(split: str, custom_dir: Optional[str] = None) -> Dict[str, Any]:
    """Counts documents in split grouped by label_quality and checks Phase 3 gate."""
    labels = find_labels_for_split(split, custom_dir=custom_dir)
    breakdown: Dict[str, int] = {}
    for _, label in labels:
        q = label.label_quality or "unknown"
        breakdown[q] = breakdown.get(q, 0) + 1

    gold_count = breakdown.get("gold", 0)
    silver_count = breakdown.get("silver", 0)
    synthetic_count = breakdown.get("synthetic", 0)
    unreviewed_count = breakdown.get("agent_draft_unreviewed", 0)
    reviewed_count = gold_count + silver_count
    total_count = len(labels)

    # Phase 3 gate rule: at least 50 reviewed dev documents (gold plus silver), of which at least 25 are gold
    gate_met = (reviewed_count >= 50) and (gold_count >= 25)

    print("=" * 80)
    print(f"Corpus Count Summary: '{split}' split ({total_count} total documents)")
    print("=" * 80)
    print(f"  - {'gold':26s}: {gold_count:4d}")
    print(f"  - {'silver':26s}: {silver_count:4d}")
    print(f"  - {'synthetic':26s}: {synthetic_count:4d}")
    print(f"  - {'agent_draft_unreviewed':26s}: {unreviewed_count:4d}")
    for q, count in sorted(breakdown.items()):
        if q not in ("gold", "silver", "synthetic", "agent_draft_unreviewed"):
            print(f"  - {q:26s}: {count:4d}")
    print("-" * 80)
    print(f"Total Reviewed Real Documents (gold + silver): {reviewed_count} (target: >= 50)")
    print(f"Human Gold Documents: {gold_count} (target: >= 25)")
    status_str = "MET" if gate_met else f"NOT MET ({reviewed_count}/50 reviewed, {gold_count}/25 gold)"
    print(f"Phase 3 Gate Status: {status_str}")
    print("=" * 80)

    return {
        "split": split,
        "total_documents": total_count,
        "breakdown": breakdown,
        "reviewed_documents": reviewed_count,
        "gold_documents": gold_count,
        "silver_documents": silver_count,
        "synthetic_documents": synthetic_count,
        "agent_draft_documents": unreviewed_count,
        "gate_met": gate_met,
    }
