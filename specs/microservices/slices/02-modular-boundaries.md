# Slice 02: Modular Boundaries

## Contract unlocked

Domain business rules depend on domain-owned interfaces, not other domains' repositories or the generic platform SQL adapter. The application still runs as one backend process and continues using the current production database.

## API seam and ownership

Each selected domain exposes a small typed application interface and owns its persistence adapter. A composition layer wires interfaces outside the domain folders. Cross-domain reads use an explicit query port; cross-domain writes use an application API or a durable event where asynchronous consistency is acceptable. The contracts package contains only shapes required across process boundaries, not database models or internal service classes.

Start with the narrowest candidate established by Slice 01. Move one call path at a time. The initial import scanner is `npm run check:backend-domain-boundaries`; its initial 26-edge baseline is being reduced one edge at a time and fails on added or unresolved baseline changes. Conversation creation accepts a `ProjectSkillInheritancePort`, and project replacement accepts a `ProjectSkillAssignmentPruner`; composition supplies Skills adapters so both operations remain in the same transaction without direct cross-domain repository imports. Skills is the sole owner of `project_skills`. Reduce the remaining baseline as consumers move to owned application contracts. Do not create a generic RPC framework or a blanket repository abstraction.

The `ProjectSkillInheritancePort` is intentionally an in-process transaction seam: it accepts the same `DatabaseClient` transaction so current atomic behavior is preserved. Remove the transaction-bearing signature when Skills and Conversations stop sharing a database transaction; at that boundary use the selected versioned service contract or an explicitly asynchronous event. It must never be sent over the network.

The `ProjectSkillAssignmentPruner` has the same short-lived constraint: it allows Projects to replace snapshots and Skills to prune its association rows atomically on the shared database. Remove its transaction argument when that data ownership moves across a process boundary and replace it with the API/event chosen by the owning extraction slice.

## Human-visible result

The application behaves as before, and a local command fails when the selected domain imports another domain's internal repository or bypasses its owned persistence interface.

## Verification

- Existing route and repository behavior tests pass.
- Boundary checker has passing and failing fixture cases and runs in CI.
- Workspace typecheck, complete test suite, and production build pass.
- No schema migration, public API change, or deployment occurs in this slice.

## Decisions delegated

Internal interface names and file placement may follow the existing TypeScript conventions. Domain ownership, auth, data flow, and external API behavior are not delegated.

## Must stay true

There is one owner per business rule and one owner per write path. Do not add a transitional compatibility layer without an explicit removal condition and consumer-migration slice.
