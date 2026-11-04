# 05 — Streaming layout stability

## Contract

Long answers can stream into the conversation without avoidable jumps. The
existing follow-latest and manual-scroll behavior remains predictable while
Markdown structure and visual blocks finish rendering.

## Owners and seam

- `AssistantResponse` owns streaming Markdown and visual block transitions.
- `ChatMessages` owns scroll anchoring and the jump-to-latest affordance.
- Renderers must expose stable local dimensions or keep their existing deferred
  render behavior where payloads are incomplete.

## Verification

- Capture prose, code, table, chart, and Mermaid transitions while streaming and
  after completion.
- Scroll upward during a long response; confirm the viewport stays put and the
  jump-to-latest control remains available. At the bottom, confirm new content
  stays in view without covering the composer.
- Capture desktop and mobile shots and run `screenshot-critique` as the last
  visual check.

## Out of scope

No changes to stream protocol, thinking state, retry behavior, or message data.
