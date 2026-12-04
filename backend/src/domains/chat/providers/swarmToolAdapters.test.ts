import test from "node:test";
import assert from "node:assert/strict";
import { CHAT_AGENT_ARCHETYPES } from "@charan-interiors/contracts";
import { createGeminiSwarmToolTurnAdapter } from "./geminiSwarmToolAdapter.js";
import { createOpenAiCompatibleSwarmToolTurnAdapter } from "./openAiCompatibleSwarmToolAdapter.js";
import { createSwarmToolTurnAdapter, supportsSwarmTools } from "./swarmToolAdapters.js";
import type { SwarmToolDefinition } from "../application/swarmWorkspaceTools.js";

const tool: SwarmToolDefinition = {
  name: "read_file",
  description: "Read a file.",
  capabilityId: "workspace_files",
  readOnly: true,
  inputSchema: {
    type: "object",
    properties: {
      path: { type: "string" },
      archetype: { type: "string", enum: [...CHAT_AGENT_ARCHETYPES] },
    },
    required: ["path"],
  },
  execute: async () => ({ status: "empty", sourceLabel: "", excerpt: "" }),
};

test("OpenAI-compatible swarm adapter maps tools, tool history, usage, and malformed arguments safely", async (context) => {
  let request: Record<string, unknown> | undefined;
  let signalSeen: AbortSignal | null | undefined;
  context.mock.method(
    globalThis,
    "fetch",
    async (_input: RequestInfo | URL, init?: RequestInit) => {
      request = JSON.parse(String(init?.body)) as Record<string, unknown>;
      signalSeen = init?.signal;
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: "",
                tool_calls: [
                  { id: "bad", function: { name: "read_file", arguments: "{" } },
                  { id: "array", function: { name: "list_files", arguments: "[]" } },
                  { id: "null", function: { name: "list_files", arguments: "null" } },
                  { id: "number", function: { name: "list_files", arguments: "123" } },
                  { id: "string", function: { name: "list_files", arguments: '"str"' } },
                  { id: "good", function: { name: "read_file", arguments: '{"path":"a.md"}' } },
                  { function: { name: "list_files", arguments: "  " } },
                ],
              },
              finish_reason: "stop",
            },
          ],
          usage: { prompt_tokens: 12, completion_tokens: 4 },
        }),
        { headers: { "Content-Type": "application/json" } }
      );
    }
  );
  const adapter = createOpenAiCompatibleSwarmToolTurnAdapter({
    modelId: "gpt-6-luna",
    injectedApiKey: "fixture-openai-key",
    injectedBaseUrl: "https://1.1.1.1/v1",
  });
  assert.ok(adapter);
  const signal = new AbortController().signal;
  const result = await adapter.runToolTurn({
    messages: [
      {
        role: "assistant",
        content: [{ type: "tool_use", id: "prior", name: "read_file", input: { path: "a.md" } }],
      },
      {
        role: "user",
        content: [{ type: "tool_result", tool_use_id: "prior", content: "[Evidence ID: ev_s0_1]" }],
      },
    ],
    systemPrompt: "Use tools carefully.",
    tools: [tool],
    signal,
    maxOutputTokens: 2048,
  });
  assert.deepEqual(result.toolCalls, [
    { id: "bad", name: "read_file", input: {}, inputError: "invalid_arguments" },
    { id: "array", name: "list_files", input: {}, inputError: "invalid_arguments" },
    { id: "null", name: "list_files", input: {}, inputError: "invalid_arguments" },
    { id: "number", name: "list_files", input: {}, inputError: "invalid_arguments" },
    { id: "string", name: "list_files", input: {}, inputError: "invalid_arguments" },
    { id: "good", name: "read_file", input: { path: "a.md" } },
    { id: "openai_call_2_6", name: "list_files", input: {} },
  ]);
  assert.equal(result.stopReason, "tool_use");
  assert.deepEqual(result.usage, { inputTokens: 12, outputTokens: 4, totalTokens: 16 });
  assert.equal(signalSeen, signal);
  assert.deepEqual(
    (request?.tools as Array<{ function: { parameters: unknown } }>)[0]?.function.parameters,
    tool.inputSchema
  );
  assert.equal(request?.max_completion_tokens, 2048);
  assert.deepEqual(
    (request?.messages as Array<{ role: string }>).map(({ role }) => role),
    ["system", "assistant", "tool"]
  );
});

test("Gemini swarm adapter maps function calls and pairs function responses by runtime call ID", async (context) => {
  let request: Record<string, unknown> | undefined;
  let signalSeen: AbortSignal | null | undefined;
  context.mock.method(
    globalThis,
    "fetch",
    async (_input: RequestInfo | URL, init?: RequestInit) => {
      request = JSON.parse(String(init?.body)) as Record<string, unknown>;
      signalSeen = init?.signal;
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { text: "Inspecting a file." },
                  { functionCall: { name: "read_file", args: { path: "a.md" } } },
                  { text: "Also checking a second path." },
                  { functionCall: { name: "read_file", args: { path: "b.md" } } },
                ],
              },
              finishReason: "STOP",
            },
          ],
          usageMetadata: { promptTokenCount: 9, candidatesTokenCount: 3 },
        }),
        { headers: { "Content-Type": "application/json" } }
      );
    }
  );
  const adapter = createGeminiSwarmToolTurnAdapter({
    modelId: "gemini-3.8-flash",
    injectedApiKey: "fixture-google-key",
    injectedBaseUrl: "https://1.1.1.1/v1beta",
  });
  assert.ok(adapter);
  const signal = new AbortController().signal;
  const result = await adapter.runToolTurn({
    messages: [
      {
        role: "assistant",
        content: [{ type: "tool_use", id: "previous", name: "read_file", input: { path: "a.md" } }],
      },
      {
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: "previous",
            content: JSON.stringify({
              evidenceId: "ev_s0_1",
              status: "ok",
              excerpt: "file contents",
            }),
          },
        ],
      },
    ],
    systemPrompt: "Use tools carefully.",
    tools: [tool],
    signal,
  });
  assert.equal(result.stopReason, "tool_use");
  assert.deepEqual(result.toolCalls, [
    { id: "gemini_synth_2_1", name: "read_file", input: { path: "a.md" } },
    { id: "gemini_synth_2_3", name: "read_file", input: { path: "b.md" } },
  ]);
  assert.equal(result.text, "Inspecting a file.\nAlso checking a second path.");
  assert.deepEqual(result.usage, { inputTokens: 9, outputTokens: 3, totalTokens: 12 });
  assert.equal(signalSeen, signal);
  const contents = request?.contents as Array<{
    role: string;
    parts: Array<Record<string, unknown>>;
  }>;
  assert.equal(contents[0]?.role, "model");
  assert.deepEqual(contents[1]?.parts[0], {
    functionResponse: {
      name: "read_file",
      id: "previous",
      response: { result: "file contents", status: "ok", evidenceId: "ev_s0_1" },
    },
  });
});

test("Gemini declarations strip unsupported JSON Schema keywords recursively", async (context) => {
  let request: Record<string, unknown> | undefined;
  context.mock.method(
    globalThis,
    "fetch",
    async (_input: RequestInfo | URL, init?: RequestInit) => {
      request = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: "Done" }] } }] }),
        {
          headers: { "Content-Type": "application/json" },
        }
      );
    }
  );
  const adapter = createGeminiSwarmToolTurnAdapter({
    modelId: "gemini-3.8-flash",
    injectedApiKey: "fixture-google-key",
    injectedBaseUrl: "https://1.1.1.1/v1beta",
  });
  assert.ok(adapter);
  await adapter.runToolTurn({
    messages: [{ role: "user", content: "Inspect files." }],
    systemPrompt: "Use tools.",
    tools: [
      {
        ...tool,
        inputSchema: {
          type: "object",
          $schema: "ignored",
          additionalProperties: false,
          properties: {
            path: { type: "string", default: ".", $schema: "ignored", additionalProperties: true },
            archetype: { type: "string", enum: [...CHAT_AGENT_ARCHETYPES], default: "analyst" },
            options: { type: "object", properties: { limit: { type: "integer", default: 5 } } },
          },
        },
      },
    ],
    signal: new AbortController().signal,
  });
  const declarations =
    (request?.tools as Array<{ functionDeclarations: Array<{ parameters: unknown }> }>)[0]
      ?.functionDeclarations ?? [];
  assert.deepEqual(declarations[0]?.parameters, {
    type: "object",
    properties: {
      path: { type: "string" },
      archetype: { type: "string", enum: [...CHAT_AGENT_ARCHETYPES] },
      options: { type: "object", properties: { limit: { type: "integer" } } },
    },
  });
});

test("provider adapter registry enables only providers with an implemented swarm adapter", () => {
  assert.equal(supportsSwarmTools("anthropic"), true);
  assert.equal(supportsSwarmTools("google"), true);
  assert.equal(supportsSwarmTools("openai"), true);
  assert.equal(
    createSwarmToolTurnAdapter({ modelId: "gpt-6-luna", injectedApiKey: "fixture-openai-key" })
      ?.providerId,
    "openai"
  );
  assert.equal(
    createSwarmToolTurnAdapter({
      modelId: "custom-model",
      customModel: "vendor/tool-model",
      customProvider: "custom",
      injectedApiKey: "fixture-openrouter-key",
    })?.providerId,
    "custom"
  );
});

test("pre-aborted OpenAI-compatible and Gemini turns return aborted without issuing requests", async (context) => {
  let requestCount = 0;
  context.mock.method(globalThis, "fetch", async () => {
    requestCount += 1;
    throw new Error("A pre-aborted turn should never fetch.");
  });
  const signalController = new AbortController();
  signalController.abort(new DOMException("Cancelled", "AbortError"));
  const common = {
    messages: [{ role: "user" as const, content: "Check the workspace." }],
    systemPrompt: "Use tools.",
    tools: [tool],
    signal: signalController.signal,
  };
  const adapters = [
    createOpenAiCompatibleSwarmToolTurnAdapter({
      modelId: "gpt-6-luna",
      injectedApiKey: "fixture-openai-key",
    }),
    createGeminiSwarmToolTurnAdapter({
      modelId: "gemini-3.8-flash",
      injectedApiKey: "fixture-google-key",
    }),
  ];
  for (const adapter of adapters) {
    assert.ok(adapter);
    assert.deepEqual(await adapter.runToolTurn(common), {
      text: "",
      toolCalls: [],
      stopReason: "aborted",
      usage: null,
    });
  }
  assert.equal(requestCount, 0);
});

test("Gemini adapter preserves thoughtSignature across tool rounds and omits internal thought text", async (context) => {
  let capturedBody: Record<string, unknown> = {};
  context.mock.method(globalThis, "fetch", async (_input: unknown, init?: RequestInit) => {
    capturedBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    return new Response(
      JSON.stringify({
        candidates: [
          {
            finishReason: "STOP",
            content: {
              parts: [
                { thought: true, text: "Internal chain of thought" },
                {
                  thoughtSignature: "sig-round-2",
                  functionCall: {
                    id: "call-todo-2",
                    name: "read_file",
                    args: { path: "next.md" },
                  },
                },
                { text: "Breaking down step 2." },
              ],
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  });

  const adapter = createGeminiSwarmToolTurnAdapter({
    modelId: "gemini-3.5-flash-lite",
    injectedApiKey: "fixture-google-key",
    injectedBaseUrl: "https://1.1.1.1/v1beta",
  });
  assert.ok(adapter);
  const result = await adapter.runToolTurn({
    messages: [
      {
        role: "assistant",
        content: [
          {
            type: "tool_use",
            id: "call-todo-1",
            name: "read_file",
            input: { path: "prev.md" },
            thoughtSignature: "sig-round-1",
          },
        ],
      },
      {
        role: "user",
        content: [{ type: "tool_result", tool_use_id: "call-todo-1", content: "ok" }],
      },
    ],
    systemPrompt: "Use tools.",
    tools: [tool],
    signal: new AbortController().signal,
  });

  const contents = capturedBody["contents"] as Array<{ parts?: Array<Record<string, unknown>> }>;
  assert.deepEqual(contents[0]?.parts?.[0], {
    functionCall: { name: "read_file", id: "call-todo-1", args: { path: "prev.md" } },
    thoughtSignature: "sig-round-1",
  });
  assert.equal(result.text, "Breaking down step 2.");
  assert.deepEqual(result.toolCalls, [
    {
      id: "call-todo-2",
      name: "read_file",
      input: { path: "next.md" },
      thoughtSignature: "sig-round-2",
    },
  ]);
});

test("OpenAI-compatible adapter preserves reasoningContent across thinking tool rounds", async (context) => {
  let capturedBody: Record<string, unknown> = {};
  context.mock.method(globalThis, "fetch", async (_input: unknown, init?: RequestInit) => {
    capturedBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    return new Response(
      JSON.stringify({
        choices: [
          {
            finish_reason: "tool_calls",
            message: {
              content: "",
              reasoning_content: "DeepSeek round-2 chain",
              tool_calls: [
                {
                  id: "call-ds-2",
                  type: "function",
                  function: { name: "read_file", arguments: '{"path":"next.md"}' },
                },
              ],
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  });

  const adapter = createOpenAiCompatibleSwarmToolTurnAdapter({
    modelId: "deepseek-v4-pro",
    injectedApiKey: "fixture-deepseek-key",
    injectedBaseUrl: "https://1.1.1.1/v1",
  });
  assert.ok(adapter);
  const result = await adapter.runToolTurn({
    messages: [
      {
        role: "assistant",
        content: [
          {
            type: "tool_use",
            id: "call-ds-1",
            name: "read_file",
            input: { path: "prev.md" },
            reasoningContent: "DeepSeek round-1 chain",
          },
        ],
      },
      {
        role: "user",
        content: [{ type: "tool_result", tool_use_id: "call-ds-1", content: "ok" }],
      },
    ],
    systemPrompt: "Think carefully.",
    tools: [tool],
    signal: new AbortController().signal,
  });

  const sentMessages = capturedBody["messages"] as Array<Record<string, unknown>>;
  assert.equal(sentMessages[1]?.["reasoning_content"], "DeepSeek round-1 chain");
  assert.deepEqual(result.toolCalls, [
    {
      id: "call-ds-2",
      name: "read_file",
      input: { path: "next.md" },
      reasoningContent: "DeepSeek round-2 chain",
    },
  ]);
});
