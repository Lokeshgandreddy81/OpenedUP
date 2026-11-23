"""eval/metrics/intervals.py

Confidence intervals for rates and metrics:
- 95% Wilson score interval for proportions/rates
- Document-level bootstrap for boundary F1 scores with fixed deterministic seed
"""

from __future__ import annotations

import math
import random
from dataclasses import dataclass
from typing import List, Optional, Tuple


@dataclass(frozen=True)
class ConfidenceInterval:
    """Estimated metric value with 95% confidence interval bounds and sample size n."""
    value: float
    lower: float
    upper: float
    n: int
    rule_of_three_bound: Optional[float] = None  # 3/n upper bound if 0 errors


def wilson_score_interval(k: int, n: int, confidence: float = 0.95) -> ConfidenceInterval:
    """Computes the 95% Wilson score confidence interval for a proportion k / n.

    Handles edge cases (k=0, k=n, n=0) gracefully without collapsing to degenerate bounds.
    """
    if n <= 0:
        return ConfidenceInterval(value=0.0, lower=0.0, upper=1.0, n=0, rule_of_three_bound=None)

    p_hat = k / n
    # Standard normal quantile for 95% two-sided confidence: z ~= 1.959964
    z = 1.959964

    z2 = z * z
    denom = 1.0 + z2 / n
    center = (p_hat + z2 / (2.0 * n)) / denom
    spread = (z * math.sqrt((p_hat * (1.0 - p_hat) / n) + (z2 / (4.0 * n * n)))) / denom

    lower = max(0.0, center - spread)
    upper = min(1.0, center + spread)

    # Rule of three note when k == 0: 95% upper bound is approx 3 / n
    rule_of_three = (3.0 / n) if k == 0 else None

    return ConfidenceInterval(
        value=p_hat,
        lower=lower,
        upper=upper,
        n=n,
        rule_of_three_bound=rule_of_three,
    )


def bootstrap_f1_ci(
    doc_counts: List[Tuple[int, int, int]],  # List of (tp, fp, fn) per document
    n_resamples: int = 1000,
    seed: int = 42,
) -> ConfidenceInterval:
    """Computes document-level non-parametric bootstrap confidence interval for micro-F1.

    Resamples documents with replacement, sums (TP, FP, FN), and recalculates micro-F1.
    """
    n_docs = len(doc_counts)
    if n_docs == 0:
        return ConfidenceInterval(value=0.0, lower=0.0, upper=1.0, n=0)

    # Observed point estimate
    total_tp = sum(c[0] for c in doc_counts)
    total_fp = sum(c[1] for c in doc_counts)
    total_fn = sum(c[2] for c in doc_counts)

    p = total_tp / (total_tp + total_fp) if (total_tp + total_fp) > 0 else 0.0
    r = total_tp / (total_tp + total_fn) if (total_tp + total_fn) > 0 else 0.0
    obs_f1 = (2.0 * p * r) / (p + r) if (p + r) > 0 else (1.0 if total_tp == 0 and total_fp == 0 and total_fn == 0 else 0.0)

    if n_docs == 1:
        return ConfidenceInterval(value=obs_f1, lower=obs_f1, upper=obs_f1, n=1)

    # Deterministic RNG
    rng = random.Random(seed)
    boot_f1s: List[float] = []

    for _ in range(n_resamples):
        sample = rng.choices(doc_counts, k=n_docs)
        s_tp = sum(c[0] for c in sample)
        s_fp = sum(c[1] for c in sample)
        s_fn = sum(c[2] for c in sample)

        sp = s_tp / (s_tp + s_fp) if (s_tp + s_fp) > 0 else 0.0
        sr = s_tp / (s_tp + s_fn) if (s_tp + s_fn) > 0 else 0.0
        sf1 = (2.0 * sp * sr) / (sp + sr) if (sp + sr) > 0 else (1.0 if s_tp == 0 and s_fp == 0 and s_fn == 0 else 0.0)
        boot_f1s.append(sf1)

    boot_f1s.sort()
    # 2.5% and 97.5% percentiles
    low_idx = int(math.floor(0.025 * n_resamples))
    high_idx = int(math.ceil(0.975 * n_resamples)) - 1
    low_idx = max(0, min(low_idx, n_resamples - 1))
    high_idx = max(0, min(high_idx, n_resamples - 1))

    return ConfidenceInterval(
        value=obs_f1,
        lower=boot_f1s[low_idx],
        upper=boot_f1s[high_idx],
        n=n_docs,
    )
