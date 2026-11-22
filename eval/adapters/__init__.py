"""eval/adapters package."""

from eval.adapters.legacy import map_legacy_to_extraction_result, run_legacy_pipeline
from eval.adapters.oracle import run_oracle_pipeline

__all__ = [
    "map_legacy_to_extraction_result",
    "run_legacy_pipeline",
    "run_oracle_pipeline",
]
