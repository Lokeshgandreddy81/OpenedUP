# 03 — Chart scale

## Contract

Charts use the available chat content width without becoming oversized. Axis
labels, legends, and values stay legible; larger category sets scroll within the
chart region instead of widening the conversation.

## Owner and seam

`ChartVisualRenderer` owns chart sizing, internal overflow, and responsive
layout. Keep the shared chat width as a maximum, not a forced intrinsic size.

## Verification

- Inspect bar, line, and doughnut charts with short and long category labels at
  1440px and 390px.
- Check dense data for local scrolling and clipped labels; confirm no page-level
  horizontal overflow.
- Capture chart crops and run `screenshot-critique` as the last visual check.

## Out of scope

No chart palette, chart-type selection, or data transformation changes.
