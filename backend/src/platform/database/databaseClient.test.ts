import assert from "node:assert/strict";
import test from "node:test";
import {
  getDatabaseClient,
  resetDatabaseClientForTests,
} from "./databaseClient.js";
import { openChatDatabase, closeChatDatabase } from "./chatDatabase.js";

test("getDatabaseClient throws when VERCEL=1 and DATABASE_URL is unset (no SQLite fallback)", () => {
  const oldVercel = process.env["VERCEL"];
  const oldDbUrl = process.env["DATABASE_URL"];
  const oldChatDb = process.env["CHAT_DB_PATH"];

  process.env["VERCEL"] = "1";
  delete process.env["DATABASE_URL"];
  process.env["CHAT_DB_PATH"] = "/var/data/journal/chat.sqlite";
  resetDatabaseClientForTests();

  try {
    assert.throws(
      () => getDatabaseClient(),
      /DATABASE_URL is required for persistent production storage on Vercel/
    );
  } finally {
    if (oldVercel === undefined) delete process.env["VERCEL"];
    else process.env["VERCEL"] = oldVercel;
    if (oldDbUrl === undefined) delete process.env["DATABASE_URL"];
    else process.env["DATABASE_URL"] = oldDbUrl;
    if (oldChatDb === undefined) delete process.env["CHAT_DB_PATH"];
    else process.env["CHAT_DB_PATH"] = oldChatDb;
    resetDatabaseClientForTests();
  }
});

test("getDatabaseClient allows CHAT_DB_PATH when VERCEL is not 1", () => {
  const oldVercel = process.env["VERCEL"];
  const oldDbUrl = process.env["DATABASE_URL"];
  const oldChatDb = process.env["CHAT_DB_PATH"];

  delete process.env["VERCEL"];
  delete process.env["DATABASE_URL"];
  process.env["CHAT_DB_PATH"] = ":memory:";
  openChatDatabase(":memory:");
  resetDatabaseClientForTests();

  try {
    const client = getDatabaseClient();
    assert.ok(client);
    assert.equal(typeof client.get, "function");
  } finally {
    closeChatDatabase();
    if (oldVercel === undefined) delete process.env["VERCEL"];
    else process.env["VERCEL"] = oldVercel;
    if (oldDbUrl === undefined) delete process.env["DATABASE_URL"];
    else process.env["DATABASE_URL"] = oldDbUrl;
    if (oldChatDb === undefined) delete process.env["CHAT_DB_PATH"];
    else process.env["CHAT_DB_PATH"] = oldChatDb;
    resetDatabaseClientForTests();
  }
});

test("getDatabaseClient throws when REQUIRE_DATABASE_URL=1 and DATABASE_URL is unset", () => {
  const oldRequire = process.env["REQUIRE_DATABASE_URL"];
  const oldVercel = process.env["VERCEL"];
  const oldDbUrl = process.env["DATABASE_URL"];
  const oldChatDb = process.env["CHAT_DB_PATH"];

  process.env["REQUIRE_DATABASE_URL"] = "1";
  delete process.env["VERCEL"];
  delete process.env["DATABASE_URL"];
  process.env["CHAT_DB_PATH"] = "/var/data/journal/chat.sqlite";
  resetDatabaseClientForTests();

  try {
    assert.throws(
      () => getDatabaseClient(),
      /DATABASE_URL is required for persistent production storage/
    );
  } finally {
    if (oldRequire === undefined) delete process.env["REQUIRE_DATABASE_URL"];
    else process.env["REQUIRE_DATABASE_URL"] = oldRequire;
    if (oldVercel === undefined) delete process.env["VERCEL"];
    else process.env["VERCEL"] = oldVercel;
    if (oldDbUrl === undefined) delete process.env["DATABASE_URL"];
    else process.env["DATABASE_URL"] = oldDbUrl;
    if (oldChatDb === undefined) delete process.env["CHAT_DB_PATH"];
    else process.env["CHAT_DB_PATH"] = oldChatDb;
    resetDatabaseClientForTests();
  }
});

test("getDatabaseClient throws in production when neither DATABASE_URL nor CHAT_DB_PATH is set", () => {
  const oldVercel = process.env["VERCEL"];
  const oldNodeEnv = process.env["NODE_ENV"];
  const oldDbUrl = process.env["DATABASE_URL"];
  const oldChatDb = process.env["CHAT_DB_PATH"];

  delete process.env["VERCEL"];
  process.env["NODE_ENV"] = "production";
  delete process.env["DATABASE_URL"];
  delete process.env["CHAT_DB_PATH"];
  resetDatabaseClientForTests();

  try {
    assert.throws(
      () => getDatabaseClient(),
      /DATABASE_URL or CHAT_DB_PATH is required for persistent production storage/
    );
  } finally {
    if (oldVercel === undefined) delete process.env["VERCEL"];
    else process.env["VERCEL"] = oldVercel;
    if (oldNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = oldNodeEnv;
    if (oldDbUrl === undefined) delete process.env["DATABASE_URL"];
    else process.env["DATABASE_URL"] = oldDbUrl;
    if (oldChatDb === undefined) delete process.env["CHAT_DB_PATH"];
    else process.env["CHAT_DB_PATH"] = oldChatDb;
    resetDatabaseClientForTests();
  }
});
