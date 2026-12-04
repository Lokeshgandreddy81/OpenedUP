import test from "node:test";
import assert from "node:assert/strict";
import {
  buildScrubberTurns,
  formatScrubberTimestamp,
  getScrubberDashTier,
  resolveActiveScrubberTurnId,
  summarizeScrubberText,
  type TurnLayoutRect,
} from "./conversationScrubberModel";
import type { ChatMessage } from "./chatTypes";

function makeMsg(
  id: string,
  role: "user" | "assistant",
  content: string,
  timestamp?: string
): ChatMessage {
  return { id, role, content, timestamp };
}

test("formatScrubberTimestamp keeps short times and formats ISO timestamps cleanly", () => {
  assert.equal(formatScrubberTimestamp("4:48 PM"), "4:48 PM");
  const isoFormatted = formatScrubberTimestamp("2026-12-02T16:04:17.373Z");
  assert.ok(isoFormatted && !isoFormatted.includes("T16:04:17"));
  assert.equal(formatScrubberTimestamp("not-a-date"), undefined);
});

test("summarizeScrubberText strips markdown noise and labels visual fences", () => {
  const input =
    "## **Heading**\n\nLook at [this link](https://example.com) and:\n```mermaid\ngraph TD; A-->B;\n```";
  const result = summarizeScrubberText(input);
  assert.equal(result, "Heading Look at this link and: [diagram]");
  assert.equal(summarizeScrubberText("Alpha beta gamma.", 17), "Alpha beta gamma.");
  assert.equal(summarizeScrubberText("One two three. Four five", 15), "One two three…");
});

test("buildScrubberTurns groups Q&A pairs and attaches trailing assistant replies", () => {
  const messages: ChatMessage[] = [
    makeMsg("u1", "user", "What is **DNS** resolution?", "4:48 PM"),
    makeMsg("a1", "assistant", "1. **Recursive Resolver** asks root nameservers."),
    makeMsg("u2", "user", "Explain TLS 1.3 handshake", "4:51 PM"),
    makeMsg("a2", "assistant", "```mermaid\nsequenceDiagram\n```\nOne-RTT setup."),
  ];

  const turns = buildScrubberTurns(messages);
  assert.equal(turns.length, 2);
  assert.deepEqual(turns[0], {
    id: "u1",
    messageIds: ["u1", "a1"],
    turnNumber: 1,
    speaker: "You",
    promptPreview: "What is DNS resolution?",
    replyPreview: "1. Recursive Resolver asks root nameservers.",
    timestamp: "4:48 PM",
  });
  assert.deepEqual(turns[1], {
    id: "u2",
    messageIds: ["u2", "a2"],
    turnNumber: 2,
    speaker: "You",
    promptPreview: "Explain TLS 1.3 handshake",
    replyPreview: "[diagram] One-RTT setup.",
    timestamp: "4:51 PM",
  });
});

test("resolveActiveScrubberTurnId tracks reading focus and jumps to bottom turn when near end", () => {
  const turns = buildScrubberTurns([
    makeMsg("u1", "user", "Q1"),
    makeMsg("a1", "assistant", "Long A1"),
    makeMsg("u2", "user", "Q2"),
    makeMsg("a2", "assistant", "Long A2"),
  ]);

  const rects = new Map<string, TurnLayoutRect>([
    ["u1", { top: -380, bottom: -320 }],
    ["a1", { top: -300, bottom: 20 }],
    ["u2", { top: 40, bottom: 100 }],
    ["a2", { top: 120, bottom: 900 }],
  ]);

  assert.equal(resolveActiveScrubberTurnId(turns, rects, 0, 700, false), "u2");
  assert.equal(resolveActiveScrubberTurnId(turns, rects, 0, 700, true), "u2");

  const scrolledTopRects = new Map<string, TurnLayoutRect>([
    ["u1", { top: 20, bottom: 80 }],
    ["a1", { top: 100, bottom: 420 }],
    ["u2", { top: 440, bottom: 500 }],
  ]);
  assert.equal(resolveActiveScrubberTurnId(turns, scrolledTopRects, 0, 700, false), "u1");
});

test("getScrubberDashTier lifts hovered dash and its immediate neighbors", () => {
  assert.equal(getScrubberDashTier(3, 1, 3), "hovered");
  assert.equal(getScrubberDashTier(2, 1, 3), "neighbor");
  assert.equal(getScrubberDashTier(4, 1, 3), "neighbor");
  assert.equal(getScrubberDashTier(1, 1, 3), "active");
  assert.equal(getScrubberDashTier(0, 1, 3), "idle");
  assert.equal(getScrubberDashTier(1, 1, null), "active");
});
