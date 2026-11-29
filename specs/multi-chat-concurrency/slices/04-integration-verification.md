# Slice 04: Concurrent persistence and browser proof

## Contract

Prove same-user conversations run concurrently with isolated text, swarm state, cancellation, persistence, and unread completion. Verify one run stopping does not affect another, the client cap notice is non-destructive, and a draft promoted after navigation never takes over the viewport. Verify logout/account switch aborts all active streams.

## API seam

Use deterministic delayed stream fixtures in the existing Playwright setup. Exercise both the app's actual sidebar/composer path and the existing conversation persistence APIs. Keep stream payload markers distinct per conversation.

## Human-visible artifact

The E2E sequence shows Chat A continuing in the background while Chat B starts, then both chats reattach to their own final messages and swarm state.

## Verification

- Browser E2E in Chromium and WebKit for New Chat, second send, switching, independent completion, and transcript isolation while streams are held open.
- Registry unit tests cover client capacity, independent stop, draft rekey/late callbacks, unread clearing, and logout cleanup.
- Add a repository test for concurrent appends to two conversations owned by the same user.
- Run contracts tests, frontend tests, focused and full backend tests, workspace typecheck, production build, and Pino privacy/size checks.
- Run `screenshot-critique` as the last visual check on captured E2E states.

## Decisions delegated

Use existing test helpers and Playwright configuration. Do not introduce live provider calls or deployment credentials.

## Must stay green

Existing Phase 1/2, T1/T2, D1/D2, C1-C8, subagent pill/popover, and telemetry privacy/size tests.

## Feedback that changes this slice

Only a reproducible conflict on different conversation writes would justify revisiting the schema; the initial audit found conversation-scoped sequence constraints and transactions.
