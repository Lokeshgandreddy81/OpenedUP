import assert from "node:assert/strict";
import test from "node:test";
import { ConversationRepository } from "../../conversations/repositories/conversationRepository.js";
import { closeChatDatabase } from "../../../platform/database/chatDatabase.js";
import { resetDatabaseClientForTests } from "../../../platform/database/databaseClient.js";
import { compactConversation } from "./chat.controller.js";

function makeResponse() {
  const result: { status: number; body?: unknown } = { status: 200 };
  const response = {
    writableEnded: false,
    status(code: number) {
      result.status = code;
      return response;
    },
    json(body: unknown) {
      result.body = body;
      return response;
    },
    on() {
      return response;
    },
  };
  return { response, result };
}

test("compact endpoint rejects fewer than ten uncheckpointed messages before provider access", async () => {
  process.env["CHAT_DB_PATH"] = ":memory:";
  closeChatDatabase();
  resetDatabaseClientForTests();
  try {
    const repo = new ConversationRepository();
    const conversation = await repo.create("compact-owner", "Short chat", "gemini-3.8-flash");
    for (let index = 0; index < 9; index += 1) {
      await repo.appendMessage("compact-owner", conversation.id, {
        role: index % 2 ? ("assistant" as const) : ("user" as const),
        content: `turn-${index}`,
        status: "complete",
        metadata: {},
      });
    }
    const req = {
      principal: { uid: "compact-owner" },
      params: { id: conversation.id },
      body: { model: "gemini-3.8-flash", messages: [{ role: "user", content: "compact" }] },
      on() {
        return req;
      },
      aborted: false,
    };
    const { response, result } = makeResponse();
    await compactConversation(req as never, response as never);
    assert.equal(result.status, 400);
    assert.match(String((result.body as { error: string }).error), /more messages/);
  } finally {
    closeChatDatabase();
    resetDatabaseClientForTests();
    delete process.env["CHAT_DB_PATH"];
  }
});
