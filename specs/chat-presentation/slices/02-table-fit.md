# 02 — Table fit and small-screen reading

## Contract

Markdown tables and comparison tables use space efficiently on desktop. On
small screens, wide data remains readable through local horizontal scroll or
the existing comparison-card presentation. No table may cause page-level
horizontal overflow.

## Owners and seam

- `AssistantResponse` owns Markdown table parsing.
- `.assistant-table-scroll` in `frontend/src/index.css` owns standard table
  overflow, column measures, and row spacing.
- `EducationalTableRenderer` owns the comparison table/card switch.

## Verification

- Check a two-column table, a 5-column results table, and a comparison table at
  1440px and 390px.
- Confirm long cell content wraps or scrolls locally, headers remain associated
  with values, keyboard scroll works, and no page scrollbar appears.
- Capture table crops and run `screenshot-critique` as the last visual check.

## Out of scope

No table data changes, column hiding, or altered comparison-card content.
