import assert from "node:assert/strict";
import test from "node:test";
import { loadPriorSwarmDigest } from "./priorSwarmDigest.js";

test("prior digest reload is conversation-scoped and bounds every persisted field", async () => {
  let requestedUserId = "";
  let requestedConversationId = "";
  const digest = await loadPriorSwarmDigest(
    {
      async get(userId, conversationId) {
        requestedUserId = userId;
        requestedConversationId = conversationId;
        return {
          messages: [
            {
              role: "assistant",
              metadata: {
                swarmState: {
                  digest: {
                    agreedDecisions: Array.from({ length: 8 }, (_, index) => ({
                      topic: `Topic ${index} ${"t".repeat(100)}`,
                      decision: `Decision ${index} ${"d".repeat(300)}`,
                    })),
                    agentTakeaways: Array.from({ length: 6 }, (_, index) => ({
                      title: `Agent ${index} ${"a".repeat(150)}`,
                      archetype: "analyst",
                      decisionAxis: "axis".repeat(40),
                      confidence: "high",
                      takeaway: `Takeaway ${index} ${"f".repeat(220)}`,
                    })),
                    unresolvedCaveats: Array.from(
                      { length: 8 },
                      (_, index) => `Caveat ${index} ${"c".repeat(200)}`
                    ),
                  },
                },
              },
            },
          ],
        };
      },
    },
    "authenticated-user-1",
    "conversation-1"
  );
  assert.equal(requestedUserId, "authenticated-user-1");
  assert.equal(requestedConversationId, "conversation-1");
  assert.equal(digest?.agreedDecisions.length, 6);
  assert.equal(digest?.agreedDecisions[0]?.topic.length, 80);
  assert.equal(digest?.agreedDecisions[0]?.decision.length, 240);
  assert.equal(digest?.agentTakeaways.length, 4);
  assert.equal(digest?.agentTakeaways[0]?.title.length, 100);
  assert.equal(digest?.agentTakeaways[0]?.decisionAxis?.length, 80);
  assert.equal(digest?.agentTakeaways[0]?.takeaway.length, 180);
  assert.equal(digest?.unresolvedCaveats.length, 4);
  assert.equal(digest?.unresolvedCaveats[0]?.length, 160);
});

test("pre-C5 assistant messages and unauthenticated reads do not inject a digest", async () => {
  let reads = 0;
  const reader = {
    async get() {
      reads += 1;
      return { messages: [{ role: "assistant", metadata: { swarmState: { agents: [] } } }] };
    },
  };
  assert.equal(await loadPriorSwarmDigest(reader, "user-1", "conversation-1"), undefined);
  assert.equal(await loadPriorSwarmDigest(reader, undefined, "conversation-1"), undefined);
  assert.equal(reads, 1);
});
