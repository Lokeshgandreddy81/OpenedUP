import assert from "node:assert/strict";
import test from "node:test";
import { isNearLatest, preserveScrollAnchor } from "./chatScrollBehavior.js";

test("chat follows the latest content only within its existing near-bottom threshold", () => {
  assert.equal(isNearLatest({ scrollHeight: 1000, scrollTop: 800, clientHeight: 200 }), true);
  assert.equal(isNearLatest({ scrollHeight: 1000, scrollTop: 689, clientHeight: 200 }), true);
  assert.equal(isNearLatest({ scrollHeight: 1000, scrollTop: 688, clientHeight: 200 }), false);
});

test("manual scrolling compensates when content growth moves the visible anchor", () => {
  const scrollContainer = {
    scrollTop: 500,
    getBoundingClientRect: () => ({ top: 100 }),
  };
  const anchor = {
    element: {
      isConnected: true,
      getBoundingClientRect: () => ({ top: 240 }),
    },
    viewportOffset: 100,
  };

  assert.equal(preserveScrollAnchor(scrollContainer, anchor), 40);
  assert.equal(scrollContainer.scrollTop, 540);
});

test("manual scrolling does not compensate after its visible anchor unmounts", () => {
  const scrollContainer = {
    scrollTop: 500,
    getBoundingClientRect: () => ({ top: 100 }),
  };
  const anchor = {
    element: {
      isConnected: false,
      getBoundingClientRect: () => ({ top: 240 }),
    },
    viewportOffset: 100,
  };

  assert.equal(preserveScrollAnchor(scrollContainer, anchor), 0);
  assert.equal(scrollContainer.scrollTop, 500);
});

test("manual scrolling resolves a replacement anchor after the response rerenders", () => {
  const scrollContainer = {
    scrollTop: 500,
    getBoundingClientRect: () => ({ top: 100 }),
  };
  const replacement = {
    isConnected: true,
    getBoundingClientRect: () => ({ top: 500 }),
  };
  const anchor = {
    element: {
      isConnected: false,
      getBoundingClientRect: () => ({ top: 240 }),
    },
    viewportOffset: 100,
    resolveElement: () => replacement,
  };

  assert.equal(preserveScrollAnchor(scrollContainer, anchor), 300);
  assert.equal(scrollContainer.scrollTop, 800);
});
