import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { assertProductionConfig } from "./startupCheck.js";

test("assertProductionConfig passes in development mode regardless of missing vars", () => {
  const oldNodeEnv = process.env["NODE_ENV"];
  process.env["NODE_ENV"] = "development";
  delete process.env["CHAT_DB_PATH"];
  delete process.env["BYOK_ENCRYPTION_KEY"];
  try {
    assert.doesNotThrow(() => assertProductionConfig());
  } finally {
    if (oldNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = oldNodeEnv;
  }
});

test("assertProductionConfig throws in production if ALLOW_DEV_HEADER_AUTH is true", () => {
  const oldNodeEnv = process.env["NODE_ENV"];
  const oldFlag = process.env["ALLOW_DEV_HEADER_AUTH"];
  process.env["NODE_ENV"] = "production";
  process.env["ALLOW_DEV_HEADER_AUTH"] = "true";
  try {
    assert.throws(
      () => assertProductionConfig(),
      /ALLOW_DEV_HEADER_AUTH cannot be enabled in production/
    );
  } finally {
    if (oldNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = oldNodeEnv;
    if (oldFlag === undefined) delete process.env["ALLOW_DEV_HEADER_AUTH"];
    else process.env["ALLOW_DEV_HEADER_AUTH"] = oldFlag;
  }
});

test("assertProductionConfig throws in production if BYOK_ENCRYPTION_KEY is missing or invalid", () => {
  const oldNodeEnv = process.env["NODE_ENV"];
  const oldFlag = process.env["ALLOW_DEV_HEADER_AUTH"];
  const oldKey = process.env["BYOK_ENCRYPTION_KEY"];
  process.env["NODE_ENV"] = "production";
  delete process.env["ALLOW_DEV_HEADER_AUTH"];
  delete process.env["BYOK_ENCRYPTION_KEY"];
  try {
    // Missing key
    assert.throws(
      () => assertProductionConfig(),
      /BYOK_ENCRYPTION_KEY environment variable is missing/
    );

    // Invalid length key
    process.env["BYOK_ENCRYPTION_KEY"] = Buffer.from("short").toString("base64");
    assert.throws(
      () => assertProductionConfig(),
      /BYOK_ENCRYPTION_KEY must be a valid base64-encoded 32-byte key/
    );
  } finally {
    if (oldNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = oldNodeEnv;
    if (oldFlag === undefined) delete process.env["ALLOW_DEV_HEADER_AUTH"];
    else process.env["ALLOW_DEV_HEADER_AUTH"] = oldFlag;
    if (oldKey === undefined) delete process.env["BYOK_ENCRYPTION_KEY"];
    else process.env["BYOK_ENCRYPTION_KEY"] = oldKey;
  }
});

test("assertProductionConfig logs warning but does not throw when CRON_SECRET is unset in production", () => {
  const oldNodeEnv = process.env["NODE_ENV"];
  const oldKey = process.env["BYOK_ENCRYPTION_KEY"];
  const oldCron = process.env["CRON_SECRET"];
  const oldDb = process.env["CHAT_DB_PATH"];
  process.env["NODE_ENV"] = "production";
  delete process.env["ALLOW_DEV_HEADER_AUTH"];
  process.env["BYOK_ENCRYPTION_KEY"] = Buffer.alloc(32, 1).toString("base64");
  process.env["CHAT_DB_PATH"] = "/var/data/journal/chat.sqlite";
  delete process.env["CRON_SECRET"];

  const warnings: string[] = [];
  const originalWarn = console.warn;
  console.warn = (msg: string) => {
    warnings.push(msg);
  };

  try {
    assert.doesNotThrow(() => assertProductionConfig());
    assert.ok(warnings.some((w) => w.includes("CRON_SECRET environment variable is unset")));
  } finally {
    console.warn = originalWarn;
    if (oldNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = oldNodeEnv;
    if (oldKey === undefined) delete process.env["BYOK_ENCRYPTION_KEY"];
    else process.env["BYOK_ENCRYPTION_KEY"] = oldKey;
    if (oldCron === undefined) delete process.env["CRON_SECRET"];
    else process.env["CRON_SECRET"] = oldCron;
    if (oldDb === undefined) delete process.env["CHAT_DB_PATH"];
    else process.env["CHAT_DB_PATH"] = oldDb;
  }
});

test("assertProductionConfig succeeds in production when DATABASE_URL is set without CHAT_DB_PATH", () => {
  const oldNodeEnv = process.env["NODE_ENV"];
  const oldKey = process.env["BYOK_ENCRYPTION_KEY"];
  const oldDbUrl = process.env["DATABASE_URL"];
  const oldDbPath = process.env["CHAT_DB_PATH"];
  process.env["NODE_ENV"] = "production";
  delete process.env["ALLOW_DEV_HEADER_AUTH"];
  process.env["BYOK_ENCRYPTION_KEY"] = Buffer.alloc(32, 1).toString("base64");
  process.env["DATABASE_URL"] = "postgresql://user:pass@ep-test.pooler.supabase.com:6543/postgres";
  delete process.env["CHAT_DB_PATH"];

  try {
    assert.doesNotThrow(() => assertProductionConfig());
  } finally {
    if (oldNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = oldNodeEnv;
    if (oldKey === undefined) delete process.env["BYOK_ENCRYPTION_KEY"];
    else process.env["BYOK_ENCRYPTION_KEY"] = oldKey;
    if (oldDbUrl === undefined) delete process.env["DATABASE_URL"];
    else process.env["DATABASE_URL"] = oldDbUrl;
    if (oldDbPath === undefined) delete process.env["CHAT_DB_PATH"];
    else process.env["CHAT_DB_PATH"] = oldDbPath;
  }
});

test("assertProductionConfig throws in production if database is unconfigured or SQLite path is temporary", () => {
  const oldNodeEnv = process.env["NODE_ENV"];
  const oldKey = process.env["BYOK_ENCRYPTION_KEY"];
  const oldDbUrl = process.env["DATABASE_URL"];
  const oldDb = process.env["CHAT_DB_PATH"];
  process.env["NODE_ENV"] = "production";
  delete process.env["ALLOW_DEV_HEADER_AUTH"];
  process.env["BYOK_ENCRYPTION_KEY"] = Buffer.alloc(32, 1).toString("base64");
  delete process.env["DATABASE_URL"];
  delete process.env["CHAT_DB_PATH"];

  try {
    // Unset both DATABASE_URL and CHAT_DB_PATH
    assert.throws(
      () => assertProductionConfig(),
      /Production database is unconfigured. Either DATABASE_URL .* or a persistent CHAT_DB_PATH/
    );

    // Memory
    process.env["CHAT_DB_PATH"] = ":memory:";
    assert.throws(
      () => assertProductionConfig(),
      /CHAT_DB_PATH cannot be ':memory:'/
    );

    // Temp directory
    process.env["CHAT_DB_PATH"] = path.join(os.tmpdir(), "chat.sqlite");
    assert.throws(
      () => assertProductionConfig(),
      /CHAT_DB_PATH points to a temporary directory/
    );

    // Valid durable path succeeds
    process.env["CHAT_DB_PATH"] = "/var/data/journal/chat.sqlite";
    assert.doesNotThrow(() => assertProductionConfig());
  } finally {
    if (oldNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = oldNodeEnv;
    if (oldKey === undefined) delete process.env["BYOK_ENCRYPTION_KEY"];
    else process.env["BYOK_ENCRYPTION_KEY"] = oldKey;
    if (oldDbUrl === undefined) delete process.env["DATABASE_URL"];
    else process.env["DATABASE_URL"] = oldDbUrl;
    if (oldDb === undefined) delete process.env["CHAT_DB_PATH"];
    else process.env["CHAT_DB_PATH"] = oldDb;
  }
});
