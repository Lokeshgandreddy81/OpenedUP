import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  collectDomainBoundaryViolations,
  compareToBaseline,
} from "./check-backend-domain-boundaries.mjs";

function withRepoFixture(run) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "backend-domain-boundaries-"));
  const sourceRoot = path.join(root, "backend", "src", "domains");
  fs.mkdirSync(sourceRoot, { recursive: true });
  try {
    run(root, sourceRoot);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

test("allows imports within the owning domain", () => {
  withRepoFixture((root, sourceRoot) => {
    const chat = path.join(sourceRoot, "chat");
    fs.mkdirSync(path.join(chat, "application"), { recursive: true });
    fs.mkdirSync(path.join(chat, "http"), { recursive: true });
    fs.writeFileSync(
      path.join(chat, "application", "service.ts"),
      "export const run = () => true;"
    );
    fs.writeFileSync(
      path.join(chat, "http", "controller.ts"),
      'import { run } from "../application/service.js"; run();'
    );

    assert.deepEqual(collectDomainBoundaryViolations(root), []);
  });
});

test("reports static and dynamic imports into another domain", () => {
  withRepoFixture((root, sourceRoot) => {
    const chat = path.join(sourceRoot, "chat", "http");
    const credentials = path.join(sourceRoot, "credentials", "application");
    fs.mkdirSync(chat, { recursive: true });
    fs.mkdirSync(credentials, { recursive: true });
    fs.writeFileSync(path.join(credentials, "vault.ts"), "export const read = () => true;");
    fs.writeFileSync(
      path.join(chat, "controller.ts"),
      [
        'import { read } from "../../credentials/application/vault.js";',
        'export { read } from "../../credentials/application/vault.js";',
        'void import("../../credentials/application/vault.js");',
      ].join("\n")
    );

    const violations = collectDomainBoundaryViolations(root);
    assert.equal(violations.length, 3);
    assert.ok(violations.every((violation) => violation.sourceDomain === "chat"));
    assert.ok(violations.every((violation) => violation.targetDomain === "credentials"));
  });
});

test("reports cross-domain imports resolved through TypeScript path aliases", () => {
  withRepoFixture((root, sourceRoot) => {
    const chat = path.join(sourceRoot, "chat", "application");
    const credentials = path.join(sourceRoot, "credentials", "application");
    fs.mkdirSync(chat, { recursive: true });
    fs.mkdirSync(credentials, { recursive: true });
    fs.mkdirSync(path.join(root, "backend"), { recursive: true });
    fs.writeFileSync(
      path.join(root, "backend", "tsconfig.json"),
      JSON.stringify({
        compilerOptions: {
          baseUrl: ".",
          paths: { "@domains/*": ["src/domains/*"] },
        },
      })
    );
    fs.writeFileSync(path.join(credentials, "vault.ts"), "export const read = () => true;");
    fs.writeFileSync(
      path.join(chat, "service.ts"),
      'import { read } from "@domains/credentials/application/vault.js"; read();'
    );

    const violations = collectDomainBoundaryViolations(root);
    assert.equal(violations.length, 1);
    assert.equal(violations[0].targetDomain, "credentials");
  });
});

test("rejects new cross-domain edges and requires resolved edges to leave the baseline", () => {
  const violations = [
    { source: "a.ts", target: "b.ts" },
    { source: "c.ts", target: "d.ts" },
  ];
  const delta = compareToBaseline(violations, {
    allowedEdges: [
      { source: "a.ts", target: "b.ts" },
      { source: "e.ts", target: "f.ts" },
    ],
  });

  assert.deepEqual(
    delta.added.map(({ source, target }) => [source, target]),
    [["c.ts", "d.ts"]]
  );
  assert.deepEqual(
    delta.removed.map(({ source, target }) => [source, target]),
    [["e.ts", "f.ts"]]
  );
});

test("ignores test imports while domain APIs are extracted", () => {
  withRepoFixture((root, sourceRoot) => {
    const chat = path.join(sourceRoot, "chat");
    const credentials = path.join(sourceRoot, "credentials", "application");
    fs.mkdirSync(path.join(chat, "http"), { recursive: true });
    fs.mkdirSync(credentials, { recursive: true });
    fs.writeFileSync(path.join(credentials, "vault.ts"), "export const read = () => true;");
    fs.writeFileSync(
      path.join(chat, "http", "controller.test.ts"),
      'import { read } from "../../credentials/application/vault.js"; read();'
    );

    assert.deepEqual(collectDomainBoundaryViolations(root), []);
  });
});
