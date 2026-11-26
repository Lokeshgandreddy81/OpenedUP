import test from "node:test";
import assert from "node:assert/strict";
import {
  INTELLIGENT_UI_V1_STORAGE_KEY,
  isIntelligentUiV1Enabled,
  resolveIntelligentUiV1Flag,
} from "./intelligentUiFeatureFlag.js";

test("intelligent_ui_v1 defaults on and respects the environment kill-switch", () => {
  assert.equal(resolveIntelligentUiV1Flag(undefined), true);
  assert.equal(resolveIntelligentUiV1Flag("false"), false);
  assert.equal(resolveIntelligentUiV1Flag(" FALSE "), false);
  assert.equal(resolveIntelligentUiV1Flag("true"), true);
});

test("legacy localStorage opt-out is cleared and cannot suppress Intelligent UI", () => {
  const store = new Map<string, string>([[INTELLIGENT_UI_V1_STORAGE_KEY, "false"]]);
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      removeItem: (key: string) => {
        store.delete(key);
      },
    },
  };

  try {
    assert.equal(isIntelligentUiV1Enabled(), true);
    assert.equal(store.has(INTELLIGENT_UI_V1_STORAGE_KEY), false);
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});
