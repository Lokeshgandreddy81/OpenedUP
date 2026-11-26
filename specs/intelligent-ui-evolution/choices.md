# Choices ledger

## Needs user review

### Plan completion is local and resets when the answer is reopened

When a learner checks off “Define the goal” and then opens the same saved chat again, the answer still shows the same checklist but starts unchecked. Today the checkmarks exist only while that rendered answer stays mounted; an alternative would save each learner's progress with the conversation and restore it on another visit or device. The current choice avoids adding a new persistence contract and keeps the model-authored answer unchanged. **Gap:** the request did not say whether checklist progress should sync or survive reopening. **Reach:** if learners treat these plans as ongoing work, progress persistence may matter. **Verdict:** needs-user; provisional choice is to keep completion ephemeral until there is a product requirement for saving progress. **Confidence:** low.

### A real search provider still needs a source and key decision

When a learner asks Sara to research a topic, the search gate can be enabled, but the production path currently has no registered search service, so the safe default returns no results and the answer stays unsourced. Today only an internal provider injection can supply results; an alternative would configure a hosted search vendor or a user's own key. The user previously directed that search should use BYOK or be skipped, and no key was available for this work. **Gap:** no provider or key ownership was selected. **Reach:** choosing one determines whether Sara can add live source chips outside mock tests and carries cost/privacy implications. **Verdict:** needs-user; provisional choice is to keep search disabled and skip external calls until a provider/key policy is selected. **Confidence:** medium.

## Sound

### Incomplete inline formatting is repaired only for the live display

When a streamed answer ends mid-marker, Sara can temporarily close a supported inline span so the visible text remains formatted before the model finishes. Today this runs only in the `isStreaming` render path; the original message content and final render remain unchanged. **Gap:** block-level repair and unusual nested delimiters are intentionally not handled by this small adapter. **Reach:** new Markdown syntax should be added only with tests and should not alter persisted content. **Verdict:** sound; reuse Sara's existing renderer and limit the adapter to unambiguous inline cases. **Confidence:** medium.

### AI SDK UI streams adapt into Sara's current renderer

When a backend sends Vercel AI SDK UI Message Stream chunks, Sara can reuse the transport without making the SDK the owner of chat state or visual rendering. Today the adapter accepts text and one schema-validated Sara presentation data part; the alternative would add the SDK runtime and its tool execution model. **Gap:** SDK tools, sources, reasoning, and other data parts do not map into Sara. **Reach:** a separate adapter can later add a part only when Sara has a matching validated contract and a safe owner for its behavior. **Verdict:** sound; keep the compatibility seam at the HTTP stream boundary and require explicit protocol versioning. **Confidence:** medium.

### React Flow is limited to Sara's structured diagram block

When a diagram is represented as validated nodes and edges, React Flow makes it possible to pan and zoom through the graph without handing control of rendering or behavior to model output. Today Sara keeps the graph contract and Dagre layout, React Flow provides only the canvas navigation, and narrow viewports use a vertical layout; the alternative would migrate Mermaid or make diagrams editable. **Gap:** interactive graph editing and Mermaid interoperability are not part of this slice. **Reach:** this keeps the first canvas bounded while allowing larger structured diagrams to remain navigable. **Verdict:** sound; reuse the installed dependency for read-only navigation, retain attribution, and leave Mermaid on its current path. **Confidence:** medium.

### A2UI is an interchange format behind Sara's existing contract

When an allowlisted model emits a structured surface, Sara can accept a restricted A2UI v0.9.1 static surface and adapt it to the already validated composite contract. Today the component catalog, validation, rendering, and actions remain Sara-owned; the alternative would install A2UI's runtime and create a second protocol/state/validation layer. **Gap:** A2UI's full streaming and interaction features remain unintegrated. **Reach:** future data bindings or agent actions need a separately reviewed transport and security boundary. **Verdict:** sound for the first integration slice; adopt only the static message subset that provides portable component-tree composition. **Confidence:** medium.

### Actionable plans use a separate block from explanatory steps

When Sara explains a process, its numbered steps stay read-only; when a learner asks for a task plan, a separate `plan` block makes those steps checkable. Today this distinction avoids turning every educational sequence into a task tracker; the alternative would make all step lists interactive and could imply work the learner never asked to track. **Gap:** the spec suggested plan checkboxes but left the payload shape open. **Reach:** future interactions can attach only to explicit plan blocks. **Verdict:** sound; it follows the distinction between teaching a sequence and tracking a user's actions. **Confidence:** high.

### Sara owns the checkbox behavior; model data contains no action names

When the model returns a plan, it can provide bounded step text but cannot tell the app to run code, navigate, or call a tool. Today the shared schema rejects unknown action properties and Sara wires native checkboxes to local completion state; the alternative would let generated data name behaviors that every consumer must interpret and secure. **Gap:** the spec required bounded, developer-owned actions but did not require a particular UI primitive. **Reach:** future interactive blocks should follow the same rule: model data describes content; application code owns what a control does. **Verdict:** sound; this keeps generated content from becoming executable instructions. **Confidence:** high.

### Use native checkboxes and a live completion count

When a learner tabs to a task and presses Space, the browser's checkbox behavior changes its checked state and an accessible status announces the total. Today this uses the platform control and keeps the existing borderless neutral cards; the alternative would build custom buttons and keyboard handling that must re-create browser accessibility behavior. **Gap:** the spec named keyboard and accessibility but left the interaction control open. **Reach:** this favors native controls for later simple interactions where they fit Sara's visual system. **Verdict:** sound; the browser already provides the expected keyboard and screen-reader semantics. **Confidence:** high.
