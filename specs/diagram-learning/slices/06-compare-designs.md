# 06 — Compare two designs

## Contract

Compare two supported flowcharts already rendered in the same conversation.
Match components by normalized visible label and connections by directed
endpoints plus their authored labels. Show shared and design-specific items
side by side. Tradeoff-related labels are copied verbatim from nodes or edges;
the tool must not infer quality claims absent from the diagrams.

## Interaction

The active preview is Design A. A quiet selector chooses Design B from other
supported flowcharts in the current conversation. The comparison is compact,
unboxed, and scrollable; unique items use Sara blue while shared items remain
neutral. Changing conversations clears the available preview set so designs
from different chats cannot be compared accidentally.

## Verification

Check identical designs, fully different designs, partial overlap, edge-label
differences, unlabeled edges, empty tradeoff labels, candidate switching, and
conversation switching. Non-flowchart and unsupported flowcharts are not offered.
