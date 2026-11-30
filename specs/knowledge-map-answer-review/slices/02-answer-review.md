# Slice 02: Answer review

## Contract

An assistant answer with source context offers “Review answer”. The review presents a short coverage summary, supported points linked to the supplied evidence, and unresolved information/gaps. It must not add outside facts or imply that missing evidence proves a claim false.

## API seam and owner

- Add `answer-review` to `ChapterChatRequestSchema.analysisMode`.
- Add optional structured review data to the service result and persisted assistant message: a bounded summary, bounded supported points with resolved citation IDs, and bounded missing-information statements.
- The panel sends the original question, answer, and current answer's available source context using the existing request lifecycle. If saved attachments are unavailable, hide/disable the review action with the existing reattach guidance.
- Resolve every supported point alias through `resolveChapterCitations`; reject malformed items and include citations in the ordinary result citation collection.
- `ChapterChatSources` owns the compact review card and source navigation.

## Human-visible artifact

The review is immediately scannable and each evidence item can open its excerpt/page. Missing information is stated as what the supplied sources do not answer.

## Verification

- Add focused service contract coverage for valid/invalid citation aliases and bounded review content.
- Confirm both new analysis modes coexist with comparison mode and legacy messages.
- Run required workspace typecheck, tests, and build; capture the review card and run `screenshot-critique`.

## Delegated decisions

Internal naming and reversible presentation details may be chosen during implementation. Do not treat model assertions as evidence or expand the source set.
