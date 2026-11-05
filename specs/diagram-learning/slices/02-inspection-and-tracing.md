# 02 — Inspect nodes and trace flows

## Contract

Selecting a node reveals its exact label, directly connected components, and a
brief role-in-this-diagram statement based only on those connections. Selecting
an edge reveals its source, target, and authored transition label where present.
Trace mode highlights a source-to-target route from the source graph.

## Interaction

Pointer and keyboard selection have equal behavior. Selection and relation
highlights are distinguishable beyond color, announce concise updates, and do
not add a heavy detail card around the diagram.

## Verification

Check incoming/outgoing connections, branches, cycles, parallel edges, and
no-route cases. Unsupported diagrams retain the existing view without false
connections.
