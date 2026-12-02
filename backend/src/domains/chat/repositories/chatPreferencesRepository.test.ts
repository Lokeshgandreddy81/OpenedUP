import assert from "node:assert/strict";
import test from "node:test";
import { openChatDatabase } from "../../../platform/database/chatDatabase.js";
import { ChatPreferencesRepository } from "./chatPreferencesRepository.js";

test("saved custom instructions are scoped to their owner", async () => {
  const db = openChatDatabase(":memory:");
  const repo = new ChatPreferencesRepository(db);

  try {
    await repo.save("owner-a", "Answer with British spelling.");
    const owner = await repo.get("owner-a");
    const stranger = await repo.get("owner-b");

    assert.equal(owner.customInstructions, "Answer with British spelling.");
    assert.equal(typeof owner.updatedAt, "number");
    assert.deepEqual(stranger, { customInstructions: "", updatedAt: null });
  } finally {
    db.close();
  }
});

test("saving again replaces the same owner's instructions instead of duplicating", async () => {
  const db = openChatDatabase(":memory:");
  const repo = new ChatPreferencesRepository(db);

  try {
    await repo.save("owner-a", "First preference.");
    const updated = await repo.save("owner-a", "Second preference.");

    assert.equal(updated.customInstructions, "Second preference.");
    assert.equal((await repo.get("owner-a")).customInstructions, "Second preference.");
    assert.equal((await repo.get("other-owner")).customInstructions, "");
  } finally {
    db.close();
  }
});
