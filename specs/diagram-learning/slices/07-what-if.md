# 07 — What-if impact simulation

## Student experience

- In the diagram preview, choose **What if?** and select a component or
  connection.
- Hide a component or break a connection to preview the hypothetical state.
- Mark components that are no longer reachable from the diagram's entry points
  and list them in the compact tool area.
- Reset the scenario to restore the original preview immediately.

## Safety and meaning

- Simulation is local to the preview; it does not edit Mermaid source, the chat
  answer, or persisted conversation data.
- Impact means directed reachability in the parsed flowchart only. It does not
  claim operational or semantic failure.
- If the graph has no clear entry point, state that impact cannot be inferred
  rather than guessing.
- Keep unsupported Mermaid syntax outside the interactive graph tools.

## Verification

- Check a linear chain, a branch, a diamond with an alternate route, a cycle
  without a root, and an isolated component.
- Verify node removal hides the node and incident connections, edge removal
  visibly marks only that connection as broken, affected nodes are highlighted,
  and reset restores the unmodified view.
- Verify keyboard selection works and the original answer/source remain intact.
