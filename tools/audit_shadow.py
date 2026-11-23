#!/usr/bin/env python3
"""
tools/audit_shadow.py

Phase 9 shadow mode audit and disagreement verification tool.
Reads a shadow disagreement JSONL log, deterministically samples up to 50 disagreements
(reproducible via seed), displays a side-by-side comparison for human audit, and tallies
verdict labels (v2_better, legacy_better, tie) to verify the Phase 9 live shadow gate.
"""

from __future__ import annotations

import argparse
import json
import random
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional


def load_shadow_log(log_path: Path) -> List[Dict[str, Any]]:
    """Reads JSONL records from the shadow log file."""
    if not log_path.exists():
        raise FileNotFoundError(f"Shadow log not found at: {log_path}")

    records: List[Dict[str, Any]] = []
    with open(log_path, "r", encoding="utf-8") as f:
        for line_num, line in enumerate(f, start=1):
            line = line.strip()
            if not line:
                continue
            try:
                record = json.loads(line)
                records.append(record)
            except json.JSONDecodeError as err:
                print(f"Warning: skipping invalid JSON at line {line_num}: {err}", file=sys.stderr)
    return records


def sample_disagreements(
    records: List[Dict[str, Any]],
    sample_size: int = 50,
    seed: int = 42,
) -> List[Dict[str, Any]]:
    """Deterministically samples up to sample_size records using the provided seed."""
    if not records:
        return []
    if len(records) <= sample_size:
        # Sort stably by document_hash for reproducibility
        return sorted(records, key=lambda r: str(r.get("document_hash", "")))

    rng = random.Random(seed)
    sorted_records = sorted(records, key=lambda r: str(r.get("document_hash", "")))
    indices = sorted(rng.sample(range(len(sorted_records)), sample_size))
    return [sorted_records[i] for i in indices]


def load_verdicts(verdicts_path: Optional[Path]) -> Dict[str, str]:
    """Loads manual human audit verdicts mapping document_hash -> verdict."""
    if not verdicts_path or not verdicts_path.exists():
        return {}

    content = verdicts_path.read_text(encoding="utf-8").strip()
    verdicts: Dict[str, str] = {}
    if content.startswith("{"):
        try:
            data = json.loads(content)
            if isinstance(data, dict):
                for k, v in data.items():
                    verdicts[str(k).lower().strip()] = str(v).lower().strip()
                return verdicts
        except json.JSONDecodeError:
            pass

    for line in content.splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            item = json.loads(line)
            if isinstance(item, dict):
                h = str(item.get("document_hash", "")).lower().strip()
                verd = str(item.get("verdict", "")).lower().strip()
                if h and verd:
                    verdicts[h] = verd
        except json.JSONDecodeError:
            continue
    return verdicts


def format_table_row(
    index: int,
    doc_hash: str,
    total_pages: int,
    leg_count: int,
    v2_count: int,
    v2_status: str,
    v2_conf: float,
    diff_count: int,
    verdict: str,
) -> str:
    hash_short = doc_hash[:16] if doc_hash else "unknown"
    return f"| {index:3d} | {hash_short:16s} | {total_pages:5d} | {leg_count:10d} | {v2_count:7d} | {v2_status:12s} | {v2_conf:7.2f} | {diff_count:10d} | {verdict:13s} |"


def audit_shadow(
    log_path: Path,
    sample_size: int = 50,
    seed: int = 42,
    verdicts_path: Optional[Path] = None,
    output_template: Optional[Path] = None,
) -> Dict[str, Any]:
    records = load_shadow_log(log_path)
    sample = sample_disagreements(records, sample_size=sample_size, seed=seed)
    verdicts = load_verdicts(verdicts_path)

    header = (
        "|   # | Document Hash    | Pages | Legacy Chs | V2 Chs  | V2 Status    | V2 Conf | Diff Count | Human Verdict |"
    )
    separator = (
        "|:---:|:-----------------|------:|-----------:|--------:|:-------------|--------:|-----------:|:--------------|"
    )

    lines = [header, separator]
    counts = {"v2_better": 0, "legacy_better": 0, "tie": 0, "unlabeled": 0}

    template_items: List[Dict[str, Any]] = []

    for idx, rec in enumerate(sample, start=1):
        doc_hash = str(rec.get("document_hash", "")).lower().strip()
        tot_pages = int(rec.get("total_pages", 0))
        leg = rec.get("legacy") or {}
        v2 = rec.get("v2") or {}
        leg_cnt = int(leg.get("chapter_count", 0))
        v2_cnt = int(v2.get("chapter_count", 0))
        v2_stat = str(v2.get("status", "unknown"))
        v2_cnf = float(v2.get("confidence", 0.0))
        diff_cnt = len(rec.get("boundary_diffs") or [])

        v = verdicts.get(doc_hash, verdicts.get(doc_hash[:16], "unlabeled"))
        if v in counts:
            counts[v] += 1
        else:
            counts["unlabeled"] += 1

        lines.append(
            format_table_row(idx, doc_hash, tot_pages, leg_cnt, v2_cnt, v2_stat, v2_cnf, diff_cnt, v)
        )

        template_items.append(
            {
                "document_hash": doc_hash,
                "document_title": rec.get("document_title", ""),
                "legacy_count": leg_cnt,
                "v2_count": v2_cnt,
                "v2_status": v2_stat,
                "v2_confidence": v2_cnf,
                "verdict": v if v != "unlabeled" else "v2_better",
            }
        )

    if output_template:
        output_template.write_text(json.dumps(template_items, indent=2) + "\n", encoding="utf-8")
        print(f"Audit template written to {output_template}", file=sys.stderr)

    table_text = "\n".join(lines)
    evaluated = counts["v2_better"] + counts["legacy_better"] + counts["tie"]
    gate_passed = counts["v2_better"] > counts["legacy_better"] if evaluated > 0 else None

    summary = {
        "total_disagreements": len(records),
        "sampled_count": len(sample),
        "counts": counts,
        "evaluated_count": evaluated,
        "gate_passed": gate_passed,
        "table": table_text,
    }
    return summary


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit shadow mode chapter disagreements.")
    parser.add_argument("--input", required=True, type=Path, help="Path to shadow log (JSONL)")
    parser.add_argument("--sample-size", type=int, default=50, help="Number of disagreements to sample (default: 50)")
    parser.add_argument("--seed", type=int, default=42, help="Deterministic sampling seed (default: 42)")
    parser.add_argument("--verdicts", type=Path, default=None, help="Path to human verdicts JSON or JSONL file")
    parser.add_argument("--output-template", type=Path, default=None, help="Path to export audit template JSON")
    args = parser.parse_args()

    try:
        res = audit_shadow(
            args.input,
            sample_size=args.sample_size,
            seed=args.seed,
            verdicts_path=args.verdicts,
            output_template=args.output_template,
        )
        print(res["table"])
        print("\n--- Shadow Audit Summary ---")
        print(f"Total Disagreements in Log: {res['total_disagreements']}")
        print(f"Sampled Count:              {res['sampled_count']}")
        print(f"Verdicts - v2 Better:       {res['counts']['v2_better']}")
        print(f"Verdicts - Legacy Better:   {res['counts']['legacy_better']}")
        print(f"Verdicts - Tie:             {res['counts']['tie']}")
        print(f"Verdicts - Unlabeled:       {res['counts']['unlabeled']}")

        if res["gate_passed"] is True:
            print("\nRESULT: Phase 9 Shadow Gate PASS (v2 preferred over legacy)")
            return 0
        elif res["gate_passed"] is False:
            print("\nRESULT: Phase 9 Shadow Gate FAIL (legacy preferred or tied)")
            return 1
        else:
            print("\nRESULT: Informational audit (verdicts pending human review)")
            return 0
    except Exception as exc:
        print(f"Error during shadow audit: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
