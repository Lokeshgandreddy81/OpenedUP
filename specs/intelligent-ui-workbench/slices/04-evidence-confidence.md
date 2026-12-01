# Slice 04 — Evidence and confidence

## Goal

Make each recommendation's supporting evidence, confidence label, and information gaps visible in the existing comparison workspace.

## Contract and owner

- Reuse `ComparisonWorkspaceEvidence` and each cell's `evidenceIds`; do not create a second provenance schema.
- `ComparisonWorkspace` owns the evidence panel. Show source, claim, and the existing qualitative confidence label together for evidence linked to the recommended option and its compared cells. Add an at-a-glance map grouping high-confidence sources as well-supported, medium/low-confidence sources as uncertain, and unsourced items or criteria gaps as missing evidence.
- Missing evidence and `unsourced` evidence are labeled plainly. Do not convert confidence labels into probabilities.
- Keep the map neutral and text-led; do not use colored status pills, fills, or pill borders.
- Use the declared option name in the recommendation heading, while keeping its ID internal. Keep source and confidence metadata readable at mobile widths.
- Old comparison payloads without evidence remain valid and render without the panel.

## Human-visible checkpoint

The comparison preview shows a selected recommendation, its supporting sources and qualitative confidence, plus a visible missing-evidence state when no support is linked.

## Verification

- Extend schema/consumer tests for recommendation-to-cell evidence association, unsourced evidence, and empty evidence.
- Capture desktop and 375px mobile output and run `screenshot-critique` last.
- Preserve existing source links and keyboard navigation.

## Firewalls

No fabricated citations, external source fetching, confidence probability, or duplicate evidence owner.

## Visual follow-up

- On narrow screens the comparison workspace's current mobile table continues to hide the Quality and Weighted score columns. The evidence map remains visible; revisiting the table's mobile presentation is a separate layout task.
