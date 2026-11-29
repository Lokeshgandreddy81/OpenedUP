# Multi-chat concurrent execution

Status: implementation and local verification complete on `main` (2026-11-29). No push or deployment was performed. Unrelated speech-input edits remain in the worktree and must not be staged with this feature.

## Goal

Allow up to three chats for one signed-in account to stream concurrently. Each run owns its controller, text, progress, errors, and completion state by a stable conversation key. Switching chats only changes the selected view. Draft keys (`draft:<uuid>`) promote to persisted conversation IDs without losing run data or changing the user's selected chat. Stop and logout are scoped to a run and authenticated identity.

## Audit findings and root causes

- `frontend/src/features/chat/components/ChatWindow.tsx` previously had one `activeRequestControllerRef` and returned from send whenever it was occupied. Its unkeyed `isThinking`, responding/progress/timer/controller state also fed the selected message view and composer, so a second chat could not start independently.
- Stop aborted the single controller. The account-change effect could only clear that one request. Sidebar navigation itself was not disabled; the single-flight guard and global run projection were the blockers.
- New chats used timestamp IDs. Server promotion already protected the selected viewport, but there was no per-run entry to promote with the conversation.
- `backend/src/platform/http/middleware/rateLimiter.ts` already capped streams per user and released on response `finish`, `close`, or `error`, but its default was five and its environment name and rejection body differed from the required contract.
- Orchestrator and cancellation state is request/swarm scoped. The active swarm registry is keyed by `swarmId` and checks the authenticated owner. Conversation messages and sequence constraints are scoped by `(user_id, conversation_id)`; no schema migration is needed.
- Telemetry remains below the existing Pino limit; the production-like line measured 2,391 bytes.

## Decisions and invariants

- `frontend/src/features/chat/state/chatRunStore.ts` owns run status, abort controllers, progress, content, completion, unread state, identity cleanup, and the three-run client cap. `ChatWindow` renders the selected run and keeps the existing conversation message cache/persistence path.
- Each saved run uses its persisted conversation ID; each unsaved saved-chat run uses `draft:<uuid>`. Draft promotion moves the complete run state and leaves the viewport on the current selection.
- Temporary chat uses one stable per-window key and keeps its transcript when toggled away and back. It does not persist messages.
- Persisted message writes retain their captured conversation ID and authenticated user. Identity change aborts both stream controllers and identity-scoped persistence requests, then clears run entries and aliases.
- The server uses `CHAT_MAX_CONCURRENT_STREAMS_PER_USER`, default `3`. The middleware cap is in-memory per server instance, following the existing middleware design; multiple independent server instances therefore have separate counters.
- Sidebar running indicators honor `prefers-reduced-motion`. Background completion adds an unread dot until the conversation is opened.
- No database migration, push, or deployment is in scope.

## Verification

- Workspace typecheck passed.
- Workspace build passed.
- Full workspace tests: contracts 94/94; backend 537 passed, 1 skipped, 0 failed; frontend 303/303.
- Focused limiter, conversation repository, and telemetry tests passed 21/21. Production-like Pino telemetry line: 2,391 bytes (<2,500).
- Multi-chat Playwright E2E passed on Chromium and WebKit (2/2 browser runs). It uses mocked auth/API responses and delayed SSE fixtures; no live model provider is called.
- `git diff --check` passed.

## Remaining scope notes

The SSE request orchestration continues inside the mounted `ChatWindow` send callback while run state and controller ownership are keyed in the module-level store. Chat selection does not unmount that component, and the E2E confirms switching does not abort either stream. Moving the entire orchestration routine into a standalone executor would be a separate refactor if the app later unmounts `ChatWindow` during route changes.

The Playwright fixture covers concurrent runs, switching, independent completion, and transcript isolation. Client cap and logout cleanup are pinned by store unit tests; same-user persistence isolation is covered by the repository test. Backend cap response/release and Pino byte size are covered by focused middleware/telemetry tests.
