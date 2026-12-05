#!/usr/bin/env node

/**
 * Autonomous Team Synchronization & Concurrency Engine
 *
 * Guarantees zero-collision, conflict-free parallel execution for the 7 autonomous agents.
 *
 * CORE ARCHITECTURAL RULE:
 * - The 6 Specialized Sentinels audit, refine, and commit changes locally throughout the day.
 * - ONLY the CEO Orchestrator (`sara-executive-orchestrator`) pushes to `origin main`, and only
 *   with an explicit `--publish` flag, a provisioned `SARA_RELEASE_TOKEN`, and inside the daily
 *   20:00–20:15 IST release window.
 * - This prevents CI/CD thrashing, rate limits, and broken intermediate states on production.
 */

import fs from "node:fs";
import console from "node:console";
import path from "node:path";
import process from "node:process";
import { setTimeout } from "node:timers";
import { execSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const BUS_DIR = path.join(ROOT_DIR, ".agents");
const BUS_FILE = path.join(BUS_DIR, "team-bus.json");

/**
 * Resolves the lock file inside the real git directory. In a linked worktree
 * `.git` is a *file*, so the lock path must be resolved through git instead of
 * being naively joined onto the worktree root (HIGH #9 fix).
 */
function resolveGitCommonDir() {
  return execSync("git rev-parse --path-format=absolute --git-common-dir", {
    cwd: ROOT_DIR,
    encoding: "utf8",
  }).trim();
}

function resolveLockFilePath() {
  return path.join(resolveGitCommonDir(), "autonomous-sync.lock");
}

/**
 * Shared runtime bus path in the git common directory so parallel worktrees
 * observe the same live agent & lock telemetry without fighting over tracked files.
 */
function resolveSharedBusFilePath() {
  return path.join(resolveGitCommonDir(), "autonomous-team-bus.json");
}

const LOCK_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes max lock age
const MAX_RETRIES = 90; // 90 retries * ~2s = ~180s max wait time

// Release policy: only the CEO Orchestrator may publish, only inside the daily
// 20:00–20:15 IST window, and only with an explicit --publish flag backed by a
// release token provisioned to the authorized release job (never the repo).
const CEO_AGENT_ID = "sara-executive-orchestrator";
const RELEASE_TIMEZONE = "Asia/Kolkata";
const RELEASE_WINDOW_START_MINUTE = 20 * 60; // 20:00 IST
const RELEASE_WINDOW_END_MINUTE = 20 * 60 + 15; // 20:15 IST
const MIN_RELEASE_TOKEN_LENGTH = 32;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function istMinuteOfDay(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: RELEASE_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const hour = Number(parts.find((part) => part.type === "hour")?.value);
  const minute = Number(parts.find((part) => part.type === "minute")?.value);
  return hour * 60 + minute;
}

function formatIst(date = new Date()) {
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone: RELEASE_TIMEZONE,
    dateStyle: "medium",
    timeStyle: "medium",
    hour12: false,
  }).format(date);
  return `${formatted} IST`;
}

/**
 * Decides whether this invocation may push to origin/main. Throws (fails closed)
 * when a publish is requested without every required authorization factor.
 *
 * Trust boundary: the release token is an independent factor that must be
 * provisioned only to the authorized release job. This stops a mislabeled agent
 * or a prompt-injected invocation from pushing by simply passing the CEO id.
 * It is defense-in-depth, not a substitute for protecting the release job.
 */
function authorizePublish({ agentId, publishRequested, env = process.env, now = new Date() }) {
  if (!publishRequested) return { publish: false };

  if (agentId !== CEO_AGENT_ID) {
    throw new Error(
      `[autonomous-sync] Push denied for "${agentId}": only ${CEO_AGENT_ID} may publish to origin/main.`
    );
  }

  const token = env["SARA_RELEASE_TOKEN"]?.trim();
  if (!token || token.length < MIN_RELEASE_TOKEN_LENGTH) {
    throw new Error(
      "[autonomous-sync] Push denied: SARA_RELEASE_TOKEN is not configured. " +
        "Publishing requires a release token provisioned only to the authorized release job."
    );
  }

  const minuteOfDay = istMinuteOfDay(now);
  if (minuteOfDay < RELEASE_WINDOW_START_MINUTE || minuteOfDay > RELEASE_WINDOW_END_MINUTE) {
    throw new Error(
      `[autonomous-sync] Push denied: current time ${formatIst(now)} is outside the ` +
        "daily release window 20:00–20:15 IST."
    );
  }

  return { publish: true };
}

function run(cmd, options = {}) {
  try {
    const defaultNodeOptions = "--max-old-space-size=4096";
    const existingNodeOptions = process.env.NODE_OPTIONS || "";
    const mergedNodeOptions = existingNodeOptions.includes("--max-old-space-size")
      ? existingNodeOptions
      : `${existingNodeOptions} ${defaultNodeOptions}`.trim();
    const result = execSync(cmd, {
      cwd: ROOT_DIR,
      encoding: "utf8",
      stdio: options.stdio || ["pipe", "pipe", "pipe"],
      maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, NODE_OPTIONS: mergedNodeOptions },
      ...options,
    });
    return result ? result.toString().trim() : "";
  } catch (err) {
    const stderr = err.stderr ? err.stderr.toString().trim() : err.message;
    throw new Error(`Command failed: ${cmd}\n${stderr}`);
  }
}

/**
 * Executes a command from an argument array with NO shell interpretation.
 * Interpolated values (commit messages, file paths) can therefore never trigger
 * shell metacharacter expansion such as `$(...)` or backticks.
 */
function runProcess(argv, cwd = ROOT_DIR) {
  const defaultNodeOptions = "--max-old-space-size=4096";
  const existingNodeOptions = process.env.NODE_OPTIONS || "";
  const mergedNodeOptions = existingNodeOptions.includes("--max-old-space-size")
    ? existingNodeOptions
    : `${existingNodeOptions} ${defaultNodeOptions}`.trim();
  const result = spawnSync(argv[0], argv.slice(1), {
    cwd,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, NODE_OPTIONS: mergedNodeOptions },
  });
  if (result.error) {
    throw new Error(`Command failed: ${argv.join(" ")}\n${result.error.message}`);
  }
  const stdout = result.stdout ? result.stdout.toString().trim() : "";
  if (result.status !== 0) {
    const stderr = `${result.stderr ? result.stderr.toString() : ""}${result.stdout ? result.stdout.toString() : ""}`;
    throw new Error(`Command failed: ${argv.join(" ")}\n${stderr.trim()}`);
  }
  return stdout;
}

/**
 * Resets any previously staged unrelated files before staging only the caller's
 * declared files + `.agents/team-bus.json`, preventing scope-creep commits.
 */
function stageScopedFiles(files, cwd = ROOT_DIR) {
  const uniqueFiles = Array.from(new Set([...files, ".agents/team-bus.json"]));
  runProcess(["git", "reset", "--quiet"], cwd);
  runProcess(["git", "add", "-A", "--", ...uniqueFiles], cwd);
  return uniqueFiles;
}

function assertReleaseBranch(branch) {
  if (branch !== "main") {
    throw new Error(
      `[autonomous-sync] Release branch "${branch}" is not the protected release branch "main". Refusing to publish.`
    );
  }
}

function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === "EPERM";
  }
}

/**
 * A lock is stale when its owner is gone or its timestamp is older than the
 * lock timeout. Long quality-gate runs must refresh the timestamp or a live
 * owner would be evicted mid-run (HIGH #14 fix).
 */
function isLockStale(lock, now = Date.now()) {
  if (!lock || typeof lock.timestamp !== "number") return true;
  if (lock.pid && !isProcessAlive(lock.pid)) return true;
  return now - lock.timestamp > LOCK_TIMEOUT_MS;
}

function refreshLockTimestamp() {
  const LOCK_PATH = resolveLockFilePath();
  try {
    const parsed = JSON.parse(fs.readFileSync(LOCK_PATH, "utf8"));
    parsed.timestamp = Date.now();
    fs.writeFileSync(LOCK_PATH, JSON.stringify(parsed));
  } catch {
    // Lock may have been removed concurrently; the next acquire retries.
  }
}

async function acquireLock(agentId) {
  const LOCK_PATH = resolveLockFilePath();
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const fd = fs.openSync(LOCK_PATH, "wx");
      const lockData = JSON.stringify({
        agentId,
        pid: process.pid,
        acquiredAt: new Date().toISOString(),
        timestamp: Date.now(),
      });
      fs.writeSync(fd, lockData);
      fs.closeSync(fd);
      writeBusLockState("LOCKED", {
        agentId,
        pid: process.pid,
        acquiredAt: new Date().toISOString(),
        timestamp: Date.now(),
      });
      return true;
    } catch (err) {
      if (err.code === "EEXIST") {
        try {
          const content = fs.readFileSync(LOCK_PATH, "utf8");
          const parsed = JSON.parse(content);
          if (isLockStale(parsed)) {
            console.warn(
              `[autonomous-sync] Detected dead/stale lock from ${parsed.agentId} (PID: ${parsed.pid}). Breaking lock.`
            );
            fs.unlinkSync(LOCK_PATH);
            continue;
          }
        } catch {
          try {
            fs.unlinkSync(LOCK_PATH);
          } catch {
            // The lock may already have been removed by another process.
          }
          continue;
        }

        const backoff = 1000 + Math.floor(Math.random() * 2000);
        console.log(
          `[autonomous-sync] Agent "${agentId}" waiting for lock (attempt ${attempt}/${MAX_RETRIES}, sleeping ${backoff}ms)...`
        );
        await sleep(backoff);
      } else {
        throw err;
      }
    }
  }
  throw new Error(
    `[autonomous-sync] Could not acquire lock after ${MAX_RETRIES} attempts. Another agent is currently deploying.`
  );
}

function releaseLock() {
  const LOCK_PATH = resolveLockFilePath();
  try {
    if (!fs.existsSync(LOCK_PATH)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(LOCK_PATH, "utf8"));
      if (parsed.pid && parsed.pid !== process.pid && isProcessAlive(parsed.pid)) {
        return;
      }
    } catch {
      // Unparseable lock file — safe to clean up.
    }
    writeBusLockState("UNLOCKED");
    fs.unlinkSync(LOCK_PATH);
  } catch (err) {
    console.warn(`[autonomous-sync] Error releasing lock: ${err.message}`);
  }
}

/**
 * Writes the live concurrency-lock state into the team bus so the bus never
 * reports a fabricated/hardcoded lock status (HIGH #12 fix).
 */
function writeBusLockState(status, extra = {}) {
  try {
    if (!fs.existsSync(BUS_DIR)) return;
    let busData = { agents: {}, lastUpdated: new Date().toISOString() };
    if (fs.existsSync(BUS_FILE)) {
      try {
        busData = JSON.parse(fs.readFileSync(BUS_FILE, "utf8"));
      } catch {
        // Keep existing structure when temporarily malformed.
      }
    }
    busData.concurrencyLock = { status, ...extra };
    busData.lastUpdated = new Date().toISOString();
    const serialized = JSON.stringify(busData, null, 2) + "\n";
    fs.writeFileSync(BUS_FILE, serialized);
    try {
      fs.writeFileSync(resolveSharedBusFilePath(), serialized);
    } catch {
      // Best-effort shared runtime mirror.
    }
  } catch (err) {
    console.warn(`[autonomous-sync] Failed to record concurrency lock state: ${err.message}`);
  }
}

function updateTeamBus(agentId, status, details = {}) {
  try {
    if (!fs.existsSync(BUS_DIR)) {
      fs.mkdirSync(BUS_DIR, { recursive: true });
    }

    let busData = { agents: {}, lastUpdated: new Date().toISOString() };
    if (fs.existsSync(BUS_FILE)) {
      try {
        busData = JSON.parse(fs.readFileSync(BUS_FILE, "utf8"));
      } catch {
        // Keep the existing team bus data when the file is temporarily malformed.
      }
    }

    const nextAgentState = {
      ...(busData.agents[agentId] || {}),
      status,
      lastSeen: new Date().toISOString(),
      ...details,
    };
    if (status === "SUCCESS" || status === "PUSHED_TO_MAIN") {
      delete nextAgentState.error;
      delete nextAgentState.failedAt;
    }
    busData.agents[agentId] = nextAgentState;
    busData.lastUpdated = new Date().toISOString();

    const serialized = JSON.stringify(busData, null, 2) + "\n";
    fs.writeFileSync(BUS_FILE, serialized);
    try {
      fs.writeFileSync(resolveSharedBusFilePath(), serialized);
    } catch {
      // Best-effort shared runtime mirror.
    }
  } catch (err) {
    console.warn(`[autonomous-sync] Failed to record heartbeat to team-bus: ${err.message}`);
  }
}

function printStatus() {
  const sharedPath = resolveSharedBusFilePath();
  const busPath = fs.existsSync(sharedPath) ? sharedPath : BUS_FILE;
  if (!fs.existsSync(busPath)) {
    console.log("[autonomous-sync] Team Bus has not recorded any agent runs yet.");
    return;
  }
  let busData;
  try {
    busData = JSON.parse(fs.readFileSync(BUS_FILE, "utf8"));
  } catch (err) {
    console.warn(`[autonomous-sync] Could not parse team-bus.json: ${err.message}`);
    return;
  }
  console.log("\n=== SARA AUTONOMOUS AGENT TEAM BUS (7 CORE POWERHOUSES) ===");
  console.log(`Last Updated: ${busData.lastUpdated || "N/A"}`);
  console.log("--------------------------------------------------------------------------------");
  console.log(
    "Agent Identifier                | Status        | Last Seen            | Last Commit"
  );
  console.log("--------------------------------------------------------------------------------");
  for (const [id, info] of Object.entries(busData.agents || {})) {
    const paddedId = id.padEnd(31, " ").slice(0, 31);
    const paddedStatus = (info.status || "UNKNOWN").padEnd(13, " ").slice(0, 13);
    const seen = (info.lastSeen ? info.lastSeen.slice(11, 19) + " UTC" : "N/A").padEnd(20, " ");
    const commit = info.lastCommit ? info.lastCommit.slice(0, 7) : "-";
    console.log(`${paddedId} | ${paddedStatus} | ${seen} | ${commit}`);
  }
  console.log("--------------------------------------------------------------------------------");
  console.log(
    "Policy: Only CEO Orchestrator (sara-executive-orchestrator) may push to origin main, " +
      "with --publish + SARA_RELEASE_TOKEN inside the 20:00–20:15 IST window.\n"
  );
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--status") {
    printStatus();
    return;
  }

  const agentId = args[0] || "autonomous-agent";
  const commitMessage = args[1] || `chore(${agentId}): autonomous update`;
  const filesToStage = args.slice(2).filter((f) => !f.startsWith("--"));
  if (filesToStage.length === 0) {
    throw new Error(
      "[autonomous-sync] Pass explicit file paths; refusing to stage the entire working tree."
    );
  }

  const publishRequested = args.includes("--publish");
  const { publish: isCEOPush } = authorizePublish({ agentId, publishRequested });

  console.log(
    `[autonomous-sync] === Autonomous Sync Triggered by "${agentId}" (CEO Push: ${isCEOPush}) ===`
  );

  await acquireLock(agentId);
  console.log(`[autonomous-sync] Lock acquired successfully by "${agentId}".`);

  try {
    console.log("[autonomous-sync] Running Quality Gate 1: Format Check...");
    run("npm run format:check", { stdio: "inherit" });
    refreshLockTimestamp();

    console.log("[autonomous-sync] Running Quality Gate 2: Typecheck...");
    run("npm run typecheck", { stdio: "inherit" });
    refreshLockTimestamp();

    console.log("[autonomous-sync] Running Quality Gate 3: Test Suite...");
    run("npm test", { stdio: "inherit" });
    console.log("[autonomous-sync] Test suite passed cleanly.");
    refreshLockTimestamp();

    console.log("[autonomous-sync] Running Quality Gate 4: Lint...");
    run("npm run lint", { stdio: "inherit" });
    refreshLockTimestamp();

    console.log("[autonomous-sync] Running Quality Gate 5: Feature Boundary Check...");
    run("npm run check:feature-boundaries", { stdio: "inherit" });
    refreshLockTimestamp();

    console.log("[autonomous-sync] Running Quality Gate 6: Backend Domain Boundary Check...");
    run("npm run check:backend-domain-boundaries", { stdio: "inherit" });
    refreshLockTimestamp();

    console.log("[autonomous-sync] Running Quality Gate 7: Production Build...");
    run("npm run build", { stdio: "inherit" });
    console.log("[autonomous-sync] Build completed successfully.");
    refreshLockTimestamp();

    // Update telemetry in team-bus so it is included atomically in this commit
    updateTeamBus(agentId, "SUCCESS", {
      lastSuccessAt: new Date().toISOString(),
      lastCommitMessage: commitMessage,
      pendingPush: !isCEOPush,
    });

    // Stage scoped files (including deletions of tracked files)
    if (filesToStage.length > 0) {
      const allFiles = stageScopedFiles(filesToStage);
      console.log(`[autonomous-sync] Staged scoped files for ${agentId}:`, allFiles.join(" "));
    }

    // Check if there are staged changes to commit
    const stagedDiff = run("git diff --cached --name-only");
    let commitHash = null;

    if (stagedDiff) {
      console.log(`[autonomous-sync] Committing: "${commitMessage}"`);
      runProcess(["git", "commit", "-m", commitMessage]);
      commitHash = run("git rev-parse HEAD");
      console.log(`[autonomous-sync] Created local commit: ${commitHash}`);
      // Record the exact un-amended commit hash in a dedicated telemetry commit so
      // lastCommit stays accurate and the working tree remains clean.
      updateTeamBus(agentId, "SUCCESS", { lastCommit: commitHash });
      runProcess(["git", "add", "--", ".agents/team-bus.json"]);
      runProcess([
        "git",
        "commit",
        "-m",
        `chore(sync): record ${agentId} commit ${commitHash.slice(0, 7)}`,
      ]);
    } else {
      console.log("[autonomous-sync] No new working tree changes to commit.");
    }

    // Push handling: STRICTLY CEO ONLY, inside the 20:00–20:15 IST window, with
    // an explicit --publish flag and a provisioned release token.
    if (isCEOPush) {
      const releaseBranch = run("git rev-parse --abbrev-ref HEAD");
      assertReleaseBranch(releaseBranch);
      console.log(
        `[autonomous-sync] CEO release authorized at ${formatIst()}. Syncing with origin main...`
      );
      try {
        run("git pull --rebase origin main");
      } catch (rebaseErr) {
        try {
          run("git rebase --abort");
        } catch {
          // No rebase in progress.
        }
        throw new Error(
          `[autonomous-sync] Aborting push: git pull --rebase origin main failed.\n${rebaseErr.message}`
        );
      }

      console.log("[autonomous-sync] Pushing accumulated daily commits to origin main...");
      run("git push origin main");
      console.log(
        "[autonomous-sync] Successfully pushed daily release to origin main. Production deployment is not verified by this script."
      );
      updateTeamBus(agentId, "PUSHED_TO_MAIN", {
        deploymentStatus: "unverified",
        pushedAt: new Date().toISOString(),
      });
    } else {
      console.log(
        `[autonomous-sync] Verified locally. Remote push deferred to CEO Orchestrator at 8:00 PM IST.`
      );
    }
  } catch (err) {
    console.error(`[autonomous-sync] FATAL ERROR for ${agentId}:`, err.message);
    updateTeamBus(agentId, "ERROR", {
      error: err.message,
      failedAt: new Date().toISOString(),
    });
    throw err;
  } finally {
    releaseLock();
    console.log(`[autonomous-sync] Lock released by "${agentId}". Sync complete.\n`);
  }
}

export {
  authorizePublish,
  assertReleaseBranch,
  formatIst,
  isLockStale,
  istMinuteOfDay,
  refreshLockTimestamp,
  resolveLockFilePath,
  resolveSharedBusFilePath,
  runProcess,
  stageScopedFiles,
};

const invokedDirectly =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
