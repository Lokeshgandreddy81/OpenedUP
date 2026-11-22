"""tools/label/__main__.py

CLI entry point for tools.label commands:
  python -m tools.label ingest PATH --source ... --license ... --doc-type ...
  python -m tools.label serve --split dev|test [--port 8080] [--corpus-dir PATH]
"""

from __future__ import annotations

import argparse
import sys

from tools.label.ingest import add_ingest_parser, run_ingest_cli


def main() -> None:
    parser = argparse.ArgumentParser(
        prog="python -m tools.label",
        description="Corpus management and labeling helper tools for Chapter Extraction.",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    add_ingest_parser(subparsers)

    # Optional placeholder for serve parser (will be wired in Milestone 7)
    try:
        from tools.label.server import add_server_parser, run_server_cli
        add_server_parser(subparsers)
    except ImportError:
        pass

    args = parser.parse_args()

    if args.command == "ingest":
        run_ingest_cli(args)
    elif args.command == "serve":
        from tools.label.server import run_server_cli
        run_server_cli(args)
    else:
        parser.print_help()
        sys.exit(1)


if __name__ == "__main__":
    main()
