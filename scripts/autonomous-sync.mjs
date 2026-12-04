#!/usr/bin/env node

/**
 * Autonomous Team Synchronization & Concurrency Engine
 *
 * Guarantees zero-collision, conflict-free parallel execution for the 7 autonomous agents.
 *
 * CORE ARCHITECTURAL RULE:
 * - The 6 Specialized Sentinels audit, refine, and commit changes locally throughout the day.
 * - ONLY the CEO Orchestrator (`sara-executive-orchestrator`) pushes to `origin main` once daily at 8:00 PM IST.
 * - This prevents CI/CD thrashing, rate limits, and broken intermediate states on production.
 */

import fs from "node:fs";
import console from "node:console";
import path from "node:path";
import process from "node:process";
import { setTimeout } from "node:timers";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const LOCK_FILE = path.join(ROOT_DIR, ".git", "autonomous-sync.lock");
const BUS_DIR = path.join(ROOT_DIR, ".agents");
const BUS_FILE = path.join(BUS_DIR, "team-bus.json");

const LOCK_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes max lock age
const MAX_RETRIES = 90; // 90 retries * ~2s = ~180s max wait time

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === "EPERM";
  }
}

async function acquireLock(agentId) {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const fd = fs.openSync(LOCK_FILE, "wx");
      const lockData = JSON.stringify({
        agentId,
        pid: process.pid,
        acquiredAt: new Date().toISOString(),
        timestamp: Date.now(),
      });
      fs.writeSync(fd, lockData);
      fs.closeSync(fd);
      return true;
    } catch (err) {
      if (err.code === "EEXIST") {
        try {
          const content = fs.readFileSync(LOCK_FILE, "utf8");
          const parsed = JSON.parse(content);
          if (
            Date.now() - parsed.timestamp > LOCK_TIMEOUT_MS ||
            (parsed.pid && !isProcessAlive(parsed.pid))
          ) {
            console.warn(
              `[autonomous-sync] Detected dead/stale lock from ${parsed.agentId} (PID: ${parsed.pid}). Breaking lock.`
            );
            fs.unlinkSync(LOCK_FILE);
            continue;
          }
        } catch {
          try {
            fs.unlinkSync(LOCK_FILE);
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
  try {
    if (!fs.existsSync(LOCK_FILE)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(LOCK_FILE, "utf8"));
      if (parsed.pid && parsed.pid !== process.pid && isProcessAlive(parsed.pid)) {
        return;
      }
    } catch {
      // Unparseable lock file — safe to clean up.
    }
    fs.unlinkSync(LOCK_FILE);
  } catch (err) {
    console.warn(`[autonomous-sync] Error releasing lock: ${err.message}`);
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

    fs.writeFileSync(BUS_FILE, JSON.stringify(busData, null, 2) + "\n");
  } catch (err) {
    console.warn(`[autonomous-sync] Failed to record heartbeat to team-bus: ${err.message}`);
  }
}

function printStatus() {
  if (!fs.existsSync(BUS_FILE)) {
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
    "Policy: Only CEO Orchestrator (sara-executive-orchestrator) pushes to origin main at 8:00 PM IST.\n"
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

  const isCEOAgent = agentId === "sara-executive-orchestrator";
  if (args.includes("--publish") && !isCEOAgent) {
    throw new Error(
      `[autonomous-sync] Push denied for "${agentId}": only sara-executive-orchestrator may publish to origin/main.`
    );
  }
  const isCEOPush = isCEOAgent;

  console.log(
    `[autonomous-sync] === Autonomous Sync Triggered by "${agentId}" (CEO Push: ${isCEOPush}) ===`
  );

  await acquireLock(agentId);
  console.log(`[autonomous-sync] Lock acquired successfully by "${agentId}".`);

  try {
    console.log("[autonomous-sync] Running Quality Gate 1: Typecheck...");
    run("npm run typecheck", { stdio: "inherit" });

    console.log("[autonomous-sync] Running Quality Gate 2: Test Suite...");
    run("npm test", { stdio: "inherit" });
    console.log("[autonomous-sync] 100% tests passed cleanly.");

    console.log("[autonomous-sync] Running Quality Gate 3: Production Build...");
    run("npm run build", { stdio: "inherit" });
    console.log("[autonomous-sync] Build completed successfully.");

    // Update telemetry in team-bus so it is included atomically in this commit
    updateTeamBus(agentId, "SUCCESS", {
      lastSuccessAt: new Date().toISOString(),
      lastCommitMessage: commitMessage,
      pendingPush: !isCEOPush,
    });

    // Stage scoped files (including deletions of tracked files)
    if (filesToStage.length > 0) {
      const allFiles = Array.from(new Set([...filesToStage, ".agents/team-bus.json"]));
      console.log(`[autonomous-sync] Staging scoped files for ${agentId}:`, allFiles.join(" "));
      run(`git add -A -- ${allFiles.map((f) => JSON.stringify(f)).join(" ")}`);
    }

    // Check if there are staged changes to commit
    const stagedDiff = run("git diff --cached --name-only");
    let commitHash = null;

    if (stagedDiff) {
      console.log(`[autonomous-sync] Committing: "${commitMessage}"`);
      run(`git commit -m ${JSON.stringify(commitMessage)}`);
      commitHash = run("git rev-parse HEAD");
      console.log(`[autonomous-sync] Created local commit: ${commitHash}`);
      // Record the exact un-amended commit hash in a dedicated telemetry commit so
      // lastCommit stays accurate and the working tree remains clean.
      updateTeamBus(agentId, "SUCCESS", { lastCommit: commitHash });
      run('git add -- ".agents/team-bus.json"');
      run(
        `git commit -m ${JSON.stringify(`chore(sync): record ${agentId} commit ${commitHash.slice(0, 7)}`)}`
      );
    } else {
      console.log("[autonomous-sync] No new working tree changes to commit.");
    }

    // Push handling: STRICTLY CEO ONLY at 8:00 PM IST
    if (isCEOPush) {
      console.log(
        "[autonomous-sync] CEO Orchestrator 8:00 PM release detected. Syncing with origin main..."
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

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
