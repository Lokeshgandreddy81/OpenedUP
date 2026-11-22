"""eval/freeze.py

Freeze tooling for Chapter Extraction evaluation harness and gold test split.
Computes and verifies SHA-256 checksums to ensure eval metrics and test sets cannot be gamed.
"""

from __future__ import annotations

import hashlib
import os
import sys
from typing import List, Tuple

FROZEN_FILE_PATH = os.path.join("eval", "FROZEN.sha256")


def compute_file_sha256(filepath: str) -> str:
    """Computes SHA-256 hex digest for a single file."""
    h = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(65536):
            h.update(chunk)
    return h.hexdigest()


def gather_files_to_freeze() -> List[str]:
    """Finds all deterministic files in eval/ and gold/test/ to freeze."""
    targets: List[str] = []

    # 1. eval/ directory (excluding FROZEN.sha256, __pycache__, .pyc)
    if os.path.exists("eval"):
        for root, dirs, files in os.walk("eval"):
            # Exclude pycache
            dirs[:] = [d for d in dirs if d != "__pycache__"]
            for f in files:
                if f.endswith((".pyc", ".pyo")) or f == "FROZEN.sha256":
                    continue
                targets.append(os.path.normpath(os.path.join(root, f)))

    # 2. gold/test/ directory
    if os.path.exists(os.path.join("gold", "test")):
        for root, dirs, files in os.walk(os.path.join("gold", "test")):
            dirs[:] = [d for d in dirs if d != "__pycache__"]
            for f in files:
                if f.endswith((".pyc", ".pyo")):
                    continue
                targets.append(os.path.normpath(os.path.join(root, f)))

    targets.sort()
    return targets


def execute_freeze(output_path: str = FROZEN_FILE_PATH) -> int:
    """Computes hashes of eval/ and gold/test/ and writes to FROZEN.sha256."""
    files = gather_files_to_freeze()
    if not files:
        print("ERROR: No files found to freeze in eval/ or gold/test/")
        return 1

    lines: List[str] = []
    for fpath in files:
        sha = compute_file_sha256(fpath)
        lines.append(f"{sha}  {fpath}\n")

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        f.writelines(lines)

    print(f"Successfully froze {len(files)} files into {output_path}")
    return 0


def execute_check_frozen(frozen_path: str = FROZEN_FILE_PATH) -> int:
    """Verifies that all files listed in FROZEN.sha256 match their recorded checksums."""
    if not os.path.exists(frozen_path):
        print(f"ERROR: Frozen checksum file not found at {frozen_path}")
        return 1

    with open(frozen_path, "r", encoding="utf-8") as f:
        raw_lines = f.readlines()

    failures: List[str] = []
    verified_count = 0

    for line in raw_lines:
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = line.split(maxsplit=1)
        if len(parts) != 2:
            continue
        expected_sha, fpath = parts[0].strip(), parts[1].strip()
        # Handle Windows/Unix path normalization
        norm_path = os.path.normpath(fpath)
        if not os.path.exists(norm_path):
            print(f"{norm_path}: MISSING")
            failures.append(f"{norm_path} (missing)")
            continue

        actual_sha = compute_file_sha256(norm_path)
        if actual_sha.lower() != expected_sha.lower():
            print(f"{norm_path}: FAILED (expected {expected_sha}, got {actual_sha})")
            failures.append(norm_path)
        else:
            print(f"{norm_path}: OK")
            verified_count += 1

    print("=" * 60)
    if failures:
        print(f"VERIFICATION FAILED: {len(failures)} file(s) tampered or modified")
        return 1

    print(f"VERIFICATION PASSED: All {verified_count} frozen file(s) matched checksums.")
    return 0
