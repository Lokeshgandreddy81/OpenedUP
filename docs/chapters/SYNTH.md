# Synthetic PDF Stress Dataset Specification & Documentation

## 1. Architectural Purpose

The synthetic PDF stress suite is an offline, deterministic evaluation corpus constructed to stress-test chapter extraction algorithms against specific typographic, layout, and structural anomalies.

> [!IMPORTANT]
> **Synthetic results are NOT headline accuracy claims.**
> Under the Playbook specification (§4.6 / §5), headline performance metrics (Document-Exact Rate, Silent-Wrong Rate, Boundary F1) must be established solely on human-verified real documents (`label_quality="gold"` or `"silver"` in the dev and locked test splits). Synthetic documents are excluded from headline metrics by default. They exist strictly as a diagnostic stress map to identify extraction brittle points and boundary traps before deploying model iterations to real corpora.

---

## 2. Layout Pattern Taxonomy

The suite comprises **22 distinct structural patterns** ($8$ seeded variants per pattern, totaling $176$ variants), addressing real-world layout edge cases:

| Pattern Name                 |    Category    | Real-World Phenomenon / Trap Modeled                                                 | Failure Mechanism Stressed                                                         |
| :--------------------------- | :------------: | :----------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------- |
| `offset_page_numbers`        |   Pagination   | Front matter unnumbered or Roman; physical page 3 labeled printed page "1".          | Naive extractors confuse 0-indexed physical page indices with printed numbers.     |
| `roman_numeral_front_matter` |   Pagination   | Preliminary leaves numbered i, ii, iii; main text restarts at 1.                     | Failure to parse Roman numeral footers; offset boundary shifts.                    |
| `per_chapter_numbering`      |   Pagination   | Technical manuals numbered by section (e.g. "1-1", "1-2", "2-1", "2-2").             | Numeric regexes expecting monotonically increasing integers fail.                  |
| `running_headers`            | Running Matter | Alternating headers (verso=book title, recto=chapter title) at top of leaves.        | Line extractors misclassify running headers as chapter opener headings.            |
| `two_column`                 |   Typography   | Journal articles and textbooks with text split into two parallel columns.            | Naive line-reading interleaves across column gutters, breaking sentences.          |
| `mid_page_chapter_start`     |     Layout     | Chapters begin halfway down an existing page ($y \in [0.4, 0.6]$).                   | Extractors assuming chapter boundaries always occur at page origin ($y=0.0$) fail. |
| `sunken_chapter_opener`      |     Layout     | Chapter opener page has substantial top whitespace; heading at $y \in [0.25, 0.40]$. | Fixed header band filters ($y < 0.20$) miss sunken headings.                       |
| `part_chapter_section`       |   Hierarchy    | Three-tier hierarchy: Part > Chapter > Section.                                      | Flattening hierarchy; confusing subsection titles with chapter titles.             |
| `part_divider_page`          |   Hierarchy    | Standalone leaf dedicated solely to "PART II: ADVANCED CONCEPTS".                    | Extractors drop near-empty leaves or misframe adjacent chapters.                   |
| `restarting_chapter_numbers` |   Hierarchy    | Chapter numbering restarts at "Chapter 1" under each Part division.                  | Extractors assuming unique chapter numbers corrupt deduplication caches.           |
| `unnumbered_chapters`        |    Headings    | Literary works with thematic chapter titles without "Chapter" or number prefixes.    | Extractors requiring `Chapter \d+` regexes find zero boundaries.                   |
| `no_toc`                     |   Navigation   | Born-digital book containing no printed Table of Contents.                           | TOC-anchored extraction cascades fail completely.                                  |
| `no_bookmarks`               |   Navigation   | Visual headings present in page text, but PDF outline (`doc.get_toc()`) is empty.    | Outline-reliant extractors fail to discover any structural boundaries.             |
| `wrong_bookmarks`            |   Navigation   | PDF outline bookmarks point to incorrect physical pages (off by 1–2 pages).          | Blind bookmark-trusting pipelines suffer catastrophic boundary offset.             |
| `toc_with_offset`            |   Navigation   | Printed TOC lists printed page numbers that differ from 0-indexed physical pages.    | Extractors mapping TOC page strings directly to physical pages miss targets.       |
| `multilingual_headings`      |    Language    | CJK chapter titles ("第一章 基础概念") using built-in CID fonts.                     | ASCII/Latin-only regexes and character encodings fail completely.                  |
| `drop_caps`                  |   Typography   | Opening paragraph starts with oversized drop letter (e.g. 36pt "T").                 | OCR/text extractors extract isolated initial letter as standalone line.            |
| `opener_no_page_number`      |   Pagination   | Traditional book typography suppresses footer page number on chapter opener leaves.  | Missing page number cues confuse layout geometry reconstructors.                   |
| `front_matter_mimic`         |   Structure    | "Preface", "Foreword", or "Acknowledgements" styled identically to chapter openers.  | Extractors misclassify front matter as numbered chapters.                          |
| `list_of_figures`            |   Navigation   | "List of Figures" formatted with dot leaders mimicking a chapter TOC.                | TOC parsers confuse figure catalogs with structural chapter listings.              |
| `no_structure`               |     Status     | Academic research papers or slide decks with zero book chapters.                     | Over-eager extractors hallucinate boundaries instead of routing to `no_structure`. |
| `toc_folio_mismatch`         |   Navigation   | Printed Table of Contents numbers disagree with printed page folios ($-2$).          | Adversarial stress testing pipelines against mismatched TOC folios.                |

---

## 3. Seeded Determinism & Ground Truth Construction

### Invariant Guarantee

Rebuilding the synthetic dataset with the same random seed produces **byte-identical PDF binaries** (identical SHA-256) and identical ground-truth labels.

### Determinism Controls

1. **MuPDF Trailer Stabilization:** Saved with `no_new_id=1`, preventing MuPDF from generating random trailer IDs (`/ID [<...><...>]`).
2. **Fixed Timestamps:** PDF metadata timestamps fixed to `D:20260101000000Z`.
3. **PRNG Seeding:** All layout choices, chapter counts, text selections, and coordinate calculations are driven by `random.Random(seed * 10000 + variant_idx * 137 + pat_seed)` where `pat_seed = int.from_bytes(hashlib.sha256(pattern_name.encode("utf-8")).digest()[:8], "big") % 10007`. This prevents process-dependent Python string hashing and guarantees identical PRNG sequences regardless of `PYTHONHASHSEED`.
4. **Independent Ground Truth:** Gold labels are derived directly from the exact placement coordinates used by the generator engine itself, completely independent of any extraction pipeline.

---

## 4. Boundary Coordinate Representation & Vertical Calibration

In accordance with SPEC v1.0.0 §4.1 and Decision 1 (Phase 4A), structural boundary vertical coordinates ($y$) in `gold/synth` represent the **top of the heading line's bounding box** as a normalized page fraction ($y \in [0.0, 1.0]$):

- **Whole-page chapter starts:** Rendered at font baseline $y=80.0\text{ pt}$ ($16\text{ pt}$ Helvetica-Bold, ascent $1.07$). The heading line bounding box top sits at $80.0 - 17.12 = 62.88\text{ pt}$, yielding normalized $y = 62.88 / 842.0 = \mathbf{0.0747}$ (or $\mathbf{0.0760}$ for CJK CID fonts).
- **Sunken chapter openers:** Rendered at font baseline $y = 842.0 \times 0.32 = 269.44\text{ pt}$. Heading line bounding box top sits at $269.44 - 17.12 = 252.32\text{ pt}$, yielding normalized $y = 252.32 / 842.0 = \mathbf{0.2997}$.
- **Mid-page chapter starts:** Rendered at font baseline $y = 842.0 \times 0.45 = 378.9\text{ pt}$. Heading line bounding box top sits at $378.9 - 17.12 = 361.78\text{ pt}$, yielding normalized $y = 361.78 / 842.0 = \mathbf{0.4297}$.
- **Document Edges:** The leading boundary is pinned to $(0, 0.0)$ and the trailing boundary to $(\text{last\_page}, 1.0)$ to satisfy universal document edge framing and contiguity ($start_{i+1} == end_i$).

---

## 5. How to Rebuild the Synthetic Corpus

To regenerate the entire 176-variant benchmark:

```bash
# Set external corpus storage path (outside git)
export CHAPTER_CORPUS_DIR=~/chapter-corpus

# Rebuild all 176 variants (seed=42)
.venv/bin/python -m tools.synth build --seed 42 --count 176

# Verify byte-identical reproducibility
.venv/bin/python -m tools.synth verify --seed 42
```

Outputs:

- **PDF binaries:** `$CHAPTER_CORPUS_DIR/pdfs/{sha256}.pdf` (never tracked in git).
- **Corpus registry:** `$CHAPTER_CORPUS_DIR/index.json`.
- **Ground-truth labels:** `gold/synth/{sha256}.json` (schema-validated, `label_quality="synthetic"`).
- **Dataset manifest:** `gold/synth/manifest.json`.

---

## 5. Evaluation Usage

To evaluate an extraction pipeline against the synthetic stress map:

```bash
# Evaluate Oracle (must achieve 1.0 across all metrics)
.venv/bin/python -m eval run --split synth --pipeline oracle --include-synthetic --out reports/eval_oracle_synth.json

# Evaluate Legacy baseline pipeline
.venv/bin/python -m eval run --split synth --pipeline legacy --include-synthetic --out reports/eval_legacy_synth.json

# Inspect separate corpus counts
.venv/bin/python -m eval count --split synth
```

> [!NOTE]
> Passing `--include-synthetic` is mandatory when evaluating the `synth` split. Without this flag, synthetic documents are excluded to protect headline accuracy reporting.
