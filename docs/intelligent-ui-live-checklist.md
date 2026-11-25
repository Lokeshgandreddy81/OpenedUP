# Intelligent UI live checklist

Use this checklist for a controlled, five-minute comparison workspace check. Keep provider credentials in the approved secret store or the operator's local environment; never place keys in this document, chat, logs, or commits.

## Gate configuration

- `INTELLIGENT_UI_V1`: master switch. Set to `true` only for an approved rollout; default off.
- `INTELLIGENT_UI_V1_USER_IDS`: comma-separated user IDs in the rollout cohort.
- `INTELLIGENT_UI_V1_PROVIDERS`: provider IDs permitted for the feature.
- `INTELLIGENT_UI_V1_MODELS`: provider/model pairs permitted for the feature.
- `INTELLIGENT_UI_V1_SEARCH`: optional search switch. Default off; it is active only while the master switch and request gates pass. Search failure degrades to unsourced estimates.

The effective allowlist key is `provider:model`. Keep the provider and catalog model ID aligned with the model selector.

## Five-minute check

1. **Minute 0–1:** Confirm the master switch, cohort, provider/model allowlists, and optional search switch in the deployed environment.
2. **Minute 1–2:** In an allowed account, compare two familiar options and confirm the workspace loads with criteria, options, and evidence labels.
3. **Minute 2–3:** Move one weight slider; confirm ranking updates, then Undo restores the previous winner.
4. **Minute 3–4:** Select **Switch to text**, confirm the readable comparison remains, then retry a comparison and confirm normal chat recovery is available.
5. **Minute 4–5:** Check logs and user-visible output for provider errors, invented sources, or broken visuals. A score without tool-sourced evidence must remain marked **Unsourced, estimate**.

## Rollback

Set `INTELLIGENT_UI_V1=false` and redeploy or refresh the relevant service configuration. The normal generation path should return readable text and legacy comparison tables. Reopen an existing comparison chat and verify it renders as text/table without workspace controls. Keep the rollout disabled until the cause is understood.
