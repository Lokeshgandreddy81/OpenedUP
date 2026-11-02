import assert from "node:assert/strict";
import test from "node:test";
import type { Request, Response } from "express";
import { openChatDatabase } from "../../platform/database/chatDatabase.js";
import { SkillRepository } from "./repositories/skillRepository.js";
import {
  addDirectorySkillToLibrary,
  setSkillRepository,
} from "./http/skill.controller.js";

function mockRes() {
  let statusCode = 200;
  let body: Record<string, unknown> = {};

  const res: Partial<Response> = {
    status(code: number) {
      statusCode = code;
      return res as Response;
    },
    json(data: unknown) {
      body = data as Record<string, unknown>;
      return res as Response;
    },
  };

  return {
    res: res as Response,
    getStatus: () => statusCode,
    getBody: () => body,
  };
}

test("FIX 1: Cannot clone private unapproved skill of another user via repository or HTTP route", async () => {
  const db = openChatDatabase(":memory:");
  const repo = new SkillRepository(db);
  setSkillRepository(repo);

  // User B creates a private skill (draft)
  const privateSkillB = await repo.create({
    name: "user-b-private-secret-skill",
    description: "Contains proprietary code and prompts",
    scope: "user",
    ownerId: "user-b-id",
    storagePath: "user-b-id/secret-skill",
    version: 1,
    approvalStatus: "draft",
  });

  // 1. Direct repository call from User A must reject with "Directory skill not found."
  await assert.rejects(
    async () => {
      await repo.addDirectorySkillToUserLibrary(privateSkillB.id, "user-a-id");
    },
    { message: "Directory skill not found." }
  );

  // 2. HTTP route call from User A must return 404 with identical error as missing skill
  const { res, getStatus, getBody } = mockRes();
  const req = {
    params: { id: privateSkillB.id },
    principal: { uid: "user-a-id" },
    headers: { "x-user-id": "user-a-id" },
  } as unknown as Request;

  await addDirectorySkillToLibrary(req, res);
  assert.equal(getStatus(), 404);
  assert.equal(getBody().error, "Directory skill not found.");
});

test("FIX 1: Cloning is permitted for builtin skills and approved directory skills", async () => {
  const db = openChatDatabase(":memory:");
  const repo = new SkillRepository(db);
  setSkillRepository(repo);

  // 1. Built-in skill
  const builtinSkill = await repo.create({
    name: "builtin-sample",
    description: "Built-in skill",
    scope: "builtin",
    storagePath: "builtin/sample",
    version: 1,
    approvalStatus: "approved",
  });

  const { res: res1, getStatus: getStatus1 } = mockRes();
  const req1 = {
    params: { id: builtinSkill.id },
    principal: { uid: "user-a-id" },
    headers: { "x-user-id": "user-a-id" },
  } as unknown as Request;

  await addDirectorySkillToLibrary(req1, res1);
  assert.equal(getStatus1(), 201);

  // 2. Approved directory skill
  const directorySkill = await repo.create({
    name: "community-tool",
    description: "Approved community skill",
    scope: "directory",
    ownerId: "user-author-id",
    storagePath: "directory/community-tool",
    version: 1,
    approvalStatus: "approved",
  });

  const { res: res2, getStatus: getStatus2 } = mockRes();
  const req2 = {
    params: { id: directorySkill.id },
    principal: { uid: "user-a-id" },
    headers: { "x-user-id": "user-a-id" },
  } as unknown as Request;

  await addDirectorySkillToLibrary(req2, res2);
  assert.equal(getStatus2(), 201);
});
