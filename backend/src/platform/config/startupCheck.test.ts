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

test("assertProductionConfig throws in production if CHAT_DB_PATH is unset or temporary", () => {
  const oldNodeEnv = process.env["NODE_ENV"];
  const oldKey = process.env["BYOK_ENCRYPTION_KEY"];
  const oldDb = process.env["CHAT_DB_PATH"];
  process.env["NODE_ENV"] = "production";
  delete process.env["ALLOW_DEV_HEADER_AUTH"];
  process.env["BYOK_ENCRYPTION_KEY"] = Buffer.alloc(32, 1).toString("base64");
  delete process.env["CHAT_DB_PATH"];

  try {
    // Unset
    assert.throws(
      () => assertProductionConfig(),
      /CHAT_DB_PATH environment variable is unset/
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
    if (oldDb === undefined) delete process.env["CHAT_DB_PATH"];
    else process.env["CHAT_DB_PATH"] = oldDb;
  }
});
