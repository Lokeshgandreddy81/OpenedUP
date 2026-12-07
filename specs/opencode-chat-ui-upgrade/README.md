# OpenCode Chat UI Parity & Frontend Audit — Master Spec

## Goal

Bring Sara's entire chat feature (`frontend/src/features/chat/` and its `app/` chat bridges) to full visual, interaction, and architectural parity with OpenCode, resolving all frontend audit findings one atomic task at a time.

## Source & Reference Surfaces

- Primary chat feature: `frontend/src/features/chat/`
- Global chat surface styles: `frontend/src/index.css` (`[data-chat-surface="opencode"]`)
- Chat app bridges: `frontend/src/app/api/chatApi.ts`, `frontend/src/app/auth/ChatAuthContext.tsx`, `frontend/src/app/files/storageUploads.ts`
- Prior subagent UI parity spec (completed): [specs/opencode-subagent-ui/README.md](../opencode-subagent-ui/README.md)
- Consolidated audit report: [reports/audit-consolidated.md](../../reports/audit-consolidated.md)

## Global Constraints

- Execute **one atomic task at a time** (or independent disjoint-scope tasks in parallel with verification gates in between) per `AGENTS.md`.
- Preserve existing backend contracts and message persistence schemas unless explicitly noted.
- Verify every completed task with `npm run typecheck`, relevant `npm test` suites, and `npm run build` (plus Playwright/visual checks for UI changes).
- Do not push to `origin/main`.

---

## Task Checklist (`T1`–`T42`)

### Phase 1 — Design Tokens, Typography & Core OpenCode Shell

- [ ] **T1 — Semantic OpenCode surface tokens & Dark Mode foundation**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/index.css`, `frontend/src/features/chat/components/`
  - **Dependencies:** None
  - **Details:** Replace 460+ hardcoded hex classes (`bg-[#...]`, `text-[#...]`, `border-[#...]`) and light-only `dark:bg-white` overrides with CSS custom properties (`--surface-base`, `--surface-raised`, `--surface-inset`, `--border-weak`, `--text-strong`, `--text-weak`, `--accent-brand`) under `[data-chat-surface="opencode"]` for both light and dark themes.
  - **DoD:** Light and dark themes render cleanly across chat shell with zero hardcoded `#` surface/text classes in core shell components.

- [x] **T2 — Fix global font-weight override & align to Geist + Geist Mono**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/index.css`
  - **Dependencies:** None
  - **Details:** Remove the blanket `font-family: "Inter"; font-weight: 440` rule on `[data-chat-surface="opencode"] *`; apply `"Geist"` with normal `400`/`500`/`600` weight hierarchy and `"Geist Mono"` for code, diffs, timers, and token counters.
  - **DoD:** Headings, buttons, prose, and monospace telemetry match OpenCode's weight contrast and font stack.

- [x] **T3 — Remove `.assistant-response-glow` and `.chat-jump-to-latest` pulse/glow effects**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/index.css`, `frontend/src/features/chat/components/AssistantResponse.tsx`, `frontend/src/features/chat/components/ChatMessages.tsx`
  - **Dependencies:** T1
  - **Details:** Remove `.assistant-response-glow` aura on streaming/settling prose and replace `.chat-jump-to-latest` bounce/ping animations with a flat `1px`-bordered OpenCode scroll-to-bottom button.
  - **DoD:** Streaming prose and scroll-to-bottom button render cleanly without glow or bounce/ping clutter.

- [x] **T4 — Remove `role="dialog" aria-modal="true"` full-screen trap from `ChatWindow`**
  - **Owner:** Frontend A11y / Architecture
  - **Scope:** `frontend/src/features/chat/components/ChatWindow.tsx`
  - **Dependencies:** None
  - **Details:** Render the main chat workspace as a standard page layout rather than a `fixed inset-0 z-50 role="dialog" aria-modal="true"` focus-trapped overlay, reserving `role="dialog"` for actual modals/drawers.
  - **DoD:** Browser landmarks, Tab navigation, and screen-reader navigation work naturally without global focus trapping.

- [x] **T5 — Sync `ChatPage` URL `?view=` query state with `ChatWorkspaceScreens`**
  - **Owner:** Frontend Routing
  - **Scope:** `frontend/src/features/chat/pages/ChatPage/ChatPage.tsx`, `frontend/src/features/chat/components/ChatWindow.tsx`
  - **Dependencies:** None
  - **Details:** Implement `handleViewChange` so switching between `chat`, `projects`, `artifacts`, `customize`, `plugins`, `benchmarks`, `chapters`, `roadmaps`, `scheduled`, `archived`, and `feedback` updates `?view=...` and supports browser Back/Forward.
  - **DoD:** Refreshing or sharing `?view=<name>` preserves the active workspace view.

- [x] **T6 — Update `ChatPageSkeleton` to match OpenCode shell geometry**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/pages/ChatPage/LoadingSkeleton.tsx`
  - **Dependencies:** T1
  - **Details:** Align skeleton to `46px` rail, `248px` sidebar, `48px` borderless header, `900px` content measure, and theme tokens (removing `w-64`, `h-14 border-b`, and `rounded-2xl` bubble placeholders).
  - **DoD:** Zero layout shift when `ChatWindow` hydrates over `ChatPageSkeleton`.

---

### Phase 2 — Sidebar, Header, Empty State & Navigation

- [x] **T7 — Upgrade `ChatSidebar` to project/workspace-grouped session tree & `⌘K` switcher**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/ChatSidebar.tsx`
  - **Dependencies:** T1
  - **Details:** Group sessions by project/workspace with collapsible sections, inline running/unread/error status indicators, unified `8px` row geometry, and a `⌘K` quick-switcher modal.
  - **DoD:** Sessions group by project, status dots reflect live runs, and `⌘K` switches sessions via keyboard.

- [ ] **T8 — Replace empty-state `SARA` wordmark landing with OpenCode session-start screen**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/ChatWindow.tsx`
  - **Dependencies:** T1, T2
  - **Details:** Replace the large inverted SVG wordmark + `-translate-y-10` hero with OpenCode's compact workspace/project context header, shortcut hints, and suggested starting actions.
  - **DoD:** New/temporary chat landing matches OpenCode's quiet, centered start state.

- [x] **T9 — Refine `ChatWindow` header bar, interactive title menu, and split-pane dividers**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/ChatWindow.tsx`
  - **Dependencies:** T1
  - **Details:** Turn the non-interactive `<ChevronDown>` next to the session title into a real session menu (rename, fork, export, pin, archive), tighten header spacing, and smooth split-pane divider ergonomics.
  - **DoD:** Session title dropdown is keyboard-accessible and functional; header items align cleanly at desktop and mobile widths.

- [x] **T10 — Add OpenCode-style Session Share control in the header**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/ChatWindow.tsx`
  - **Dependencies:** T9
  - **Details:** Add a Share action (copy shareable link / unshare state) alongside `.md`/`.json` export in the session header.
  - **DoD:** Share control renders in the header menu with accessible confirmation state.

- [x] **T11 — Add Fork lineage breadcrumb & parent-session navigation**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/ChatWindow.tsx`, `frontend/src/features/chat/state/conversationFork.ts`
  - **Dependencies:** T9
  - **Details:** Display a compact `Forked from …` chip/link in the session header (and/or sidebar tree) to navigate back to the parent conversation.
  - **DoD:** Forked conversations display parent lineage and navigate back cleanly on click.

- [x] **T12 — Add global Keyboard Shortcuts sheet (`⌘/` / `?`) and OpenCode session hotkeys**
  - **Owner:** Frontend UX
  - **Scope:** `frontend/src/features/chat/components/ChatWindow.tsx`, `frontend/src/features/chat/components/ChatInput.tsx`
  - **Dependencies:** T4
  - **Details:** Wire `⌘N` (new chat), `⌘⇧S` (toggle sidebar), `⌘.` (model picker), and `⌘/` (shortcuts cheat-sheet modal).
  - **DoD:** All shortcuts work without conflicting with text inputs and are documented in the `⌘/` modal.

---

### Phase 3 — Composer (`ChatInput`), Popovers & Attachments

- [x] **T13 — Un-hide & consolidate Composer Context Window Meter and Agent/Mode pill**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/ChatInput.tsx`, `frontend/src/features/chat/components/ChatWindow.tsx`
  - **Dependencies:** T1
  - **Details:** Remove the `hidden` class on the composer context ring (`ChatInput.tsx:2571`), deduplicate the navbar context meter, and add an OpenCode-style agent/mode switcher pill (`Build`/`Plan` or mode selector) in the composer footer.
  - **DoD:** One canonical context meter and mode pill live cleanly in the composer bar.

- [x] **T14 — Polish `ChatInput` composer shell, queued cards, and popovers**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/ChatInput.tsx`
  - **Dependencies:** T1, T2
  - **Details:** Standardize radii (`8px`/`12px`), `1px` borders, shadows, and menu padding across the composer shell, queued-message cards, model/effort popovers, and `Plus` menu; replace raw `⚠️` emojis with crisp Lucide icons.
  - **DoD:** Composer and all attached popovers share consistent OpenCode geometry and icon language.

- [x] **T15 — Polish `ComposerAutocompleteMenu` and `ComposerAttachments`**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/ComposerAutocompleteMenu.tsx`, `frontend/src/features/chat/components/ComposerAttachments.tsx`
  - **Dependencies:** T1
  - **Details:** Migrate both to semantic OpenCode tokens, `8px` row radius, and add OpenCode's keyboard-hint footer (`↑↓ Navigate · ↵ Select · Esc Close`) to `/` and `@` menus.
  - **DoD:** Autocomplete and attachment chips support light/dark tokens and show keybind hints.

- [x] **T16 — Fix `ContextCompactionControls` active-compacting & cancel UI**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/ContextCompactionControls.tsx`
  - **Dependencies:** T1
  - **Details:** Remove the early `return null` when `props.compacting` is `true`; render an inline `Compacting context…` progress state with a working `Cancel` button wired to `onCancel`.
  - **DoD:** Triggering compaction shows inline progress and allows immediate cancellation.

---

### Phase 4 — Message Timeline, Tools, Diffs & Subagent Surfaces

- [x] **T17 — Align `ChatMessages` turn rhythm, user blocks, and code-block chrome**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/ChatMessages.tsx`, `frontend/src/features/chat/components/AssistantResponse.tsx`
  - **Dependencies:** T1, T2
  - **Details:** Replace `bg-[#f2f2f2]` chat-app user bubbles with OpenCode's clean prompt block treatment + inline hover actions, and standardize code-block headers (language/filename, wrap toggle, copy).
  - **DoD:** User turns, assistant turns, and code blocks match OpenCode's session timeline aesthetic.

- [x] **T18 — Unify `ActivityTimeline` & `ExecutionTraceSummary` into OpenCode tool-call rows**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/ActivityTimeline.tsx`, `frontend/src/features/chat/components/ExecutionTraceSummary.tsx`
  - **Dependencies:** T1
  - **Details:** Replace indented `ml-7 border-l` lists, uppercase `rounded-full` badges, and `#0047ff` icons with OpenCode's flat `BasicTool` row pattern (`8px` radius, `13px/20px` metrics, inline target/args, collapsible output, grouped read/search rows).
  - **DoD:** Live and completed tool calls share one compact, scannable OpenCode row component.

- [x] **T19 — Deduplicate `ThinkingProgressIndicator` vs `ExecutionTraceSummary` & fix focus ring**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/ThinkingProgressIndicator.tsx`, `frontend/src/features/chat/components/ExecutionTraceSummary.tsx`
  - **Dependencies:** T18
  - **Details:** Standardize `focus-visible` ring (remove `focus-visible:ring-blue-500`) and unify the live-thinking -> completed-trace transition so `Thought for X.Xs` is never duplicated.
  - **DoD:** Seamless single-surface transition from active thinking to completed trace.

- [x] **T20 — Add Undo/Redo (`unrevert`) stack with revert banner**
  - **Owner:** Frontend State / UI
  - **Scope:** `frontend/src/features/chat/components/ChatWindow.tsx`, `frontend/src/features/chat/components/ChatMessages.tsx`
  - **Dependencies:** None
  - **Details:** Replace destructive turn `DELETE` in `onRevertMessage` with a reversible undo/redo stack and an OpenCode-style revert bar.
  - **DoD:** Users can revert a turn and unrevert/redo without losing history.

- [x] **T21 — Upgrade `SessionReviewDrawer` to OpenCode diff/code review panel**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/SessionReviewDrawer.tsx`
  - **Dependencies:** T1, T2
  - **Details:** Replace plain `<pre><code>` with syntax-highlighted code/diff rendering, `+added / -removed` delta badges, line numbers, per-item copy button, and collapsible file-tree header.
  - **DoD:** Review drawer renders highlighted diffs, accurate +/- counts, and line numbers.

- [x] **T22 — Support real `linesRemoved` diff stats & scratch-file previews in `turnDiffs.ts`**
  - **Owner:** Frontend State
  - **Scope:** `frontend/src/features/chat/state/turnDiffs.ts`
  - **Dependencies:** None
  - **Details:** Parse `diff`/`patch` fences for actual `+`/`-` line deltas and surface available scratch-file content/metadata for `SessionReviewDrawer`.
  - **DoD:** Unit tests verify `+`/`-` counts and scratch-file preview extraction.

- [x] **T23 — Unify `SourcesPanel` into OpenCode's docked split-pane tabs**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/SourcesPanel.tsx`, `frontend/src/features/chat/components/ChatWindow.tsx`
  - **Dependencies:** T1, T21
  - **Details:** Convert `SourcesPanel` from a `font-serif` `fixed inset-y-0 right-0 z-50` overlay into a docked split-pane tab alongside `Review`, using `13px` sans headers and `8px` cards.
  - **DoD:** `Sources` and `Review` share the same docked right-pane chrome.

- [x] **T24 — Upgrade `AgentInspectorDrawer` to OpenCode child-session timeline UX**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/AgentInspectorDrawer.tsx`
  - **Dependencies:** T1, T18
  - **Details:** Align inspector view with OpenCode's child-session layout (`Parent / Subagent` breadcrumb, compact status bar, streamed tool/prose timeline, integrated follow-up composer).
  - **DoD:** Subagent inspection feels like navigating into an OpenCode child session.

- [x] **T25 — Refine `CheckpointDivider`, selection toolbar & `TimelineSeparator` tokens**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/ChatMessages.tsx`, `frontend/src/features/chat/components/TimelineSeparator.tsx`
  - **Dependencies:** T1
  - **Details:** Align `CheckpointDivider` and the floating text-selection toolbar to OpenCode's `8px` radius + `1px` border tokens, and migrate `TimelineSeparator` away from `text-[#808080]` / `bg-black/[0.08]`.
  - **DoD:** Dividers and selection toolbar render crisply in both light and dark modes.

- [x] **T26 — Add OpenCode Toast notification system for chat actions**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/`
  - **Dependencies:** T1
  - **Details:** Replace ad-hoc `copiedId` timers, inline `"Copy failed"` spans, and scattered error strings (`forkActionError`, `retryActionError`) with an accessible `aria-live="polite"` toast stack.
  - **DoD:** Copy, fork, export, and non-blocking errors surface consistently via toasts.

- [x] **T27 — Align `ConversationScrubber`, `InThreadFindBar` & `SubagentLifecycleDock`**
  - **Owner:** Frontend UI / A11y
  - **Scope:** `frontend/src/features/chat/components/ConversationScrubber.tsx`, `frontend/src/features/chat/components/InThreadFindBar.tsx`, `frontend/src/features/chat/components/SubagentLifecycleDock.tsx`, `frontend/src/features/chat/components/ChatMessages.tsx`
  - **Dependencies:** T1
  - **Details:**
    - Migrate `ConversationScrubber` dash tiers to semantic tokens.
    - Anchor `InThreadFindBar` below `PinnedPlanBanner` when active and replace `ring-offset-white` highlight rings.
    - Surface `onCancelAgent` errors in `SubagentLifecycleDock` instead of `catch {}`, and add `ArrowUp`/`ArrowDown` popover navigation.
  - **DoD:** Scrubber, find bar, and subagent dock work cleanly across themes, banners, and keyboard navigation.

- [x] **T28 — Add theme tokens to `OpenCodeQuestionCard`, `ArchivedChatsScreen`, `ChatPageErrorBoundary`, `ModelCatalogModal` & `AgentWorkspaceLayoutMenu`**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/intelligent-ui/OpenCodeQuestionCard.tsx`, `frontend/src/features/chat/components/ArchivedChatsScreen.tsx`, `frontend/src/features/chat/pages/ChatPage/ErrorBoundary.tsx`, `frontend/src/features/chat/components/ModelCatalogModal.tsx`, `frontend/src/features/chat/components/AgentWorkspaceLayoutMenu.tsx`
  - **Dependencies:** T1, T2
  - **Details:** Replace remaining `font-serif`, `rounded-full`/`rounded-2xl`, and hardcoded `#` light colors with OpenCode `Geist` typography and semantic surface tokens.
  - **DoD:** All secondary chat screens, modals, and docks match OpenCode's light/dark design system.

- [x] **T29 — Add OpenCode Session Status Bar / Micro-telemetry**
  - **Owner:** Frontend UI
  - **Scope:** `frontend/src/features/chat/components/ChatWindow.tsx`, `frontend/src/features/chat/components/ChatInput.tsx`
  - **Dependencies:** T1, T13
  - **Details:** Surface a quiet, consistent status indicator for active provider connection/error state and session token/cost summary.
  - **DoD:** Provider/session telemetry is visible without cluttering the composer.

---

### Phase 5 — Performance, Architecture, State & Accessibility Hardening

- [ ] **T30 — Decompose `ChatWindow.tsx` (3,970 lines, 132 hooks)**
  - **Owner:** Frontend Architecture
  - **Scope:** `frontend/src/features/chat/components/ChatWindow.tsx`
  - **Dependencies:** None
  - **Details:** Extract header, workspace router, split-pane layout, and modal orchestrator into focused components/hooks.
  - **DoD:** `ChatWindow` shrinks to a thin orchestrator with isolated re-render boundaries.

- [ ] **T31 — Decompose `ChatInput.tsx` (3,028 lines, 70 hooks)**
  - **Owner:** Frontend Architecture
  - **Scope:** `frontend/src/features/chat/components/ChatInput.tsx`
  - **Dependencies:** T13, T14
  - **Details:** Extract model/effort popover, `Plus` context menu, quote chips, and queued-messages list into dedicated subcomponents.
  - **DoD:** Typing in the composer does not re-render unrelated popovers/menus.

- [ ] **T32 — Decompose `ChatMessages.tsx` (2,076 lines) & memoize/virtualize message rows**
  - **Owner:** Frontend Performance
  - **Scope:** `frontend/src/features/chat/components/ChatMessages.tsx`
  - **Dependencies:** T17
  - **Details:** Extract a `React.memo`-wrapped `ChatMessageRow` with stable callbacks and add windowing/`content-visibility` for long transcripts.
  - **DoD:** Streaming or hover updates only re-render the active row.

- [ ] **T33 — Memoize `MarkdownBlocks` & code-split `katex`, `Prism`, `MermaidRenderer`**
  - **Owner:** Frontend Performance
  - **Scope:** `frontend/src/features/chat/components/AssistantResponse.tsx`
  - **Dependencies:** None
  - **Details:** Memoize `MarkdownBlocks` and completed block nodes during streaming; lazy-load `katex`, `MermaidRenderer`, and Prism language packs on demand.
  - **DoD:** Main chat bundle shrinks and streaming does not re-parse completed markdown blocks.

- [ ] **T34 — Lazy-load heavy `intelligent-ui` renderers & migrate their hex colors**
  - **Owner:** Frontend Performance / UI
  - **Scope:** `frontend/src/features/chat/components/intelligent-ui/`
  - **Dependencies:** T1
  - **Details:** Code-split `ChartVisualRenderer`, `DiagramPreviewTools`, `CompositePresentationRenderer`, `RippleCalculatorSurface`, `DecisionGuideBlockView`, etc. via `React.lazy` + `Suspense`, and migrate hardcoded hex colors to semantic tokens.
  - **DoD:** Heavy visual renderers load only when their block type appears in a message.

- [ ] **T35 — Decompose `ComparisonWorkspace.tsx` (1,457 lines) & deduplicate `ComparisonTableSurface.tsx`**
  - **Owner:** Frontend Architecture
  - **Scope:** `frontend/src/features/chat/comparison-workspace/ComparisonWorkspace.tsx`, `frontend/src/features/chat/comparison-workspace/ComparisonTableSurface.tsx`
  - **Dependencies:** T34
  - **Details:** Split `ComparisonWorkspace` into toolbar, matrix table, evidence/chart tab (lazy-loading `ChartVisualRenderer`), and skeleton; collapse duplicated fallback JSX in `ComparisonTableSurface`.
  - **DoD:** Clean, modular comparison workspace with no duplicated fallback branches.

- [x] **T36 — Eliminate N+1 conversation hydration in `useConversationHydration.ts`**
  - **Owner:** Frontend State / Performance
  - **Scope:** `frontend/src/features/chat/hooks/useConversationHydration.ts`
  - **Dependencies:** None
  - **Details:** Stop firing `Promise.allSettled` of `/api/conversations/:id` for every conversation on mount; hydrate only the active conversation (lazy-loading others on selection) and show a retry banner on error.
  - **DoD:** Initial chat load issues 1 list request + 1 active detail request, with visible error/retry UI.

- [ ] **T37 — Decompose `chatRunExecutor.ts` (1,773 lines) & stop swallowing errors**
  - **Owner:** Frontend State
  - **Scope:** `frontend/src/features/chat/state/chatRunExecutor.ts`, `frontend/src/features/chat/services/chatPreferencesApi.ts`, `frontend/src/features/chat/services/feedbackApi.ts`
  - **Dependencies:** None
  - **Details:** Split `chatRunExecutor` into SSE parser, stream-resume storage, and run dispatcher; replace `.catch(() => {})` / `.catch(() => undefined)` with structured error reporting and Zod schema validation.
  - **DoD:** Zero silent catch blocks; API payloads validated at runtime.

- [x] **T38 — Harden `ChatAuthContext` sign-out & validate `chatApi` / `storageUploads` payloads**
  - **Owner:** Frontend Auth / State
  - **Scope:** `frontend/src/app/auth/ChatAuthContext.tsx`, `frontend/src/app/api/chatApi.ts`, `frontend/src/app/files/storageUploads.ts`
  - **Dependencies:** None
  - **Details:** Wrap `signOut` in `try/finally` so local state always resets, and replace unchecked `as` casts with runtime validation.
  - **DoD:** Sign-out never leaves stale auth/chat state; API/upload responses are validated.

- [x] **T39 — Add `Tab` focus traps & keyboard navigation to all chat modals/menus**
  - **Owner:** Frontend A11y
  - **Scope:** `frontend/src/features/chat/components/CustomInstructionsModal.tsx`, `frontend/src/features/chat/components/QuickScheduleModal.tsx`, `frontend/src/features/chat/components/ModelCatalogModal.tsx`, `frontend/src/features/chat/components/ImageLightboxModal.tsx`, `frontend/src/features/chat/components/ChatInput.tsx`, `frontend/src/features/chat/components/ChatSidebar.tsx`
  - **Dependencies:** None
  - **Details:** Extract a shared focus-trap/restore-focus modal wrapper and add full `ArrowUp`/`ArrowDown`/`Escape` navigation to popovers and menus.
  - **DoD:** Keyboard-only users can navigate every modal and dropdown without focus escaping.

- [ ] **T40 — Decouple `useInThreadFind`, `useConversationExport`, and `SpeechPlaybackControl`**
  - **Owner:** Frontend Architecture
  - **Scope:** `frontend/src/features/chat/hooks/useInThreadFind.ts`, `frontend/src/features/chat/hooks/useConversationExport.ts`, `frontend/src/features/chat/components/SpeechPlaybackControl.tsx`
  - **Dependencies:** None
  - **Details:**
    - Remove global sidebar/header Escape orchestration from `useInThreadFind`.
    - Decouple `useConversationExport` from `app/api/chatApi` so it operates purely on `ConversationExportTarget`.
    - Replace `SpeechPlaybackControl` module-global `activeStopListeners`/`activePlaybackToken` with React context/store and mount on demand.
  - **DoD:** All three units are cleanly scoped, testable, and free of cross-concern coupling.

- [x] **T41 — Normalize `localStorage`/`sessionStorage` & resolve feature-boundary leaks**
  - **Owner:** Frontend Architecture
  - **Scope:** `frontend/src/features/chat/`, `frontend/src/shared/`
  - **Dependencies:** None
  - **Details:** Route chat `localStorage`/`sessionStorage` access through one safe typed storage helper, and move shared provider logos (`benchmarks/publicApi.ts`) and cross-cutting auth/API hooks out of `app/`/`benchmarks/` into `shared/`.
  - **DoD:** `npm run check:feature-boundaries` passes cleanly with zero chat boundary violations.

- [ ] **T42 — Extract oversized non-chat screens & move dev preview harnesses out of `features/chat/`**
  - **Owner:** Frontend Hygiene
  - **Scope:** `frontend/src/features/chat/components/WelcomeCinematicModal.tsx`, `frontend/src/features/chat/components/FeedbackScreen.tsx`, `frontend/src/features/chat/*Preview.tsx`, `frontend/*.html`
  - **Dependencies:** None
  - **Details:** Move `WelcomeCinematicModal` (1,816 lines) and `FeedbackScreen` (1,069 lines) into dedicated feature/shared modules (fixing swallowed catches), and relocate the 5 preview `.tsx` + 2 `.html` harnesses into `frontend/src/dev/` or `e2e/fixtures/`.
  - **DoD:** `features/chat/` contains only production chat code and unit tests.
