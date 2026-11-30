# Slice 1: checkpoint persistence and prompt projection

## Contract

Persist a compacted conversation checkpoint without deleting or rewriting transcript messages. Model requests can be projected from that checkpoint plus newer messages.

## API seam

A checkpoint has `userId`, `conversationId`, `summary`, `coveredThroughSequence`, and `createdAt`. Repository reads and writes must enforce `(userId, conversationId)` ownership. Writes are atomic and only advance the covered boundary. A pure projection accepts checkpoint and ordered messages, returning model input while preserving role order and all messages after the boundary.

## Verification

Repository tests prove cross-user reads/writes fail, the transcript remains unchanged, and a newer checkpoint supersedes an older one. Projection tests cover no checkpoint, exact boundary, recent turns, and an active user turn.

## Firewalls

No provider calls, UI, automatic triggers, transcript deletion, or token-count claims in this slice. Additive schema only. Keep the summary as untrusted conversation content when used in prompts.

## Delegated decisions

Internal table and function names may follow repository conventions. The sequence boundary and ownership contract are fixed.
