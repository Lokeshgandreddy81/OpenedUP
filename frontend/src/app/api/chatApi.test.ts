import assert from "node:assert/strict";
import test from "node:test";
import { consumeChatStream } from "./chatApi";

function sseResponse(events: string[], headers?: HeadersInit): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      for (const event of events) controller.enqueue(encoder.encode(`${event}\n\n`));
      controller.close();
    },
  });
  return new Response(body, { headers });
}

function aiSdkChunk(type: string, fields: Record<string, unknown> = {}): string {
  return `data: ${JSON.stringify({ type, ...fields })}`;
}

test("uses authoritative completed content when it replaces a streamed draft", async () => {
  const deltas: string[] = [];
  const finalContent = '```sara-ui:composite\n{"type":"composite"}\n```';
  const content = await consumeChatStream(
    sseResponse([
      'event: token\ndata: {"delta":"unsupported draft"}',
      `event: done\ndata: ${JSON.stringify({ content: finalContent })}`,
    ]),
    (delta) => deltas.push(delta)
  );

  assert.deepEqual(deltas, ["unsupported draft"]);
  assert.equal(content, finalContent);
});

test("keeps the streamed text when a completion event has no final content", async () => {
  const content = await consumeChatStream(
    sseResponse(['event: token\ndata: {"delta":"answer"}', "event: done\ndata: {}"]),
    () => undefined
  );

  assert.equal(content, "answer");
});

test("accepts non-empty authoritative completion content when no token delta was sent", async () => {
  const finalContent = "The finalized answer arrived in the done event.";
  const content = await consumeChatStream(
    sseResponse([`event: done\ndata: ${JSON.stringify({ content: finalContent })}`]),
    () => undefined
  );

  assert.equal(content, finalContent);
});

test("finishes the Sara stream on its terminal event even if the response body stays open", async () => {
  let streamController!: ReadableStreamDefaultController<Uint8Array>;
  const response = new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        streamController = controller;
        controller.enqueue(
          new TextEncoder().encode(
            `event: token\ndata: ${JSON.stringify({ delta: "Complete answer." })}\n\nevent: done\ndata: ${JSON.stringify({ content: "Complete answer." })}\n\n`
          )
        );
      },
    })
  );

  const result = await Promise.race([
    consumeChatStream(response, () => undefined),
    new Promise<string>((resolve) => setTimeout(() => resolve("timed out"), 1_000)),
  ]);
  if (result === "timed out") streamController.close();
  assert.equal(result, "Complete answer.");
});

test("consumeChatStream rejects truncated Sara SSE streams without event: done", async () => {
  await assert.rejects(
    consumeChatStream(
      sseResponse(['event: token\ndata: {"delta":"Partial answer"}']),
      () => undefined
    ),
    /stream ended before completion/i
  );
});

function agUiEvent(type: string, fields: Record<string, unknown> = {}): string {
  return `data: ${JSON.stringify({ type, ...fields })}`;
}

function agUiRun(messageId = "assistant-1"): string[] {
  return [
    agUiEvent("RUN_STARTED", { threadId: "thread-1", runId: "run-1", protocolVersion: "1.0" }),
    agUiEvent("TEXT_MESSAGE_START", { messageId, role: "assistant" }),
    agUiEvent("TEXT_MESSAGE_CONTENT", { messageId, delta: "Hello " }),
    agUiEvent("TEXT_MESSAGE_CONTENT", { messageId, delta: "from AG-UI." }),
    agUiEvent("TEXT_MESSAGE_END", { messageId }),
    agUiEvent("RUN_FINISHED", { threadId: "thread-1", runId: "run-1" }),
  ];
}

test("consumes AG-UI 1.0 run and text events at the existing Sara stream boundary", async () => {
  const deltas: string[] = [];
  const events: string[] = [];
  const content = await consumeChatStream(
    sseResponse(agUiRun()),
    (delta) => deltas.push(delta),
    (event) => events.push(event.type)
  );

  assert.equal(content, "Hello from AG-UI.");
  assert.deepEqual(deltas, ["Hello ", "from AG-UI."]);
  assert.deepEqual(events, ["ag-ui", "ag-ui", "ag-ui", "ag-ui", "ag-ui", "ag-ui"]);
});

test("rejects AG-UI text events before RUN_STARTED and mismatched message IDs", async () => {
  await assert.rejects(
    consumeChatStream(
      sseResponse([agUiEvent("TEXT_MESSAGE_START", { messageId: "m1", role: "assistant" })]),
      () => undefined
    ),
    /Invalid AG-UI stream: the first event must be RUN_STARTED or RUN_ERROR/
  );

  const events = agUiRun();
  events[2] = agUiEvent("TEXT_MESSAGE_CONTENT", { messageId: "other", delta: "bad" });
  await assert.rejects(
    consumeChatStream(sseResponse(events), () => undefined),
    /currently open message/
  );
});

test("rejects AG-UI run ID changes and streams that end before RUN_FINISHED", async () => {
  const mismatchedRun = agUiRun();
  mismatchedRun[5] = agUiEvent("RUN_FINISHED", { threadId: "thread-1", runId: "run-2" });
  await assert.rejects(
    consumeChatStream(sseResponse(mismatchedRun), () => undefined),
    /run ID changed/
  );

  await assert.rejects(
    consumeChatStream(sseResponse(agUiRun().slice(0, 5)), () => undefined),
    /stream ended before RUN_FINISHED/
  );

  const mismatchedThread = agUiRun();
  mismatchedThread[5] = agUiEvent("RUN_FINISHED", { threadId: "thread-2", runId: "run-1" });
  await assert.rejects(
    consumeChatStream(sseResponse(mismatchedThread), () => undefined),
    /thread ID changed/
  );
});

test("surfaces AG-UI RUN_ERROR as a readable failure", async () => {
  await assert.rejects(
    consumeChatStream(
      sseResponse([agUiEvent("RUN_ERROR", { message: "The agent service is unavailable." })]),
      () => undefined
    ),
    /The agent service is unavailable/
  );
});

test("ignores unsupported AG-UI state and tool events without losing assistant text", async () => {
  const events = agUiRun();
  events.splice(
    5,
    0,
    agUiEvent("STATE_SNAPSHOT", { snapshot: { arbitrary: "state" } }),
    agUiEvent("TOOL_CALL_START", { toolCallId: "tool-1", toolCallName: "unsupported" })
  );
  const content = await consumeChatStream(sseResponse(events), () => undefined);

  assert.equal(content, "Hello from AG-UI.");
});

test("rejects a Sara SSE token mixed into an AG-UI run", async () => {
  const events = agUiRun();
  events.splice(2, 0, 'event: token\ndata: {"delta":"legacy"}');

  await assert.rejects(
    consumeChatStream(sseResponse(events), () => undefined),
    /Sara and AG-UI events cannot be mixed/
  );
});

test("does not report interrupted or cancelled AG-UI runs as completed answers", async () => {
  for (const [outcome, message] of [
    [
      {
        type: "interrupt",
        interrupts: [{ id: "approval", reason: "approval", message: "Approve?" }],
      },
      /needs more input/,
    ],
    [{ type: "cancelled" }, /stopped before completing/],
  ] as const) {
    const events = agUiRun();
    events[5] = agUiEvent("RUN_FINISHED", { threadId: "thread-1", runId: "run-1", outcome });
    await assert.rejects(
      consumeChatStream(sseResponse(events), () => undefined),
      message
    );
  }
});

test("consumes AI SDK UI text and validated Sara presentation data", async () => {
  const deltas: string[] = [];
  const payload = {
    type: "composite",
    title: "A useful explanation",
    blocks: [{ kind: "text", title: "First idea", body: "A validated Sara block." }],
    onClick: "must be stripped",
  };
  const content = await consumeChatStream(
    sseResponse(
      [
        aiSdkChunk("start", { messageId: "m1" }),
        aiSdkChunk("text-start", { id: "t1" }),
        aiSdkChunk("text-delta", { id: "t1", delta: "Here is the answer." }),
        aiSdkChunk("text-end", { id: "t1" }),
        aiSdkChunk("data-sara-presentation", { id: "visual-1", data: payload }),
        aiSdkChunk("finish"),
        "data: [DONE]",
      ],
      { "x-vercel-ai-ui-message-stream": "v1" }
    ),
    (delta) => deltas.push(delta)
  );

  assert.match(content, /Here is the answer\./);
  assert.match(content, /sara-ui:composite/);
  assert.match(content, /A validated Sara block\./);
  assert.doesNotMatch(content, /must be stripped|onClick/);
  assert.equal(deltas.join(""), content);
});

test("AI SDK UI invalid visual data degrades to readable text and ignores tools and reasoning", async () => {
  const deltas: string[] = [];
  const content = await consumeChatStream(
    sseResponse(
      [
        aiSdkChunk("start"),
        aiSdkChunk("reasoning-start", { id: "r1" }),
        aiSdkChunk("reasoning-delta", { id: "r1", delta: "private reasoning" }),
        aiSdkChunk("tool-input-available", { toolCallId: "t1", toolName: "runAnything", input: {} }),
        aiSdkChunk("text-start", { id: "t1" }),
        aiSdkChunk("text-delta", { id: "t1", delta: "Surrounding answer." }),
        aiSdkChunk("text-end", { id: "t1" }),
        aiSdkChunk("data-sara-presentation", {
          data: { type: "composite", title: "Invalid", blocks: [{ kind: "unknown" }] },
        }),
        aiSdkChunk("finish"),
        "data: [DONE]",
      ],
      { "x-vercel-ai-ui-message-stream": "v1" }
    ),
    (delta) => deltas.push(delta)
  );

  assert.match(content, /Surrounding answer\./);
  assert.match(content, /structured content was invalid/);
  assert.doesNotMatch(content, /private reasoning|runAnything/);
  assert.equal(deltas.join(""), content);
});

test("AI SDK UI reset-step replaces streamed draft text and rejects invalid chunk order", async () => {
  const replacements: string[] = [];
  const content = await consumeChatStream(
    sseResponse(
      [
        aiSdkChunk("start"),
        aiSdkChunk("start-step"),
        aiSdkChunk("text-start", { id: "draft" }),
        aiSdkChunk("text-delta", { id: "draft", delta: "discard this" }),
        aiSdkChunk("text-end", { id: "draft" }),
        aiSdkChunk("reset-step"),
        aiSdkChunk("start-step"),
        aiSdkChunk("text-start", { id: "final" }),
        aiSdkChunk("text-delta", { id: "final", delta: "Keep this." }),
        aiSdkChunk("text-end", { id: "final" }),
        aiSdkChunk("finish"),
        "data: [DONE]",
      ],
      { "x-vercel-ai-ui-message-stream": "v1" }
    ),
    () => undefined,
    (event) => {
      if (event.type === "ai-sdk-ui" && event.data.type === "reset-step") {
        replacements.push(String(event.data.content));
      }
    }
  );

  assert.equal(content, "Keep this.");
  assert.deepEqual(replacements, [""]);
  await assert.rejects(
    consumeChatStream(
      sseResponse(
        [aiSdkChunk("text-delta", { id: "missing", delta: "bad" }), aiSdkChunk("finish"), "data: [DONE]"],
        { "x-vercel-ai-ui-message-stream": "v1" }
      ),
      () => undefined
    ),
    /first message chunk must be start/
  );
});

test("AI SDK UI streams require finish and [DONE] and surface readable failures", async () => {
  const headers = { "x-vercel-ai-ui-message-stream": "v1" };
  await assert.rejects(
    consumeChatStream(sseResponse([aiSdkChunk("start"), aiSdkChunk("finish")], headers), () => undefined),
    /before finish and \[DONE\]/
  );
  await assert.rejects(
    consumeChatStream(
      sseResponse([aiSdkChunk("error", { errorText: "Provider unavailable." })], headers),
      () => undefined
    ),
    /Provider unavailable/
  );
});
