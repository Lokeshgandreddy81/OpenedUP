# 02 — Payload validation

## Contract

Every structured visual is resolved to a supported canonical type and validated
before its renderer receives it. The result clearly distinguishes a renderable
payload from an unsupported or invalid one and carries actionable issue text.

## API seam and owners

- Add schemas and a pure validation result in `packages/contracts/src` beside
  the existing intelligent UI types; export it through the package index.
- Keep wrapper/fence/legacy alias handling in one frontend resolver under
  `frontend/src/features/chat/components/intelligent-ui/`.
- Make `IntelligentUiDispatcher` consume the resolver result and route only
  canonical payloads. Remove its duplicate inline checks and broad overlapping
  type guesses when the new resolver owns those decisions.
- Renderers own display and interaction. They must not independently reinterpret
  a different payload dialect from the dispatcher.
- Put Gantt schedule derivation in one pure shared utility and have both the
  validator and renderer consume that result; do not duplicate the interval,
  waiting-time, or average calculations.

## Compatibility

Preserve the existing explicit type aliases, direct array form, nested
`visualization`/`data` wrappers, and field aliases that current renderers
already accept. Normalize only known aliases. Unknown or unsupported structures
must return issues rather than reaching React. There are no stored payloads and
no migration is required.

## Validation rules

- Bound untrusted collection sizes and require renderable content.
- Require finite numeric chart values and valid x/value alignment; require
  supported chart types.
- Validate array step references against array indices and allowed actions.
- Validate lifecycle transitions against known state IDs.
- Validate pipeline stage content and comparison-table column/row alignment.
- Check Gantt interval shape through the shared schedule derivation. Expose
  inconsistent supplied metrics/table as warnings when a safe display is still
  possible; never substitute model-provided metrics for derived values.
- Return structured errors/warnings without throwing or silently dropping
  meaningful facts.

## Review and verification

Inspect representative valid, legacy, missing-field, non-finite, oversized,
misaligned, and inconsistent payloads through the dispatcher. Run typecheck and
production build. Manually confirm each supported visual still renders.

## Decisions delegated

Choose the smallest schema utility shape that composes with the installed Zod
version. Keep validation pure and do not pull UI dependencies into contracts.
