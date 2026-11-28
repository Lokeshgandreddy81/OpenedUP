import assert from "node:assert/strict";
import test from "node:test";
import { EvidenceLedger } from "./evidenceLedger.js";

test("ledger issues sequential deterministic IDs independently per specialist slot", () => {
  const ledger = new EvidenceLedger(100, () => 175);
  const first = ledger.register({
    slotIndex: 0,
    capabilityId: "workspace_files",
    toolName: "read_file",
    sourceLabel: "docs/plan.md",
    excerpt: "Plan evidence.",
    status: "ok",
  });
  const otherSlot = ledger.register({
    slotIndex: 1,
    capabilityId: "workspace_files",
    toolName: "read_file",
    sourceLabel: "docs/plan.md",
    excerpt: "Same shared result.",
    status: "ok",
  });
  const second = ledger.register({
    slotIndex: 0,
    capabilityId: "workspace_files",
    toolName: "search_files",
    sourceLabel: "docs",
    excerpt: "Search evidence.",
    status: "empty",
  });

  assert.equal(first.id, "ev_s0_1");
  assert.equal(otherSlot.id, "ev_s1_1");
  assert.equal(second.id, "ev_s0_2");
  assert.equal(first.capturedAtOffsetMs, 75);
  assert.equal(ledger.get("ev_s1_1")?.slotIndex, 1);
  assert.deepEqual(
    ledger.forSlot(0).map(({ id }) => id),
    ["ev_s0_1", "ev_s0_2"]
  );
});
