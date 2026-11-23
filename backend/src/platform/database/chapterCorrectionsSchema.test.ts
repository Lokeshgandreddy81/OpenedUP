import assert from "node:assert/strict";
import test from "node:test";
import { openChatDatabase } from "./chatDatabase.js";

test("SQLite initializes the chapter corrections store used by chapter review", () => {
  const database = openChatDatabase(":memory:");
  try {
    database
      .prepare(
        `INSERT INTO chapter_corrections (
          id, user_id, document_hash, pipeline_version, version, idempotency_key,
          was_auto_accepted, machine_output, user_output, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        "correction-1",
        "user-1",
        "document-hash",
        "pipeline-1",
        1,
        "request-1",
        0,
        JSON.stringify({ segments: [] }),
        JSON.stringify({ segments: [{ id: "segment-1" }] }),
        1
      );

    const saved = database
      .prepare(
        `SELECT version, user_output
         FROM chapter_corrections
         WHERE user_id = ? AND document_hash = ? AND pipeline_version = ?
         ORDER BY version DESC, created_at DESC
         LIMIT 1`
      )
      .get("user-1", "document-hash", "pipeline-1") as
      | { version: number; user_output: string }
      | undefined;

    assert.equal(saved?.version, 1);
    assert.deepEqual(JSON.parse(saved?.user_output ?? "{}"), {
      segments: [{ id: "segment-1" }],
    });
    assert.throws(
      () =>
        database
          .prepare(
            `INSERT INTO chapter_corrections (
              id, user_id, document_hash, pipeline_version, idempotency_key, created_at
            ) VALUES (?, ?, ?, ?, ?, ?)`
          )
          .run("correction-2", "user-1", "other-document", "pipeline-1", "request-1", 2),
      /UNIQUE constraint failed: chapter_corrections.user_id, chapter_corrections.idempotency_key/
    );
  } finally {
    database.close();
  }
});
