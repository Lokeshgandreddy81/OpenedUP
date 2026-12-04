# Chapter Extraction Rollout & Rollback Runbook

## Feature Flag & Dark-Launch Environment Variables

The deployment is controlled by six environment variables:

1. `CHAPTER_ENGINE_V2_ENABLED` (`"true"` / `"false"`, default `"false"`):
   - Overrides all percentage bucketing when set to `"true"`, immediately routing 100% of traffic to the hardened v2 engine.
2. `CHAPTER_ENGINE_V2_SHADOW` (`"true"` / `"false"`, default `"false"`):
   - When `"true"` and v2 is not active, executes the v2 engine in an error-isolated, non-blocking shadow subprocess. Compares outputs with legacy extraction without affecting user responses.
3. `CHAPTER_ENGINE_V2_ROLLOUT_PCT` (`0`–`100`, default `0`):
   - Deterministic rollout percentage based on `document_sha256`: `parseInt(document_hash.slice(0, 8), 16) % 100 < pct`.
4. `CHAPTER_ENGINE_OCR_ENABLED` (`"true"` / `"false"`, default `"false"`):
   - When `"true"`, enables local scanned-PDF OCR extraction via `RapidOCR` (`rapidocr-onnxruntime`, Apache-2.0) in `chapter_engine/ocr.py`. When `"false"` (the default), born-digital documents incur zero OCR overhead (0 ms, 0 MB).
5. `CHAPTER_SHADOW_LOG_PATH` (string path, optional):
   - Destination file path for shadow disagreement records (JSONL). Stores metadata, page numbers, and chapter titles only — strictly zero document body prose.
6. `CHAPTER_SILENT_WRONG_ALERT_THRESHOLD` (float, default `0.01`):
   - Threshold for `ALERT chapter_silent_wrong_threshold_exceeded`. Triggers when the proportion of human corrections made to documents originally marked `auto_accepted` exceeds 1.0% ($n \ge 50$).

---

## Mandatory Pre-Rollout Release Gate (Playbook Phase 9)

Do **NOT** set `CHAPTER_ENGINE_V2_ENABLED=true` or advance beyond shadow mode for production users until ALL items below pass on the locked real test split (`gold/test/`):

1. `gold/test/` contains $\ge 300$ blind-labeled real documents and `eval/FROZEN.sha256` passes.
2. Silent-wrong rate $\le 1\%$ with 95% confidence interval reported.
3. No stratum silent-wrong rate $> 2\times$ overall silent-wrong rate.
4. All latency, memory, and LLM-call budgets in `chapter_engine/config/budgets.json` met.
5. Zero regression vs. legacy baseline on every metric; all `SPEC.md` invariants hold.
6. Shadow mode run on live uploads with 50 hand-audited disagreements favoring the new engine (`tools/audit_shadow.py`).
7. PDF Parser License and Local OCR Engine: RESOLVED in `engine-5a-9-permissive`. V2 engine runtime uses `pypdfium2` (Apache-2.0 / BSD-3-Clause) with 0 fitz imports; local scanned-PDF adapter uses `RapidOCR` (`rapidocr-onnxruntime`, Apache-2.0) opt-in via `CHAPTER_ENGINE_OCR_ENABLED=true`. `PyMuPDF` remains in `python/requirements.txt` strictly for legacy fallback `python/src/pdf_chapter_extractor.py` until 100% v2 cutover.

### Test-Set Discipline (Phase 9 Step 6 Invariant)

> [!IMPORTANT]
> **Strict Anti-Contamination Mandate:** If any code changes after viewing test failures, those documents **must immediately move to `dev`** and **fresh test documents are required**. Evaluating on the final locked test split is permitted only once as a final release check.

---

## Staged Rollout Schedule

1. **Stage 0 (Shadow Mode)**:
   - Config: `CHAPTER_ENGINE_V2_ENABLED=false`, `CHAPTER_ENGINE_V2_SHADOW=true`, `CHAPTER_SHADOW_LOG_PATH=/var/log/antigravity/chapter_shadow.jsonl`.
   - Behavior: Users receive legacy extraction 100% of the time. Shadow subprocess runs asynchronously.
   - Verification: Audit 50 sampled disagreements using `python3 tools/audit_shadow.py --input /var/log/antigravity/chapter_shadow.jsonl`. Gate requires v2 to be favored.
2. **Stage 1 (5% Canary)**:
   - Config: `CHAPTER_ENGINE_V2_ENABLED=false`, `CHAPTER_ENGINE_V2_ROLLOUT_PCT=5`.
   - Monitor: 48 hours. Verify error rates, p95 latency, and zero spike in `chapter_correction`.
3. **Stage 2 (25% Staged)**:
   - Config: `CHAPTER_ENGINE_V2_ROLLOUT_PCT=25`. Monitor: 48 hours.
4. **Stage 3 (50% Staged)**:
   - Config: `CHAPTER_ENGINE_V2_ROLLOUT_PCT=50`. Monitor: 72 hours.
5. **Stage 4 (100% Full Cutover)**:
   - Config: `CHAPTER_ENGINE_V2_ENABLED=true`.
   - Retention: Keep legacy fallback code intact in repository for 14 days post-cutover before cleanup.

---

## Production Telemetry & Alert Response Procedure

### 1. Silent-Wrong Alert: `ALERT chapter_silent_wrong_threshold_exceeded`

- **Condition**: User corrections to `auto_accepted` extractions exceed 1.0% ($n \ge 50$ samples).
- **Procedure**:
  1. Immediately trigger the Instant Rollback Procedure below.
  2. Run `tools/export_corrections.py` to dump correction records into candidate gold format.
  3. Analyze why reconciliation failed to assign `needs_review` to those documents.

### 2. Latency Alert: `p95 > 10.0s`

- **Condition**: Extraction latency p95 exceeds 10 seconds for born-digital PDFs ($\le 300$ pages).
- **Procedure**: Inspect subprocess semaphore queuing depth and check for unindexed PDF rendering or sequence matching bottlenecks.

### 3. Failure Alert: `status == "failed" > 2.0%`

- **Condition**: Over a 1-hour window, extraction failures exceed 2.0%.
- **Procedure**: Check container memory limits, corrupted PDF ingress, or missing Python environment packages.

---

## Instant Rollback Procedure (< 2 Minutes)

If any critical alert triggers or unexpected regressions occur:

1. **Flip Environment Flag**:
   ```bash
   export CHAPTER_ENGINE_V2_ENABLED=false
   export CHAPTER_ENGINE_V2_ROLLOUT_PCT=0
   ```
2. **Restart / Reload API Workers**:
   Reload Node.js application instances. All traffic immediately routes to legacy extraction.
3. **Data Integrity & Backward Compatibility**:
   - Because Phase 8 database migrations are strictly additive (`chapter_extraction_runs`, `chapter_corrections`) and legacy chapter fields (`chapters[]`, `chapter_number`, `title`, `start_page`, `end_page`) are populated on every response, previously processed v2 documents remain 100% viewable under the legacy UI with zero data migrations required.
4. **Post-Rollback Analysis**:
   Preserve shadow logs and run `python3 tools/export_corrections.py` to extract candidate labels for dev regression analysis.
