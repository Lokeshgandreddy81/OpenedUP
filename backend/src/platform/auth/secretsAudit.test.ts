import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..", "..", "..");

test("automated secrets leak detection: repository and bundles contain zero exposed credentials", async () => {
  // @ts-expect-error The repository audit CLI is JavaScript and does not publish declarations.
  const { runSecretsAudit } = await import("../../../../scripts/audit-secrets.mjs");
  const auditResult = runSecretsAudit(ROOT_DIR);

  assert.equal(
    auditResult.clean,
    true,
    `Secrets audit failed with violations:\n${auditResult.findings
      .map(
        (f: { type: string; file: string; detail: string }) =>
          `  - [${f.type}] ${f.file}: ${f.detail}`
      )
      .join("\n")}`
  );
  assert.equal(auditResult.findings.length, 0);
  assert.ok(auditResult.scannedFileCount > 0, "Expected scanned files to be greater than 0");
});
