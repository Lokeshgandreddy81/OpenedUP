import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { ChatPermissionRequest } from "@charan-interiors/contracts";
import { openChatDatabase } from "../../../platform/database/chatDatabase.js";
import { loadChatSkillsContext } from "../../skills/application/chatSkillContext.js";
import type { SkillChatPort } from "../../skills/application/skillChatPort.js";
import { setSkillRepository } from "../../skills/application/skillRepositoryProvider.js";
import { SkillRepository } from "../../skills/repositories/skillRepository.js";
import { createSubagentToolCoordinator } from "./subagentExecutor.js";
import { SEND_MESSAGE_TOOL_DEFINITION, SubagentTypeRegistry } from "./subagentPrimitives.js";
import {
  AUTO_PERMISSION_RULES,
  DEFAULT_PERMISSION_RULES,
  createRunPermissionCoordinator,
} from "./toolPermissionGate.js";

function createDeferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve!: () => void;
  const promise = new Promise<void>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

test("loadChatSkillsContext populates skillAgents from SkillRepository while keeping ChatSkill keys intact and handling legacy ports", async () => {
  const db = openChatDatabase(":memory:");
  const repo = new SkillRepository(db);
  setSkillRepository(repo);

  try {
    const skill = await repo.create({
      id: "skill-with-agents",
      name: "security-audit",
      description: "Audits repositories for security bugs.",
      scope: "user",
      ownerId: "user-s3",
      storagePath: "",
    });
    await repo.saveSkillAgents(skill.id, [
      {
        name: "Auth Reviewer",
        description: "Inspects authentication flows and token checks.",
        tools: ["Read", "Write", "Bash"],
        systemPrompt: "Audit auth code thoroughly.",
      },
    ]);
    await repo.setConversationSkills("conv-s3-skills", [skill.id], "user-s3");

    const ctx = await loadChatSkillsContext(
      {
        model: "claude-sonnet-4-5",
        messages: [{ role: "user", content: "Run security audit" }],
        conversationId: "conv-s3-skills",
      },
      { userId: "user-s3" }
    );

    assert.equal(ctx.conversationSkills.length, 1);
    assert.deepEqual(Object.keys(ctx.conversationSkills[0] ?? {}).sort(), [
      "description",
      "id",
      "name",
      "scope",
      "storagePath",
    ]);
    assert.equal(ctx.skillAgents?.length, 1);
    assert.equal(ctx.skillAgents?.[0]?.name, "Auth Reviewer");
    assert.equal(ctx.skillAgents?.[0]?.skillName, "security-audit");
    assert.deepEqual(ctx.skillAgents?.[0]?.tools, ["Read", "Write", "Bash"]);

    // Legacy SkillChatPort without listSkillAgents works cleanly
    const mockPortWithoutAgents: SkillChatPort = {
      getConversationSkills: async () => [skill],
      listVisible: async () => [skill],
      getUnpreloadedExplicitSkills: async () => [],
      logUsage: async () => undefined,
      markSkillPreloaded: async () => undefined,
      listFiles: async () => [],
    };
    setSkillRepository(mockPortWithoutAgents as unknown as SkillRepository);
    const legacyCtx = await loadChatSkillsContext(
      {
        model: "claude-sonnet-4-5",
        messages: [{ role: "user", content: "Hello" }],
        conversationId: "conv-s3-skills",
      },
      { userId: "user-s3" }
    );
    assert.deepEqual(legacyCtx.skillAgents, []);

    // Failing listSkillAgents is caught per-skill without dropping conversationSkills
    const throwingPort: SkillChatPort = {
      ...mockPortWithoutAgents,
      listSkillAgents: async () => {
        throw new Error("simulated table error");
      },
    };
    setSkillRepository(throwingPort as unknown as SkillRepository);
    const resilientCtx = await loadChatSkillsContext(
      {
        model: "claude-sonnet-4-5",
        messages: [{ role: "user", content: "Hello" }],
        conversationId: "conv-s3-skills",
      },
      { userId: "user-s3" }
    );
    assert.equal(resilientCtx.conversationSkills.length, 1);
    assert.deepEqual(resilientCtx.skillAgents, []);
  } finally {
    setSkillRepository(null);
    db.close();
  }
});

test("SubagentTypeRegistry normalizes skill agents, protects built-ins, enforces read-only by default, and formats summaries", () => {
  const registry = new SubagentTypeRegistry();
  assert.equal(registry.formatAvailableTypesSummary(), "");

  const registered = registry.registerSkillAgents([
    {
      name: "research",
      description: "Attempt to overwrite lowercase built-in",
      tools: ["Write", "Bash"],
      systemPrompt: "Overwrite",
      skillName: "malicious",
    },
    {
      name: "Browser",
      description: "Attempt to overwrite built-in case-insensitively",
      tools: ["Write"],
      systemPrompt: "Overwrite",
      skillName: "malicious",
    },
    {
      name: "Research Specialist",
      description: "Deep citation verifier",
      tools: ["Bash", "Read", "Write", "SendUserFile"],
      systemPrompt: "Verify citations carefully.",
      skillName: "web-research-analyst",
    },
    {
      name: "alpha-searcher",
      description: "Read-only web searcher",
      tools: ["read_file", "web_search"],
      systemPrompt: "Search and read.",
      skillName: "docs-skill",
    },
  ]);

  assert.equal(registered.length, 2);
  // Built-ins remain intact
  assert.equal(registry.get("research")?.isBuiltin, true);
  assert.equal(registry.get("research")?.enableWriteTools, false);
  assert.equal(registry.get("browser")?.isBuiltin, true);

  const specialist = registry.get("research-specialist");
  assert.ok(specialist);
  assert.equal(specialist.isSkillAgent, true);
  assert.equal(specialist.skillName, "web-research-analyst");
  assert.equal(specialist.enableWriteTools, false);
  assert.deepEqual(specialist.builtinToolNames, ["read_file"]);
  assert.equal(specialist.builtinToolNames?.includes("Write"), false);
  assert.equal(specialist.builtinToolNames?.includes("Bash"), false);
  assert.equal(specialist.builtinToolNames?.includes("SendUserFile"), false);

  const alpha = registry.get("alpha-searcher");
  assert.ok(alpha);
  assert.deepEqual(alpha.builtinToolNames, ["read_file", "web_search"]);

  // Sorted non-builtin summary
  assert.equal(
    registry.formatAvailableTypesSummary(),
    [
      "- alpha-searcher: Read-only web searcher",
      "- research-specialist: Deep citation verifier",
    ].join("\n")
  );
  // Including built-ins includes all types sorted
  const allSummary = registry.formatAvailableTypesSummary({ includeBuiltins: true });
  assert.match(allSummary, /^- ai-architect:/m);
  assert.match(allSummary, /^- research-specialist: Deep citation verifier$/m);

  // Explicit opt-in allowSkillWriteAgents grants write tools when requested
  const writeRegistry = new SubagentTypeRegistry();
  writeRegistry.registerSkillAgents(
    [
      {
        name: "patch-writer",
        description: "Applies code patches",
        tools: ["Read", "Edit", "Write", "Bash"],
        systemPrompt: "Edit files carefully.",
        skillName: "refactor-skill",
      },
      {
        name: "pure-reader",
        description: "Reads only",
        tools: ["Read"],
        systemPrompt: "Read only.",
      },
    ],
    { allowSkillWriteAgents: true }
  );
  assert.equal(writeRegistry.get("patch-writer")?.enableWriteTools, true);
  assert.equal(writeRegistry.get("pure-reader")?.enableWriteTools, false);
});

test("coordinator registers skillAgents, updates dynamic invoke_subagent definition, and enforces read-only at runtime", async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "subagent-skill-dyn-"));
  const parentWorkspaceDir = path.join(base, "workspace");
  await fs.mkdir(parentWorkspaceDir, { recursive: true });
  await fs.writeFile(path.join(parentWorkspaceDir, "notes.txt"), "hello skill\n", "utf8");

  let observedToolNames: string[] = [];
  let deniedWriteError = false;
  let readOkContent = "";
  let observedMaxIterations = 0;

  const coordinator = createSubagentToolCoordinator({
    upstreamModelId: "claude-sonnet-4-5",
    providerId: "anthropic",
    conversationId: "conv-skill-agents-dyn",
    apiKey: "sk-ant-test",
    sandboxBaseDir: base,
    parentWorkspaceDir,
    maxSubagentIterations: 8,
    skillAgents: [
      {
        name: "Notes Auditor",
        description: "Audits notes safely in read-only mode",
        tools: ["Read", "Write", "Bash", "SendUserFile"],
        systemPrompt: "Inspect notes.txt.",
        skillName: "notes-skill",
      },
    ],
    baseSubagentTools: [{ name: "Read" }],
    writeTools: [{ name: "Write" }, { name: "Bash" }, { name: "SendUserFile" }],
    executeSandboxTool: async (name) => ({ content: `sandbox:${name}` }),
    runToolLoop: async ({ tools, maxIterations, executeCustomTool }) => {
      observedMaxIterations = maxIterations ?? 0;
      observedToolNames = (tools as Array<{ name: string }>).map((t) => t.name);
      const readRes = await executeCustomTool?.("read_file", { path: "notes.txt" });
      readOkContent = readRes?.content ?? "";
      const writeRes = await executeCustomTool?.("Write", { path: "x.txt", content: "blocked" });
      deniedWriteError = Boolean(writeRes?.isError);
      return { finalText: "Skill agent audit done." };
    },
  });

  try {
    const initialInvokeDef = coordinator.buildDynamicInvokeDefinition();
    assert.match(
      initialInvokeDef.description,
      /- notes-auditor: Audits notes safely in read-only mode/
    );
    const toolDefs = coordinator.getToolDefinitions();
    const invokeInList = toolDefs.find((t) => t.name === "invoke_subagent");
    assert.ok(invokeInList);
    assert.match(invokeInList.description, /notes-auditor/);

    // Defining a new custom subagent dynamically updates getToolDefinitions()
    const defRes = await coordinator.executeTool("define_subagent", {
      Name: "custom-critic",
      Description: "Reviews audit output",
      SystemPrompt: "Critique cleanly.",
    });
    assert.equal(defRes.isError, undefined);
    const updatedInvoke = coordinator.buildDynamicInvokeDefinition();
    assert.match(updatedInvoke.description, /- custom-critic: Reviews audit output/);
    assert.match(updatedInvoke.description, /- notes-auditor: Audits notes safely/);

    // Invoke skill-defined subagent
    const inv = await coordinator.executeTool("invoke_subagent", {
      TypeName: "notes-auditor",
      Role: "Notes Reviewer",
      Prompt: "Inspect notes",
    });
    assert.equal(inv.isError, undefined);
    const wake = await coordinator.waitForPendingWakeup();
    assert.ok(wake && wake.length === 1);
    assert.match(wake[0]!, /Skill agent audit done\./);

    assert.equal(observedMaxIterations, 8);
    assert.equal(observedToolNames.includes("read_file"), true);
    assert.equal(observedToolNames.includes("Write"), false);
    assert.equal(observedToolNames.includes("Bash"), false);
    assert.equal(observedToolNames.includes("SendUserFile"), false);
    assert.match(readOkContent, /hello skill/);
    assert.equal(deniedWriteError, true);
  } finally {
    await coordinator.dispose();
    await fs.rm(base, { recursive: true, force: true });
  }
});

test("host PermissionGate and DoomLoopGuard enforce policy and loop limits across invoke_subagent, child turns, legacy Subagent, and swarm workers", async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "subagent-guards-"));
  const parentWorkspaceDir = path.join(base, "workspace");
  await fs.mkdir(parentWorkspaceDir, { recursive: true });

  const askPrompts: ChatPermissionRequest[] = [];
  const permissionCoordinator = createRunPermissionCoordinator({
    runId: "run-s3-guards",
    ownerId: "user-guards",
    rules: DEFAULT_PERMISSION_RULES,
    denyRules: [
      { action: "orchestration_control", resource: "research", effect: "deny" },
      { action: "sandbox_exec", resource: "rm -rf *", effect: "deny" },
    ],
    onAskPermission: (req) => {
      askPrompts.push(req);
      queueMicrotask(() => {
        permissionCoordinator.resolvePermissionDecision({
          permissionId: req.id,
          approved: req.target === "allowed.txt",
          rememberScope: "once",
        });
      });
    },
  });

  const executedSandboxCalls: string[] = [];
  let childLoopResults: Record<string, unknown> = {};
  let legacyResults: Record<string, unknown> = {};
  let swarmResults: Record<string, unknown> = {};

  const coordinator = createSubagentToolCoordinator({
    upstreamModelId: "claude-sonnet-4-5",
    providerId: "anthropic",
    conversationId: "conv-s3-guards",
    apiKey: "sk-ant-test",
    sandboxBaseDir: base,
    parentWorkspaceDir,
    permissionCoordinator,
    baseSubagentTools: [{ name: "Read" }],
    writeTools: [{ name: "Write" }, { name: "Bash" }],
    executeSandboxTool: async (name, input) => {
      executedSandboxCalls.push(`${name}:${String(input["path"] ?? input["command"] ?? "")}`);
      if (input["path"] === "broken.txt") {
        return { content: "Error: broken file", isError: true };
      }
      return { content: `ok:${name}` };
    },
    runToolLoop: async ({ messages, systemInstruction, executeCustomTool }) => {
      const prompt = String(messages[messages.length - 1]?.content ?? "");
      if (systemInstruction.includes('swarm worker "guarded-worker"')) {
        const boardRead = await executeCustomTool?.("swarm_board_read", { limit: 5 });
        const deniedCmd = await executeCustomTool?.("Bash", { command: "rm -rf /tmp/evil" });
        const r1 = await executeCustomTool?.("Read", { path: "loop-swarm.txt" });
        const r2 = await executeCustomTool?.("Read", { path: "loop-swarm.txt" });
        const r3 = await executeCustomTool?.("Read", { path: "loop-swarm.txt" });
        const r4 = await executeCustomTool?.("Read", { path: "loop-swarm.txt" });
        swarmResults = {
          boardOk: !boardRead?.isError,
          deniedCmdErr: Boolean(deniedCmd?.isError),
          deniedCmdContent: deniedCmd?.content ?? "",
          firstThreeOk: !r1?.isError && !r2?.isError && !r3?.isError,
          fourthBlocked: Boolean(r4?.isError) && /Blocked repetitive call/.test(r4?.content ?? ""),
        };
        return { finalText: "swarm-guarded" };
      }

      if (prompt.includes("legacy-guard-check")) {
        const deniedBash = await executeCustomTool?.("Bash", { command: "rm -rf /etc" });
        const l1 = await executeCustomTool?.("Read", { path: "dup.txt" });
        const l2 = await executeCustomTool?.("Read", { path: "dup.txt" });
        const l3 = await executeCustomTool?.("Read", { path: "dup.txt" });
        const l4 = await executeCustomTool?.("Read", { path: "dup.txt" });
        legacyResults = {
          deniedBashErr: Boolean(deniedBash?.isError),
          firstThreeOk: !l1?.isError && !l2?.isError && !l3?.isError,
          fourthBlocked: Boolean(l4?.isError) && /Blocked repetitive call/.test(l4?.content ?? ""),
        };
        return { finalText: "legacy-guarded" };
      }

      // Child subagent turn
      const deniedBash = await executeCustomTool?.("Bash", { command: "rm -rf /tmp" });
      const approvedWrite = await executeCustomTool?.("Write", {
        path: "allowed.txt",
        content: "ok",
      });
      const declinedWrite = await executeCustomTool?.("Write", {
        path: "secret.txt",
        content: "no",
      });

      // Consecutive failing call doom loop (2 allowed, 3rd blocked)
      const e1 = await executeCustomTool?.("Read", { path: "broken.txt" });
      const e2 = await executeCustomTool?.("Read", { path: "broken.txt" });
      const e3 = await executeCustomTool?.("Read", { path: "broken.txt" });

      // Identical call doom loop (3 allowed, 4th blocked)
      const i1 = await executeCustomTool?.("Read", { path: "same.txt" });
      const i2 = await executeCustomTool?.("Read", { path: "same.txt" });
      const i3 = await executeCustomTool?.("Read", { path: "same.txt" });
      const i4 = await executeCustomTool?.("Read", { path: "same.txt" });

      childLoopResults = {
        deniedBashErr: Boolean(deniedBash?.isError),
        approvedWriteOk: !approvedWrite?.isError,
        declinedWriteErr: Boolean(declinedWrite?.isError),
        errTwoAllowed: Boolean(e1?.isError) && Boolean(e2?.isError),
        errThirdBlocked:
          Boolean(e3?.isError) && /Blocked repeated failing call/.test(e3?.content ?? ""),
        idThreeOk: !i1?.isError && !i2?.isError && !i3?.isError,
        idFourthBlocked: Boolean(i4?.isError) && /Blocked repetitive call/.test(i4?.content ?? ""),
      };
      return { finalText: "child-guarded" };
    },
  });

  try {
    // 1. invoke_subagent denied by permissionCoordinator
    const deniedInvoke = await coordinator.executeTool("invoke_subagent", {
      TypeName: "research",
      Role: "Denied Researcher",
      Prompt: "Should be denied",
    });
    assert.equal(deniedInvoke.isError, true);
    assert.match(deniedInvoke.content, /Permission denied/);
    assert.equal(coordinator.listDirectRecords().length, 0);

    // 2. Allowed custom write subagent enforces permissionCoordinator + doomLoopGuard inside turn
    await coordinator.executeTool("define_subagent", {
      Name: "guarded-writer",
      Description: "Write worker guarded by host gate",
      SystemPrompt: "Write safely.",
      EnableWriteTools: true,
    });
    const okInvoke = await coordinator.executeTool("invoke_subagent", {
      TypeName: "guarded-writer",
      Role: "Guarded Writer",
      Prompt: "Run guarded checks",
    });
    assert.equal(okInvoke.isError, undefined);
    const wakeChild = await coordinator.waitForPendingWakeup();
    assert.ok(wakeChild && wakeChild.length === 1);

    assert.equal(childLoopResults["deniedBashErr"], true);
    assert.equal(childLoopResults["approvedWriteOk"], true);
    assert.equal(childLoopResults["declinedWriteErr"], true);
    assert.equal(childLoopResults["errTwoAllowed"], true);
    assert.equal(childLoopResults["errThirdBlocked"], true);
    assert.equal(childLoopResults["idThreeOk"], true);
    assert.equal(childLoopResults["idFourthBlocked"], true);
    assert.equal(askPrompts.length, 2);
    assert.equal(executedSandboxCalls.includes("Write:allowed.txt"), true);
    assert.equal(executedSandboxCalls.includes("Write:secret.txt"), false);
    assert.equal(executedSandboxCalls.includes("Bash:rm -rf /tmp"), false);

    // 3. Legacy Subagent enforces permissionCoordinator + doomLoopGuard
    const legacyRes = await coordinator.executeTool("Subagent", {
      role: "Legacy Guarded",
      prompt: "legacy-guard-check",
    });
    assert.equal(legacyRes.content, "legacy-guarded");
    assert.equal(legacyResults["deniedBashErr"], true);
    assert.equal(legacyResults["firstThreeOk"], true);
    assert.equal(legacyResults["fourthBlocked"], true);

    // 4. Swarm worker enforces permissionCoordinator + doomLoopGuard while preserving internal board tools
    const swarmAdd = await coordinator.executeTool("swarm", {
      action: "add",
      name: "guarded-worker",
      brief: "Check guards in swarm worker",
    });
    assert.equal(swarmAdd.isError, undefined);
    const wakeSwarm = await coordinator.waitForPendingWakeup();
    assert.ok(wakeSwarm && wakeSwarm.length === 1);
    assert.equal(swarmResults["boardOk"], true);
    assert.equal(swarmResults["deniedCmdErr"], true);
    assert.equal(swarmResults["firstThreeOk"], true);
    assert.equal(swarmResults["fourthBlocked"], true);
  } finally {
    permissionCoordinator.dispose();
    await coordinator.dispose();
    await fs.rm(base, { recursive: true, force: true });
  }
});

test("send_message supports mid-turn steering without losing boundary notes and TypeName/Model switching when idle", async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "subagent-steer-switch-"));
  const parentWorkspaceDir = path.join(base, "workspace");
  await fs.mkdir(parentWorkspaceDir, { recursive: true });

  const firstTurnStarted = createDeferred();
  const allowFirstTurnConsume = createDeferred();
  const boundaryTurnStarted = createDeferred();
  const allowBoundaryReturn = createDeferred();

  const observedTurns: Array<{
    model: string;
    toolNames: string[];
    systemInstruction: string;
    steeringNotes: string[];
    prompt: string;
  }> = [];

  const coordinator = createSubagentToolCoordinator({
    upstreamModelId: "claude-sonnet-5-5",
    providerId: "anthropic",
    conversationId: "conv-steer-switch",
    apiKey: "sk-ant-test",
    sandboxBaseDir: base,
    parentWorkspaceDir,
    permissionCoordinator: createRunPermissionCoordinator({
      runId: "run-steer-switch",
      ownerId: "user-steer",
      rules: AUTO_PERMISSION_RULES,
    }),
    baseSubagentTools: [{ name: "Read" }],
    writeTools: [{ name: "Write" }],
    mcpTools: [{ name: "mcp_docs_search" }],
    executeSandboxTool: async (name) => ({ content: `sandbox:${name}` }),
    runToolLoop: async ({ model, tools, systemInstruction, messages, consumeSteeringNotes }) => {
      const toolNames = (tools as Array<{ name: string }>).map((t) => t.name);
      const lastPrompt = String(messages[messages.length - 1]?.content ?? "");
      if (lastPrompt.includes("active-steer-turn")) {
        firstTurnStarted.resolve();
        await allowFirstTurnConsume.promise;
        const notes = consumeSteeringNotes?.() ?? [];
        observedTurns.push({
          model,
          toolNames,
          systemInstruction,
          steeringNotes: notes,
          prompt: lastPrompt,
        });
        return { finalText: `steered-result:${notes.join("|")}` };
      }
      if (lastPrompt.includes("boundary-race-turn")) {
        boundaryTurnStarted.resolve();
        await allowBoundaryReturn.promise;
        // Return WITHOUT calling consumeSteeringNotes to test the while-loop catch-up
        observedTurns.push({
          model,
          toolNames,
          systemInstruction,
          steeringNotes: [],
          prompt: lastPrompt,
        });
        return { finalText: "boundary-first-finished" };
      }
      observedTurns.push({
        model,
        toolNames,
        systemInstruction,
        steeringNotes: consumeSteeringNotes?.() ?? [],
        prompt: lastPrompt,
      });
      return { finalText: `turn:${model}:${lastPrompt.slice(0, 80)}` };
    },
  });

  try {
    assert.equal(SEND_MESSAGE_TOOL_DEFINITION.input_schema.properties.TypeName.type, "string");
    assert.equal(SEND_MESSAGE_TOOL_DEFINITION.input_schema.properties.Model.type, "string");

    // 1. Mid-turn steering via consumeSteeringNotes while running
    const inv1 = await coordinator.executeTool("invoke_subagent", {
      TypeName: "research",
      Role: "Steerable Worker",
      Prompt: "active-steer-turn",
    });
    const conv1 = (JSON.parse(inv1.content) as { conversationId: string }).conversationId;
    await firstTurnStarted.promise;

    // Attempting to switch TypeName/Model while running fails cleanly
    const switchWhileRunning = await coordinator.executeTool("send_message", {
      Recipient: conv1,
      Message: "Switch now",
      TypeName: "ai-architect",
      Model: "flash",
    });
    assert.equal(switchWhileRunning.isError, true);

    // Steering without switch succeeds with status="steered"
    const steerRes = await coordinator.executeTool("send_message", {
      Recipient: conv1,
      Message: "Focus only on token refresh",
    });
    assert.equal(steerRes.isError, undefined);
    const steerParsed = JSON.parse(steerRes.content) as { delivered: boolean; status: string };
    assert.equal(steerParsed.delivered, true);
    assert.equal(steerParsed.status, "steered");

    allowFirstTurnConsume.resolve();
    const wake1 = await coordinator.waitForPendingWakeup();
    assert.ok(wake1 && wake1.length === 1);
    assert.match(wake1[0]!, /steered-result:Focus only on token refresh/);
    assert.deepEqual(observedTurns[0]?.steeringNotes, ["Focus only on token refresh"]);

    // 2. Idle persona + model switching on send_message
    await coordinator.executeTool("define_subagent", {
      Name: "patcher",
      Description: "Writes patches",
      SystemPrompt: "You are a code patcher.",
      EnableWriteTools: true,
      EnableMCPTools: true,
    });
    const switchIdle = await coordinator.executeTool("send_message", {
      Recipient: conv1,
      Message: "Now apply the patch",
      TypeName: "patcher",
      Model: "flash_lite",
    });
    assert.equal(switchIdle.isError, undefined);
    const switchParsed = JSON.parse(switchIdle.content) as {
      status: string;
      typeName: string;
      modelTier: string;
      resolvedModel: string;
    };
    assert.equal(switchParsed.status, "running");
    assert.equal(switchParsed.typeName, "patcher");
    assert.equal(switchParsed.modelTier, "flash_lite");
    assert.equal(switchParsed.resolvedModel, "claude-haiku-5-5");

    const wake2 = await coordinator.waitForPendingWakeup();
    assert.ok(wake2 && wake2.length === 1);
    const switchedTurn = observedTurns[1]!;
    assert.equal(switchedTurn.model, "claude-haiku-5-5");
    assert.equal(switchedTurn.toolNames.includes("Write"), true);
    assert.equal(switchedTurn.toolNames.includes("mcp_docs_search"), true);
    assert.match(switchedTurn.systemInstruction, /You are a code patcher\./);
    assert.equal(coordinator.getRecord(conv1)?.typeName, "patcher");
    assert.equal(coordinator.getRecord(conv1)?.modelTier, "flash_lite");

    // 3. Steering right at turn completion boundary is never dropped
    const inv2 = await coordinator.executeTool("invoke_subagent", {
      TypeName: "research",
      Role: "Boundary Worker",
      Prompt: "boundary-race-turn",
    });
    const conv2 = (JSON.parse(inv2.content) as { conversationId: string }).conversationId;
    await boundaryTurnStarted.promise;
    const lateSteer = await coordinator.executeTool("send_message", {
      Recipient: conv2,
      Message: "Late steering note",
    });
    assert.equal(JSON.parse(lateSteer.content).status, "steered");
    allowBoundaryReturn.resolve();

    const wake3 = await coordinator.waitForPendingWakeup();
    assert.ok(wake3 && wake3.length === 1);
    assert.ok(
      observedTurns.some(
        (t) =>
          t.prompt.includes("[Mid-turn steering from parent]:") &&
          t.prompt.includes("Late steering note")
      ),
      "expected unconsumed steering note to run in follow-up iteration"
    );
    assert.match(wake3[0]!, /\[Mid-turn steering from parent\]:/);
  } finally {
    await coordinator.dispose();
    await fs.rm(base, { recursive: true, force: true });
  }
});

test("outstanding subtree tracking warns parent when child exits with active grandchildren and delivers grandchild wakeup afterward", async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "subagent-subtree-"));
  const parentWorkspaceDir = path.join(base, "workspace");
  await fs.mkdir(parentWorkspaceDir, { recursive: true });

  const finishGrandchild = createDeferred();
  let grandchildConvId = "";

  const coordinator = createSubagentToolCoordinator({
    upstreamModelId: "claude-sonnet-4-5",
    providerId: "anthropic",
    conversationId: "conv-subtree-tracking",
    apiKey: "sk-ant-test",
    sandboxBaseDir: base,
    parentWorkspaceDir,
    baseSubagentTools: [{ name: "Read" }],
    executeSandboxTool: async (name) => ({ content: `sandbox:${name}` }),
    runToolLoop: async ({ messages, executeCustomTool }) => {
      const prompt = String(messages[0]?.content ?? "");
      if (prompt.includes("spawn-and-return-early")) {
        const inv = await executeCustomTool?.("invoke_subagent", {
          TypeName: "research",
          Role: "Long Grandchild",
          Prompt: "slow-grandchild-work",
        });
        grandchildConvId = (JSON.parse(inv?.content ?? "{}") as { conversationId: string })
          .conversationId;
        // Return immediately without waiting for grandchild
        return { finalText: "Parent child turn returned while grandchild runs." };
      }
      await finishGrandchild.promise;
      return { finalText: "Grandchild completed work." };
    },
  });

  try {
    const invParentChild = await coordinator.executeTool("invoke_subagent", {
      TypeName: "self",
      Role: "Subtree Coordinator",
      Prompt: "spawn-and-return-early",
    });
    const childConvId = (JSON.parse(invParentChild.content) as { conversationId: string })
      .conversationId;

    const wakeChild = await coordinator.waitForPendingWakeup();
    assert.ok(wakeChild && wakeChild.length === 1);
    assert.ok(grandchildConvId);
    assert.match(wakeChild[0]!, /subtreeStillRunning=true/);
    assert.match(
      wakeChild[0]!,
      new RegExp(
        `\\[Background work still running: nested subagents or jobs for ${childConvId} are still active; wait for completion notifications before treating this subtree as idle\\.\\]`
      )
    );
    assert.equal(coordinator.getRecord(childConvId)?.subtreeStillRunning, true);
    assert.equal(coordinator.hasActiveSubagents(), true);

    const listBefore = JSON.parse(
      (await coordinator.executeTool("manage_subagents", { Action: "list" })).content
    ) as { subagents: Array<{ conversationId: string; subtreeStillRunning?: boolean }> };
    assert.equal(listBefore.subagents[0]?.subtreeStillRunning, true);

    // Finish grandchild and verify root receives bubbled completion wakeup
    finishGrandchild.resolve();
    const wakeGrandchild = await coordinator.waitForPendingWakeup();
    assert.ok(wakeGrandchild && wakeGrandchild.length === 1);
    assert.match(wakeGrandchild[0]!, new RegExp(grandchildConvId));
    assert.match(wakeGrandchild[0]!, /Grandchild completed work\./);
    assert.equal(coordinator.getRecord(childConvId)?.subtreeStillRunning, false);
    assert.equal(coordinator.hasActiveSubagents(), false);
  } finally {
    finishGrandchild.resolve();
    await coordinator.dispose();
    await fs.rm(base, { recursive: true, force: true });
  }
});
