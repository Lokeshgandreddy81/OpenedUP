import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { execFile } from "node:child_process";
import test from "node:test";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../../..");
const smokeScriptPath = path.resolve(repoRoot, "scripts", "smoke.sh");

test("smoke.sh fails with clear error when Vercel Deployment Protection intercepts API routes", async () => {
  const server = http.createServer((req, res) => {
    if (req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok", database: "ok", driver: "sqlite" }));
      return;
    }
    if (req.url === "/readyz") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ready: true }));
      return;
    }
    // Simulate Vercel Deployment Protection HTML page on unauthenticated routes
    res.writeHead(401, { "Content-Type": "text/html" });
    res.end(`<!DOCTYPE html>
<html>
  <head><title>Vercel Authentication</title></head>
  <body>
    <h1>Deployment Protection</h1>
    <p>Authentication required to access this deployment.</p>
  </body>
</html>`);
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const targetUrl = `http://127.0.0.1:${address.port}`;

  try {
    let stdout = "";
    let exitCode = 0;
    try {
      const res = await execFileAsync("bash", [smokeScriptPath, targetUrl]);
      stdout = res.stdout;
    } catch (err: unknown) {
      const execErr = err as { code?: number; stdout?: string; stderr?: string };
      exitCode = execErr.code ?? 1;
      stdout = execErr.stdout ?? "";
    }

    assert.notEqual(exitCode, 0, "smoke.sh should fail when Deployment Protection is active");
    assert.match(
      stdout,
      /Deployment Protection is blocking the test on \/api\/conversations\. Got Vercel protection page instead of application API 401\./
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("smoke.sh fails on remote target when driver is sqlite instead of postgres", async () => {
  const server = http.createServer((req, res) => {
    if (req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok", database: "ok", driver: "sqlite" }));
      return;
    }
    if (req.url === "/readyz") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ready: true }));
      return;
    }
    res.writeHead(401, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Authentication required" }));
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const targetUrl = `http://localtest.me:${address.port}`;

  try {
    let stdout = "";
    let exitCode = 0;
    try {
      const res = await execFileAsync("bash", [smokeScriptPath, targetUrl]);
      stdout = res.stdout;
    } catch (err: unknown) {
      const execErr = err as { code?: number; stdout?: string; stderr?: string };
      exitCode = execErr.code ?? 1;
      stdout = execErr.stdout ?? "";
    }

    assert.notEqual(exitCode, 0, "smoke.sh should fail when remote driver is sqlite");
    assert.match(
      stdout,
      /reported database driver 'sqlite' instead of 'postgres'! Production deployments must connect to PostgreSQL via DATABASE_URL/
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
