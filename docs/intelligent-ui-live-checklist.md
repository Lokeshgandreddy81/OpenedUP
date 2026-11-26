# Intelligent UI live checklist

Use this checklist for a short production smoke check. Keep provider credentials in the approved secret store or the operator's local environment; never place keys in this document, chat, logs, or commits.

## Runtime controls

- Backend prompting is enabled by default for supported chat models. `INTELLIGENT_UI_ADAPTIVE=false` or `0` disables the adaptive visual instructions. Optional `INTELLIGENT_UI_ADAPTIVE_USER_IDS`, `INTELLIGENT_UI_ADAPTIVE_PROVIDERS`, and `INTELLIGENT_UI_ADAPTIVE_MODELS` values restrict which requests receive those instructions; leave them unset for the default broad rollout.
- The frontend comparison workspace is enabled by default. `VITE_INTELLIGENT_UI_V1=false` disables that workspace at build time; it does not disable other validated visual renderers. Old `intelligent_ui_v1` localStorage overrides are cleared on first access.
- The production chat path does not call the legacy comparison generator or perform search. Evidence from supplied context is sanitized, and unsupported evidence remains marked as an estimate.

## Five-minute check

1. **Minute 0–1:** Confirm the adaptive backend kill-switch is unset and no unintended cohort restrictions are configured. Confirm the frontend build does not set `VITE_INTELLIGENT_UI_V1=false`.
2. **Minute 1–2:** In a supported account and model, ask for a comparison and confirm the workspace loads with criteria, options, and evidence labels.
3. **Minute 2–3:** Move one weight slider; confirm ranking updates, then Undo restores the previous winner.
4. **Minute 3–4:** Select **Switch to text**, confirm the readable comparison remains, then retry a comparison and confirm normal chat recovery is available.
5. **Minute 4–5:** Check logs and user-visible output for provider errors, invented sources, or broken visuals. Unsupported scores must remain marked **Unsourced, estimate**. Also try a direct factual question and confirm it remains ordinary prose.

## Rollback

Set `INTELLIGENT_UI_ADAPTIVE=false` to stop adding adaptive visual instructions. To disable the interactive comparison workspace, build the frontend with `VITE_INTELLIGENT_UI_V1=false`. These controls have separate scopes: the backend switch does not prevent the frontend from rendering a visual returned by the model, and the frontend switch only changes comparison-table rendering. Reopen an existing chat after the frontend redeploy to confirm the comparison remains readable.
