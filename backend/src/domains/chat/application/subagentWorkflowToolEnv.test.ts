import assert from "node:assert/strict";
import test from "node:test";
import { buildWorkflowChildEnv } from "./workflowChildEnv.js";

function makeParams(overrides: NodeJS.ProcessEnv = {}) {
  const baseEnv: NodeJS.ProcessEnv = {
    PATH: "/usr/bin:/bin",
    HOME: "/home/user",
    TMPDIR: "/tmp",
    LANG: "en_US.UTF-8",
    PYTHONPATH: "/app/python",
    BYOK_ENCRYPTION_KEY: "leaked",
    SUPABASE_SECRET_KEY: "secret",
    SUPABASE_URL: "https://example.supabase.co",
    DATABASE_URL: "postgres://user:pass@host/db",
    GEMINI_API_KEY: "secret",
    CRON_SECRET: "secret",
    OPENAI_API_KEY: "secret",
    ANTHROPIC_API_KEY: "secret",
    NODE_OPTIONS: "--max-old-space-size=4096",
    ALLOW_DEV_HEADER_AUTH: "true",
    ...overrides,
  };
  return {
    baseEnv,
    tempDir: "/tmp/sara-workflow-abc",
    bridgeUrl: "http://127.0.0.1:1234",
    bridgeToken: "bridge-token",
    rawArgs: { task: "x" } as Record<string, unknown>,
    scriptPath: "/tmp/sara-workflow-abc/workflow_script.py",
    resultPath: "/tmp/sara-workflow-abc/result.json",
  };
}

test("buildWorkflowChildEnv never forwards server secrets", () => {
  const env = buildWorkflowChildEnv(makeParams());
  for (const key of [
    "BYOK_ENCRYPTION_KEY",
    "SUPABASE_SECRET_KEY",
    "SUPABASE_URL",
    "DATABASE_URL",
    "GEMINI_API_KEY",
    "CRON_SECRET",
    "OPENAI_API_KEY",
    "ANTHROPIC_API_KEY",
    "NODE_OPTIONS",
    "ALLOW_DEV_HEADER_AUTH",
  ]) {
    assert.equal(env[key], undefined, `${key} must not be forwarded to the workflow child`);
  }
});

test("buildWorkflowChildEnv forwards only allowlisted runtime vars", () => {
  const env = buildWorkflowChildEnv(makeParams());
  assert.equal(env["PATH"], "/usr/bin:/bin");
  assert.equal(env["HOME"], "/home/user");
  assert.equal(env["TMPDIR"], "/tmp");
  assert.equal(env["LANG"], "en_US.UTF-8");
});

test("buildWorkflowChildEnv sets bridge plumbing and prepends tempDir to PYTHONPATH", () => {
  const env = buildWorkflowChildEnv(makeParams());
  assert.equal(env["SARA_WORKFLOW_BRIDGE_URL"], "http://127.0.0.1:1234");
  assert.equal(env["SARA_WORKFLOW_BRIDGE_TOKEN"], "bridge-token");
  assert.equal(env["SARA_WORKFLOW_ARGS"], JSON.stringify({ task: "x" }));
  assert.equal(env["SARA_WORKFLOW_SCRIPT_PATH"], "/tmp/sara-workflow-abc/workflow_script.py");
  assert.equal(env["SARA_WORKFLOW_RESULT_PATH"], "/tmp/sara-workflow-abc/result.json");
  assert.equal(env["PYTHONPATH"], "/tmp/sara-workflow-abc:/app/python");
});

test("buildWorkflowChildEnv handles a missing base PYTHONPATH", () => {
  const params = makeParams();
  delete params.baseEnv["PYTHONPATH"];
  const env = buildWorkflowChildEnv(params);
  assert.equal(env["PYTHONPATH"], "/tmp/sara-workflow-abc");
});
