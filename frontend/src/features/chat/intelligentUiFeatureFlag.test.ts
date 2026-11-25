import test from "node:test";
import assert from "node:assert/strict";
import { resolveIntelligentUiV1Flag } from "./intelligentUiFeatureFlag.js";

test("intelligent_ui_v1 defaults off and reads the environment toggle", () => {
  assert.equal(resolveIntelligentUiV1Flag(undefined, null), false);
  assert.equal(resolveIntelligentUiV1Flag("false", null), false);
  assert.equal(resolveIntelligentUiV1Flag("true", null), true);
});

test("local storage override takes precedence for internal testing", () => {
  assert.equal(resolveIntelligentUiV1Flag("false", "true"), true);
  assert.equal(resolveIntelligentUiV1Flag("true", "false"), false);
  assert.equal(resolveIntelligentUiV1Flag("true", "other"), true);
});
