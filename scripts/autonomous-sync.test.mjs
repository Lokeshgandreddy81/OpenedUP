import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";
import test from "node:test";
import {
  authorizePublish,
  assertReleaseBranch,
  formatIst,
  isLockStale,
  istMinuteOfDay,
  resolveLockFilePath,
  resolveSharedBusFilePath,
  runProcess,
  stageScopedFiles,
} from "./autonomous-sync.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FLEET_RELEASE_WORKFLOW_PATH = path.resolve(
  __dirname,
  "../.github/workflows/fleet-release.yml"
);

const CEO = "sara-executive-orchestrator";
const TOKEN = "x".repeat(48);
// 2026-01-01T14:30:00Z is 20:00 IST.
const IN_WINDOW = new Date("2026-01-01T14:30:00Z");
const OUTSIDE_WINDOW = new Date("2026-01-01T15:00:00Z"); // 20:30 IST

test("non-publish runs never require a release token", () => {
  assert.deepEqual(authorizePublish({ agentId: CEO, publishRequested: false, env: {} }), {
    publish: false,
  });
  assert.deepEqual(
    authorizePublish({ agentId: "some-sentinel", publishRequested: false, env: {} }),
    { publish: false }
  );
});

test("publish is denied for any non-CEO agent, even with a token", () => {
  assert.throws(
    () =>
      authorizePublish({
        agentId: "some-sentinel",
        publishRequested: true,
        env: { SARA_RELEASE_TOKEN: TOKEN },
        now: IN_WINDOW,
      }),
    /only sara-executive-orchestrator may publish/
  );
});

test("CEO publish is denied when the release token is missing or too short", () => {
  assert.throws(
    () =>
      authorizePublish({
        agentId: CEO,
        publishRequested: true,
        env: {},
        now: IN_WINDOW,
      }),
    /SARA_RELEASE_TOKEN is not configured/
  );
  assert.throws(
    () =>
      authorizePublish({
        agentId: CEO,
        publishRequested: true,
        env: { SARA_RELEASE_TOKEN: "short" },
        now: IN_WINDOW,
      }),
    /SARA_RELEASE_TOKEN is not configured/
  );
});

test("CEO publish is denied outside the 20:00-20:15 IST window", () => {
  assert.throws(
    () =>
      authorizePublish({
        agentId: CEO,
        publishRequested: true,
        env: { SARA_RELEASE_TOKEN: TOKEN },
        now: OUTSIDE_WINDOW,
      }),
    /outside the daily release window/
  );
});

test("CEO publish is allowed with a token inside the window", () => {
  assert.deepEqual(
    authorizePublish({
      agentId: CEO,
      publishRequested: true,
      env: { SARA_RELEASE_TOKEN: TOKEN },
      now: IN_WINDOW,
    }),
    { publish: true }
  );
});

test("IST window boundaries are exact", () => {
  assert.equal(istMinuteOfDay(new Date("2026-01-01T14:30:00Z")), 20 * 60);
  assert.equal(istMinuteOfDay(new Date("2026-01-01T14:45:00Z")), 20 * 60 + 15);
  assert.equal(istMinuteOfDay(new Date("2026-01-01T14:46:00Z")), 20 * 60 + 16);
  assert.match(formatIst(IN_WINDOW), /IST$/);
});

test("runProcess executes arguments without shell interpretation (no command injection)", () => {
  const result = runProcess(["echo", "hello $(whoami) $(id) `id` rm -rf /nowhere"]);
  assert.equal(result, "hello $(whoami) $(id) `id` rm -rf /nowhere");
});

test("runProcess runs git via an argument array and fails closed on bad input", () => {
  const hash = runProcess(["git", "rev-parse", "HEAD"]);
  assert.match(hash, /^[0-9a-f]{7,40}$/);
  assert.throws(
    () => runProcess(["git", "rev-parse", "definitely-not-a-real-ref-xyz"]),
    /Command failed/
  );
});

test("daily CEO release scheduler workflow exists and publishes only via the CEO token path", () => {
  const workflow = fs.readFileSync(FLEET_RELEASE_WORKFLOW_PATH, "utf8");
  assert.match(workflow, /schedule:/);
  assert.match(workflow, /cron: "30 14 \* \* \*"/); // 20:00-20:15 IST daily
  assert.match(workflow, /sara-executive-orchestrator/);
  assert.match(workflow, /SARA_RELEASE_TOKEN/);
  assert.match(workflow, /--publish/);
});

test("lock file resolves inside the real git directory (worktree-safe)", () => {
  const lockPath = resolveLockFilePath();
  assert.ok(lockPath.endsWith(".git/autonomous-sync.lock"), `unexpected lock path: ${lockPath}`);
});

test("shared team bus resolves inside the real git common directory (worktree-safe)", () => {
  const sharedBusPath = resolveSharedBusFilePath();
  assert.ok(
    sharedBusPath.endsWith(".git/autonomous-team-bus.json"),
    `unexpected shared bus path: ${sharedBusPath}`
  );
});

test("release branch must be the protected main branch (fail closed)", () => {
  assert.doesNotThrow(() => assertReleaseBranch("main"));
  assert.throws(() => assertReleaseBranch("agent/sentinel-fix"), /protected release branch/);
});

test("lock staleness uses the timeout and dead-owner rules", () => {
  assert.equal(isLockStale({ pid: process.pid, timestamp: Date.now() }, Date.now()), false);
  assert.equal(
    isLockStale({ pid: process.pid, timestamp: Date.now() - 60 * 60 * 1000 }, Date.now()),
    true
  );
  assert.equal(isLockStale({ pid: process.pid + 999_999 }, Date.now()), true);
  assert.equal(isLockStale(null), true);
});

test("stageScopedFiles resets unrelated staged files before staging owned paths", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "autonomous-sync-stage-"));
  try {
    runProcess(["git", "init"], tmpDir);
    runProcess(["git", "config", "user.email", "test@example.com"], tmpDir);
    runProcess(["git", "config", "user.name", "Test"], tmpDir);

    fs.mkdirSync(path.join(tmpDir, ".agents"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, ".agents/team-bus.json"), "{}\n");
    fs.writeFileSync(path.join(tmpDir, "owned.txt"), "initial\n");
    fs.writeFileSync(path.join(tmpDir, "unrelated.txt"), "initial\n");
    runProcess(["git", "add", "."], tmpDir);
    runProcess(["git", "commit", "-m", "init"], tmpDir);

    fs.writeFileSync(path.join(tmpDir, "unrelated.txt"), "dirty\n");
    runProcess(["git", "add", "unrelated.txt"], tmpDir);
    fs.writeFileSync(path.join(tmpDir, "owned.txt"), "updated\n");

    stageScopedFiles(["owned.txt"], tmpDir);
    const staged = runProcess(["git", "diff", "--cached", "--name-only"], tmpDir)
      .split("\n")
      .filter(Boolean)
      .sort();
    assert.deepEqual(staged, ["owned.txt"]);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
