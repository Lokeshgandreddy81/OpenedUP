# Evaluation Ground Truth Labels

This directory stores ground truth chapter extraction labels for the chapter segmentation benchmark.

## Structure

- `gold/dev/`: Labels for development documents (used for tuning, iterative evaluation, and regression testing).
- `gold/test/`: Locked test split labels (evaluated strictly once during final release gate checks).

## Invariants

1. **No PDFs**: PDF binaries are never committed to git. They reside in the local corpus directory (`CHAPTER_CORPUS_DIR`) resolved by `sha256`.
2. **No Document Text**: Labels contain only document metadata, page boundaries, segment titles, and segment types.
3. **Contiguity & Framing**: All segments must start at `(0, 0.0)` and end at `(page_count - 1, 1.0)` with exact monotonic contiguity between segments.
4. **Blind Labeling**: Labels in `gold/test/` must be generated through the blind labeling protocol (no pipeline output or parsed TOC prefilling).
