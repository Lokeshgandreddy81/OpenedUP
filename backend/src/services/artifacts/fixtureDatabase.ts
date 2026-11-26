import fs from "node:fs";
import path from "node:path";
import Database, { type Database as BetterSqliteDatabase } from "better-sqlite3";
import { adaptSqliteDatabase } from "../../platform/database/sqliteDatabaseClient.js";
import type { DatabaseClient } from "../../platform/database/databaseTypes.js";

const ARTIFACTS_FIXTURE_SCHEMA = `
CREATE TABLE IF NOT EXISTS chat_artifacts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  legacy_id TEXT,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('Code', 'Documents')),
  content TEXT NOT NULL,
  language TEXT,
  model_used TEXT,
  is_shared INTEGER NOT NULL DEFAULT 0,
  is_favorite INTEGER NOT NULL DEFAULT 0,
  collection TEXT,
  tags_json TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(user_id, legacy_id)
);
CREATE INDEX IF NOT EXISTS artifacts_shared_updated
  ON chat_artifacts(is_shared, updated_at DESC);
CREATE INDEX IF NOT EXISTS artifacts_user_updated
  ON chat_artifacts(user_id, updated_at DESC);
CREATE TABLE IF NOT EXISTS chat_artifact_versions (
  id TEXT PRIMARY KEY,
  artifact_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('Code', 'Documents')),
  content TEXT NOT NULL,
  language TEXT,
  model_used TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(artifact_id) REFERENCES chat_artifacts(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS artifact_versions_owner_created
  ON chat_artifact_versions(user_id, artifact_id, created_at DESC);
`;

/** Creates an isolated SQLite fixture containing only the Artifacts-owned tables. */
export function openArtifactsFixtureDatabase(databasePath: string): {
  database: BetterSqliteDatabase;
  client: DatabaseClient;
} {
  if (databasePath !== ":memory:") {
    const resolvedPath = path.resolve(databasePath);
    if (fs.existsSync(resolvedPath)) {
      throw new Error("Refusing to use an existing database file for the Artifacts fixture.");
    }
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }
  const database = new Database(databasePath);
  database.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA secure_delete = ON;");
  if (databasePath !== ":memory:") database.exec("PRAGMA journal_mode = WAL;");
  database.exec(ARTIFACTS_FIXTURE_SCHEMA);
  return { database, client: adaptSqliteDatabase(database) };
}
