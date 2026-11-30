# Slice 3: automatic threshold and context UI

Add estimated context usage based on known model limits and serialized prompt size. Label estimates as estimates. Automatically request compaction only at a safe threshold and when no stream is active; preserve the current turn and attachments. Show a context usage indicator and checkpoint savings/status. Provide keyboard access and narrow-width behavior.

Verify threshold boundaries, unknown model limits, active streams, and checkpoint continuity in unit and browser tests. For visual review, run `screenshot-critique` as the last check before accepting the UI.
