# Subagent lifecycle choices

## Sound choices

### The floating card leaves the composer and count pill readable

- **When:** Final visual review.
- **The choice:** The open card sits above the count pill, with clear space between the card, pill, and composer. The first screenshot review found the shadow too close and labels too faint; the card gap and muted text colors were adjusted, then the same browser frame was reviewed again. The final review found no concrete overlap and readable labels and timers. The 3×3 dots remain subtle at full scale but clear in the zoomed crop.
- **The gap:** The task asked for a compact floating card but did not give exact spacing or contrast values.
- **The reach:** Future visual changes should preserve the separation between these three stacked controls and the running rows.
- **Verdict:** Sound; the final candidate was checked at full and zoomed scale in Chromium and WebKit.
- **Confidence:** High.

### The cancellation registry lives in process memory

- **When:** Lifecycle implementation.
- **The choice:** A running server stores each active swarm in a map keyed by its run ID. If a cancel request reaches a different server instance, it gets the same 404 as an unknown run. For example, a user's stream starts on server A and the cancel request reaches server B; server B has no local callback, so it reports unavailable and never guesses which worker to stop. A shared database or queue could route the request across servers, but would add durable coordination for short lived work.
- **The gap:** The task asked for a lightweight in-memory registry and explicitly allowed a 404 when a request reaches a different instance.
- **The reach:** Multi-instance cancellation depends on request affinity. Cross-instance cancellation would require a shared control channel later.
- **Verdict:** Sound; it follows the requested runtime scope and keeps control local to the worker.
- **Confidence:** High.

### Ownership comes from the authenticated request

- **When:** Endpoint implementation.
- **The choice:** The route reads the user ID from the verified request principal and checks it against the registry owner. If another user guesses a run ID, they get the same 404 as for a missing run and the callback is not called. Accepting an owner ID from the request body would let a caller claim someone else's identity.
- **The gap:** None; the task required strict authenticated ownership and a non-disclosing 404.
- **The reach:** Future controls on swarm runs should reuse this auth-derived owner check.
- **Verdict:** Sound; it prevents cross-user cancellation and existence leaks.
- **Confidence:** High.

### Agent start times use epoch milliseconds

- **When:** Progress contract and frontend timer.
- **The choice:** New fixed and dynamic agents publish `startedAt` as `Date.now()` milliseconds. A timer subtracts that value from the current wall clock, so opening the popover later still shows the agent's actual age. The UI does not invent an elapsed value when older data omits the timestamp.
- **The gap:** The task allowed either an ISO timestamp or epoch milliseconds and did not specify migration behavior for older snapshots.
- **The reach:** Persisted older nodes can omit this optional field; new live agents get accurate timers.
- **Verdict:** Sound; optional data preserves old records while live state stays truthful.
- **Confidence:** High.

### Cancelled fixed-mode agents still allow synthesis

- **When:** Fixed orchestration cancellation.
- **The choice:** If the user stops every specialist, the coordinator still synthesizes from the user's request and states that those assignments were stopped. Throwing the existing all-failed error would turn an intentional user action into a failed chat.
- **The gap:** The task asked the lead to continue or adapt after cancellation but did not spell out the zero-findings case for fixed mode.
- **The reach:** Fixed-mode cancellation can finish without specialist findings; the answer may have less coverage and the dossier names that gap.
- **Verdict:** Sound; it preserves the user's active chat and discloses missing findings.
- **Confidence:** High.

### Cancellation outcome stays compact in telemetry

- **When:** Telemetry accounting.
- **The choice:** The existing specialist `outcome` field can now contain `cancelled`; no agent text, owner ID, or extra telemetry fields are recorded. For example, a stopped specialist records a short status value while preserving the established compact log format.
- **The gap:** The task prohibited verbose telemetry changes but required cancellation accounting; it did not explicitly name the compact outcome enum.
- **The reach:** Existing consumers that enumerate specialist outcomes may need to handle `cancelled` as a valid value.
- **Verdict:** Sound; it reports the event accurately without adding personal or verbose data, and the production-like log remains below the size limit.
- **Confidence:** Medium.
