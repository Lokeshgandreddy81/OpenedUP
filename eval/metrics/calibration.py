"""eval/metrics/calibration.py

Calibration metrics: observed boundary/document accuracy per confidence decile.
Produces reliability table for checking model uncertainty fidelity.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import List, Tuple


@dataclass
class CalibrationBucket:
    """Statistics for one confidence interval bucket."""
    bucket_index: int
    low: float
    high: float
    doc_count: int
    mean_confidence: float
    observed_exact_rate: float
    mean_boundary_f1: float
    n_errors: int


def compute_calibration_table(
    doc_evaluations: List[Tuple[float, bool, float]],  # (confidence, document_exact, boundary_f1)
    n_buckets: int = 10,
) -> List[CalibrationBucket]:
    """Partitions document predictions into confidence deciles and evaluates observed performance."""
    buckets: List[CalibrationBucket] = []
    step = 1.0 / n_buckets

    for b in range(n_buckets):
        low = b * step
        high = (b + 1) * step
        # Include 1.0 in the last bucket
        if b == n_buckets - 1:
            matching = [d for d in doc_evaluations if low <= d[0] <= high]
        else:
            matching = [d for d in doc_evaluations if low <= d[0] < high]

        n_docs = len(matching)
        if n_docs > 0:
            mean_conf = sum(d[0] for d in matching) / n_docs
            exact_count = sum(1 for d in matching if d[1])
            exact_rate = exact_count / n_docs
            mean_f1 = sum(d[2] for d in matching) / n_docs
            n_errs = n_docs - exact_count
        else:
            mean_conf = (low + high) / 2.0
            exact_rate = 0.0
            mean_f1 = 0.0
            n_errs = 0

        buckets.append(
            CalibrationBucket(
                bucket_index=b,
                low=round(low, 2),
                high=round(high, 2),
                doc_count=n_docs,
                mean_confidence=round(mean_conf, 4),
                observed_exact_rate=round(exact_rate, 4),
                mean_boundary_f1=round(mean_f1, 4),
                n_errors=n_errs,
            )
        )

    return buckets
