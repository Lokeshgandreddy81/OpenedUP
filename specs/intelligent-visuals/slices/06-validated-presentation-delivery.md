# 06 — Validated presentation delivery

## Contract

An explicit presentation request must never end as an unsupported visual error.
All providers and model labels converge on the shared composite presentation
schema before the completed response is committed to the chat. The model may
choose the story and composition; the renderer contract remains stable.

## Recovery

The server validates and canonicalizes the final presentation. If the first
draft does not match the contract, it requests one formatting repair that must
preserve claims and evidence. If repair cannot produce valid output, the server
wraps the surviving answer text in a valid presentation card. This recovery is
limited to explicit visual requests and adds a provider call only when the first
draft fails validation.

The stream may show the draft while it is generated, but the authoritative
`done` content replaces it before the response is saved. The frontend remains
tolerant of common presentation envelope shapes at the boundary and renders
only validated declarative blocks.

## Verification surface

Exercise canonical payloads, common section/slide envelopes, unknown visual
labels, malformed blocks, repair failure, and the final stream replacement.
Confirm unsupported model output cannot leave the user with a dead-end renderer
error, and that repair does not introduce new numerical claims.
