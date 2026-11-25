import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import test from "node:test";
import { MODEL_REGISTRY } from "@charan-interiors/contracts";
import { openChatDatabase } from "../../../platform/database/chatDatabase.js";
import { ConversationRepository } from "../../conversations/repositories/conversationRepository.js";
import { processChat, processChatStream } from "./chat.service.js";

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
  "INTELLIGENT_UI_ADAPTIVE",
  "INTELLIGENT_UI_ADAPTIVE_USER_IDS",
  "INTELLIGENT_UI_ADAPTIVE_PROVIDERS",
  "INTELLIGENT_UI_ADAPTIVE_MODELS",
] as const;

type FakeReply = { text: string; delayMs?: number };

async function withGoogleServer(
  replies: FakeReply[],
  run: (
    baseUrl: string,
    requests: Array<{ url: string; body: Record<string, unknown> }>
  ) => Promise<void>
): Promise<void> {
  const requests: Array<{ url: string; body: Record<string, unknown> }> = [];
  const server: Server = createServer(async (request, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;
    requests.push({ url: `http://${request.headers.host}${request.url}`, body });
    const reply = replies.shift() ?? { text: "Normal comparison answer." };
    const send = () => {
      if (response.destroyed || response.writableEnded) return;
      const candidate = {
        candidates: [{ content: { role: "model", parts: [{ text: reply.text }] } }],
      };
      response.setHeader("content-type", "application/json");
      response.end(JSON.stringify(candidate));
    };
    if (reply.delayMs) {
      const timer = setTimeout(send, reply.delayMs);
      request.socket.once("close", () => clearTimeout(timer));
    } else send();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  try {
    await run(`http://127.0.0.1:${address.port}/v1beta`, requests);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
  }
}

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
  process.env.INTELLIGENT_UI_V1_PROVIDERS = "google";
  process.env.INTELLIGENT_UI_V1_MODELS = "google:gemini-3.8-flash";
  process.env.INTELLIGENT_UI_V1_TIMEOUT_MS = "100";

  const replies: FakeReply[] = [
    { text: JSON.stringify(comparisonPayload) },
    { text: "not-json" },
    { text: JSON.stringify(comparisonPayload) },
    { text: "not-json" },
    { text: "not-json" },
    { text: "not-json" },
    { text: "| Option | Price |\n|---|---|\n| A | $10 |\n| B | $12 |" },
    { text: "unused delayed response", delayMs: 500 },
    { text: "Plain timeout fallback" },
  ];

  await withGoogleServer(replies, async (baseUrl, requests) => {
    const invoke = () =>
      processChat(
        {
          model: "gemini-3.8-flash",
          messages: [{ role: "user", content: "Compare option A vs option B." }],
        },
        {
          userId: "test-user",
          injectedApiKey: "fixture-only-token",
          injectedBaseUrl: baseUrl,
          allowLocalHttpForTests: true,
        }
      );

    const valid = await invoke();
    assert.match(valid.content, /sara-ui:table/);
    const catalogModel = MODEL_REGISTRY["gemini-3.8-flash"]!;
    assert.match(requests[0]?.url ?? "", new RegExp(`/models/${catalogModel.upstreamModelId}:generateContent$`));
    assert.match(
      JSON.stringify(requests[0]?.body.systemInstruction),
      /Return valid JSON only/
    );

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
      const conversation = await repository.create("test-user", "Fallback table", "gemini-3.8-flash");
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
});

test("real chat dispatcher produces a workspace for the production Gemini Flash-Lite model", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  process.env.INTELLIGENT_UI_V1 = "true";
  process.env.INTELLIGENT_UI_V1_USER_IDS = "*";
  process.env.INTELLIGENT_UI_V1_PROVIDERS = "google";
  process.env.INTELLIGENT_UI_V1_MODELS = "google:gemini-3.5-flash-lite";

  await withGoogleServer([{ text: JSON.stringify(comparisonPayload) }], async (baseUrl, requests) => {
    const response = await processChat(
      {
        model: "gemini-3.5-flash-lite",
        messages: [
          {
            role: "user",
            content:
              "Help me decide whether to buy an electric car or keep my petrol car. Compare total cost, reliability, environmental impact, and convenience.",
          },
        ],
      },
      {
        userId: "test-user",
        injectedApiKey: "fixture-only-token",
        injectedBaseUrl: baseUrl,
        allowLocalHttpForTests: true,
      }
    );

    assert.match(response.content, /sara-ui:table/);
    const catalogModel = MODEL_REGISTRY["gemini-3.5-flash-lite"]!;
    assert.match(
      requests[0]?.url ?? "",
      new RegExp(`/models/${catalogModel.upstreamModelId}:generateContent$`)
    );
    assert.equal(requests.length, 1);
  });
});

test("adaptive presentation prompt is absent by default and added for an exact allowlisted model", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  const compositeAnswer = [
    "```sara-ui:composite",
    JSON.stringify({
      type: "composite",
      title: "Event loop",
      blocks: [{ kind: "steps", steps: [{ title: "Queue", body: "Schedule the task." }, { title: "Run", body: "Process it when ready." }] }],
    }),
    "```",
  ].join("\n");

  process.env.INTELLIGENT_UI_ADAPTIVE = "false";
  await withGoogleServer([{ text: compositeAnswer }, { text: compositeAnswer }], async (baseUrl, requests) => {
    const invoke = () =>
      processChat(
        {
          model: "gemini-3.8-flash",
          messages: [{ role: "user", content: "Explain how JavaScript handles an async task." }],
        },
        {
          userId: "adaptive-test-user",
          injectedApiKey: "fixture-only-token",
          injectedBaseUrl: baseUrl,
          allowLocalHttpForTests: true,
        }
      );

    const off = await invoke();
    assert.match(off.content, /sara-ui:composite/);
    assert.doesNotMatch(JSON.stringify(requests[0]?.body.systemInstruction), /<adaptive_intelligent_ui>/);

    process.env.INTELLIGENT_UI_ADAPTIVE = "true";
    process.env.INTELLIGENT_UI_ADAPTIVE_USER_IDS = "adaptive-test-user";
    process.env.INTELLIGENT_UI_ADAPTIVE_PROVIDERS = "google";
    process.env.INTELLIGENT_UI_ADAPTIVE_MODELS = "google:gemini-3.8-flash";
    const on = await invoke();
    assert.match(on.content, /sara-ui:composite/);
    assert.match(JSON.stringify(requests[1]?.body.systemInstruction), /<adaptive_intelligent_ui>/);
    assert.equal(requests.length, 2);
  });
});

test("streaming chat receives adaptive guidance only for an allowlisted model", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  process.env.INTELLIGENT_UI_ADAPTIVE = "true";
  process.env.INTELLIGENT_UI_ADAPTIVE_USER_IDS = "adaptive-stream-user";
  process.env.INTELLIGENT_UI_ADAPTIVE_PROVIDERS = "google";
  process.env.INTELLIGENT_UI_ADAPTIVE_MODELS = "google:gemini-3.8-flash";
  const compositeAnswer = `\`\`\`sara-ui:composite\n${JSON.stringify({
    type: "composite",
    title: "Async event loop",
    blocks: [{ kind: "steps", steps: [{ title: "Queue", body: "Schedule work." }, { title: "Run", body: "Process work." }] }],
  })}\n\`\`\``;

  const requests: Array<{ url: string; body: Record<string, unknown> }> = [];
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    requests.push({
      url: input instanceof Request ? input.url : String(input),
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    });
    return new Response(
      `data: ${JSON.stringify({
        candidates: [{ content: { role: "model", parts: [{ text: compositeAnswer }] } }],
      })}\n\n`,
      { headers: { "content-type": "text/event-stream" } }
    );
  });

  const deltas: string[] = [];
  const response = await processChatStream(
    {
      model: "gemini-3.8-flash",
      messages: [{ role: "user", content: "Explain the JavaScript async event loop." }],
    },
    {
      userId: "adaptive-stream-user",
      injectedApiKey: "fixture-only-token",
      injectedBaseUrl: "https://1.1.1.1/v1beta",
    },
    (delta) => deltas.push(delta)
  );

  assert.match(response.content, /sara-ui:composite/);
  assert.ok(deltas.join("").includes("sara-ui:composite"));
  assert.match(String(requests[0]?.url), /:streamGenerateContent/);
  assert.match(JSON.stringify(requests[0]?.body.systemInstruction), /<adaptive_intelligent_ui>/);
});

test("each failed server gate dispatches normal generation without visual fields", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });
  const cases = [
    { INTELLIGENT_UI_V1: "false" },
    { INTELLIGENT_UI_V1_USER_IDS: "someone-else" },
    { INTELLIGENT_UI_V1_PROVIDERS: "anthropic" },
    { INTELLIGENT_UI_V1_MODELS: "anthropic:claude-haiku-5.5" },
  ];
  await withGoogleServer(
    Array.from({ length: cases.length }, () => ({ text: "Normal comparison answer." })),
    async (baseUrl, requests) => {
      for (const failingGate of cases) {
        process.env.INTELLIGENT_UI_V1 = "true";
        process.env.INTELLIGENT_UI_V1_USER_IDS = "test-user";
        process.env.INTELLIGENT_UI_V1_PROVIDERS = "google";
        process.env.INTELLIGENT_UI_V1_MODELS = "google:gemini-3.8-flash";
        Object.assign(process.env, failingGate);
        const response = await processChat(
          {
            model: "gemini-3.8-flash",
            messages: [{ role: "user", content: "Compare option A vs option B." }],
          },
          {
            userId: "test-user",
            injectedApiKey: "fixture-only-token",
            injectedBaseUrl: baseUrl,
            allowLocalHttpForTests: true,
          }
        );
        assert.equal(response.content, "Normal comparison answer.");
        assert.doesNotMatch(response.content, /sara-ui:table/);
        const request = requests.at(-1)!;
        assert.doesNotMatch(JSON.stringify(request.body.systemInstruction), /Return valid JSON only/);
      }
      assert.equal(requests.length, 4);
    }
  );
});
