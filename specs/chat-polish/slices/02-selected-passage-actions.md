# 02 — Selected passage actions

## Contract

Selecting assistant response text exposes compact “Copy selection” and
“Continue from this” actions. Copy writes the selected passage. Continue
prepares a contextual prompt in the composer for review; it does not send,
delete, or rewrite conversation history.

## Seam and ownership

`ChatMessages` owns selection detection, message association, and toolbar state.
`ChatWindow` owns a composer-draft callback and nonce. Reuse the existing
`ChatInput` initial-text mechanism. Keep retry and whole-response copy
unchanged. Selection UI must be limited to `.assistant-response-content` and
must clear when the selection leaves the answer or the conversation changes.

## Visible check

Select prose and code in an assistant answer. The toolbar should stay near the
selection without covering it. Copy should confirm success. Continue should
fill the composer and focus it; the user must still press Send.

## Verification

- Build the frontend.
- Capture a selected-text screenshot and run `screenshot-critique` as the final
  visual check.
- Do not run tests unless the user requests them.

## Delegated decisions

Use a modest selection length cap only if needed to keep the composer usable;
make truncation explicit. The toolbar's exact offset is reversible.

## Must stay green

Selection text must never be read from the composer, user messages, or unrelated
page content. Clicks must not accidentally submit a message.

## Feedback that changes this slice

The user asks for immediate sending or a different action label; current choice
is composer prefill for review.
