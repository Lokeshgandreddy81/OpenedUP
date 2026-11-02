# 01 — Scan and turn states

## Contract

Long conversations show quiet local-date dividers at day boundaries while
preserving the current user-controlled scroll position and jump-to-latest
behavior. The latest completed assistant thought is the only historical
“Thought for …” label with the pastel aura. Live Thinking and Responding retain
their current shared treatment.

## Seam and ownership

`ChatMessages` owns divider placement and computes the latest assistant message
from its `messages` prop. Keep date-key/label formatting as a small pure helper.
Do not alter persisted timestamps, `ChatWindow` history, or `AssistantResponse`
streaming behavior.

## Visible check

Open a thread spanning two local dates and scroll away from the bottom. The date
labels should be quiet and appear only at boundaries; the jump-to-latest control
should still appear only when away from the end. Only the newest completed
thought label keeps its glow.

## Verification

- Build the frontend.
- Capture a long-thread screenshot and run `screenshot-critique` as the final
  visual check.
- Do not run tests unless the user requests them.

## Delegated decisions

The exact neutral text and divider spacing are reversible visual details. Keep
the divider centered, compact, and borderless.

## Must stay green

Manual scroll must not be pulled to the bottom by message updates unless the
existing near-bottom follow rule says it should.

## Feedback that changes this slice

The user asks for topic grouping or a different local-date convention.
