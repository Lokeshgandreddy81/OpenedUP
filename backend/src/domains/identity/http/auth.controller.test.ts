import assert from "node:assert/strict";
import test from "node:test";
import type { Request, Response } from "express";
import { getWorkspaceConfig } from "./auth.controller.js";
import { resolveGoogleClientId } from "../../../platform/config/index.js";

function mockRes() {
  let statusCode = 200;
  let responseBody: Record<string, unknown> = {};

  const res: Partial<Response> = {
    status(code: number) {
      statusCode = code;
      return res as Response;
    },
    json(body: unknown) {
      responseBody = body as Record<string, unknown>;
      return res as Response;
    },
  };

  return {
    res: res as Response,
    getStatus: () => statusCode,
    getBody: () => responseBody,
  };
}

test("getWorkspaceConfig: returns configured googleClientId in JSON payload", () => {
  const { res, getStatus, getBody } = mockRes();

  getWorkspaceConfig({} as Request, res);

  assert.equal(getStatus(), 200);
  const body = getBody();
  assert.equal(body["googleClientId"], resolveGoogleClientId());
});
