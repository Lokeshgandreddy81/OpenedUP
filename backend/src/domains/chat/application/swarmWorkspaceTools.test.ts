import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  createAgentScratchTools,
  createWorkspaceFileTools,
  SwarmToolCoalescer,
  isWorkspaceToolsFeatureEnabled,
  workspaceToolActivityLabel,
  type SwarmToolDefinition,
} from "./swarmWorkspaceTools.js";

let fixtureIndex = 0;

async function fixture() {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "swarm-workspace-"));
  const previousBaseDir = process.env["SANDBOX_BASE_DIR"];
  process.env["SANDBOX_BASE_DIR"] = base;
  const workspace = createWorkspaceFileTools(`conversation-${++fixtureIndex}`);
  await fs.mkdir(path.join(workspace.paths.workspaceDir, "docs"), { recursive: true });
  await fs.writeFile(
    path.join(workspace.paths.workspaceDir, "docs", "plan.md"),
    "alpha\nbeta alpha\n"
  );
  return {
    ...workspace,
    cleanup: async () => {
      await fs.rm(base, { recursive: true, force: true });
      if (previousBaseDir === undefined) delete process.env["SANDBOX_BASE_DIR"];
      else process.env["SANDBOX_BASE_DIR"] = previousBaseDir;
    },
  };
}

const context = (signal = new AbortController().signal) => ({
  signal,
  runId: "test-run",
  slotIndex: 0,
  maxOutputChars: 6_000,
});

function tool(
  tools: SwarmToolDefinition[],
  name: SwarmToolDefinition["name"]
): SwarmToolDefinition {
  const found = tools.find((entry) => entry.name === name);
  assert.ok(found);
  return found;
}

test("workspace activity labels are deterministic and keep arguments private", () => {
  const query = "private-query-sentinel";
  assert.equal(workspaceToolActivityLabel("list_files", {}), "Listing workspace files");
  assert.equal(
    workspaceToolActivityLabel("read_file", { path: "docs/plan.md" }),
    "Reading docs/plan.md"
  );
  assert.equal(
    workspaceToolActivityLabel("read_file", { path: "/private/user/secret.txt" }),
    "Reading workspace files"
  );
  assert.equal(workspaceToolActivityLabel("search_files", { query }), "Searching workspace");
  assert.doesNotMatch(workspaceToolActivityLabel("search_files", { query }), new RegExp(query));
  assert.ok(
    workspaceToolActivityLabel("read_file", { path: `${"nested/".repeat(20)}plan.md` }).length <= 80
  );
});

test("workspace tools require an explicit feature flag", () => {
  const previous = process.env["SWARM_WORKSPACE_TOOLS_ENABLED"];
  try {
    delete process.env["SWARM_WORKSPACE_TOOLS_ENABLED"];
    assert.equal(isWorkspaceToolsFeatureEnabled(), false);
    assert.equal(isWorkspaceToolsFeatureEnabled("false"), false);
    assert.equal(isWorkspaceToolsFeatureEnabled("TRUE"), true);
    process.env["SWARM_WORKSPACE_TOOLS_ENABLED"] = "false";
    assert.equal(isWorkspaceToolsFeatureEnabled(), false);
    process.env["SWARM_WORKSPACE_TOOLS_ENABLED"] = "true";
    assert.equal(isWorkspaceToolsFeatureEnabled(), true);
  } finally {
    if (previous === undefined) delete process.env["SWARM_WORKSPACE_TOOLS_ENABLED"];
    else process.env["SWARM_WORKSPACE_TOOLS_ENABLED"] = previous;
  }
});

test("workspace registry exposes only read-only tools and preflight caps its manifest", async () => {
  const workspace = await fixture();
  try {
    for (let index = 0; index < 35; index += 1) {
      await fs.writeFile(path.join(workspace.paths.workspaceDir, `file-${index}.txt`), "x");
    }
    const preflight = await workspace.preflight();
    assert.deepEqual(preflight.availableCapabilities, ["workspace_files"]);
    assert.equal(preflight.manifest.length, 30);
    assert.equal(preflight.truncated, true);
    assert.equal(preflight.fileCountBucket, "31+");
    assert.ok(workspace.tools.every((entry) => entry.readOnly === true));
    assert.deepEqual(
      workspace.tools.map((entry) => entry.name),
      ["list_files", "read_file", "search_files"]
    );
  } finally {
    await workspace.cleanup();
  }
});

test("empty workspace preflight withholds workspace_files capability", async () => {
  const workspace = await fixture();
  try {
    await fs.rm(workspace.paths.workspaceDir, { recursive: true, force: true });
    const preflight = await workspace.preflight();
    assert.deepEqual(preflight.availableCapabilities, []);
    assert.deepEqual(preflight.manifest, []);
    assert.equal(preflight.fileCountBucket, "0");
  } finally {
    await workspace.cleanup();
  }
});

test("list and search skip secrets, ignored directories, and symlink escapes", async () => {
  const workspace = await fixture();
  const outside = path.join(path.dirname(workspace.paths.workspaceDir), "outside.txt");
  try {
    await fs.writeFile(path.join(workspace.paths.workspaceDir, ".env.local"), "secret-token");
    await fs.mkdir(path.join(workspace.paths.workspaceDir, "node_modules", "pkg"), {
      recursive: true,
    });
    await fs.writeFile(
      path.join(workspace.paths.workspaceDir, "node_modules", "pkg", "secret.txt"),
      "needle"
    );
    await fs.writeFile(outside, "outside");
    await fs.symlink(outside, path.join(workspace.paths.workspaceDir, "escape.txt"));

    const listing = await tool(workspace.tools, "list_files").execute({ path: "." }, context());
    assert.match(listing.excerpt, /docs\/plan\.md/, JSON.stringify(listing));
    assert.doesNotMatch(listing.excerpt, /\.env|node_modules|escape\.txt/);
    const search = await tool(workspace.tools, "search_files").execute(
      { query: "needle" },
      context()
    );
    assert.equal(search.status, "empty");
    const literalSearch = await tool(workspace.tools, "search_files").execute(
      { query: "beta" },
      context()
    );
    assert.equal(literalSearch.status, "ok");
    assert.equal(literalSearch.excerpt, "docs/plan.md:2: beta alpha");
    assert.equal(literalSearch.truncated, false);
    const secret = await tool(workspace.tools, "read_file").execute(
      { path: ".env.local" },
      context()
    );
    assert.equal(secret.errorCode, "not_found");
    const missing = await tool(workspace.tools, "read_file").execute(
      { path: "docs/missing.md" },
      context()
    );
    assert.equal(missing.errorCode, "not_found");
    const escape = await tool(workspace.tools, "read_file").execute(
      { path: "escape.txt" },
      context()
    );
    assert.equal(escape.errorCode, "path_outside_sandbox");
  } finally {
    await workspace.cleanup();
    await fs.rm(outside, { force: true });
  }
});

test("read_file returns bounded numbered lines and rejects large or binary files", async () => {
  const workspace = await fixture();
  try {
    await fs.writeFile(
      path.join(workspace.paths.workspaceDir, "large.txt"),
      Buffer.alloc(2 * 1024 * 1024 + 1, 65)
    );
    await fs.writeFile(
      path.join(workspace.paths.workspaceDir, "image.bin"),
      Buffer.from([65, 0, 66])
    );
    const read = await tool(workspace.tools, "read_file").execute(
      { path: "docs/plan.md", startLine: 2, maxLines: 1 },
      context()
    );
    assert.equal(read.excerpt, "L2: beta alpha");
    const cappedRead = await tool(workspace.tools, "read_file").execute(
      { path: "docs/plan.md", startLine: 2, maxLines: 1 },
      { ...context(), maxOutputChars: 4.8 }
    );
    assert.equal(cappedRead.excerpt.length, 4);
    assert.equal(cappedRead.truncated, true);
    const cappedSearch = await tool(workspace.tools, "search_files").execute(
      { query: "alpha" },
      { ...context(), maxOutputChars: 8.9 }
    );
    assert.ok(cappedSearch.excerpt.length <= 8);
    assert.equal(cappedSearch.truncated, true);
    assert.equal(
      (await tool(workspace.tools, "read_file").execute({ path: "large.txt" }, context()))
        .errorCode,
      "file_too_large"
    );
    assert.equal(
      (await tool(workspace.tools, "read_file").execute({ path: "image.bin" }, context()))
        .errorCode,
      "binary_file"
    );
    const oversizedSearch = await tool(workspace.tools, "search_files").execute(
      { query: "never-present" },
      context()
    );
    assert.equal(oversizedSearch.status, "empty");
    assert.equal(oversizedSearch.truncated, true);
    const controller = new AbortController();
    controller.abort();
    const aborted = await tool(workspace.tools, "read_file").execute(
      { path: "docs/plan.md" },
      context(controller.signal)
    );
    assert.equal(aborted.status, "aborted");
  } finally {
    await workspace.cleanup();
  }
});

test("coalescer keeps shared I/O alive while any specialist still waits", async () => {
  let finish!: (result: { status: "ok"; sourceLabel: string; excerpt: string }) => void;
  let calls = 0;
  const sharedTool: SwarmToolDefinition = {
    name: "read_file",
    capabilityId: "workspace_files",
    readOnly: true,
    description: "test",
    inputSchema: {},
    execute: () => {
      calls += 1;
      return new Promise((resolve) => {
        finish = resolve;
      });
    },
  };
  let now = 0;
  const coalescer = new SwarmToolCoalescer(() => now);
  const first = new AbortController();
  const second = new AbortController();
  const params = {
    tool: sharedTool,
    input: { path: "docs/plan.md" },
    perToolTimeoutMs: 5_000,
    runId: "r",
    maxOutputChars: 100,
  };
  const firstPromise = coalescer.execute({
    ...params,
    specialistSignal: first.signal,
    slotIndex: 0,
  });
  const secondPromise = coalescer.execute({
    ...params,
    input: { path: "docs/plan.md" },
    specialistSignal: second.signal,
    slotIndex: 1,
  });
  first.abort();
  assert.equal((await firstPromise).result.status, "aborted");
  assert.equal(calls, 1);
  finish({ status: "ok", sourceLabel: "docs/plan.md", excerpt: "contents" });
  const secondResult = await secondPromise;
  assert.equal(secondResult.result.status, "ok");
  assert.equal(secondResult.coalescedHit, true);
  assert.equal(calls, 1);
  now += 10;
});

test("coalescer aborts the underlying call after every waiter cancels", async () => {
  let underlyingSignal: AbortSignal | undefined;
  const sharedTool: SwarmToolDefinition = {
    name: "read_file",
    capabilityId: "workspace_files",
    readOnly: true,
    description: "test",
    inputSchema: {},
    execute: (_input, ctx) => {
      underlyingSignal = ctx.signal;
      return new Promise((_resolve, reject) =>
        ctx.signal.addEventListener(
          "abort",
          () => reject(new DOMException("Aborted", "AbortError")),
          { once: true }
        )
      );
    },
  };
  const coalescer = new SwarmToolCoalescer();
  const a = new AbortController();
  const b = new AbortController();
  const args = {
    tool: sharedTool,
    input: { path: "same" },
    perToolTimeoutMs: 5_000,
    runId: "r",
    maxOutputChars: 20,
  };
  const pa = coalescer.execute({ ...args, specialistSignal: a.signal, slotIndex: 0 });
  const pb = coalescer.execute({ ...args, specialistSignal: b.signal, slotIndex: 1 });
  await Promise.resolve();
  a.abort();
  assert.equal(underlyingSignal?.aborted, false);
  b.abort();
  assert.equal(underlyingSignal?.aborted, true);
  assert.equal((await pa).result.status, "aborted");
  assert.equal((await pb).result.status, "aborted");
});

test("agent scratch tools isolate per-agent writes, enforce bounds, and scope handoff reads", async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "swarm-scratch-"));
  const previousBaseDir = process.env["SANDBOX_BASE_DIR"];
  process.env["SANDBOX_BASE_DIR"] = base;
  try {
    const convId = "conv-scratch-1";
    const agentATools = createAgentScratchTools({ conversationId: convId, agentId: "agent-a" });
    const agentBTools = createAgentScratchTools({
      conversationId: convId,
      agentId: "agent-b",
      readableHandoffAgentIds: ["agent-a"],
    });
    const writeA = agentATools.find((t) => t.name === "write_scratch")!;
    const readA = agentATools.find((t) => t.name === "read_scratch")!;
    const writeB = agentBTools.find((t) => t.name === "write_scratch")!;
    const readB = agentBTools.find((t) => t.name === "read_scratch")!;
    const listB = agentBTools.find((t) => t.name === "list_scratch")!;
    const ctx = { signal: new AbortController().signal, runId: "r", slotIndex: 0 };

    const resA = await writeA.execute({ path: "notes/draft.md", content: "Alpha draft\n" }, ctx);
    const resB = await writeB.execute({ path: "notes/draft.md", content: "Beta draft\n" }, ctx);
    assert.equal(resA.status, "ok");
    assert.equal(resB.status, "ok");

    // Own scratch reads stay isolated even with identical filenames.
    const ownA = await readA.execute({ path: "notes/draft.md" }, ctx);
    const ownB = await readB.execute({ path: "notes/draft.md" }, ctx);
    assert.equal(String(ownA.excerpt).includes("Alpha draft"), true);
    assert.equal(String(ownB.excerpt).includes("Beta draft"), true);

    // Authorized handoff read & list succeed; unauthorized agent-c is denied.
    const handoffRead = await readB.execute(
      { path: "notes/draft.md", fromAgentId: "agent-a" },
      ctx
    );
    assert.equal(String(handoffRead.excerpt).includes("Alpha draft"), true);
    const handoffList = await listB.execute({ fromAgentId: "agent-a" }, ctx);
    assert.equal(String(handoffList.excerpt).includes("notes/draft.md"), true);
    const denied = await readB.execute({ path: "notes/draft.md", fromAgentId: "agent-c" }, ctx);
    assert.equal(denied.status, "rejected");
    assert.equal(denied.reason, "handoff_access_denied");

    // Traversal & size caps fail safely.
    const escape = await writeA.execute({ path: "../agent-b/evil.txt", content: "x" }, ctx);
    assert.equal(escape.status, "failed");
    assert.equal(escape.errorCode, "path_outside_sandbox");
    const oversize = await writeA.execute({ path: "big.txt", content: "a".repeat(70_000) }, ctx);
    assert.equal(oversize.status, "failed");
    assert.equal(oversize.errorCode, "file_too_large");

    // 8-file cap per agent.
    for (let i = 0; i < 7; i += 1) {
      const ok = await writeA.execute({ path: `extra-${i}.txt`, content: "ok" }, ctx);
      assert.equal(ok.status, "ok");
    }
    const ninth = await writeA.execute({ path: "extra-overflow.txt", content: "overflow" }, ctx);
    assert.equal(ninth.status, "failed");
    assert.equal(ninth.errorCode, "file_limit_reached");

    // Trailing-slash directory paths are rejected cleanly.
    const trailingSlash = await writeB.execute({ path: "notes/", content: "bad" }, ctx);
    assert.equal(trailingSlash.status, "failed");
    assert.equal(trailingSlash.errorCode, "invalid_arguments");

    // Concurrent write_scratch calls serialize per-agent so total files cannot exceed the 8-file cap.
    const agentCTools = createAgentScratchTools({ conversationId: convId, agentId: "agent-c" });
    const writeC = agentCTools.find((t) => t.name === "write_scratch")!;
    const listC = agentCTools.find((t) => t.name === "list_scratch")!;
    const concurrentResults = await Promise.all(
      Array.from({ length: 12 }, (_, idx) =>
        writeC.execute({ path: `race-${idx}.txt`, content: `payload-${idx}` }, ctx)
      )
    );
    const okCount = concurrentResults.filter((res) => res.status === "ok").length;
    const limitCount = concurrentResults.filter(
      (res) => res.status === "failed" && res.errorCode === "file_limit_reached"
    ).length;
    assert.equal(okCount, 8);
    assert.equal(limitCount, 4);
    const listed = await listC.execute({}, ctx);
    assert.equal(listed.status, "ok");
    const filesOnDisk = String(listed.excerpt ?? "")
      .split("\n")
      .filter((line: string) => line.includes("race-"));
    assert.equal(filesOnDisk.length, 8);
  } finally {
    await fs.rm(base, { recursive: true, force: true });
    if (previousBaseDir === undefined) delete process.env["SANDBOX_BASE_DIR"];
    else process.env["SANDBOX_BASE_DIR"] = previousBaseDir;
  }
});
