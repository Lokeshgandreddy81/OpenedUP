import assert from "node:assert/strict";
import test from "node:test";
import { consumeChatStream } from "./chatApi";

function sseResponse(events: string[]): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      for (const event of events) controller.enqueue(encoder.encode(`${event}\n\n`));
      controller.close();
    },
  });
  return new Response(body);
}

test("uses authoritative completed content when it replaces a streamed draft", async () => {
  const deltas: string[] = [];
  const finalContent = "```sara-ui:composite\n{\"type\":\"composite\"}\n```";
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
    sseResponse(['event: token\ndata: {"delta":"answer"}', 'event: done\ndata: {}']),
    () => undefined
  );

  assert.equal(content, "answer");
});
