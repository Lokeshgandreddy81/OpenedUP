import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { MODEL_REGISTRY } from "@charan-interiors/contracts";
import { generateComparisonWorkspace } from "../application/comparisonGeneration.js";
import { generateMultiProviderChat } from "./llm.service.js";

type FakeReply = {
  status?: number;
  body: unknown;
  delayMs?: number;
};

const validPayload = {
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

function candidate(text: string): FakeReply {
  return {
    body: { candidates: [{ content: { role: "model", parts: [{ text }] } }] },
  };
}

async function fakeGoogleServer(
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
    const reply = replies.shift() ?? candidate("Plain table fallback");
    if (reply.delayMs) await new Promise((resolve) => setTimeout(resolve, reply.delayMs));
    if (response.destroyed || response.writableEnded) return;
    response.statusCode = reply.status ?? 200;
    response.setHeader("content-type", "application/json");
    response.end(JSON.stringify(reply.body));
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

async function compare(baseUrl: string, key = "local-test-google-key-never-logged") {
  return generateComparisonWorkspace({
    messages: [{ role: "user", content: "Compare option A vs option B." }],
    systemInstruction: "Be concise.",
    requestParams: {
      modelId: "gemini-3.8-flash",
      injectedApiKey: key,
      injectedBaseUrl: baseUrl,
      allowLocalHttpForTests: true,
    },
    enabled: true,
    timeoutMs: 15_000,
    generate: generateMultiProviderChat,
  });
}

function payloadOf(content: string): Record<string, unknown> {
  const json = content.match(/```sara-ui:table\n([\s\S]*?)\n```/)?.[1];
  assert.ok(json);
  return JSON.parse(json) as Record<string, unknown>;
}

test("real Google adapter sends JSON MIME and the catalog upstream model ID", async () => {
  await fakeGoogleServer([candidate(JSON.stringify(validPayload))], async (baseUrl, requests) => {
    const result = await compare(baseUrl);
    assert.equal(result?.valid, true);
    assert.equal(result?.repairs, 0);
    assert.equal(payloadOf(result!.content).title, "A and B");
    assert.equal(requests.length, 1);
    const catalogModel = MODEL_REGISTRY["gemini-3.8-flash"]!;
    assert.ok(catalogModel.id.includes("."));
    assert.match(catalogModel.upstreamModelId, /-/);
    assert.match(
      new URL(requests[0]!.url).pathname,
      new RegExp(`/models/${catalogModel.upstreamModelId}:generateContent$`)
    );
    const generationConfig = requests[0]!.body.generationConfig as Record<string, unknown>;
    assert.equal(generationConfig.responseMimeType, "application/json");
    const systemInstruction = requests[0]!.body.systemInstruction as {
      parts: Array<{ text: string }>;
    };
    assert.match(
      systemInstruction.parts.map((part) => part.text).join("\n"),
      /Return valid JSON only/
    );
  });
});

test("Google adapter accepts JSON wrapped in markdown fences", async () => {
  await fakeGoogleServer(
    [candidate(`\`\`\`json\n${JSON.stringify(validPayload)}\n\`\`\``)],
    async (baseUrl) => {
      const result = await compare(baseUrl);
      assert.equal(result?.valid, true);
      assert.equal(result?.repairs, 0);
    }
  );
});

test("truncated Google JSON repairs once to a valid comparison", async () => {
  await fakeGoogleServer(
    [candidate('{"type":"comparison_table"'), candidate(JSON.stringify(validPayload))],
    async (baseUrl, requests) => {
      const result = await compare(baseUrl);
      assert.equal(result?.valid, true);
      assert.equal(result?.repairs, 1);
      assert.equal(requests.length, 2);
    }
  );
});

test("Google 429 ends in a readable plain-table fallback", async () => {
  await fakeGoogleServer(
    [
      { status: 429, body: { error: { message: "rate limited" } } },
      candidate("| Option | Detail |\n|---|---|\n| A | Plain response |"),
    ],
    async (baseUrl, requests) => {
      const result = await compare(baseUrl);
      assert.equal(result?.valid, false);
      assert.match(result?.content ?? "", /Plain response/);
      assert.equal(requests.length, 2);
    }
  );
});

test("Google 503 retries once and returns the recovered structured comparison", async () => {
  await fakeGoogleServer(
    [
      { status: 503, body: { error: { message: "temporary outage" } } },
      candidate(JSON.stringify(validPayload)),
    ],
    async (baseUrl, requests) => {
      const result = await compare(baseUrl);
      assert.equal(result?.valid, true);
      assert.equal(requests.length, 2);
    }
  );
});

test("Google request slower than 15 seconds aborts and falls back without waiting indefinitely", async () => {
  const startedAt = Date.now();
  await fakeGoogleServer(
    [
      { delayMs: 15_500, body: { candidates: [] } },
      candidate("| Option | Detail |\n|---|---|\n| A | Slow provider fallback |"),
    ],
    async (baseUrl, requests) => {
      const result = await compare(baseUrl);
      assert.equal(result?.valid, false);
      assert.match(result?.content ?? "", /Slow provider fallback/);
      assert.equal(requests.length, 2);
      assert.ok(Date.now() - startedAt < 15_500);
    }
  );
});

test("Google empty candidates fall back to readable text", async () => {
  await fakeGoogleServer(
    [
      { body: { candidates: [] } },
      candidate("| Option | Detail |\n|---|---|\n| A | Empty response fallback |"),
    ],
    async (baseUrl) => {
      const result = await compare(baseUrl);
      assert.equal(result?.valid, false);
      assert.match(result?.content ?? "", /Empty response fallback/);
    }
  );
});

test("Google safety block falls back to readable text", async () => {
  await fakeGoogleServer(
    [
      {
        body: {
          promptFeedback: { blockReason: "SAFETY" },
          candidates: [{ finishReason: "SAFETY" }],
        },
      },
      candidate("| Option | Detail |\n|---|---|\n| A | Safety fallback |"),
    ],
    async (baseUrl) => {
      const result = await compare(baseUrl);
      assert.equal(result?.valid, false);
      assert.match(result?.content ?? "", /Safety fallback/);
    }
  );
});

test("Google wire logs never contain the injected test credential", async () => {
  const key = "local-wire-test-credential-never-print";
  const logPath = process.env.LOG_FILE || "/tmp/shoebox.log";
  await fakeGoogleServer([candidate(JSON.stringify(validPayload))], async (baseUrl) => {
    const result = await compare(baseUrl, key);
    assert.equal(result?.valid, true);
  });
  await new Promise((resolve) => setTimeout(resolve, 25));
  const logText = await readFile(logPath, "utf8").catch(() => "");
  assert.equal(logText.includes(key), false, "provider logs must omit the injected credential");
});
