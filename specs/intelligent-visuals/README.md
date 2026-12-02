# Sara learning presentations

## Next Agent Prompt

Status: slices 04–06 are implemented. The composable contract, prompt policy,
dispatcher, composite renderer, safe fallbacks, and new-turn follow are covered
by the composite/presentation and `chatScrollBehavior` tests (2026-12-03). The
full backend test suite still has four pre-existing prompt assertions for exact
guidance absent from the current prompt. Manual live chat replay and the
unprimed screenshot-critique remain the only outstanding review gates.
Let Sara choose a useful composition from the lesson goal and evidence; do not
reintroduce a fixed topic-to-renderer rubric. Keep charts grounded in supplied
or transparently derived data. Preserve unrelated worktree edits. Do not add
raw HTML or script execution to generated presentation payloads.

### Checklist

- [x] [01 — Visual choice](slices/01-visual-choice.md)
- [x] [02 — Payload validation](slices/02-payload-validation.md)
- [x] [03 — Readable recovery](slices/03-readable-recovery.md)
- [x] [04 — Creative presentations](slices/04-creative-presentations.md)
- [x] [05 — New-turn follow](slices/05-new-turn-follow.md)
- [x] [06 — Validated presentation delivery](slices/06-validated-presentation-delivery.md)

## Goal

Sara should shape an explanation into the presentation that best teaches the
idea. She may use prose, a diagram, a data view, or a composed presentation and
should adapt when a learner rejects a presentation. The existing visual
taxonomy is a set of rendering capabilities, not a decision menu the model
must follow.

## Ownership and invariants

- The backend prompt owns the teaching and presentation decision. It considers
  the learning goal, supplied evidence, learner level, and feedback already in
  the conversation. Voice mode stays spoken by default but honors an explicit
  request for a rendered visual deliverable.
- Shared contracts own the safe declarative presentation payload and validate
  its structure. The backend finalizes explicit presentation requests against
  this contract, and the stream's final content replaces any provisional draft.
  Repair may reshape the answer but cannot add evidence or claims.
- One frontend resolver owns payload normalization and validation. One
  presentation renderer owns composition and visual hierarchy; existing
  renderers remain available as components and for earlier stored answers.
- Composite presentations sit inside the chat canvas: use transparent borders
  and no outer shadow, with spacing and restrained color to separate content.
- `AssistantResponse` owns Markdown sequencing. Surrounding prose remains
  visible when a visual fails.
- A chart requires real values present in the conversation/context or values
  that can be transparently derived from them. A conceptual explanation must
  use a conceptual presentation instead of made-up metrics.
- A malformed explicit presentation gets one schema-guided repair attempt. If
  that fails, a deterministic valid card preserves available answer text so an
  unsupported renderer format never becomes a dead end.
- Generated output remains declarative. The model cannot execute HTML,
  JavaScript, or arbitrary SVG in the page.
- `ChatMessages` owns scroll anchoring. A newly submitted user turn moves the
  view to the latest turn; later manual scrolling remains respected while the
  assistant streams.
- Presentation feedback stays in conversation history; no preference
  persistence or data migration is introduced.

## Slice graph

1. **04 — Creative presentations.** Add a composable, validated presentation
   contract; teach Sara to choose and compose it based on the learning goal and
   evidence; render safe blocks through the existing dispatcher boundary.
   Preserve legacy visual types. Review a conceptual lesson, a
   data-supported lesson, explicit visual rejection, and invalid presentation
   recovery. Run `screenshot-critique` on the candidate visual before accepting
   it.
2. **05 — New-turn follow.** Make the chat follow a new user turn even when the
   reader had scrolled up, while keeping the follow state user-controlled after
   that transition. Review a near-bottom send, a scrolled-up send, and manual
   scrolling during streaming.
3. **06 — Validated delivery.** Converge model output on the shared presentation
   contract, repair malformed output once, and reconcile the streamed draft with
   the authoritative final response before saving.

## Risks

- A prompt-only change cannot unlock presentation combinations while the
  frontend contract rejects them. The composable contract and renderer must
  ship with the prompt change.
- Arbitrary model-generated markup would add execution and accessibility risks;
  use bounded React-rendered blocks instead.
- Visual failure recovery must not replace authored prose or invent a chart to
  fill a gap.
- The chat send path inserts a user message and assistant placeholder together;
  scroll ownership must detect the new user turn rather than infer it from the
  last message alone.

## Verification

Use the same chat response-to-renderer path for each scenario. Confirm that a
conceptual question gets no invented measurements, a data-backed question can
use its actual values, repeated negative feedback changes the next
presentation, malformed output keeps its explanation readable, and sending a
question while scrolled up reaches the new turn. Repository typecheck and
production build pass. Do not accept a visual shot until the unprimed
`screenshot-critique` pass is complete.

## Prior visual plan

The earlier slices established canonical payload validation and readable
fallbacks. Their closed topic-to-renderer examples are superseded by slice 04;
the concrete output formats remain usable, but they no longer constrain Sara's
choice.
