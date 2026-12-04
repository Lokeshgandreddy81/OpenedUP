# Chapter Extraction: Assumptions & Unified Decision Register (ASSUMPTIONS.md)

**Document Status:** Approved (v1.0.0, 2026-11-22)  
**Associated Spec:** `docs/chapters/SPEC.md`  
**Phase:** Phase 1 Deliverable

This document consolidates every architectural choice, legal requirement, and proposed extraction ruling into a single register requiring stakeholder sign-off.

---

## 1. Unified Decision Register

| #   | Item / Ruling                                       |  Status  | Decision (2026-11-22)                                                                               | Proposed Decision                                                                                                                                                          | Alternative                                                                  | Risk of Getting It Wrong                                                                 | Decision Owner           |
| :-- | :-------------------------------------------------- | :------: | :-------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------- | :----------------------- |
| 1   | **Chapter Data Persistence Intent**                 | APPROVED | Deferred to Phase 8.                                                                                | Persist `ExtractionResult` in Supabase `document_chapters` table with document hash caching.                                                                               | Retain transient in-memory / Redux state only.                               | Repeated uploads re-parse documents from scratch, burning CPU/tokens.                    | Product / Lead Architect |
| 2   | **PyMuPDF License Strategy**                        | APPROVED | Allowed for dev and eval. Legal sign-off required before shipping.                                  | Verify commercial Artifex license or isolate/replace with AGPL-safe engine (`pypdf` + `pdfminer.six`).                                                                     | Rely on ambiguous AGPL distribution terms.                                   | Commercial distribution copyright exposure under AGPL-3.0.                               | Legal / Head of Eng      |
| 3   | **Local OCR vs Multimodal Vision**                  | APPROVED | Direction approved. Engine to be chosen in Phase 6 after reading its LICENSE.                       | Native text extraction ($0.00); local OCR (Tesseract/RapidOCR) for scans; vision LLM only for small uncertain packets.                                                     | Full-document multimodal vision API on all scanned pages.                    | $0.20–$0.80 API cost per book; rate-limiting on large uploads.                           | Infra / Finance          |
| 4   | **Evaluation Corpus (200 dev + 300 test)**          | APPROVED | Approved at 200 dev + 300 test. First milestone is 50 labeled dev documents. Test labels are blind. | Human stakeholders provide/license 200 dev and 300 test real-world PDFs across 5 strata.                                                                                   | Use only synthetic or local `loki/` PDFs.                                    | Extractor overfits uniform markdown templates; cannot verify 1% silent-wrong rate.       | AI Lead / Product        |
| 5   | **Separation of Chapter Number vs Sort Order**      | APPROVED | Approved as written.                                                                                | Replace magic sorting (`chapterSorting.ts:62-85`) with explicit `display_number: string \| null` and `sort_order: float`.                                                  | Keep synthetic numbers (`0` for TOC, `1001` for Appendix, `2000` for Index). | Distorts chapter title in Chat and AI prompts.                                           | Full Technical Team      |
| 6   | **Pydantic Dependency Adoption**                    | APPROVED | Approved as written.                                                                                | Approve `pydantic>=2.0.0` (installed v2.13.5, MIT License at `.venv/lib/python3.9/site-packages/pydantic-2.13.5.dist-info/licenses/LICENSE`) in `python/requirements.txt`. | Use Python stdlib `dataclasses` with manual validation.                      | Duplicated schema validation logic; higher drift risk with TypeScript Zod.               | Python / Backend Lead    |
| 7   | **Ruling 1: Preface, Foreword, Introduction**       | APPROVED | Approved as written.                                                                                | Preface/Foreword always `front_matter`. Introduction is `chapter` if numbered or main content, else `front_matter`.                                                        | Blindly classify all intros as chapters.                                     | Chat guides created for personal author notes or main intro omitted.                     | Product Lead             |
| 8   | **Ruling 2: Unnumbered Chapters**                   | APPROVED | Approved as written. The 1.4x typography numbers are hints for Phase 4, not normative.              | Detect unnumbered chapters via typographic hierarchy (top-half, scale > 1.4x, page break) with `display_number: null`.                                                     | Require strict regex numbering prefix.                                       | 100% failure on literary non-fiction and essay anthologies.                              | ML / Extractor Engineers |
| 9   | **Ruling 3: Parts vs Chapters vs Sections**         | APPROVED | Approved as written.                                                                                | `part` is container; `chapter` is primary unit; sections remain inside chapter content body.                                                                               | Flatten all headings or build complex deep trees.                            | Over-segmentation into dozens of 50-word fragments.                                      | UX / Full Stack Lead     |
| 10  | **Ruling 4: Appendices**                            | APPROVED | Approved as written.                                                                                | Classify as `back_matter`, retain `display_number: "A"`, sort after final body chapter.                                                                                    | Treat appendices as numbered chapters.                                       | Skews book chapter count metrics.                                                        | Content Architect        |
| 11  | **Ruling 5: Glossary, Index, Bibliography**         | APPROVED | Approved as written.                                                                                | Classify as `back_matter` with `display_number: null`.                                                                                                                     | Treat as generic chapters.                                                   | Chapter chat creates flashcards for the index.                                           | Product Lead             |
| 12  | **Ruling 6: Lists of Figures and Tables**           | APPROVED | Approved as written.                                                                                | Classify as `front_matter` with `display_number: null`.                                                                                                                    | Conflate with TOC or drop.                                                   | Gaps in page navigation or empty chat segments.                                          | UX Lead                  |
| 13  | **Ruling 7: Mid-Page Slicing**                      | APPROVED | Approved as written.                                                                                | Record exact $(p, y)$ coordinates; slice continuous text without dropping interstitial content.                                                                            | Snap all boundaries to full physical pages ($y=0$ to $y=1$).                 | Snapping drops or duplicates words on shared pages (INFERENCE from Phase 0 Section 4.1). | Lead Architect           |
| 14  | **Ruling 8: Unstructured Documents (Papers/Decks)** | APPROVED | Approved as written. Confidence cap (`confidence < auto_accept`) kept for v1.                       | Assign `status: "no_structure"` and type detected sections as `segment_type: "other"`.                                                                                     | Fail extraction or force sections into chapters.                             | Users unable to navigate or chat with research papers.                                   | Product / UX             |
| 15  | **Ruling 9: Omnibus / Multi-Volume PDFs**           | APPROVED | Approved for v1. Revisit if more than about 3% of the corpus is omnibus.                            | Model Volumes as `part` containers; nested chapters link to `parent_part_id`.                                                                                              | Treat volumes as chapters or split PDF files.                                | Loss of book macro-structure.                                                            | Lead Architect           |
| 16  | **Ruling 10: Multilingual Heading Lexicons**        | APPROVED | Approved as written.                                                                                | Support multilingual keywords (Kapitel, Chapitre, Capítulo, Глава, 第X章).                                                                                                 | English-only extraction.                                                     | 0% detection on foreign-language uploads.                                                | Product / Localization   |
| 17  | **Ruling 11: Part Divider Page Isolation**          | APPROVED | Approved as written.                                                                                | Classify single-leaf part dividers as `part`; never treat as phantom chapters.                                                                                             | Merge part page into adjacent chapters.                                      | Corrupts chapter summaries with divider text.                                            | Content Architect        |
| 18  | **Ruling 12: Restarting Chapter Numbers**           | APPROVED | Approved as written.                                                                                | Preserve printed number in `display_number: "1"`, disambiguate `id`, sort monotonically.                                                                                   | Overwrite with synthetic sequential numbers.                                 | Mismatch between UI chapter numbers and printed page headings.                           | Full Technical Team      |

---

## 2. Technical Context & Detailed Notes

### Item 4: Evaluation Corpus Sourcing (200 Dev + 300 Test)

The Playbook (`.user_uploaded/media_1795292743085_bd4d370e.md:31, 169`) mandates a locked test set of at least 300 real-world documents. Zero silent errors in $n$ documents bounds the true error rate at $\approx 3/n$ with 95% confidence. 300 documents is mathematically the smallest corpus that can statistically substantiate the $\le 1\%$ silent-wrong rate. The corpus must be stratified across:

1. Standard trade books and textbooks.
2. Two-column academic papers.
3. Historical scanned books.
4. Non-English European books (French, German, Spanish).
5. CJK and RTL documents.

### Item 6: Pydantic Dependency & Fresh Environment Citation

- **Inspected Package:** `pydantic 2.13.5` (installed inside `.venv` created via Python 3.9)
- **License Path in Fresh Environment:**
  `.venv/lib/python3.9/site-packages/pydantic-2.13.5.dist-info/licenses/LICENSE`
- **License Text:** `The MIT License (MIT)`, Copyright (c) 2017 to present Pydantic Services Inc. and individual contributors.
- **Reproduction in Fresh Repository Environment:**
  ```bash
  python3 -m venv .venv
  source .venv/bin/activate
  pip install --upgrade pip
  pip install -r python/requirements.txt "pydantic>=2.0.0"
  python scripts/validate_chapter_schemas.py
  ```

### Drift Risk: TypeScript Zod vs. Python Pydantic

TypeScript definitions are derived from Zod (`packages/contracts/src/schemas/chapterExtraction.ts`), while Python definitions are modeled in Pydantic v2 (`python/src/chapter_schemas.py`). Without a shared codegen tool, any manual edit to one schema creates drift hazard. Both schemas are currently validated against a shared test corpus of 28 JSON fixtures (9 valid, 19 invalid with asserted rule matches) via `scripts/validate-chapter-schemas.ts` and `scripts/validate_chapter_schemas.py`.

### Architectural Ruling: `no_structure` Confidence Cap Decision

- **Decision:** The extraction confidence for documents assigned `status: "no_structure"` is capped strictly below `thresholds.auto_accept` ($\text{confidence} < \text{thresholds.auto\_accept}$).
- **Rationale:** An unstructured document (e.g. academic conference paper, technical report, executive slide deck) cannot be auto-accepted as a book chapter extraction. However, artificially capping it at `thresholds.review` (e.g. 0.50) would distort model reporting on high-confidence section parsing (e.g. 0.65–0.75 for clear slide headings). Capping at `< thresholds.auto_accept` allows the model full expressive range across $[0.0, \text{thresholds.auto\_accept})$ while guaranteeing that unstructured documents are never silently accepted as structured book extractions. Documents with `status == "no_structure"` and $\text{confidence} \ge \text{thresholds.auto\_accept}$ are strictly rejected.

---

## 3. Known Issues (not blocking v1)

| #   | Issue                                                                                      | Owner Phase                |
| :-- | :----------------------------------------------------------------------------------------- | :------------------------- |
| 1   | `no_structure` confidence cap and its effect on calibration.                               | Phase 5                    |
| 2   | `thresholds.review` semantics.                                                             | Phase 5                    |
| 3   | Header and footer bands are detected per document, not constants.                          | Phase 4                    |
| 4   | Zod and pydantic schemas are two hand-written sources, so drift risk.                      | Phase 4 (codegen decision) |
| 5   | Git provenance of the 48 unrelated tracked changes is unconfirmed. Not touched by Phase 1. | User                       |
| 6   | Fixtures are synthetic and never count as gold data.                                       | Phase 2                    |
