import assert from "node:assert/strict";
import test from "node:test";
import { applyChatProgressEvent, isComparisonWorkspaceStage } from "./thinkingProgress.js";

test("comparison workspace progress stages keep the loading skeleton visible until fallback or ready", () => {
  let progress = applyChatProgressEvent(null, {
    type: "status",
    summary: "Building comparison workspace",
  });
  assert.equal(isComparisonWorkspaceStage(progress), true);

  progress = applyChatProgressEvent(progress, {
    type: "status",
    summary: "Checking comparison format",
  });
  assert.equal(isComparisonWorkspaceStage(progress), true);

  progress = applyChatProgressEvent(progress, {
    type: "status",
    summary: "Repairing comparison format",
  });
  assert.equal(isComparisonWorkspaceStage(progress), true);

  progress = applyChatProgressEvent(progress, {
    type: "status",
    summary: "Switching to a text comparison",
  });
  assert.equal(isComparisonWorkspaceStage(progress), false);

  progress = applyChatProgressEvent(progress, {
    type: "status",
    summary: "Comparison workspace ready",
  });
  assert.equal(isComparisonWorkspaceStage(progress), false);
});
