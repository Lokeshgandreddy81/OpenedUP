import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { Request, Response } from "express";
import { resolveApiKey } from "../../config/index.js";
import {
  verifyVaultHealth,
  getVaultAttestationFingerprint,
} from "../../../domains/credentials/application/credentialVault.js";
import { getDatabaseClient } from "../../database/databaseClient.js";
import { getChatDatabase } from "../../database/chatDatabase.js";

const execFileAsync = promisify(execFile);

export function getHealthz(_req: Request, res: Response): void {
  let dbOk = false;
  try {
    const db = getChatDatabase();
    const row = db.prepare("SELECT 1 AS ok").get() as { ok?: number } | undefined;
    dbOk = row?.ok === 1;
  } catch {
    dbOk = false;
  }

  if (!dbOk) {
    res.status(503).json({
      status: "unhealthy",
      database: "error",
      timestamp: new Date().toISOString(),
    });
    return;
  }

  res.status(200).json({
    status: "ok",
    database: "ok",
    version: "0.1.0",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
}

export async function getReadyz(_req: Request, res: Response): Promise<void> {
  let pythonAvailable = false;
  try {
    const { stdout } = await execFileAsync("python3", ["--version"]);
    pythonAvailable = Boolean(stdout && stdout.toLowerCase().includes("python"));
  } catch {
    pythonAvailable = false;
  }

  const geminiConfigured = Boolean(resolveApiKey());
  const vaultHealth = verifyVaultHealth();
  const vaultAttestation = getVaultAttestationFingerprint();
  let persistentStorageReady = false;
  try {
    await getDatabaseClient().get("SELECT 1 AS ready");
    persistentStorageReady = true;
  } catch {
    persistentStorageReady = false;
  }

  const ready = vaultHealth.healthy && persistentStorageReady;
  res.status(ready ? 200 : 503).json({
    status: ready ? "ready" : "degraded",
    geminiConfigured,
    pythonAvailable,
    vaultHealthy: vaultHealth.healthy,
    vaultAttestation: vaultAttestation.status,
    persistentStorageReady,
    timestamp: new Date().toISOString(),
  });
}
