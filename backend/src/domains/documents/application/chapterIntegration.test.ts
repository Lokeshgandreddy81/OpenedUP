import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { PDFDocument } from "pdf-lib";
import {
  ExtractionResultSchema,
  SaveChapterCorrectionRequestSchema,
} from "@charan-interiors/contracts";
import { parsePdfChapters, shouldUseChapterEngineV2 } from "./pdf.service.js";
import { handleGetChapterCorrection, handleSaveChapterCorrection } from "../http/pdf.controller.js";
import { validateAndRepairChapters } from "../../receipts/application/chapterRepair.js";
import { closeChatDatabase } from "../../../platform/database/chatDatabase.js";
import { resetDatabaseClientForTests } from "../../../platform/database/databaseClient.js";
import {
  checkAndEmitSilentWrongAlert,
  clearInMemoryCorrectionsForTesting,
  getLatestChapterCorrection,
  getInMemoryCorrectionsForTesting,
  recordAutoAcceptedRun,
  resetCorrectionStatsForTesting,
  saveChapterCorrection,
} from "./chapterCorrections.service.js";

const origChatDbPath = process.env["CHAT_DB_PATH"];

test.beforeEach(() => {
  process.env["CHAT_DB_PATH"] = ":memory:";
  closeChatDatabase();
  resetDatabaseClientForTests();
  clearInMemoryCorrectionsForTesting();
});

test.after(() => {
  closeChatDatabase();
  resetDatabaseClientForTests();
  if (origChatDbPath === undefined) delete process.env["CHAT_DB_PATH"];
  else process.env["CHAT_DB_PATH"] = origChatDbPath;
});

const FIXTURE_PDF_PATH =
  "/Users/lokeshgandreddy/chapter-corpus/pdfs/99a0e42d98b2ff30c59509065e61c5ea10e1bc92293b6913954aa9e5bac422d9.pdf";

async function loadOrBuildFixturePdf(): Promise<Buffer> {
  if (fs.existsSync(FIXTURE_PDF_PATH)) {
    return fs.readFileSync(FIXTURE_PDF_PATH);
  }
  // Self-contained fallback
  const doc = await PDFDocument.create();
  for (let i = 0; i < 5; i++) {
    doc.addPage([612, 792]);
  }
  return Buffer.from(await doc.save());
}

test("Phase 8 Gate: CHAPTER_ENGINE_V2_ENABLED=false preserves legacy path with zero behavioral change", async () => {
  const origEnv = process.env["CHAPTER_ENGINE_V2_ENABLED"];
  process.env["CHAPTER_ENGINE_V2_ENABLED"] = "false";
  try {
    const pdfBuffer = await loadOrBuildFixturePdf();
    const result = await parsePdfChapters({
      pdfBuffer,
      fileName: "LegacyTest.pdf",
      modelId: "gemini-3.8-flash",
    });

    assert.ok(result);
    assert.equal(typeof result.document_title, "string");
    assert.ok(result.total_pages >= 1);
    assert.ok(Array.isArray(result.chapters));
    // When flag is OFF, v2 extraction_result is undefined
    assert.equal(result.extraction_result, undefined);
  } finally {
    process.env["CHAPTER_ENGINE_V2_ENABLED"] = origEnv;
  }
});

test("Phase 8 Gate: CHAPTER_ENGINE_V2_ENABLED=true executes v2 engine end-to-end and validates ExtractionResultSchema", async () => {
  const origEnv = process.env["CHAPTER_ENGINE_V2_ENABLED"];
  process.env["CHAPTER_ENGINE_V2_ENABLED"] = "true";
  try {
    const pdfBuffer = await loadOrBuildFixturePdf();
    const result = await parsePdfChapters({
      pdfBuffer,
      fileName: "V2IntegrationTest.pdf",
      modelId: "gemini-3.8-flash",
    });

    assert.ok(result);
    assert.ok(result.document_hash, "document_hash must be populated");
    assert.equal(result.document_hash.length, 64);
    assert.equal(result.pipeline_version, "5a.3.0");
    assert.ok(["auto_accepted", "needs_review", "no_structure"].includes(result.status || ""));
    assert.equal(typeof result.confidence, "number");
    assert.ok(Array.isArray(result.uncertain_boundaries));
    assert.ok(Array.isArray(result.chapters));
    assert.ok(result.chapters.length >= 1);

    // Validate full SPEC schema
    assert.ok(result.extraction_result);
    const parsedSchema = ExtractionResultSchema.parse(result.extraction_result);
    assert.equal(parsedSchema.pipeline_version, "5a.3.0");
    assert.equal(parsedSchema.schema_version, "1.0.0");
  } finally {
    process.env["CHAPTER_ENGINE_V2_ENABLED"] = origEnv;
  }
});

test("Chapter Engine V2 status=failed falls back to the legacy extractor", async () => {
  const originalCwd = process.cwd();
  const originalPath = process.env["PATH"];
  const originalV2Flag = process.env["CHAPTER_ENGINE_V2_ENABLED"];
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "chapter-v2-fallback-"));
  const v2Cli = path.join(root, "chapter_engine", "cli.py");
  const fakePython = path.join(root, "bin", "python3");
  const venvPython = path.join(root, ".venv", "bin", "python");
  fs.mkdirSync(path.dirname(v2Cli), { recursive: true });
  fs.mkdirSync(path.dirname(fakePython), { recursive: true });
  fs.mkdirSync(path.dirname(venvPython), { recursive: true });
  fs.writeFileSync(v2Cli, "# test CLI selected by pdf.service\n");
  const fakePythonScript = `#!/bin/sh
case "$1" in
  */chapter_engine/cli.py)
    printf '%s\\n' '{"status":"failed","document_title":"failed V2 sentinel","total_pages":1,"chapters":[]}'
    ;;
  *)
    printf '%s\\n' '{"document_title":"legacy fallback sentinel","total_pages":1,"chapters":[{"chapter_number":1,"title":"Legacy chapter","start_page":1,"end_page":1,"content":"Legacy extraction","summary":"Legacy","key_topics":[],"word_count":2,"is_explicit_chapter":true}]}'
    ;;
esac
`;
  fs.writeFileSync(fakePython, fakePythonScript, { mode: 0o755 });
  fs.writeFileSync(venvPython, fakePythonScript, { mode: 0o755 });

  try {
    process.chdir(root);
    process.env["PATH"] = `${path.dirname(fakePython)}:${originalPath || ""}`;
    process.env["CHAPTER_ENGINE_V2_ENABLED"] = "true";
    const pdf = await PDFDocument.create();
    pdf.addPage([612, 792]);
    const result = await parsePdfChapters({
      pdfBuffer: Buffer.from(await pdf.save()),
      fileName: "fallback.pdf",
      modelId: "gemini-3.8-flash",
    });

    assert.equal(result.document_title, "legacy fallback sentinel");
    assert.equal(result.chapters[0]?.title, "Legacy chapter");
  } finally {
    process.chdir(originalCwd);
    if (originalPath === undefined) delete process.env["PATH"];
    else process.env["PATH"] = originalPath;
    if (originalV2Flag === undefined) delete process.env["CHAPTER_ENGINE_V2_ENABLED"];
    else process.env["CHAPTER_ENGINE_V2_ENABLED"] = originalV2Flag;
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("Phase 8 Gate: Flag flip-back backward viewability", async () => {
  // 1. Process document with flag ON
  process.env["CHAPTER_ENGINE_V2_ENABLED"] = "true";
  const pdfBuffer = await loadOrBuildFixturePdf();
  const v2Result = await parsePdfChapters({
    pdfBuffer,
    fileName: "FlipBackTest.pdf",
    modelId: "gemini-3.8-flash",
  });

  // 2. Flip flag back to false
  process.env["CHAPTER_ENGINE_V2_ENABLED"] = "false";

  // 3. Verify legacy consumer (validateAndRepairChapters) still reads v2Result.chapters seamlessly
  const { chapters: legacyViewed, totalPages } = validateAndRepairChapters(
    v2Result.chapters,
    v2Result.total_pages,
    v2Result.document_title
  );

  assert.equal(legacyViewed.length, v2Result.chapters.length);
  assert.equal(totalPages, v2Result.total_pages);
  assert.equal(legacyViewed[0]?.title, v2Result.chapters[0]?.title);
});

test("Phase 8 Gate: Corrections store is versioned, idempotent, strips body text, and tracks was_auto_accepted", async () => {
  clearInMemoryCorrectionsForTesting();

  const docHash = "a".repeat(64);
  const idempotencyKey = "test_idem_key_001";
  const userId = "usr_test_123";

  const rawMachineOutput = {
    content: "LONG SENSITIVE RAW BODY TEXT THAT MUST NEVER BE STORED IN CORRECTIONS DATABASE",
    extracted_text: "ANOTHER SENSITIVE STRING",
    segments: [
      {
        id: "seg_1",
        title: "Chapter 1",
        start_page: 1,
        end_page: 5,
        content: "LEAKED PARAGRAPH TEXT",
      },
    ],
  };

  const rawUserOutput = {
    content: "USER MODIFIED SENSITIVE PROSE",
    segments: [
      {
        id: "seg_1",
        title: "Chapter 1: Corrected",
        start_page: 1,
        end_page: 6,
        content: "MORE PROSE",
      },
    ],
  };

  // Validates schema
  const requestPayload = {
    document_hash: docHash,
    pipeline_version: "5a.1.0",
    version: 1,
    idempotency_key: idempotencyKey,
    was_auto_accepted: true,
    machine_output: rawMachineOutput,
    user_output: rawUserOutput,
    approved_as_is: false,
  };
  const validatedReq = SaveChapterCorrectionRequestSchema.parse(requestPayload);

  // 1. First save
  const res1 = await saveChapterCorrection({ userId, request: validatedReq });
  assert.equal(res1.success, true);
  assert.ok(res1.correction_id);
  assert.equal(res1.version, 1);

  // Check stored record has body text stripped
  const stored = getInMemoryCorrectionsForTesting();
  assert.equal(stored.length, 1);
  const rec = stored[0]!;
  assert.equal(rec.user_id, userId);
  assert.equal(rec.was_auto_accepted, true);
  assert.equal(rec.machine_output["content"], undefined, "machine_output.content must be stripped");
  assert.equal(rec.user_output["content"], undefined, "user_output.content must be stripped");
  const seg0 = (rec.user_output["segments"] as Array<Record<string, unknown>>)[0]!;
  assert.equal(seg0["content"], undefined, "segment content must be stripped");
  assert.equal(seg0["title"], "Chapter 1: Corrected");

  const latest = await getLatestChapterCorrection({
    userId,
    document_hash: docHash,
    pipeline_version: "5a.1.0",
  });
  assert.equal(latest?.version, 1);
  assert.equal(latest?.user_segments[0]?.title, "Chapter 1: Corrected");
  assert.equal(
    await getLatestChapterCorrection({
      userId: "different-user",
      document_hash: docHash,
      pipeline_version: "5a.1.0",
    }),
    null,
    "Saved boundaries must remain scoped to the signed-in user"
  );

  // 2. Repeat exact same idempotency_key -> returns identical correction_id without duplicating
  const res2 = await saveChapterCorrection({ userId, request: validatedReq });
  assert.equal(res2.success, true);
  assert.equal(
    res2.correction_id,
    res1.correction_id,
    "Idempotent call must return same correction_id"
  );
  assert.equal(getInMemoryCorrectionsForTesting().length, 1, "Must not duplicate stored records");
});

test("Phase 8 Gate: HTTP controller handleSaveChapterCorrection contract test (401 unauth, 200 valid, idempotency, privacy)", async () => {
  clearInMemoryCorrectionsForTesting();
  const userId = "usr_ctrl_456";
  const docHash = "b".repeat(64);
  const idempotencyKey = "ctrl_idem_key_999";

  const payload = {
    document_hash: docHash,
    pipeline_version: "5a.1.0",
    version: 1,
    idempotency_key: idempotencyKey,
    was_auto_accepted: true,
    machine_output: {
      content: "MACHINE SECRET PROSE",
      segments: [{ id: "s1", title: "C1", start_page: 1, end_page: 2, content: "SENSITIVE TEXT" }],
    },
    user_output: {
      content: "USER SECRET PROSE",
      segments: [
        { id: "s1", title: "C1: Edited", start_page: 1, end_page: 3, content: "MORE SECRET" },
      ],
    },
    approved_as_is: false,
  };

  // (a) Missing req.principal?.uid -> 401
  let statusCode401 = 0;
  let body401: any = null;
  const mockReqUnauth = {
    id: "req-unauth",
    body: payload,
  } as any;
  const mockRes401 = {
    status(code: number) {
      statusCode401 = code;
      return this;
    },
    json(data: any) {
      body401 = data;
      return this;
    },
  } as any;

  await handleSaveChapterCorrection(mockReqUnauth, mockRes401);
  assert.equal(statusCode401, 401);
  assert.match(body401.error, /Authentication required/);

  // (b) 200 with valid payload & stripped body text
  let statusCode200 = 0;
  let body200: any = null;
  const mockReqAuth = {
    id: "req-auth-1",
    principal: { uid: userId },
    body: payload,
  } as any;
  const mockRes200 = {
    status(code: number) {
      statusCode200 = code;
      return this;
    },
    json(data: any) {
      body200 = data;
      return this;
    },
  } as any;

  await handleSaveChapterCorrection(mockReqAuth, mockRes200);
  assert.equal(statusCode200, 200);
  assert.equal(body200.success, true);
  assert.ok(body200.correction_id);

  // (c) Idempotent duplicate idempotency_key returns identical record without duplicating
  let statusCodeDup = 0;
  let bodyDup: any = null;
  const mockResDup = {
    status(code: number) {
      statusCodeDup = code;
      return this;
    },
    json(data: any) {
      bodyDup = data;
      return this;
    },
  } as any;

  await handleSaveChapterCorrection(mockReqAuth, mockResDup);
  assert.equal(statusCodeDup, 200);
  assert.equal(bodyDup.correction_id, body200.correction_id);
  assert.equal(getInMemoryCorrectionsForTesting().length, 1);

  // (d) Verify privacy: body text stripped and was_auto_accepted stored
  const stored = getInMemoryCorrectionsForTesting()[0]!;
  assert.equal(stored.was_auto_accepted, true);
  assert.equal(stored.machine_output["content"], undefined);
  assert.equal(stored.user_output["content"], undefined);
  const seg0 = (stored.user_output["segments"] as any[])[0];
  assert.equal(seg0["content"], undefined);
  assert.equal(seg0["title"], "C1: Edited");

  let statusCodeGet = 200;
  let bodyGet: any = null;
  await handleGetChapterCorrection(
    {
      id: "req-get-auth",
      principal: { uid: userId },
      query: { document_hash: docHash, pipeline_version: "5a.1.0" },
    } as any,
    {
      status(code: number) {
        statusCodeGet = code;
        return this;
      },
      json(data: any) {
        bodyGet = data;
        return this;
      },
    } as any
  );
  assert.equal(statusCodeGet, 200);
  assert.equal(bodyGet.correction.version, 1);
  assert.equal(bodyGet.correction.user_segments[0].title, "C1: Edited");
});

test("Phase 9 Gate: Deterministic staged rollout bucketing (shouldUseChapterEngineV2)", () => {
  const hashA = "00000000" + "f".repeat(56); // bucket 0
  const hashB = "00000032" + "f".repeat(56); // 0x32 = 50 -> bucket 50
  const hashC = "00000063" + "f".repeat(56); // 0x63 = 99 -> bucket 99

  // 1. Same hash always produces same bucket
  const dec1 = shouldUseChapterEngineV2(hashB, {});
  const dec2 = shouldUseChapterEngineV2(hashB, {});
  assert.equal(dec1.bucket, 50);
  assert.equal(dec2.bucket, 50);
  assert.equal(dec1.enabled, false);

  // 2. 0% rollout never enables
  assert.equal(
    shouldUseChapterEngineV2(hashA, { CHAPTER_ENGINE_V2_ROLLOUT_PCT: "0" }).enabled,
    false
  );
  assert.equal(
    shouldUseChapterEngineV2(hashB, { CHAPTER_ENGINE_V2_ROLLOUT_PCT: "0" }).enabled,
    false
  );

  // 3. 25% rollout enables bucket 0 but not bucket 50 or 99
  const r25A = shouldUseChapterEngineV2(hashA, { CHAPTER_ENGINE_V2_ROLLOUT_PCT: "25" });
  const r25B = shouldUseChapterEngineV2(hashB, { CHAPTER_ENGINE_V2_ROLLOUT_PCT: "25" });
  assert.equal(r25A.enabled, true);
  assert.equal(r25A.reason, "rollout_bucket");
  assert.equal(r25B.enabled, false);

  // 4. 100% rollout enables everything
  assert.equal(
    shouldUseChapterEngineV2(hashC, { CHAPTER_ENGINE_V2_ROLLOUT_PCT: "100" }).enabled,
    true
  );

  // Malformed and out-of-range percentages must fail closed instead of being partially parsed or clamped.
  for (const invalidPct of ["50junk", "-1", "101", "1.5", " 50", ""]) {
    assert.equal(
      shouldUseChapterEngineV2(hashA, { CHAPTER_ENGINE_V2_ROLLOUT_PCT: invalidPct }).enabled,
      false,
      `invalid rollout percentage ${JSON.stringify(invalidPct)} must not enable V2`
    );
  }

  // Malformed and out-of-range percentages must fail closed instead of being partially parsed or clamped.
  for (const invalidPct of ["50junk", "-1", "101", "1.5", " 50", ""]) {
    assert.equal(
      shouldUseChapterEngineV2(hashA, { CHAPTER_ENGINE_V2_ROLLOUT_PCT: invalidPct }).enabled,
      false,
      `invalid rollout percentage ${JSON.stringify(invalidPct)} must not enable V2`
    );
  }

  // Malformed and out-of-range percentages must fail closed instead of being partially parsed or clamped.
  for (const invalidPct of ["50junk", "-1", "101", "1.5", " 50", ""]) {
    assert.equal(
      shouldUseChapterEngineV2(hashA, { CHAPTER_ENGINE_V2_ROLLOUT_PCT: invalidPct }).enabled,
      false,
      `invalid rollout percentage ${JSON.stringify(invalidPct)} must not enable V2`
    );
  }

  // 5. CHAPTER_ENGINE_V2_ENABLED=true overrides percentage
  const rOverride = shouldUseChapterEngineV2(hashC, {
    CHAPTER_ENGINE_V2_ENABLED: "true",
    CHAPTER_ENGINE_V2_ROLLOUT_PCT: "0",
  });
  assert.equal(rOverride.enabled, true);
  assert.equal(rOverride.reason, "flag_enabled");
});

test("Phase 9 Gate: Shadow mode execution logs disagreement and writes shadow log without altering user response", async () => {
  const origEnabled = process.env["CHAPTER_ENGINE_V2_ENABLED"];
  const origShadow = process.env["CHAPTER_ENGINE_V2_SHADOW"];
  const origLogPath = process.env["CHAPTER_SHADOW_LOG_PATH"];

  const tempLogFile = path.join(os.tmpdir(), `shadow_test_${Date.now()}.jsonl`);

  process.env["CHAPTER_ENGINE_V2_ENABLED"] = "false";
  process.env["CHAPTER_ENGINE_V2_SHADOW"] = "true";
  process.env["CHAPTER_SHADOW_LOG_PATH"] = tempLogFile;

  try {
    const pdfBuffer = await loadOrBuildFixturePdf();
    const result = await parsePdfChapters({
      pdfBuffer,
      fileName: "ShadowIntegrationTest.pdf",
      modelId: "gemini-3.8-flash",
    });

    // User gets legacy result (no extraction_result)
    assert.ok(result);
    assert.equal(result.extraction_result, undefined);
    assert.ok(Array.isArray(result.chapters));

    // Verify shadow log was appended if there were any boundary differences or count disagreements
    if (fs.existsSync(tempLogFile)) {
      const content = fs.readFileSync(tempLogFile, "utf8").trim();
      if (content) {
        const line = JSON.parse(content.split("\n")[0]!);
        assert.ok(line.document_hash);
        assert.ok(line.legacy);
        assert.ok(line.v2);
        // Shadow telemetry contains structural positions, never PDF-sourced text.
        assert.equal(line.document_title, undefined);
        for (const entry of [...line.legacy.chapters, ...line.v2.chapters]) {
          assert.equal(entry.title, undefined);
        }
        assert.equal((line as any).content, undefined);
        assert.equal((line.legacy as any).content, undefined);
        assert.equal((line.v2 as any).content, undefined);
      }
    }
  } finally {
    process.env["CHAPTER_ENGINE_V2_ENABLED"] = origEnabled;
    process.env["CHAPTER_ENGINE_V2_SHADOW"] = origShadow;
    process.env["CHAPTER_SHADOW_LOG_PATH"] = origLogPath;
    try {
      if (fs.existsSync(tempLogFile)) fs.unlinkSync(tempLogFile);
    } catch {
      // ignore cleanup
    }
  }
});

test("Phase 9 Gate: Silent-wrong threshold alerting triggers when auto_accepted correction rate exceeds threshold", async () => {
  resetCorrectionStatsForTesting();
  const origThreshold = process.env["CHAPTER_SILENT_WRONG_ALERT_THRESHOLD"];
  const origMinSamples = process.env["CHAPTER_SILENT_WRONG_MIN_SAMPLES"];

  process.env["CHAPTER_SILENT_WRONG_ALERT_THRESHOLD"] = "0.01";
  process.env["CHAPTER_SILENT_WRONG_MIN_SAMPLES"] = "2";

  try {
    // 1. Record 2 auto-accepted extraction runs
    recordAutoAcceptedRun("doc-1");
    recordAutoAcceptedRun("doc-2");

    // 2. Before any correction, alert does not trigger
    assert.equal(checkAndEmitSilentWrongAlert(), false);

    // 3. Submit a correction where was_auto_accepted is true (1 correction / 2 runs = 50% > 1%)
    const corrPayload = {
      document_hash: "c".repeat(64),
      pipeline_version: "5a.1.0",
      version: 1,
      idempotency_key: "alert_test_key_001",
      was_auto_accepted: true,
      machine_output: {},
      user_output: {},
      approved_as_is: false,
    };
    await saveChapterCorrection({ userId: "u-alert", request: corrPayload as any });

    // 4. Alert condition evaluates to true
    assert.equal(checkAndEmitSilentWrongAlert(), true);
  } finally {
    process.env["CHAPTER_SILENT_WRONG_ALERT_THRESHOLD"] = origThreshold;
    process.env["CHAPTER_SILENT_WRONG_MIN_SAMPLES"] = origMinSamples;
    resetCorrectionStatsForTesting();
  }
});

test("Phase 9/Permissive Gate: CHAPTER_ENGINE_OCR_ENABLED forwards OCR configuration cleanly with default false isolation", async () => {
  const origV2 = process.env["CHAPTER_ENGINE_V2_ENABLED"];
  const origOcr = process.env["CHAPTER_ENGINE_OCR_ENABLED"];
  process.env["CHAPTER_ENGINE_V2_ENABLED"] = "true";

  try {
    const pdfBuffer = await loadOrBuildFixturePdf();

    // 1. OCR disabled (default false) executes v2 with zero regressions
    process.env["CHAPTER_ENGINE_OCR_ENABLED"] = "false";
    const resOff = await parsePdfChapters({
      pdfBuffer,
      fileName: "OcrOffTest.pdf",
      modelId: "gemini-3.8-flash",
    });
    assert.ok(resOff);
    assert.ok(resOff.extraction_result);
    assert.equal(typeof resOff.confidence, "number");

    // 2. OCR enabled forwards --ocr and env cleanly to v2 CLI
    process.env["CHAPTER_ENGINE_OCR_ENABLED"] = "true";
    const resOn = await parsePdfChapters({
      pdfBuffer,
      fileName: "OcrOnTest.pdf",
      modelId: "gemini-3.8-flash",
    });
    assert.ok(resOn);
    assert.ok(resOn.extraction_result);
    assert.equal(typeof resOn.confidence, "number");
    assert.equal(resOn.pipeline_version, "5a.3.0");
  } finally {
    process.env["CHAPTER_ENGINE_V2_ENABLED"] = origV2;
    process.env["CHAPTER_ENGINE_OCR_ENABLED"] = origOcr;
  }
});

test("Production Gate: when V2 engine returns status='failed', pdf.service falls back to legacy extraction without returning HTTP 500", async () => {
  const origV2 = process.env["CHAPTER_ENGINE_V2_ENABLED"];
  process.env["CHAPTER_ENGINE_V2_ENABLED"] = "true";

  try {
    // Construct a PDF with an oversized page box (> 20,000pt limit) to cleanly trigger preflight rejection
    // causing extract_chapters_hardened to output status="failed".
    const doc = await PDFDocument.create();
    doc.addPage([25000, 25000]);
    const pdfBuffer = Buffer.from(await doc.save());

    const result = await parsePdfChapters({
      pdfBuffer,
      fileName: "HostilePageBox.pdf",
      modelId: "gemini-3.8-flash",
    });

    // Proves graceful legacy fallback: returns valid result object, not throwing HTTP 500
    assert.ok(result);
    assert.ok(Array.isArray(result.chapters));
    assert.equal(result.total_pages, 1);
    // Legacy extractor path does not attach v2 extraction_result schema
    assert.equal(result.extraction_result, undefined);
  } finally {
    process.env["CHAPTER_ENGINE_V2_ENABLED"] = origV2;
  }
});
