# Slice 03: Server stream admission contract

## Contract

Set the per-user active stream cap from `CHAT_MAX_CONCURRENT_STREAMS_PER_USER`, default 3. The fourth active stream for the same authenticated user returns HTTP 429 with `{ error, code: "MAX_CONCURRENT_STREAMS", maxConcurrent }`. A different user has an independent count. Every admitted slot is released exactly once after finish, close, error, timeout, or handler failure.

## API seam

Keep the existing concurrent limiter in `backend/src/platform/http/middleware/rateLimiter.ts` and its existing route wiring. Update its tests and ensure admission/release behavior is shared by both chat stream endpoints.

## Human-visible artifact

An HTTP test observes the structured 429 body and immediate slot reuse after a stream closes or errors.

## Verification

- Test cap 3, fourth rejection, exact response code/max, per-user isolation, and release on response lifecycle events.
- Test response `finish`, `close`, and `error` each release a slot exactly once.
- No telemetry fields are added; run the Pino byte and privacy canaries.

## Decisions delegated

Keep the in-memory per-process counter used by the current service. Distributed shared limits are outside this task.

## Must stay green

Existing rate limiter tests, chat route behavior, and Pino line under 2,500 bytes.

## Feedback that changes this slice

Only a demonstrated deployment requirement for a shared distributed count would change the process-local limit; the brief does not authorize a new storage service.
