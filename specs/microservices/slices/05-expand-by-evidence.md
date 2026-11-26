# Slice 05: Expand by Evidence

## Contract unlocked

Additional contexts are extracted only when independent deployment, scaling, or failure isolation outweighs network, consistency, and on-call cost.

## API seam and ownership

For each candidate, repeat the Slice 01 ownership audit and Slice 03 selection gate. Treat chat and conversations as one coordinated persistence/streaming boundary until their atomic write contract is explicit. Treat credentials as a separate security boundary with key custody, rotation, and existing ciphertext decryption proven. Extract scheduled tasks only after conversation and upload-reference dependencies have stable APIs and idempotent lease semantics. Extract skills/projects only after shared ownership checks and sandbox lifecycle contracts are explicit.

When Conversations or Skills move to service-owned data, remove the in-process `ProjectSkillInheritancePort` and `ProjectSkillAssignmentPruner` transaction parameters and their composition adapters. Replace them with the service contract or event selected for that extraction; do not emulate a cross-service database transaction.

## Verification

Each extraction has contract tests, exclusive data ownership, auth/RLS tests, backup/restore evidence, canary metrics, and rollback. Reassess whether the service should remain split after operational evidence; consolidate if the split adds cost without useful independence.

## Decisions delegated

Service count and order are intentionally chosen one candidate at a time. There is no target service count or technology checklist that overrides measured product needs.
