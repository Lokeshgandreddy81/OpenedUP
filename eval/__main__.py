"""eval/__main__.py

CLI entry point for Chapter Extraction Evaluation suite.
Commands:
  python -m eval run --split dev|test --pipeline NAME --out PATH
  python -m eval freeze
  python -m eval check-frozen
"""

from __future__ import annotations

import argparse
import sys

from eval.freeze import execute_check_frozen, execute_freeze
from eval.runner import PIPELINES, count_corpus, run_eval


def main():
    parser = argparse.ArgumentParser(
        prog="python -m eval",
        description="Chapter Extraction Evaluation Harness (Playbook Phase 2)",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    # 1. run command
    run_parser = subparsers.add_parser("run", help="Run pipeline evaluation on a corpus split")
    run_parser.add_argument(
        "--split",
        choices=["dev", "test", "synth"],
        required=True,
        help="Corpus split to evaluate (dev, test, or synth)",
    )
    run_parser.add_argument(
        "--pipeline",
        choices=list(PIPELINES.keys()),
        required=True,
        help="Pipeline to run (e.g. legacy, oracle)",
    )
    run_parser.add_argument(
        "--out",
        required=True,
        help="Path where output evaluation JSON will be saved",
    )
    run_parser.add_argument(
        "--labels-dir",
        default=None,
        help="Optional custom directory path to find label JSON files",
    )
    run_parser.add_argument(
        "--min-quality",
        choices=["reviewed", "all"],
        default="reviewed",
        help="Minimum label quality to include in headline metrics (default: reviewed)",
    )
    run_parser.add_argument(
        "--include-synthetic",
        action="store_true",
        default=False,
        help="Include synthetic documents in evaluation (required for synth split)",
    )
    run_parser.add_argument(
        "--i-know-this-is-the-final-run",
        action="store_true",
        default=False,
        help="Mandatory safety confirmation flag required to run on the locked test split",
    )

    # 2. count command
    count_parser = subparsers.add_parser("count", help="Count documents and check label quality breakdown")
    count_parser.add_argument(
        "--split",
        choices=["dev", "test", "synth"],
        required=True,
        help="Corpus split to inspect (dev, test, or synth)",
    )
    count_parser.add_argument(
        "--dir",
        default=None,
        help="Optional custom directory path to find label JSON files",
    )

    # 3. freeze command
    freeze_parser = subparsers.add_parser("freeze", help="Freeze eval/ and gold/test/ checksums")
    freeze_parser.add_argument(
        "--out",
        default="eval/FROZEN.sha256",
        help="Path to output checksum file (default: eval/FROZEN.sha256)",
    )

    # 3. check-frozen command
    check_parser = subparsers.add_parser("check-frozen", help="Verify eval/ checksums against recorded freeze file")
    check_parser.add_argument(
        "--file",
        default="eval/FROZEN.sha256",
        help="Path to freeze checksum file to verify (default: eval/FROZEN.sha256)",
    )

    args = parser.parse_args()

    if args.command == "run":
        run_eval(
            split=args.split,
            pipeline_name=args.pipeline,
            output_path=args.out,
            final_run_flag=args.i_know_this_is_the_final_run,
            custom_labels_dir=args.labels_dir,
            min_quality=args.min_quality,
            include_synthetic=args.include_synthetic,
        )
    elif args.command == "count":
        count_corpus(
            split=args.split,
            custom_dir=args.dir,
        )
    elif args.command == "freeze":
        code = execute_freeze(args.out)
        sys.exit(code)
    elif args.command == "check-frozen":
        code = execute_check_frozen(args.file)
        sys.exit(code)


if __name__ == "__main__":
    main()
