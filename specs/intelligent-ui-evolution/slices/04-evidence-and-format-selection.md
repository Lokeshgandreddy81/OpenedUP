# Slice 04 — Evidence and format selection

## Contract unlocked

The dynamic production chat path does not perform a separate comparison search. Table evidence is sanitized against user-supplied conversation content; claims without support remain marked as estimates. The older comparison generator retains search adapters for evaluation and tests, but is not a production chat route.

## Behavior and ownership

- `sanitizeTableEvidenceInContent` calls `sanitizeComparisonEvidence` with the conversation messages. A model-written URL is retained only when it appears in supplied user content; otherwise the claim is marked unsourced and its cell evidence link is removed.
- Comparison tables associate evidence with declared cells and keep estimates labeled. Sara's evidence chip preserves native link semantics for retained URLs.
- Adaptive presentations continue to use the existing Sara-native composite, diagram, chart, and specialized renderers. Charts are allowed only when the request or supplied context contains real or transparently calculated values; this slice adds no new arbitrary visual type.
- The full-trace fixture uses a user-supplied URL and a mocked model response. It does not exercise a live search provider or production search integration.

## Verification

- Comparison-generation evaluation tests cover their legacy search helper's default no-network behavior, untrusted tool snippets, URL sanitization, and empty/error/timeout fallback.
- The `processChat` full-trace fixture and Playwright provider-to-reopen trace use a user-supplied URL and mocked model response; they verify the supplied link survives sanitization and renders in the UI.
- Existing comparison workspace tests prove unsupported scores retain the `Unsourced, estimate` badge.
- Live model quality remains an external rollout check. No production search provider is configured or required by the dynamic UI path.
