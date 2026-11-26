# 11 — AI Elements clarification questionnaire

## Reference

shadcn/ui AI Elements describes a Questionnaire pattern for bounded clarifications and native answer controls. Sara adapts the interaction idea inside its existing validated composite catalog instead of adopting another UI runtime or package.

Reference: [shadcn/ui AI Elements](https://ui.shadcn.com/docs/ai-elements) and [Questionnaire component](https://ui.shadcn.com/docs/components/base/questionnaire).

## Sara behavior

- An adaptive composite may include one question, an optional description, and two to six unique answer choices when a missing preference materially changes the recommendation.
- Sara validates the block through the existing shared composite schema and renders it with native controls styled to Sara's visual system.
- Choosing an option selects it locally. The learner must press “Continue with this answer” to send the clarification through the existing chat callback.
- The submitted text contains the question and selected choice; it does not invoke a tool or perform an external action.
- Invalid questionnaire data follows the existing visual-error path while surrounding prose remains visible.

This is a single-question clarification, not a multi-step survey. Freeform answers, conditional questions, skip/navigation state, and persistence remain deferred.
