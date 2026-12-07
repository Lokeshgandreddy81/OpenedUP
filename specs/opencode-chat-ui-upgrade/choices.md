# Architecture & Scope Choices — OpenCode Chat UI Upgrade

- **2026-12-05 — Consolidated 42-task master spec:** All OpenCode UI/UX parity gaps and frontend chat audit findings (`frontend/src/features/chat/` and its `app/` chat bridges) are consolidated into `T1`–`T42` in [README.md](./README.md) across 5 sequential/parallelizable phases.
- **2026-12-05 — Tokens before theme migrations:** `T1` (CSS custom properties under `[data-chat-surface="opencode"]`) is a prerequisite for dark-mode and component restyling tasks (`T3`, `T6`–`T9`, `T13`–`T18`, `T21`, `T23`–`T29`, `T34`).
- **2026-12-05 — Preserve backend contracts:** All 42 tasks operate on the frontend presentation, state, and bridge layers without breaking existing conversation/message persistence schemas.
