# Slice 03 — Decision history

## Goal

Let a user explicitly record a decision made while reviewing a decision guide, including who made it, its reason, and assumptions, and reopen that record later in the same chat.

## Contract and owner

- `DecisionGuideBlockView` owns the entry form; its existing `interactiveUiState` key owns the bounded chat-local saved records.
- A record contains the guide title, selected option, decision maker, user-entered reason, user-entered assumptions, and timestamp. Older records without a decision maker remain readable and display “Not recorded.” Cap the local history at 20 records per guide block.
- Saving is explicit. Reopening displays records without changing them. Older guides with no history remain unchanged.
- The conversation transcript and project data are not mutated.

## Human-visible checkpoint

Complete a decision guide, save a decision with a reason and assumption, reload the same chat and reopen the guide, then verify the record remains. Other guide messages remain isolated.

## Verification

- Test bounded records, malformed local state, cap behavior, reload, and isolation by message key.
- Test the visible save/reopen flow and preserved legacy decision guides at desktop and 375px mobile widths.
- Run `screenshot-critique` last.

## Firewalls

No automatic decision extraction, project-level history, server persistence, or changes to existing questionnaire submission.

## Visual follow-up

- The entry header now stacks the Close action beneath the option title at narrow widths, and decision details align with the section heading. The mobile capture still inherits the narrow assistant response column, so long reasons and assumptions wrap more than they do on desktop. Widening that shared chat response column should be handled at the chat layout level rather than with a viewport-sized decision-log panel.
