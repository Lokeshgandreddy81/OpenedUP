"""tools/silver/__main__.py

CLI entry point for tools.silver commands:
  python -m tools.silver build --pdf PATH --out DIR [--level N]
"""

from __future__ import annotations

import argparse
import sys

from tools.silver.build import add_silver_parser, run_silver_cli


def main() -> None:
    parser = argparse.ArgumentParser(
        prog="python -m tools.silver",
        description="Silver-quality label bootstrap from embedded PDF bookmarks.",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    add_silver_parser(subparsers)

    args = parser.parse_args()

    if args.command == "build":
        run_silver_cli(args)
    else:
        parser.print_help()
        sys.exit(1)


if __name__ == "__main__":
    main()
