# 03 — Follow-up suggestions

## Contract

The newest completed assistant answer may show a small set of useful follow-up
prompts. They appear only on the newest successful completed answer, disappear
when a new turn begins, and can be dismissed. Choosing one uses the existing
chat send path and existing conversation history.

## Seam and ownership

`ChatMessages` renders ephemeral suggestions independently from persisted
`actionChips`. `ChatWindow` handles a suggestion click by calling the existing
send flow. Do not alter server prompts, metadata, or persistence.

## Visible check

After a normal answer, suggestions appear below its action row. They do not
appear on older answers, errors, or stopped responses. Dismissal hides them for
that answer. Choosing one creates a normal next user turn.

## Verification

- Build the frontend.
- Capture a completed answer with suggestions and run `screenshot-critique` as
  the final visual check.
- Do not run tests unless the user requests them.

## Delegated decisions

Suggestion wording may be selected from a small deterministic client-side set.
Keep each chip short and do not introduce model-generated suggestions in this
slice.

## Must stay green

Keep backend-provided `actionChips` (for example, Connect API Key) distinct from
follow-up prompts.

## Feedback that changes this slice

The user requests model-generated suggestions or persistence across reloads.
