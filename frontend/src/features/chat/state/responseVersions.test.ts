import test from "node:test";
import assert from "node:assert/strict";
import type { ChatMessage } from "../components/chatTypes";
import {
  attachRegeneratedVersions,
  extractPriorVersions,
  getMessageVersionMeta,
  selectMessageVersion,
} from "./responseVersions";

test("extractPriorVersions snapshots single message and preserves existing version array", () => {
  const first: ChatMessage = {
    id: "a-1",
    role: "assistant",
    content: "Version one",
    thinkingTime: "2s",
  };
  const extracted = extractPriorVersions(first, "gpt-6-astra");
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0]?.content, "Version one");
  assert.equal(extracted[0]?.model, "gpt-6-astra");

  const withVersions: ChatMessage = {
    ...first,
    versions: extracted,
    activeVersionIndex: 0,
  };
  assert.equal(extractPriorVersions(withVersions).length, 1);
});

test("attachRegeneratedVersions appends new version and selects it as active", () => {
  const first: ChatMessage = {
    id: "a-1",
    role: "assistant",
    content: "First answer",
    thinkingTime: "2s",
  };
  const prior = extractPriorVersions(first, "gpt-6-astra");
  const second: ChatMessage = {
    id: "a-2",
    role: "assistant",
    content: "Second answer",
    thinkingTime: "4s",
  };
  const combined = attachRegeneratedVersions(second, prior, "gpt-6-astra");
  assert.equal(combined.versions?.length, 2);
  assert.equal(combined.activeVersionIndex, 1);
  assert.equal(combined.content, "Second answer");

  const meta = getMessageVersionMeta(combined);
  assert.equal(meta.hasMultiple, true);
  assert.equal(meta.currentIndex, 1);
  assert.equal(meta.total, 2);
  assert.equal(meta.canPrev, true);
  assert.equal(meta.canNext, false);
});

test("selectMessageVersion switches content/thinkingTime and clamps out-of-range indices", () => {
  const msg: ChatMessage = {
    id: "a-2",
    role: "assistant",
    content: "Second answer",
    thinkingTime: "4s",
    activeVersionIndex: 1,
    versions: [
      { id: "a-1", content: "First answer", thinkingTime: "2s", createdAt: 1 },
      { id: "a-2", content: "Second answer", thinkingTime: "4s", createdAt: 2 },
    ],
  };

  const prev = selectMessageVersion(msg, 0);
  assert.equal(prev.activeVersionIndex, 0);
  assert.equal(prev.content, "First answer");
  assert.equal(prev.thinkingTime, "2s");

  const clampedLow = selectMessageVersion(msg, -5);
  assert.equal(clampedLow.activeVersionIndex, 0);

  const clampedHigh = selectMessageVersion(msg, 99);
  assert.equal(clampedHigh.activeVersionIndex, 1);
  assert.equal(clampedHigh.content, "Second answer");
});
