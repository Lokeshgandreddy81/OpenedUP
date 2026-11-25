import assert from "node:assert/strict";
import test from "node:test";
import { openChatDatabase } from "../../../platform/database/chatDatabase.js";
import { ConversationRepository } from "../../conversations/repositories/conversationRepository.js";
import { processChat } from "./chat.service.js";

const comparisonPayload = {
  type: "comparison_table",
  title: "A and B",
  columns: [{ key: "price", header: "Price" }],
  rows: [
    { criterion: "A", price: "$10" },
    { criterion: "B", price: "$12" },
  ],
  criteria: [{ id: "price", name: "Price", weight: 5, direction: "lower" }],
  cells: [
    { optionId: "A", criterionId: "price", value: "$10", score: 8 },
    { optionId: "B", criterionId: "price", value: "$12", score: 6 },
  ],
  evidence: [],
  recommendation: { optionId: "A", rationale: "Lower listed price." },
};

const environmentKeys = [
  "INTELLIGENT_UI_V1",
  "INTELLIGENT_UI_V1_USER_IDS",
  "INTELLIGENT_UI_V1_PROVIDERS",
  "INTELLIGENT_UI_V1_MODELS",
  "INTELLIGENT_UI_V1_TIMEOUT_MS",
] as const;

test("real chat dispatcher gates, repairs, falls back, and maps dot catalog IDs upstream", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  process.env.INTELLIGENT_UI_V1 = "true";
  process.env.INTELLIGENT_UI_V1_USER_IDS = "test-user";
  process.env.INTELLIGENT_UI_V1_PROVIDERS = "anthropic";
  process.env.INTELLIGENT_UI_V1_MODELS = "anthropic:claude-sonnet-5.5";
  process.env.INTELLIGENT_UI_V1_TIMEOUT_MS = "100";

  const replies: Array<string | "timeout"> = [
    JSON.stringify(comparisonPayload),
    "not-json",
    JSON.stringify(comparisonPayload),
    "not-json",
    "not-json",
    "not-json",
    "| Option | Price |\n|---|---|\n| A | $10 |\n| B | $12 |",
    "timeout",
    "Plain timeout fallback",
  ];
  const requests: Array<{ model: string; body: Record<string, unknown> }> = [];
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    requests.push({
      model: String(body.model),
      body,
    });
    const reply = replies.shift() ?? "Plain reply";
    if (reply === "timeout") {
      return await new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("mock request aborted")), {
          once: true,
        });
      });
    }
    return new Response(
      JSON.stringify({ content: [{ type: "text", text: reply }], stop_reason: "end_turn" }),
      { headers: { "Content-Type": "application/json" } }
    );
  });

  const invoke = () =>
    processChat(
      {
        model: "claude-sonnet-5.5",
        messages: [{ role: "user", content: "Compare option A vs option B." }],
      },
      { userId: "test-user", injectedApiKey: "fixture-only-token" }
    );

  const valid = await invoke();
  assert.match(valid.content, /sara-ui:table/);
  assert.equal(requests[0]?.model, "claude-sonnet-5-5");
  assert.match(String(requests[0]?.body.system), /Return valid JSON only/);

  const repaired = await invoke();
  assert.match(repaired.content, /sara-ui:table/);
  assert.equal(requests.length, 3);

  const fallback = await invoke();
  assert.equal(fallback.content, "| Option | Price |\n|---|---|\n| A | $10 |\n| B | $12 |");
  assert.doesNotMatch(fallback.content, /sara-ui:table/);
  assert.equal(requests.length, 7);

  const db = openChatDatabase(":memory:");
  try {
    const repository = new ConversationRepository(db);
    const conversation = await repository.create("test-user", "Fallback table", "claude-sonnet-5.5");
    await repository.appendMessage("test-user", conversation.id, {
      id: "fallback-result",
      role: "assistant",
      content: fallback.content,
      status: "complete",
      metadata: {},
    });
    const reopened = await repository.get("test-user", conversation.id);
    assert.equal(reopened?.messages[0]?.content, fallback.content);
  } finally {
    db.close();
  }

  const timedOut = await invoke();
  assert.equal(timedOut.content, "Plain timeout fallback");
  assert.equal(requests.length, 9);
});

test("each failed server gate dispatches normal generation without visual fields", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });
  const requests: Array<Record<string, unknown>> = [];
  t.mock.method(globalThis, "fetch", async (_input: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    requests.push(body);
    return new Response(
      JSON.stringify({ content: [{ type: "text", text: "Normal comparison answer." }] }),
      { headers: { "Content-Type": "application/json" } }
    );
  });

  const cases = [
    { INTELLIGENT_UI_V1: "false" },
    { INTELLIGENT_UI_V1_USER_IDS: "someone-else" },
    { INTELLIGENT_UI_V1_PROVIDERS: "google" },
    { INTELLIGENT_UI_V1_MODELS: "anthropic:claude-haiku-5.5" },
  ];
  for (const failingGate of cases) {
    process.env.INTELLIGENT_UI_V1 = "true";
    process.env.INTELLIGENT_UI_V1_USER_IDS = "test-user";
    process.env.INTELLIGENT_UI_V1_PROVIDERS = "anthropic";
    process.env.INTELLIGENT_UI_V1_MODELS = "anthropic:claude-sonnet-5.5";
    Object.assign(process.env, failingGate);
    const response = await processChat(
      {
        model: "claude-sonnet-5.5",
        messages: [{ role: "user", content: "Compare option A vs option B." }],
      },
      { userId: "test-user", injectedApiKey: "fixture-only-token" }
    );
    assert.equal(response.content, "Normal comparison answer.");
    assert.doesNotMatch(response.content, /sara-ui:table/);
    const request = requests.at(-1)!;
    assert.doesNotMatch(String(request.system), /Return valid JSON only/);
  }
  assert.equal(requests.length, 4);
});
