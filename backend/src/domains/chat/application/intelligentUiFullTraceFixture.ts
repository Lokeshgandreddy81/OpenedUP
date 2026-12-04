import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { openChatDatabase } from "../../../platform/database/chatDatabase.js";
import { ConversationRepository } from "../../conversations/repositories/conversationRepository.js";
import { processChat } from "./chat.service.js";

const comparisonPayload = {
  type: "comparison_table",
  title: "Course choice",
  columns: [
    { key: "price", header: "Price" },
    { key: "quality", header: "Quality" },
  ],
  rows: [
    { criterion: "Alpha", price: 20, quality: "High" },
    { criterion: "Beta", price: 30, quality: "Excellent" },
  ],
  criteria: [
    { id: "price", name: "Price", weight: 5, direction: "lower" },
    { id: "quality", name: "Quality", weight: 1, direction: "higher" },
  ],
  cells: [
    { optionId: "Alpha", criterionId: "price", value: 20, score: 8 },
    { optionId: "Alpha", criterionId: "quality", value: "High", score: 4 },
    { optionId: "Beta", criterionId: "price", value: 30, score: 5 },
    { optionId: "Beta", criterionId: "quality", value: "Excellent", score: 9 },
  ],
  evidence: [],
  recommendation: { optionId: "Alpha", rationale: "A better weighted fit." },
};

const scenario = process.argv[2];
const prompt =
  scenario === "near-miss"
    ? "Explain whether to use TCP or UDP historically."
    : scenario === "sourced"
      ? "Compare Alpha and Beta using https://www.tosara.in/ as source."
      : "Compare Alpha and Beta for price and quality.";
const sourcedPayload = {
  ...comparisonPayload,
  cells: comparisonPayload.cells.map((cell, index) =>
    index === 0 ? { ...cell, evidenceIds: ["supplied-source-1"] } : cell
  ),
  evidence: [
    {
      id: "supplied-source-1",
      claim: "User supplied this source URL for the comparison.",
      source: "Fixture supplied source",
      url: "https://www.tosara.in/",
      confidence: "high",
    },
  ],
};
const replies =
  scenario === "valid"
    ? [`\`\`\`sara-ui:table\n${JSON.stringify(comparisonPayload)}\n\`\`\``]
    : scenario === "sourced"
      ? [`\`\`\`sara-ui:table\n${JSON.stringify(sourcedPayload)}\n\`\`\``]
      : scenario === "near-miss"
        ? ["TCP and UDP developed for different networking needs over time."]
        : [
            "```sara-ui:table\n{not-json\n```",
            "```sara-ui:table\n{not-json\n```",
            "| Option | Detail |\n|---|---|\n| Alpha | Always invalid fallback |\n| Beta | Plain table |",
          ];
const providerRequests: Array<{ url: string; body: Record<string, unknown> }> = [];
const providerServer: Server = createServer(async (request, response) => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;
  if (JSON.stringify(body.systemInstruction ?? "").includes("Sara's request coordinator")) {
    response.setHeader("content-type", "application/json");
    response.end(
      JSON.stringify({
        candidates: [{ content: { role: "model", parts: [{ text: '{"mode":"direct"}' }] } }],
      })
    );
    return;
  }
  providerRequests.push({ url: String(request.url), body });
  const text =
    scenario === "always-invalid"
      ? "```sara-ui:table\n{not-json\n```"
      : (replies.shift() ?? "Plain response from local provider fixture.");
  response.setHeader("content-type", "application/json");
  response.end(JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ text }] } }] }));
});

function closeServer(server: Server): Promise<void> {
  server.closeAllConnections();
  return new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve()))
  );
}

try {
  assert.ok(["valid", "near-miss", "always-invalid", "sourced"].includes(scenario ?? ""));
  process.env.NODE_ENV = "test";
  await new Promise<void>((resolve) => providerServer.listen(0, "127.0.0.1", resolve));
  const address = providerServer.address();
  assert.ok(address && typeof address === "object");
  const baseUrl = `http://127.0.0.1:${address.port}/v1beta`;
  const result = await processChat(
    {
      model: "gemini-3.8-flash",
      messages: [{ role: "user", content: prompt }],
    },
    {
      userId: "full-trace-user",
      injectedApiKey: "fixture-token",
      injectedBaseUrl: baseUrl,
      allowLocalHttpForTests: true,
    }
  );

  const db = openChatDatabase(":memory:");
  let reopenedContent: string | undefined;
  try {
    const repository = new ConversationRepository(db);
    const conversation = await repository.create(
      "full-trace-user",
      "Full trace",
      "gemini-3.8-flash"
    );
    await repository.appendMessage("full-trace-user", conversation.id, {
      id: "full-trace-user-message",
      role: "user",
      content: prompt,
      status: "complete",
      metadata: {},
    });
    await repository.appendMessage("full-trace-user", conversation.id, {
      id: "full-trace-assistant-message",
      role: "assistant",
      content: result.content,
      status: "complete",
      metadata: {},
    });
    reopenedContent = (await repository.get("full-trace-user", conversation.id))?.messages.at(
      -1
    )?.content;
  } finally {
    db.close();
    await closeServer(providerServer);
  }

  assert.equal(reopenedContent, result.content);
  const firstRequest = providerRequests[0];
  const generationConfig = firstRequest?.body.generationConfig as
    Record<string, unknown> | undefined;
  process.stdout.write(
    `${JSON.stringify({
      scenario,
      content: reopenedContent,
      requestCount: providerRequests.length,
      upstreamModelPath: firstRequest?.url,
      adaptivePrompt: JSON.stringify(firstRequest?.body.systemInstruction ?? "").includes(
        "<adaptive_intelligent_ui>"
      ),
      jsonMime: generationConfig?.responseMimeType === "application/json",
    })}\n`
  );
} catch {
  if (providerServer.listening) await closeServer(providerServer).catch(() => undefined);
  process.stderr.write("Full-trace fixture failed.\n");
  process.exitCode = 1;
}
