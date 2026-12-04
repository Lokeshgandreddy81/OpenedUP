import assert from "node:assert/strict";
import test from "node:test";
import type { ConversationSearchHit } from "@charan-interiors/contracts";
import type { ChatConversation } from "../components/chatTypes";
import {
  extractLocalSearchSnippet,
  mergeConversationSearchResults,
  splitHighlightedText,
} from "./conversationSearch";

function makeConversation(
  overrides: Partial<ChatConversation> & Pick<ChatConversation, "id" | "title">
): ChatConversation {
  return {
    messages: [],
    isPinned: false,
    isArchived: false,
    ...overrides,
  };
}

function makeRemoteHit(
  overrides: Partial<ConversationSearchHit> &
    Pick<ConversationSearchHit, "conversationId" | "title">
): ConversationSearchHit {
  return {
    isPinned: false,
    isArchived: false,
    updatedAt: 1_700_000_000_000,
    matchType: "title",
    snippet: overrides.title,
    ...overrides,
  };
}

test("extractLocalSearchSnippet normalizes whitespace, centers matches, and adds ellipses", () => {
  assert.equal(extractLocalSearchSnippet("   ", "marble"), "");
  assert.equal(extractLocalSearchSnippet("  hello\n\tworld  ", "WORLD"), "hello world");

  const centeredText = `${"alpha ".repeat(20)}CRITICAL_MARKER${" beta".repeat(20)}`;
  const centeredSnippet = extractLocalSearchSnippet(centeredText, "critical_marker", 45);
  assert.equal(centeredSnippet.startsWith("…"), true);
  assert.equal(centeredSnippet.endsWith("…"), true);
  assert.equal(centeredSnippet.includes("CRITICAL_MARKER"), true);
  assert.equal(centeredSnippet.length <= 47, true);

  const leadingText = `START_TOKEN${" padding".repeat(25)}`;
  const leadingSnippet = extractLocalSearchSnippet(leadingText, "start_token", 40);
  assert.equal(leadingSnippet.startsWith("START_TOKEN"), true);
  assert.equal(leadingSnippet.endsWith("…"), true);

  const trailingText = `${"padding ".repeat(25)}END_TOKEN`;
  const trailingSnippet = extractLocalSearchSnippet(trailingText, "end_token", 40);
  assert.equal(trailingSnippet.startsWith("…"), true);
  assert.equal(trailingSnippet.endsWith("END_TOKEN"), true);

  const fallbackSnippet = extractLocalSearchSnippet(`${"word ".repeat(30)}`, "absent", 30);
  assert.equal(fallbackSnippet.endsWith("…"), true);
  assert.equal(fallbackSnippet.length <= 31, true);
});

test("splitHighlightedText handles empty queries, case-insensitive matches, special chars, and safe caps", () => {
  assert.deepEqual(splitHighlightedText("Calacatta Marble", ""), [
    { text: "Calacatta Marble", matched: false },
  ]);
  assert.deepEqual(splitHighlightedText("Calacatta Marble", "   "), [
    { text: "Calacatta Marble", matched: false },
  ]);
  assert.deepEqual(splitHighlightedText("", "marble"), [{ text: "", matched: false }]);
  assert.deepEqual(splitHighlightedText("Calacatta Marble", "granite"), [
    { text: "Calacatta Marble", matched: false },
  ]);

  assert.deepEqual(splitHighlightedText("Marble guide: MARBLE slabs", "  marble  "), [
    { text: "Marble", matched: true },
    { text: " guide: ", matched: false },
    { text: "MARBLE", matched: true },
    { text: " slabs", matched: false },
  ]);

  assert.deepEqual(splitHighlightedText("Use [C++] safely", "[c++]"), [
    { text: "Use ", matched: false },
    { text: "[C++]", matched: true },
    { text: " safely", matched: false },
  ]);

  const manyMatches = splitHighlightedText("a ".repeat(300), "a");
  const matchedSegments = manyMatches.filter((segment) => segment.matched);
  assert.equal(matchedSegments.length, 256);
  assert.equal(manyMatches.map((segment) => segment.text).join(""), "a ".repeat(300));
});

test("mergeConversationSearchResults returns empty list for blank queries", () => {
  const results = mergeConversationSearchResults({
    query: "   \t\n ",
    conversations: [makeConversation({ id: "c1", title: "Kitchen Island" })],
    remoteResults: [makeRemoteHit({ conversationId: "c1", title: "Kitchen Island" })],
  });
  assert.deepEqual(results, []);
});

test("mergeConversationSearchResults merges unopened remote message hits with local stubs", () => {
  const stubUnmatchedTitle = makeConversation({
    id: "conv-stub",
    title: "Living Room Concept",
    messages: [],
  });
  const stubMatchedTitle = makeConversation({
    id: "conv-both",
    title: "Marble Sourcing",
    isPinned: false,
    messages: [],
  });

  const results = mergeConversationSearchResults({
    query: "marble",
    conversations: [stubUnmatchedTitle, stubMatchedTitle],
    remoteResults: [
      makeRemoteHit({
        conversationId: "conv-stub",
        title: "Living Room Concept",
        matchType: "message",
        messageId: "msg-remote-1",
        messageRole: "assistant",
        snippet: "Pair honed marble plinths with warm oak.",
      }),
      makeRemoteHit({
        conversationId: "conv-both",
        title: "Marble Sourcing",
        matchType: "message",
        messageId: "msg-remote-2",
        messageRole: "user",
        snippet: "Need quotes for Italian marble slabs.",
      }),
      makeRemoteHit({
        conversationId: "conv-remote-only",
        title: "Archived History",
        matchType: "message",
        messageId: "msg-remote-3",
        messageRole: "assistant",
        snippet: "Unloaded conversation mentioning marble.",
      }),
    ],
  });

  assert.deepEqual(results, [
    {
      conversationId: "conv-both",
      title: "Marble Sourcing",
      isPinned: false,
      matchType: "message",
      messageId: "msg-remote-2",
      messageRole: "user",
      snippet: "Need quotes for Italian marble slabs.",
    },
    {
      conversationId: "conv-stub",
      title: "Living Room Concept",
      isPinned: false,
      matchType: "message",
      messageId: "msg-remote-1",
      messageRole: "assistant",
      snippet: "Pair honed marble plinths with warm oak.",
    },
    {
      conversationId: "conv-remote-only",
      title: "Archived History",
      isPinned: false,
      matchType: "message",
      messageId: "msg-remote-3",
      messageRole: "assistant",
      snippet: "Unloaded conversation mentioning marble.",
    },
  ]);
});

test("mergeConversationSearchResults prefers newest local draft message hit over title and older remote hits", () => {
  const localDraft = makeConversation({
    id: "conv-draft",
    title: "Quartzite Notes",
    messages: [
      { id: "m1", role: "user", content: "Compare quartzite slabs first." },
      { id: "m2", role: "assistant", content: "Latest draft recommends honed quartzite." },
    ],
  });

  const localTitleOnly = makeConversation({
    id: "conv-title-only",
    title: "Quartzite Vendors",
    messages: [{ id: "m3", role: "user", content: "List suppliers in Bengaluru." }],
  });

  const results = mergeConversationSearchResults({
    query: "quartzite",
    conversations: [localDraft, localTitleOnly],
    remoteResults: [
      makeRemoteHit({
        conversationId: "conv-draft",
        title: "Quartzite Notes",
        matchType: "message",
        messageId: "m1",
        messageRole: "user",
        snippet: "Compare quartzite slabs first.",
      }),
      makeRemoteHit({
        conversationId: "conv-title-only",
        title: "Quartzite Vendors",
        matchType: "title",
        snippet: "Quartzite Vendors",
      }),
    ],
  });

  assert.equal(results.length, 2);
  assert.deepEqual(results[0], {
    conversationId: "conv-draft",
    title: "Quartzite Notes",
    isPinned: false,
    matchType: "message",
    messageId: "m2",
    messageRole: "assistant",
    snippet: "Latest draft recommends honed quartzite.",
  });
  assert.deepEqual(results[1], {
    conversationId: "conv-title-only",
    title: "Quartzite Vendors",
    isPinned: false,
    matchType: "title",
  });
});

test("mergeConversationSearchResults excludes archived conversations and sorts pinned entries first deterministically", () => {
  const unpinnedLocal = makeConversation({
    id: "c-unpinned-local",
    title: "Terrazzo Sample",
    isPinned: false,
  });
  const archivedLocal = makeConversation({
    id: "c-archived-local",
    title: "Terrazzo Old",
    isArchived: true,
    isPinned: true,
  });
  const pinnedLocal = makeConversation({
    id: "c-pinned-local",
    title: "Terrazzo Spec",
    isPinned: true,
  });

  const results = mergeConversationSearchResults({
    query: "terrazzo",
    conversations: [unpinnedLocal, archivedLocal, pinnedLocal],
    remoteResults: [
      makeRemoteHit({
        conversationId: "c-archived-local",
        title: "Terrazzo Old",
        isArchived: false,
        isPinned: true,
      }),
      makeRemoteHit({
        conversationId: "c-archived-remote",
        title: "Terrazzo Hidden",
        isArchived: true,
        isPinned: true,
      }),
      makeRemoteHit({
        conversationId: "c-pinned-remote",
        title: "Terrazzo Master",
        isPinned: true,
        matchType: "message",
        messageId: "m-rem-pin",
        messageRole: "user",
        snippet: "Check terrazzo aggregate ratio.",
      }),
      makeRemoteHit({
        conversationId: "c-unpinned-remote",
        title: "Terrazzo Tile",
        isPinned: false,
      }),
    ],
  });

  assert.deepEqual(
    results.map((entry) => entry.conversationId),
    ["c-pinned-local", "c-pinned-remote", "c-unpinned-local", "c-unpinned-remote"]
  );
});
