import assert from "node:assert/strict";
import test from "node:test";
import { openChatDatabase } from "../../../platform/database/chatDatabase.js";
import { SkillRepository } from "../repositories/skillRepository.js";
import { seedBuiltinSkills } from "./seedBuiltinSkills.js";
import { handleSkillToolCall } from "./skillToolHandler.js";
import { runAnthropicToolLoop } from "./anthropicToolLoop.js";

test("SkillTool - handleSkillToolCall returns error when skill is not enabled for conversation", async () => {
  const db = openChatDatabase(":memory:");
  const repo = new SkillRepository(db);
  await seedBuiltinSkills(repo);

  const result = await handleSkillToolCall("csv-summary", "conv-empty", "user-1", repo);
  assert.equal(result.isError, true);
  assert.equal(result.content, "Skill not enabled");
});

test("SkillTool - handleSkillToolCall loads SKILL.md body and logs usage when enabled", async () => {
  const db = openChatDatabase(":memory:");
  const repo = new SkillRepository(db);
  await seedBuiltinSkills(repo);

  // Insert conversation
  const now = Date.now();
  db.prepare(
    `INSERT INTO conversations (id, user_id, title, model, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run("conv-101", "user-1", "Test Chat", "gemini-3.8-flash", now, now);

  const builtin = await repo.getByNameAndScope("hello-format", "builtin");
  assert.ok(builtin);

  // Enable skill
  await repo.setConversationSkills("conv-101", [builtin.id], "user-1");

  // Call tool
  const result = await handleSkillToolCall("hello-format", "conv-101", "user-1", repo);
  assert.equal(result.isError, false);
  assert.ok(result.content.includes("Hello Format Instructions"));

  // Check usage log
  const usage = await repo.listUsage("conv-101");
  assert.equal(usage.length, 1);
  assert.equal(usage[0]?.skill, "hello-format");
  assert.equal(usage[0]?.userId, "user-1");
});

test("SkillTool refuses an organization skill after the caller loses organization access", async () => {
  const db = openChatDatabase(":memory:");
  const repo = new SkillRepository(db);
  try {
    const skill = await repo.create({
      id: "revoked-org-tool-skill",
      name: "Former organization tool skill",
      description: "Private instructions",
      scope: "org",
      ownerId: "org-admin",
      orgId: "old-org",
      storagePath: "/missing/skill",
    });
    await repo.setConversationSkills("revoked-org-tool-conversation", [skill.id], "former-member", {
      orgId: "old-org",
      explicitlySelected: true,
    });

    const result = await handleSkillToolCall(
      skill.name,
      "revoked-org-tool-conversation",
      "former-member",
      repo,
      null
    );
    assert.deepEqual(result, { content: "Skill not enabled", isError: true });
    assert.deepEqual(
      await repo.getUnpreloadedExplicitSkills(
        "revoked-org-tool-conversation",
        "former-member",
        null
      ),
      []
    );
  } finally {
    db.close();
  }
});

test("AnthropicToolLoop - completes tool call turn and finishes loop", async () => {
  const db = openChatDatabase(":memory:");
  const repo = new SkillRepository(db);
  await seedBuiltinSkills(repo);

  const now = Date.now();
  db.prepare(
    `INSERT INTO conversations (id, user_id, title, model, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run("conv-loop-1", "user-1", "Loop Test", "claude-3-5-sonnet", now, now);

  const builtin = await repo.getByNameAndScope("hello-format", "builtin");
  assert.ok(builtin);
  await repo.setConversationSkills("conv-loop-1", [builtin.id], "user-1");

  // Mock fetch calls for Anthropic:
  // Turn 1: model returns tool_use block for Skill("hello-format")
  // Turn 2: model sees tool_result and returns final greeting text
  let turn = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    turn++;
    if (turn === 1) {
      return new Response(
        JSON.stringify({
          stop_reason: "tool_use",
          content: [
            { type: "text", text: "Checking skill instructions." },
            {
              type: "tool_use",
              id: "toolu_abc123",
              name: "Skill",
              input: { skill: "hello-format" },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    } else {
      return new Response(
        JSON.stringify({
          stop_reason: "end_turn",
          content: [{ type: "text", text: "Welcome! How may I assist you today?" }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
  }) as typeof fetch;

  try {
    const loopResult = await runAnthropicToolLoop({
      apiKey: "sk-ant-test-key",
      baseUrl: "https://1.1.1.1/v1",
      model: "claude-3-5-sonnet",
      messages: [{ role: "user", content: "Hello there!" }],
      systemInstruction: "You are a helpful assistant.",
      conversationId: "conv-loop-1",
      userId: "user-1",
      repo,
    });

    assert.equal(loopResult.iterations, 2);
    assert.equal(loopResult.stopReason, "end_turn");
    assert.equal(loopResult.finalText, "Welcome! How may I assist you today?");
    assert.equal(loopResult.toolTraces.length, 1);
    assert.equal(loopResult.toolTraces[0]?.toolName, "Skill");
    assert.ok(loopResult.toolTraces[0]?.output.includes("Hello Format Instructions"));

    // Verify usage logging occurred
    const usage = await repo.listUsage("conv-loop-1");
    assert.equal(usage.length, 1);
    assert.equal(usage[0]?.skill, "hello-format");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("runAnthropicToolLoop executes multiple tool_use blocks in parallel and preserves result order", async () => {
  let activeCount = 0;
  let maxConcurrent = 0;
  let apiTurn = 0;

  const mockFetch: typeof fetch = async (_url, init) => {
    apiTurn += 1;
    if (apiTurn === 1) {
      return new Response(
        JSON.stringify({
          stop_reason: "tool_use",
          content: [
            { type: "tool_use", id: "call-1", name: "Subagent", input: { role: "A", prompt: "1" } },
            { type: "tool_use", id: "call-2", name: "Subagent", input: { role: "B", prompt: "2" } },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    const body = JSON.parse(String(init?.body ?? "{}")) as {
      messages: Array<{ role: string; content: Array<{ tool_use_id?: string; content?: string }> }>;
    };
    const toolResults = body.messages.at(-1)?.content ?? [];
    assert.equal(toolResults[0]?.tool_use_id, "call-1");
    assert.equal(toolResults[1]?.tool_use_id, "call-2");
    return new Response(
      JSON.stringify({
        stop_reason: "end_turn",
        content: [{ type: "text", text: "Both subagents finished." }],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  const result = await runAnthropicToolLoop({
    apiKey: "sk-ant-test",
    baseUrl: "https://api.anthropic.com/v1",
    model: "claude-sonnet-4-5",
    messages: [{ role: "user", content: "Run two subagents" }],
    systemInstruction: "Test",
    conversationId: "conv-parallel",
    tools: [],
    repo: {
      getUnpreloadedExplicitSkills: async () => [],
      listAvailableSkillsForChat: async () => [],
      logUsage: async () => undefined,
    } as never,
    fetchFn: mockFetch,
    executeCustomTool: async (_name, input) => {
      activeCount += 1;
      maxConcurrent = Math.max(maxConcurrent, activeCount);
      await new Promise((resolve) => setTimeout(resolve, 15));
      activeCount -= 1;
      return { content: `Done ${String(input["role"])}` };
    },
  });

  assert.equal(maxConcurrent, 2);
  assert.equal(result.finalText, "Both subagents finished.");
  assert.deepEqual(
    result.toolTraces.map((trace) => trace.output),
    ["Done A", "Done B"]
  );
});

test("runAnthropicToolLoop recovers empty post-tool turns and pauses cleanly on ask_question without Task completed", async () => {
  let apiTurn = 0;
  const mockFetch: typeof fetch = async () => {
    apiTurn += 1;
    if (apiTurn === 1) {
      return new Response(
        JSON.stringify({
          stop_reason: "tool_use",
          content: [
            {
              type: "tool_use",
              id: "call_todo",
              name: "todowrite",
              input: {
                todos: [
                  { id: "s1", content: "Create plan", status: "completed" },
                  { id: "s2", content: "Ask user preference", status: "in_progress" },
                ],
              },
            },
          ],
        }),
        { status: 200 }
      );
    }
    if (apiTurn === 2) {
      return new Response(JSON.stringify({ stop_reason: "end_turn", content: [] }), {
        status: 200,
      });
    }
    if (apiTurn === 3) {
      return new Response(
        JSON.stringify({
          stop_reason: "tool_use",
          content: [
            {
              type: "tool_use",
              id: "call_ask",
              name: "ask_question",
              input: { questions: [{ question: "Depth?", options: ["Intuitive", "Deep"] }] },
            },
          ],
        }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({ stop_reason: "end_turn", content: [] }), { status: 200 });
  };

  const result = await runAnthropicToolLoop({
    apiKey: "sk-ant-test",
    baseUrl: "https://api.anthropic.com/v1",
    model: "claude-sonnet-4-5",
    messages: [{ role: "user", content: "Plan and ask preference." }],
    systemInstruction: "Use tools.",
    conversationId: "conv-anthropic-recover",
    tools: [],
    repo: {
      getUnpreloadedExplicitSkills: async () => [],
      listVisible: async () => [],
      logUsage: async () => undefined,
    } as never,
    fetchFn: mockFetch,
    executeCustomTool: async (name) =>
      name === "ask_question"
        ? { content: JSON.stringify({ status: "clarification_requested" }) }
        : { content: "Todos updated." },
  });

  assert.equal(apiTurn, 4);
  assert.equal(result.finalText, "");
  assert.equal(result.awaitingClarification, true);
  assert.deepEqual(
    result.toolTraces.map((trace) => trace.toolName),
    ["todowrite", "ask_question"]
  );
});

test("runAnthropicToolLoop returns honest incomplete message instead of Task completed when empty post-tool recovery exhausts", async () => {
  let apiTurn = 0;
  const mockFetch: typeof fetch = async () => {
    apiTurn += 1;
    if (apiTurn === 1) {
      return new Response(
        JSON.stringify({
          stop_reason: "tool_use",
          content: [
            {
              type: "tool_use",
              id: "call_todo",
              name: "todowrite",
              input: { todos: [{ id: "s1", content: "Explain topic", status: "in_progress" }] },
            },
          ],
        }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({ stop_reason: "end_turn", content: [] }), { status: 200 });
  };

  const result = await runAnthropicToolLoop({
    apiKey: "sk-ant-test",
    baseUrl: "https://api.anthropic.com/v1",
    model: "claude-sonnet-4-5",
    messages: [{ role: "user", content: "Plan and explain." }],
    systemInstruction: "Use tools.",
    conversationId: "conv-anthropic-incomplete",
    tools: [],
    repo: {
      getUnpreloadedExplicitSkills: async () => [],
      listVisible: async () => [],
      logUsage: async () => undefined,
    } as never,
    fetchFn: mockFetch,
    executeCustomTool: async () => ({ content: "Todos updated." }),
  });

  assert.equal(apiTurn, 4);
  assert.notEqual(result.finalText, "Task completed.");
  assert.match(result.finalText, /stopped before completing/i);
});
