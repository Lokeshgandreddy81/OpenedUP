# Slice 04 — Visible workflow

## Contract

One submitted prompt visibly shows coordinator planning, queued assignments, parallel work, reports as they arrive, review/handoff transitions, synthesis, and honest partial/failure/cancellation outcomes. The final archived panel retains the actual report and review artifacts. Design follows Sara's restrained backgrounds, serif headings, rounded status pills, clear borders, and tabular durations.

## API seam and ownership

Consume validated live state from the frontend reducer and final snapshot from the message; do not infer status in React. Keep `AgentSwarmPanel` as presentation owner unless a distinct reusable timeline owns a real concept. Never display raw internal tags or unverified activity prose.

## Verification

Cover planning, parallel status, reports, review handoffs, partial/failure/cancel, completed and archived states. At 375px and desktop, verify keyboard focus and reduced motion. Capture deterministic run and failure shots. Run `screenshot-critique` last and compare against current panel with `compare-screenshots`; judge the swarm panel crop only, leaving other chat surfaces out of scope.

## Decisions delegated

Minor spacing, responsive breakpoints, and icon selection are delegated within Sara's existing visual system. Phase wording and event semantics are fixed by slices 01–03.

## Must stay green

Readable answer streaming, source chat background/theme behavior, keyboard navigation, reduced-motion preferences, and archived conversation rendering.

## Human feedback

Non-blocking checkpoint: open representative screenshots with `preview-shots`, allow about five minutes for feedback, then proceed based on evidence if there is no reply; close Preview before continuing.
