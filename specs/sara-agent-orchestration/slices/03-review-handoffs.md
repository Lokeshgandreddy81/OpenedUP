# Slice 03 — Review and handoff records

## Contract

The coordinator assigns explicit review edges after initial reports. A reviewer runs against named report(s); the target and result are recorded. Handoff and review are not marked complete until the corresponding provider result exists. The coordinator synthesizes from available reports/reviews and identifies gaps without implying missing work succeeded.

## API seam and ownership

Backend orchestration owns review planning/execution and synthesis dossier assembly. Shared contracts represent review assignment, status, and result. Reuse current provider adapter and parallel execution limit; do not add a new agent runtime or tools in this slice.

## Verification

Test review routing/target validation, completed/failed/cancelled reviews, partial report availability, handoff progress, and synthesis inputs. Run focused backend/contract tests and typecheck. No visual artifact in this slice.

## Decisions delegated

Exact number of review edges is delegated to validated coordinator output bounded to 1–4; avoid an all-to-all fanout unless the plan explicitly requires it.

## Must stay green

No claims of disagreement or consensus absent messages; existing report attribution and failure visibility.

## Human feedback

No blocking review needed.
