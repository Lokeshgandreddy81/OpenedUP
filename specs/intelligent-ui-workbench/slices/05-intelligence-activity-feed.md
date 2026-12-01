# Slice 05 — Intelligence activity feed

## Goal

Present recent analyses, changed assumptions, and new recommendations from the current chat in one readable, bounded feed.

## Contract and owner

- Add a strict `intelligence_activity` composite block with 1–12 entries. Each entry has a stable ID, category (`analysis`, `assumption_change`, `recommendation`), bounded summary, and optional date text only when supplied in context.
- A dedicated `IntelligenceActivityBlockView` renders the block in source order. It does not create a competing live event source or infer chronology beyond the supplied order.
- Routing guidance uses only current-chat content and supplied attachments. Missing dates stay absent.
- Existing live `ActivityTimeline` remains the owner of in-progress tool and agent activity.

## Human-visible checkpoint

A deterministic preview presents a mixed set of three event categories in one readable list, with optional dates and long text wrapping at desktop and 375px mobile widths.

## Verification

- Strict schema tests cover bounds, categories, unique IDs, and optional dates.
- Consumer tests exercise answer-to-render and preserve surrounding prose on invalid blocks.
- Backend cross-stage tests cover explicit feed requests, insufficient history, and ordinary activity near-misses.
- Capture desktop and mobile output and run `screenshot-critique` last.

## Firewalls

No background event collection, new backend activity pipeline, invented timestamps, or replacement of live run activity.
