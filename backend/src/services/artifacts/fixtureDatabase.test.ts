import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { openArtifactsFixtureDatabase } from "./fixtureDatabase.js";

test("fixture database refuses to mutate an existing SQLite file", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "artifacts-fixture-"));
  const databasePath = path.join(directory, "existing.sqlite");
  fs.writeFileSync(databasePath, "preserve this file");
  try {
    assert.throws(
      () => openArtifactsFixtureDatabase(databasePath),
      /refusing to use an existing database file/i
    );
    assert.equal(fs.readFileSync(databasePath, "utf8"), "preserve this file");
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
