# 03 — Readable recovery

## Contract

When a visual cannot be parsed, validated, resolved, or rendered, the assistant
answer remains readable. The UI explains that the visual is unavailable and
offers its source data as a secondary, collapsed detail.

## API seam and owners

- `AssistantResponse.tsx` owns the Markdown block sequence and passes the nearby
  authored prose context to the visual dispatcher without removing it from the
  response.
- The dispatcher owns invalid-payload recovery and summarizes simple visual
  metadata only when no useful authored prose is available.
- `MermaidRenderer` reports asynchronous rendering failure through the same
  readable fallback contract rather than owning a separate opaque error view.
- Keep the React error boundary as the final protection against unexpected
  renderer exceptions; it must use the same recovery presentation.

## User-visible behavior

- Keep surrounding prose in place and avoid duplicating it in the fallback.
- Show a short, plain-language explanation and preserve the raw structured data
  behind an accessible disclosure.
- Keep partial streamed visual blocks in their current loading state until the
  block is complete; malformed completed blocks fall back immediately.
- Do not replace a failed visualization with fabricated chart values or claims.

## Review and verification

Inspect malformed JSON, invalid payload, unsupported visual type, Mermaid parse
failure, renderer exception, and an incomplete streaming block in the chat
response surface. Confirm prose before and after the block stays present, and raw
data remains available on demand. Run typecheck/build and perform a final
unprimed screenshot critique on the fallback surface.

## Decisions delegated

Keep fallback styling consistent with borderless inline chat content and use
existing disclosure controls where practical. Do not add global error state or
persist failure telemetry in this slice.
