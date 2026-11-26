# Slice 10 — Open Intelligent UI comparison charts

## Goal

Adapt the Open Intelligent UI pattern of turning an existing comparison into a chart, using only Sara's already validated numeric scores and native chart renderer.

## Behavior

- Keep the table as the default comparison view; allow a local Table/Chart switch when at least one criterion has a numeric score for every option.
- Chart option scores by criterion using the existing Sara chart renderer and the current option ordering.
- Keep criteria with incomplete score data out of the chart. Never replace a missing value with zero or estimate a score in the client.
- Label values as model-assigned 1–10 estimates, preserving the table's unsourced context.
- Keep all controls and state local to the saved answer; there are no new provider calls or dependencies.

## Verification

- `ComparisonWorkspace.test.ts` verifies exact chart labels and score values and confirms incomplete criteria are omitted.
- `comparison-workspace.spec.ts` switches to the chart at 375px and checks the estimate notice, chart accessibility label, and no page overflow.
- Existing comparison workspace tests continue to cover ranking, sort behavior, undo/redo, and the flag-off legacy table.

## Reference

- [CopilotKit Open Intelligent UI](https://github.com/CopilotKit/OpenIntelligentUI) shows comparisons followed by a request to visualize their differences; its README describes routing basic tables to A2UI and charts to a visualization runtime.

## Deferred

This slice does not adopt Open Intelligent UI's CopilotKit app, Jev router, model providers, sandboxed HTML/CSS/JavaScript, maps, or network-backed data. The chart is limited to values already in the current Sara comparison.
