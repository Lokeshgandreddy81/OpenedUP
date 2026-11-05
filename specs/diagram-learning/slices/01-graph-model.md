# 01 — Bounded graph model

## Contract

Parse only Mermaid `flowchart`/`graph` statements whose node and edge syntax can
be represented unambiguously. Preserve authored IDs and labels. Unsupported
syntax returns no interactive graph instead of guessing.

## Output

An ephemeral typed model of diagram kind, direction, nodes, ordered directed
edges, and structural diagnostics. Diagnostics cover disconnected components,
unlabeled edges, ambiguous or unsupported statements, and long labels. They
describe structure only, not semantic correctness.

## Verification

Check simple chains, branching, cycles, parallel edges, quoted labels,
unlabeled nodes, isolated nodes, and unsupported syntax. Confirm source labels
are treated as text and graph paths use stable source IDs.
