# Chapter Extraction Corpus Management Protocol

This document defines the storage layout, ingestion process, blind labeling protocol, privacy moats, and quality verification standards for the chapter extraction evaluation corpus.

---

## 1. Corpus Storage Layout

To ensure reproducibility while maintaining complete separation between code and copyrighted or proprietary source material, the repository adheres to a strict zero-binary, zero-document-text moat.

### Directory Structure

```
repo/
├── .gitignore                      # Enforces *.pdf, /corpus/, CHAPTER_CORPUS_DIR exclusions
├── gold/
│   ├── README.md                   # Invariant summary
│   ├── dev/                        # Ground-truth & silver labels for development / tuning
│   └── test/                       # Locked ground-truth labels for release evaluation
├── tools/
│   ├── label/                      # Ingest CLI, labeling helper HTTP server, TOC parser
│   └── silver/                     # Silver bootstrap & bookmark stripping tool
└── corpus/                         # Local filesystem only (IGNORED BY GIT)
    ├── index.json                  # Metadata registry mapping sha256 -> document info
    └── pdfs/
        └── {sha256}.pdf            # Content-addressed PDF binaries
```

### Invariants

1. **Never Commit PDFs**: PDF files must never be committed to git. All binaries reside in the local corpus directory, resolved by their SHA-256 hash.
2. **Never Commit Document Text**: Ground-truth label files (`gold/**/*.json`) store segment titles, boundary coordinates `(page_index, y)`, segment types, and document metadata. They never contain extracted document body text.
3. **Content-Addressed Referencing**: All labels reference target documents exclusively through `pdf_sha256` (64-character lowercase hex digest).

---

## 2. Ingestion Protocol

Every PDF document used for evaluation must be formally ingested into the local corpus index.

### CLI Syntax

```bash
python -m tools.label ingest PATH \
  --source "arxiv|manual_download|archive.org|..." \
  --license "cc-by-4.0|public_domain|unknown|..." \
  --doc-type "book|textbook|paper|manual|other" \
  [--scanned] \
  [--language "en"] \
  [--script "latin"] \
  [--consent] \
  [--corpus-dir PATH]
```

### Ingestion Steps

1. Computes streaming SHA-256 hex digest of the file.
2. Validates PDF structure and reads physical page count using PyMuPDF.
3. Checks `index.json` for duplicates. Duplicate ingestion is refused with a clear error.
4. Copies the binary to `<corpus_dir>/pdfs/{sha256}.pdf`.
5. Atomically writes document metadata to `<corpus_dir>/index.json`.

---

## 3. Blind Labeling Protocol for Test Split

The evaluation test split (`gold/test/`) is locked to provide unbiased measurement of production release candidates. Ground-truth labels for the test split must be authored strictly under the **Blind Labeling Protocol**.

### Core Requirements

1. **No Pipeline Output**: The annotator must never see predictions or segment proposals from the legacy pipeline, candidate models, or heuristic extractors.
2. **No Automated TOC Parsing**: Prefill proposals from automated printed-TOC parsers (`tools/label/toc_parser.py`) are strictly prohibited.
3. **Visual Inspection Only**: Annotators view only:
   - High-fidelity rendered page thumbnails / images.
   - Raw embedded PDF bookmark trees (if present in original document, read-only).
   - Printed table of contents page images.
4. **Architectural Enforcement**:
   - The labeling server (`tools.label serve --split test`) unconditionally blocks `/api/prefill` and returns `source="blind"` with empty proposals.
   - Automated unit tests (`tests/tools/test_blind_labeling.py`) parse the server AST to guarantee that the test-split execution path never imports or invokes extraction adapters.

---

## 4. Development Split Prefill Protocol

For the development split (`gold/dev/`), accelerated labeling is permitted using a tiered prefill hierarchy to maximize labeling throughput:

1. **Tier 1 — Embedded Bookmarks**: If the PDF contains native PDF outline/bookmarks, proposals are generated directly from the bookmark tree.
2. **Tier 2 — Printed-TOC Parser**: If no bookmarks exist, `tools.label.toc_parser` extracts section titles and page references from printed TOC pages using regex leader detection and offset calculation.
3. **Tier 3 — Legacy Pipeline**: Used as a fallback when no TOC can be parsed. Marked with a warning indicating that legacy proposals are noisy and require rigorous human verification.

---

## 5. Silver-Standard Bootstrap Tool

For born-digital books with accurate embedded PDF outlines, the silver bootstrap tool can generate silver-quality development labels:

```bash
python -m tools.silver build --pdf PATH --out gold/dev/ [--level 1]
```

### Safety Moats

- **Test Split Refusal**: The tool raises an immediate `ValueError` if `--out` targets `gold/test`. Silver bootstrap is forbidden on the test split.
- **Bookmark Stripping**: To prevent pipelines from "cheating" by reading PDF outlines during evaluation, the tool strips all bookmarks from the document (`doc.set_toc([])`), saves the stripped PDF into the corpus under a new SHA-256 hash, and generates the label pointing to the stripped binary.

---

## 6. Privacy, Copyright, and Consent

- **Public & Permissive Documents**: Works with CC-BY, CC0, or public domain licenses are prioritized.
- **Restricted / Proprietary Works**: Documents under standard copyright or non-commercial licenses must have the `--consent` flag set during ingestion, certifying that the owner authorized evaluation use.
- **Zero-Leakage Guarantee**: Because only metadata, page numbers, and boundary coordinates are stored in version control, no copyrighted body text or PDFs enter the repository history.

---

## 7. Inter-Annotator Agreement (10% Check)

To ensure labeling consistency and quantify ground-truth noise:

1. **Double Annotation Sample**: Exactly 10% of documents in the test split must be independently annotated by a second annotator without access to the first annotator's label.
2. **Agreement Metric**: Inter-annotator agreement is evaluated using Primary Boundary F1 at $t=0$ (exact page and title match) treating Annotator 1 as gold and Annotator 2 as prediction.
3. **Acceptance Threshold**: The inter-annotator Boundary F1 must be $\ge 0.90$.
4. **Discrepancy Resolution**: Any boundary where annotators disagree is reviewed by a third annotator (adjudicator) to produce the final consensus label.

---

## 8. Label Review & Quality Checklist

Before committing any label to `gold/`:

- [ ] **Framing**: First segment begins at `(0, 0.0)`.
- [ ] **Termination**: Final segment ends at `(page_count - 1, 1.0)`.
- [ ] **Contiguity**: For every adjacent pair $S_i, S_{i+1}$, `S_i.end_boundary == S_{i+1}.start_boundary` within tolerance $10^{-4}$.
- [ ] **Monotonicity**: Segment boundaries advance monotonically. No backwards jumps or overlapping spans.
- [ ] **Type Classification**: Every segment has a valid SPEC type (`front_matter`, `part`, `chapter`, `back_matter`, `other`).
- [ ] **Quality Tier Tagging**: `label_quality` is explicitly set (`gold`, `silver`, or `agent_draft_unreviewed`).
- [ ] **Pydantic Validation**: Label parses cleanly through `GoldDocumentLabel.model_validate()`.
- [ ] **Corpus Resolution**: Target PDF exists in corpus (`CHAPTER_CORPUS_DIR`) matching `pdf_sha256`.
