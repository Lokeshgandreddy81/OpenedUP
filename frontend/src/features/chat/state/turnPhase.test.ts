import test from "node:test";
import assert from "node:assert/strict";
import { deriveTurnPhase, viewTurnPhase } from "./turnPhase";

test("deriveTurnPhase prioritizes retry over thinking/working", () => {
  const phase = deriveTurnPhase({
    isStreaming: true,
    isThinking: true,
    hasVisibleText: false,
    retry: { attempt: 1, message: "Rate limited (429)", nextAt: Date.now() + 2000 },
  });
  assert.equal(phase.status, "retrying");
  const view = viewTurnPhase(phase);
  assert.equal(view.retrying, true);
  assert.equal(view.showRetry, true);
  assert.equal(view.hideCopy, true);
});

test("deriveTurnPhase distinguishes thinking vs working and hides copy while live", () => {
  const thinking = deriveTurnPhase({
    isStreaming: true,
    isThinking: true,
    hasVisibleText: false,
  });
  assert.equal(thinking.status, "thinking");
  assert.equal(viewTurnPhase(thinking).hideCopy, true);

  const working = deriveTurnPhase({
    isStreaming: true,
    isThinking: false,
    hasVisibleText: true,
  });
  assert.equal(working.status, "working");
  assert.equal(viewTurnPhase(working).live, true);
  assert.equal(viewTurnPhase(working).hideCopy, true);
});

test("deriveTurnPhase exposes failed, interrupted, and idle states", () => {
  const failed = deriveTurnPhase({
    isStreaming: false,
    isThinking: false,
    hasVisibleText: false,
    generationStatus: "error",
    error: "Upstream timeout",
  });
  assert.equal(failed.status, "failed");
  assert.equal(viewTurnPhase(failed).showError, true);
  assert.equal(viewTurnPhase(failed).hideCopy, false);

  const interrupted = deriveTurnPhase({
    isStreaming: false,
    isThinking: false,
    hasVisibleText: true,
    generationStatus: "stopped",
  });
  assert.equal(interrupted.status, "interrupted");
  assert.equal(viewTurnPhase(interrupted).hideCopy, false);

  const idle = deriveTurnPhase({
    isStreaming: false,
    isThinking: false,
    hasVisibleText: true,
  });
  assert.equal(idle.status, "idle");
  assert.equal(viewTurnPhase(idle).hideCopy, false);
});
