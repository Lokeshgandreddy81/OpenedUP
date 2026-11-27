# Slice 05 — End-to-end proof

## Contract

A deterministic one-prompt fixture proves the full route: coordinator selection, parallel specialist execution, explicit review/handoff, final synthesis, SSE state, rendered live panel, and archived run state. The final answer is one assistant response and its claims are grounded in reports that actually returned.

## API seam and ownership

Use the real chat route, SSE serialization, frontend event reducer, and `AgentSwarmPanel`; inject deterministic provider responses only at the existing provider boundary. Keep the fixture test-only and do not create a production switch.

## Verification

Run a browser-playable scenario that gates two specialists independently, releases their reports, observes review/handoff and synthesis, and captures the final panel. Add a failure case to prove partial completion is not presented as success. Run workspace typecheck, tests, build, and `node scripts/verify-intelligent-ui.mjs`. Run screenshot critique last; compare against the existing panel. The reviewed crop is only Sara's swarm workflow panel.

## Decisions delegated

Fixture values and deterministic delays are delegated if they prove concurrent start and visible intermediate state. The behavior contract is fixed.

## Must stay green

No live provider key or production requests; no flaky time-based assertions; existing chat, presentation validation, and non-swarm tests.

## Human feedback

Non-blocking screenshot review; allow about five minutes, decide from evidence if no reply, and close the Preview window after review.
