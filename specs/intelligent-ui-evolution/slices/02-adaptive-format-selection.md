# Slice 02 — Adaptive format selection

## Contract unlocked

Allow a specifically enabled model to choose a Sara-native response format for a request when a visual would improve comprehension. Keep prose for short/direct answers and preserve the current parser, schema validation, bounded repair, and fallback behavior.

## Gate

The separate backend gate is `INTELLIGENT_UI_ADAPTIVE` plus `INTELLIGENT_UI_ADAPTIVE_USER_IDS`, `INTELLIGENT_UI_ADAPTIVE_PROVIDERS`, and `INTELLIGENT_UI_ADAPTIVE_MODELS`. It requires a known chat-capable catalog model, an authenticated user or explicit `*`, an allowed provider, and the exact lowercased `provider:model` pair. All settings are empty/off by default. Voice prompts remain unchanged. This gate does not alter the comparison-workspace gate.

## Implementation

Eligible full chat requests receive a short system-instruction addition encouraging a compact composite for multi-step explanations, concepts, or supported comparisons; a diagram for relationships; charts only from grounded values; and prose for direct facts and greetings. Existing `finalizePresentationResponse` remains the only format validator and repair owner. No model-supplied component names, actions, HTML, or URLs are introduced.

## Verification

- Unit tests cover every gate condition, chat-model eligibility, exact model keying, custom provider selection, and voice/default prompt exclusion.
- Mocked provider-edge integration tests prove the gated prompt behavior in both streaming and non-streaming chat generation.
- Existing deterministic repair and `AssistantResponse` tests continue to cover invalid-format recovery and readable prose.
- No live provider calls. Before enabling any model, run the offline prompt evaluation and inspect the output quality by intent class.
