# Choices ledger

## Needs user review

### Plan completion is local and resets when the answer is reopened

When a learner checks off “Define the goal” and then opens the same saved chat again, the answer still shows the same checklist but starts unchecked. Today the checkmarks exist only while that rendered answer stays mounted; an alternative would save each learner's progress with the conversation and restore it on another visit or device. The current choice avoids adding a new persistence contract and keeps the model-authored answer unchanged. **Gap:** the request did not say whether checklist progress should sync or survive reopening. **Reach:** if learners treat these plans as ongoing work, progress persistence may matter. **Verdict:** needs-user; provisional choice is to keep completion ephemeral until there is a product requirement for saving progress. **Confidence:** low.

## Sound

### Actionable plans use a separate block from explanatory steps

When Sara explains a process, its numbered steps stay read-only; when a learner asks for a task plan, a separate `plan` block makes those steps checkable. Today this distinction avoids turning every educational sequence into a task tracker; the alternative would make all step lists interactive and could imply work the learner never asked to track. **Gap:** the spec suggested plan checkboxes but left the payload shape open. **Reach:** future interactions can attach only to explicit plan blocks. **Verdict:** sound; it follows the distinction between teaching a sequence and tracking a user's actions. **Confidence:** high.

### Sara owns the checkbox behavior; model data contains no action names

When the model returns a plan, it can provide bounded step text but cannot tell the app to run code, navigate, or call a tool. Today the shared schema rejects unknown action properties and Sara wires native checkboxes to local completion state; the alternative would let generated data name behaviors that every consumer must interpret and secure. **Gap:** the spec required bounded, developer-owned actions but did not require a particular UI primitive. **Reach:** future interactive blocks should follow the same rule: model data describes content; application code owns what a control does. **Verdict:** sound; this keeps generated content from becoming executable instructions. **Confidence:** high.

### Use native checkboxes and a live completion count

When a learner tabs to a task and presses Space, the browser's checkbox behavior changes its checked state and an accessible status announces the total. Today this uses the platform control and keeps the existing borderless neutral cards; the alternative would build custom buttons and keyboard handling that must re-create browser accessibility behavior. **Gap:** the spec named keyboard and accessibility but left the interaction control open. **Reach:** this favors native controls for later simple interactions where they fit Sara's visual system. **Verdict:** sound; the browser already provides the expected keyboard and screen-reader semantics. **Confidence:** high.
