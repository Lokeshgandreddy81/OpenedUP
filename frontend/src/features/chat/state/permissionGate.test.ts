import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPermissionDecisionPrompt,
  formatPermissionActionKindLabel,
  parseChatPermissionRequest,
  shouldAutoApprovePermission,
} from "./permissionGate";

test("parseChatPermissionRequest validates required fields and bounds optional details", () => {
  const parsed = parseChatPermissionRequest({
    type: "permission",
    id: "perm-1",
    title: "Overwrite Project Plan",
    actionKind: "project_mutation",
    target: "Studio Build",
    summary: "Updates 3 timeline phases.",
    details: ["Phase 1 -> Oct 12", "Phase 2 -> Nov 4"],
    sandboxScope: "workspace",
    effort: "High",
  });
  assert.deepEqual(parsed, {
    id: "perm-1",
    title: "Overwrite Project Plan",
    actionKind: "project_mutation",
    target: "Studio Build",
    summary: "Updates 3 timeline phases.",
    details: ["Phase 1 -> Oct 12", "Phase 2 -> Nov 4"],
    sandboxScope: "workspace",
    effort: "High",
  });

  assert.equal(parseChatPermissionRequest({ type: "status", summary: "noop" }), null);
  assert.equal(
    parseChatPermissionRequest({
      type: "permission",
      id: "bad/id",
      title: "X",
      actionKind: "project_mutation",
      target: "T",
      summary: "S",
    }),
    null
  );
  assert.equal(
    parseChatPermissionRequest({
      type: "permission",
      id: "perm-2",
      title: "X",
      actionKind: "unknown_kind",
      target: "T",
      summary: "S",
    }),
    null
  );
});

test("shouldAutoApprovePermission honors policy and per-thread approved action kinds", () => {
  const threadKinds = new Set(["project_mutation"] as const);
  assert.equal(shouldAutoApprovePermission("ask", threadKinds, "project_mutation"), true);
  assert.equal(shouldAutoApprovePermission("ask", threadKinds, "chapter_mutation"), false);
  assert.equal(shouldAutoApprovePermission("auto", new Set(), "bulk_mutation"), true);
});

test("formatPermissionActionKindLabel and buildPermissionDecisionPrompt produce crisp labels", () => {
  assert.equal(formatPermissionActionKindLabel("bulk_mutation"), "Bulk mutation");
  const request = {
    id: "perm-3",
    title: "Delete Chapter 4",
    actionKind: "chapter_mutation" as const,
    target: "Chapter 4",
    summary: "Permanently deletes chapter summary and notes.",
  };
  assert.match(buildPermissionDecisionPrompt(request, "approve_once"), /Approved \(once\)/);
  assert.match(buildPermissionDecisionPrompt(request, "approve_thread"), /for this thread/);
  assert.match(buildPermissionDecisionPrompt(request, "decline"), /^Declined/);
});
