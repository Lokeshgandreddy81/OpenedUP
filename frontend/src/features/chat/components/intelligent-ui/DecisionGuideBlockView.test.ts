import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_SAVED_DECISIONS,
  readSavedDecisionHistory,
  writeSavedDecisionHistory,
  type SavedDecisionRecord,
} from "./DecisionGuideBlockView";

function memoryStorage(): Pick<Storage, "getItem" | "setItem"> {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

function record(index: number): SavedDecisionRecord {
  return {
    id: `decision-${index}`,
    guideTitle: "Choose a delivery approach",
    optionId: "core-team",
    optionTitle: "Core team",
    madeBy: "Maya Patel",
    reason: `Reason ${index}`,
    assumptions: ["Capacity remains available."],
    createdAt: index,
  };
}

test("decision history persists in the existing chat key without replacing calculator state", () => {
  const storage = memoryStorage();
  const guideKey = "user-a:chat-a:message-a:block-0";
  storage.setItem(guideKey, JSON.stringify({ values: { effort: "40" }, savedScenarios: [] }));

  writeSavedDecisionHistory(guideKey, [record(1)], storage);

  assert.deepEqual(readSavedDecisionHistory(guideKey, storage), [record(1)]);
  assert.deepEqual(JSON.parse(storage.getItem(guideKey)!), {
    values: { effort: "40" },
    savedScenarios: [],
    decisionHistory: [record(1)],
  });
  assert.deepEqual(readSavedDecisionHistory("user-a:chat-a:message-b:block-0", storage), []);
});

test("decision history tolerates malformed local state and keeps only the newest bounded records", () => {
  const storage = memoryStorage();
  assert.deepEqual(readSavedDecisionHistory("missing", storage), []);
  storage.setItem("broken", "not-json");
  assert.deepEqual(readSavedDecisionHistory("broken", storage), []);
  storage.setItem(
    "bad-records",
    JSON.stringify({ decisionHistory: [null, { id: "bad" }, { ...record(1), createdAt: 1e100 }] })
  );
  assert.deepEqual(readSavedDecisionHistory("bad-records", storage), []);

  const legacyRecord = { ...record(0) } as unknown as Record<string, unknown>;
  delete legacyRecord.madeBy;
  storage.setItem("legacy-record", JSON.stringify({ decisionHistory: [legacyRecord] }));
  assert.equal(readSavedDecisionHistory("legacy-record", storage)[0]?.madeBy, "");

  writeSavedDecisionHistory(
    "many",
    Array.from({ length: MAX_SAVED_DECISIONS + 3 }, (_, index) => record(index)),
    storage
  );
  const saved = readSavedDecisionHistory("many", storage);
  assert.equal(saved.length, MAX_SAVED_DECISIONS);
  assert.equal(saved[0]?.id, "decision-3");
  assert.equal(saved.at(-1)?.id, `decision-${MAX_SAVED_DECISIONS + 2}`);
});
