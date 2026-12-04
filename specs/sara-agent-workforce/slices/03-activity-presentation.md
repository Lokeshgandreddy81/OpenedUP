# Slice 03 — agent activity presentation

## Contract

The inspector presents observed agent coordination/activity in a compact, readable timeline/list. It does not render decorative status pills, inaccessible general-tool names, invented success, or a tool-activity section when no such events exist. Legacy persisted tool events remain factual and visibly historical where shown.

## API seam and owner

Backend event producers and the `ChatAgentToolEvent` contract remain the source of truth. `AgentInspectorDrawer.tsx` owns the detail presentation; `AgentSwarmPanel.tsx` owns the compact live summary. Do not infer success from a tool being requested or started.

## Acceptance and verification

- Running, completed, failed, and aborted events have distinct accessible text and truthful summaries; duration appears only when known.
- Events update by stable ID, deduplication and limits remain correct, and an empty list does not show a misleading heading.
- The user's screenshot framing is reproduced with a realistic event fixture. Capture full context and a tight activity crop; prove the candidate differs from the current baseline; get an unprimed screenshot critique before accepting the visual change.
- Run drawer/panel component tests and `frontend/e2e/agent-swarm-tools.spec.ts`.

## Freedoms

Exact iconography and row spacing are delegated within the existing Sara neutral palette and design system. No rounded status-pill chips.

## Must stay green

Keyboard accessibility, mobile inspector layout, status text, legacy event display, and agent messaging/handoff controls.

## Human feedback that would change this slice

Only a revised visual preference from the user would change the non-pill activity presentation.
