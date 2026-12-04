# Chapter Extraction Evaluation Framework (EVAL)

> **Specification Version:** 1.0.0  
> **Playbook Phase:** Phase 2A (Judge & Metrics Harness)  
> **Normative Reference:** [SPEC.md](file:///Users/lokeshgandreddy/Desktop/PEERS/journal/docs/chapters/SPEC.md)

---

## 1. Overview & Architectural Role

The Chapter Extraction Evaluation Framework provides deterministic, reproducible scoring of PDF chapter extraction pipelines against labeled ground truth documents. It serves as the repo's unyielding "Judge": no extractor code may be deployed or modified without passing through this harness.

The harness evaluates both structural boundary segmentation and pipeline reliability (uncertainty calibration, silent failure prevention, and human review routing).

---

## 2. Core Concepts & Invariants

### 2.1 Boundary Representation & Normalization

In accordance with SPEC v1.0.0 §4.1:

- A structural boundary is a tuple $(p, y, \text{line\_id})$ where:
  - $p \in \mathbb{N}_0$ is the 0-based page index ($0 \le p < \text{total\_pages}$).
  - $y \in [0.0, 1.0]$ is the normalized vertical coordinate from the top of the page.
  - $\text{line\_id} \in \text{string} \cup \{\text{null}\}$ is the optional micro-anchor pointing to a layout engine block.
- Boundary vertical coordinates compare with a tolerance of $\epsilon = 10^{-4}$ (`Y_TOLERANCE`).

### 2.2 Strict Exclusion of Document Edges

> [!IMPORTANT]
> **Boundary evaluation strictly EXCLUDES document opening and closing edges.**
>
> - The opening edge of the document is at $(p = 0, y = 0.0)$.
> - The terminating edge of the document is at $(p = \text{total\_pages} - 1, y = 1.0)$.

**Rationale:**  
Every document trivially starts at the beginning of page 0 and terminates at the bottom of the final page. Including these two edge boundaries in metrics would artificially inflate Precision, Recall, and F1 by granting two guaranteed True Positives (+2 TP) to every pipeline, even an empty dummy extractor or one that missed all real internal chapters.

_Example:_ In a 3-chapter document with 2 internal chapter boundaries, counting document edges would increase total boundaries from 2 to 4. A broken pipeline predicting only edges would falsely receive a 50% recall score ($2/4$) instead of 0% ($0/2$). Excluding document edges guarantees that metrics reflect genuine structural detection.

---

## 3. Boundary Matching Algorithm

Boundary matching is framed as an optimal, monotonic one-to-one bipartite matching solved via dynamic programming.

### 3.1 Matching Criteria

A predicted boundary $b_{\text{pred}} = (p_{\text{pred}}, y_{\text{pred}})$ matches a gold boundary $b_{\text{gold}} = (p_{\text{gold}}, y_{\text{gold}})$ if and only if:

1. **Page Tolerance ($t$):**  
   $$|p_{\text{pred}} - p_{\text{gold}}| \le t$$
   - **Primary Metric ($t = 0$):** Exact physical page match.
   - **Secondary Metric ($t = 1$):** Slack tolerance of $\pm 1$ page (identifies off-by-one errors caused by blank pages, full-page illustrations, or half-title front matter).
2. **Title Match ($\text{Similarity} \ge 0.85$):**  
   When title matching is enforced (`require_title_match = True`), the normalized title of the segment starting at $b_{\text{pred}}$ must have a gestalt similarity ratio $\ge 0.85$ with the gold segment.
3. **Monotonicity & Injectivity:**
   - If gold boundary $i$ matches predicted boundary $j$, then for all subsequent gold boundaries $i' > i$, any matched predicted boundary $j'$ must satisfy $j' > j$.
   - Each gold boundary matches at most one predicted boundary, and each predicted boundary matches at most one gold boundary.

### 3.2 Title Normalization & Similarity Metric

To prevent superficial formatting discrepancies (e.g. `"Chapter 1: The Beginning"`, `"CHAPTER 1 — THE BEGINNING"`, `"1. The Beginning"`) from corrupting boundary alignment, titles undergo canonical normalization before comparison:

1. **Casefolding & NFKC:** Lowercase and decompose Unicode characters.
2. **Regex Prefix Stripping:** Remove leading numbers, Roman numerals, and division keywords:
   `^(?:(?:chapter|part|section|book|module|unit)\s+)?(?:[0-9]+|[ivxlcdm]+)[\s.:\-–—]*`
3. **Punctuation Trimming:** Strip leading and trailing whitespace and punctuation.

**Similarity Function:**  
Similarity is computed using the Ratcliff-Obershelp gestalt pattern matching algorithm (`difflib.SequenceMatcher`):
$$\text{Sim}(s_1, s_2) = \frac{2 \cdot M}{|s_1| + |s_2|}$$
where $M$ is the number of matching characters across the longest common contiguous matching blocks.

**Cutoff Threshold ($\ge 0.85$):**  
A cutoff of 0.85 permits minor optical character recognition (OCR) substitutions (e.g. `rn` vs `m`, `cl` vs `d`), single typos, or trailing punctuation differences, while strictly rejecting semantic changes or wrong section titles.

---

## 4. Mathematical Metric Definitions

### 4.1 Boundary Precision, Recall, and F1

For a document or corpus:

- $TP$: Number of matched non-edge boundaries.
- $FP$: Number of unmatched predicted non-edge boundaries.
- $FN$: Number of unmatched gold non-edge boundaries.

$$\text{Precision} (P) = \begin{cases} \frac{TP}{TP + FP} & \text{if } TP + FP > 0 \\ 1.0 & \text{if } TP + FP = 0 \text{ and } FN = 0 \\ 0.0 & \text{if } TP + FP = 0 \text{ and } FN > 0 \end{cases}$$

$$\text{Recall} (R) = \begin{cases} \frac{TP}{TP + FN} & \text{if } TP + FN > 0 \\ 1.0 & \text{if } TP + FN = 0 \text{ and } FP = 0 \\ 0.0 & \text{if } TP + FN = 0 \text{ and } FP > 0 \end{cases}$$

$$F_1 = \begin{cases} \frac{2 \cdot P \cdot R}{P + R} & \text{if } P + R > 0 \\ 0.0 & \text{otherwise} \end{cases}$$

The primary benchmark measure is **Boundary $F_1$ at $t = 0$ with title match**.

### 4.2 Type Accuracy

Evaluates classification accuracy of structural division roles (`front_matter`, `part`, `chapter`, `back_matter`, `other` — note that per SPEC Ruling 4, appendices are classified under `back_matter`):
$$\text{Type Accuracy} = \frac{\sum_{m \in \text{Matches}_{t=0}} \mathbf{1}\big(\text{type}(m_{\text{pred}}) = \text{type}(m_{\text{gold}})\big)}{TP_{t=0}}$$

### 4.3 Document-Exact Rate

A document is classified as **Document-Exact** ($\text{DE} = 1$) if and only if all the following conditions are simultaneously met:

1. $FP = 0$ and $FN = 0$ at $t = 0$ with title match $\ge 0.85$.
2. All matched boundaries have identical segment types ($\text{Type Accuracy} = 1.0$).
3. The pipeline status is not `failed`.

$$\text{Document-Exact Rate} = \frac{\sum_{i=1}^n \mathbf{1}(\text{DE}_i)}{n}$$

### 4.4 Auto-Accept Rate

The fraction of corpus documents accepted automatically without routing to human verification:
$$\text{Auto-Accept Rate} = \frac{n_{\text{auto\_accepted}}}{n}$$
where $n_{\text{auto\_accepted}} = \sum_{i=1}^n \mathbf{1}(\text{status}_i = \texttt{"auto\_accepted"})$.

### 4.5 Silent-Wrong Rate & Rule of Three

The critical safety metric for production deployment. Measures the proportion of auto-accepted documents that contain structural errors:
$$\text{Silent-Wrong Rate} = \frac{\sum_{i \in \text{AutoAccepted}} \mathbf{1}(\neg \text{DE}_i)}{n_{\text{auto\_accepted}}}$$

**Rule-of-Three Upper Bound:**  
When $0$ errors are observed in $n_{\text{auto\_accepted}}$ documents, the sample rate is $0\%$, but the true population rate is bounded by the Rule of Three at 95% confidence:
$$\text{Silent-Wrong Upper 95\% Bound} \approx \frac{3}{n_{\text{auto\_accepted}}}$$
_Example:_ For $n_{\text{auto\_accepted}} = 50$ with 0 errors, the silent-wrong rate is bounded by $\le 6.0\%$. Reaching an upper bound of $\le 1.0\%$ requires at least 300 verified error-free auto-accepted documents.

### 4.6 Error-Detection Recall

Measures the pipeline's capability to catch its own extraction mistakes before shipping:
$$\text{Error-Detection Recall} = \frac{\text{Detected Errors}}{\text{Total Boundary Errors}}$$

- If a document is classified as `needs_review` or `failed`, all boundary errors in that document are counted as detected ($100\%$).
- `no_structure` documents are **NOT** counted as error detection. A `no_structure` status means the pipeline declined to segment the document; it does not imply the pipeline detected specific boundary errors.
- If a document is classified as `auto_accepted`, only errors explicitly identified in `uncertain_boundaries` are counted as detected.
- When total boundary errors across the corpus is $0$ (e.g. oracle pipeline on a clean corpus), error-detection recall is reported as **n/a** (undefined: $0/0$), not $100\%$.

### 4.7 no\_structure-Misroute Rate

Measures how often the pipeline incorrectly assigns `no_structure` to documents that actually contain internal chapter boundaries:
$$\text{no\_structure\text{-}misroute rate} = \frac{\sum_{d \in \text{no\_structure}} \mathbf{1}(n_{\text{gold\_internal\_boundaries}}(d) \ge 1)}{n_{\text{no\_structure}}}$$

- Reported with a 95% Wilson score interval and the sample size $n$ of `no_structure` documents.
- When $n_{\text{no\_structure}} = 0$, the rate is reported as **n/a** (undefined: $0/0$).
- A misrouted document is one where the pipeline returned `no_structure` but the gold label contains at least one internal boundary (i.e. the document has genuine multi-chapter structure that was missed).

---

## 5. Statistical Intervals & Calibration

### 5.1 Confidence Intervals

- **Binomial Rates (Document-Exact, Auto-Accept, Silent-Wrong):** Computed using the standard 95% Wilson Score Interval (without continuity correction, incorporating the Rule-of-Three bound $\le 3/n$ when $k=0$):
  $$\tilde{p} = \frac{k + \frac{z^2}{2}}{n + z^2}, \quad \text{Margin} = \frac{z \sqrt{\frac{k(n-k)}{n} + \frac{z^2}{4}}}{n + z^2} \quad (z = 1.95996)$$
- **Boundary $F_1$ Micro Interval:** Computed via document-level non-parametric bootstrap ($B = 1000$ iterations, deterministic seed $42$), taking the empirical 2.5th and 97.5th percentiles.

### 5.2 Reliability & Calibration Analysis

Calibration evaluates whether a pipeline's reported confidence score accurately represents the true probability of correct extraction.

Documents are partitioned into 10 confidence decile buckets:
$$[0.0, 0.1), [0.1, 0.2), \dots, [0.8, 0.9), [0.9, 1.0]$$

For each bucket $b$, the harness reports:

- Number of documents ($n$)
- Mean confidence ($\bar{c}_b$)
- Observed Document-Exact Rate ($\text{Acc}_b$)
- Mean Boundary $F_1$
- Number of extraction errors

```
Reliability Diagram Interpretation:
-----------------------------------
Perfect Calibration : Acc_b ≈ c_b
Overconfident       : Acc_b << c_b  --> High risk of silent-wrong errors in production
Underconfident      : Acc_b >> c_b  --> Unnecessary human reviews, wasted operational cost
Monotonicity        : Acc_b should monotonically increase with decile
```

---

## 6. Strata Breakdowns

The harness aggregates and reports performance across 4 independent strata:

1. **Document Type:** `book`, `textbook`, `paper`, `report`, `manual`, `thesis`, `magazine`, `slides`, `monograph`, `pamphlet`, `omnibus`, `other`.
2. **Born-Digital vs Scanned:** `scanned = false` vs `scanned = true`.
3. **Language:** ISO language codes (`en`, `de`, `fr`, etc.).
4. **Script:** Alphabet / script classification (`Latin`, `Cyrillic`, `CJK`, etc.).

---

## 7. Eval CLI & Freeze Tooling Reference

### 7.1 Running Evaluation

```bash
# Evaluate on dev split with oracle pipeline
.venv/bin/python -m eval run --split dev --pipeline oracle --out reports/eval_oracle_dev.json

# Evaluate on dev split with legacy adapter pipeline
.venv/bin/python -m eval run --split dev --pipeline legacy --out reports/eval_legacy_dev.json
```

Each run produces two artifacts:

- `.json`: Machine-readable, sorted, deterministic JSON summary.
- `.md`: Human-readable GitHub-flavored Markdown report.

### 7.2 Locked Test Split Gate

The `test` split is strictly locked to prevent benchmark overfitting and prompt leakage:

```bash
# Attempting to run test split without the override flag REFUSES execution:
.venv/bin/python -m eval run --split test --pipeline oracle --out reports/eval_test.json
# Output: GATE REFUSAL: The 'test' split is locked to prevent test-set contamination.

# Final release evaluation requires the explicit flag:
.venv/bin/python -m eval run --split test --pipeline oracle --out reports/eval_test.json --i-know-this-is-the-final-run
```

### 7.3 Freeze Tooling & Pre-Commit Guard

```bash
# Compute SHA-256 digests of eval harness and gold test set into eval/FROZEN.sha256
.venv/bin/python -m eval freeze

# Verify that current eval files match recorded digests
.venv/bin/python -m eval check-frozen

# Pre-commit and CI guard script
./scripts/check-eval-frozen.sh
```

To modify frozen eval code or gold labels during authorized maintenance, provide the `UNFREEZE-EVAL` token:

```bash
git commit -m "eval: upgrade metric bootstrap UNFREEZE-EVAL"
# OR
UNFREEZE_EVAL=1 git commit -m "eval: upgrade metric bootstrap"
```
