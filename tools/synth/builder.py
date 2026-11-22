"""tools/synth/builder.py

Batch orchestrator for building reproducible synthetic PDF stress datasets,
persisting PDF binaries to $CHAPTER_CORPUS_DIR, saving labels to gold/synth/,
and generating the dataset manifest.
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from typing import Any, Dict, List, Optional, Tuple

from tools.synth.generator import generate_synthetic_variant
from tools.synth.patterns import ALL_PATTERNS


def build_synthetic_corpus(
    seed: int = 42,
    count: int = 168,
    out_dir: Optional[str] = None,
    labels_dir: Optional[str] = None,
) -> Tuple[List[Dict[str, Any]], Dict[str, int]]:
    """Builds synthetic dataset across all 21 layout patterns.

    PDFs are saved to <out_dir>/pdfs/{sha256}.pdf.
    Labels are saved to <labels_dir>/{sha256}.json.
    Manifest is saved to <labels_dir>/manifest.json and <out_dir>/manifest.json.
    """
    corpus_root = os.path.abspath(out_dir or os.environ.get("CHAPTER_CORPUS_DIR", os.path.expanduser("~/chapter-corpus")))
    pdfs_dir = os.path.join(corpus_root, "pdfs")
    os.makedirs(pdfs_dir, exist_ok=True)

    gold_synth_dir = os.path.abspath(labels_dir or os.path.join("gold", "synth"))
    os.makedirs(gold_synth_dir, exist_ok=True)

    index_path = os.path.join(corpus_root, "index.json")
    corpus_index: Dict[str, Any] = {}
    if os.path.exists(index_path):
        try:
            with open(index_path, "r", encoding="utf-8") as f:
                corpus_index = json.load(f)
        except Exception:
            corpus_index = {}

    num_patterns = len(ALL_PATTERNS)
    # Ensure minimum 3 variants per pattern and total >= 150
    variants_per_pattern = max(8, (count + num_patterns - 1) // num_patterns)
    actual_count = variants_per_pattern * num_patterns

    manifest: List[Dict[str, Any]] = []
    pattern_counts: Dict[str, int] = {}
    variant_counter = 0

    print(f"Building synthetic stress set: {actual_count} variants ({variants_per_pattern} per pattern across {num_patterns} patterns, seed={seed})...")

    for pat in ALL_PATTERNS:
        pattern_name = pat.name
        pattern_counts[pattern_name] = 0

        for v_idx in range(variants_per_pattern):
            variant_counter += 1
            variant_id = f"synth_{variant_counter:03d}_{pattern_name}_{v_idx}"

            pdf_bytes, gold_label, params = generate_synthetic_variant(
                pattern_name=pattern_name,
                variant_idx=v_idx,
                seed=seed,
            )

            sha256 = gold_label.pdf_sha256
            pdf_filename = f"{sha256}.pdf"
            pdf_path = os.path.join(pdfs_dir, pdf_filename)
            label_filename = f"{sha256}.json"
            label_path = os.path.join(gold_synth_dir, label_filename)

            # 1. Write PDF binary to external corpus dir (never in git)
            with open(pdf_path, "wb") as f:
                f.write(pdf_bytes)

            # 2. Write GoldDocumentLabel JSON
            label_dict = gold_label.model_dump()
            with open(label_path, "w", encoding="utf-8") as f:
                json.dump(label_dict, f, indent=2, sort_keys=True)

            # 3. Update corpus index
            corpus_index[sha256] = {
                "relative_path": f"pdfs/{pdf_filename}",
                "source": f"synth:{pattern_name}",
                "license": "CC0-1.0",
                "doc_type": gold_label.doc_type,
                "scanned": False,
                "language": gold_label.language,
                "script": gold_label.script,
                "page_count": gold_label.page_count,
                "consent": "synthetic",
            }

            # 4. Manifest entry
            manifest_entry = {
                "variant_id": variant_id,
                "variant_index": v_idx,
                "pattern": pattern_name,
                "category": pat.category,
                "seed": seed,
                "pdf_sha256": sha256,
                "page_count": gold_label.page_count,
                "segment_count": len(gold_label.segments),
                "doc_type": gold_label.doc_type,
                "pdf_path": pdf_path,
                "label_path": label_path,
                "parameters": params,
            }
            manifest.append(manifest_entry)
            pattern_counts[pattern_name] += 1

    # Save corpus index
    with open(index_path, "w", encoding="utf-8") as f:
        json.dump(corpus_index, f, indent=2, sort_keys=True)

    # Save manifest JSON in both locations
    manifest_synth_path = os.path.join(gold_synth_dir, "manifest.json")
    with open(manifest_synth_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, sort_keys=True)

    manifest_corpus_path = os.path.join(corpus_root, "manifest.json")
    with open(manifest_corpus_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, sort_keys=True)

    print(f"Generated {len(manifest)} synthetic variants.")
    print(f"PDFs written to: {pdfs_dir}")
    print(f"Labels written to: {gold_synth_dir}")
    print(f"Manifest written to: {manifest_synth_path}")

    return manifest, pattern_counts


def _run_subprocess_build_hashes(seed: int, count_per_pattern: int, pythonhashseed: int) -> Dict[str, str]:
    """Runs a dedicated subprocess with fixed PYTHONHASHSEED to compute hashes for all variants."""
    worker_script = (
        "import json, sys\n"
        "from tools.synth.patterns import ALL_PATTERNS\n"
        "from tools.synth.generator import generate_synthetic_variant\n"
        "seed = int(sys.argv[1])\n"
        "count = int(sys.argv[2])\n"
        "res = {}\n"
        "for p in ALL_PATTERNS:\n"
        "    for v in range(count):\n"
        "        _, l, _ = generate_synthetic_variant(p.name, v, seed)\n"
        "        res[f'{p.name}_{v}'] = l.pdf_sha256\n"
        "print(json.dumps(res))\n"
    )
    env = os.environ.copy()
    env["PYTHONHASHSEED"] = str(pythonhashseed)
    proc = subprocess.run(
        [sys.executable, "-c", worker_script, str(seed), str(count_per_pattern)],
        env=env,
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(proc.stdout)


def verify_reproducibility(
    seed: int = 42,
    count_per_pattern: int = 8,
    hash_seeds: Tuple[int, int] = (1, 2),
) -> Tuple[bool, List[str]]:
    """Builds variants across two independent fresh subprocesses with differing PYTHONHASHSEED values.

    Guarantees cross-process and cross-environment reproducibility without hidden process-level hash salt.
    """
    hseed1, hseed2 = hash_seeds
    hashes1 = _run_subprocess_build_hashes(seed, count_per_pattern, hseed1)
    hashes2 = _run_subprocess_build_hashes(seed, count_per_pattern, hseed2)

    mismatches: List[str] = []
    all_keys = sorted(set(hashes1.keys()) | set(hashes2.keys()))
    for k in all_keys:
        v1 = hashes1.get(k)
        v2 = hashes2.get(k)
        if v1 != v2:
            mismatches.append(f"{k}: hashseed={hseed1} ({v1[:12] if v1 else 'missing'}) != hashseed={hseed2} ({v2[:12] if v2 else 'missing'})")

    is_identical = len(mismatches) == 0
    return is_identical, mismatches
