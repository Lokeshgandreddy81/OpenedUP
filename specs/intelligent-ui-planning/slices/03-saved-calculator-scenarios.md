# Slice 03 — Saved calculator scenarios

## Goal

Let a user preserve and compare alternative input sets for one interactive calculator, then restore any saved set to continue exploring it.

## Contract and owner

- The existing `RippleCalculatorSurface` owns the save, compare, restore, and delete interactions. No server request, account-level scenario library, new calculator payload field, or arithmetic implementation is introduced.
- A saved scenario contains a user-entered name (trimmed, 1–40 characters) and the calculator input values captured at save time. Names are unique within that calculator, case-insensitively. Offer a generated editable name such as “Scenario 1” when the user begins saving.
- Keep at most five saved scenarios per calculator. On reaching the limit, disable saving and explain that the user can delete a scenario to make room.
- Save the current inputs only after explicit user action. Display every saved scenario with its input values and a result calculated using the existing bounded expression evaluator and the current calculator definition; do not persist derived results.
- A scenario's Restore action replaces the live calculator inputs with its saved inputs. Delete removes only that saved scenario. Neither action modifies other saved scenarios.
- Extend the existing `{ values }` record under its current per-user, conversation, message, and block storage key with an optional saved-scenarios field. Existing `{ values }` records remain readable; preserve the current live values when adding, restoring, or deleting scenarios. Storage failure leaves the current calculator usable for the session.
- Keep scenarios local to the calculator and chat that created them. No cross-chat/device reuse, project integration, automatic snapshots, or changes to old answer rendering.

## Human-visible artifact

The calculator provides a small save-name form and a comparison list/table with each scenario's name, inputs, and recalculated result. Users can restore or delete an entry. The current live controls and result remain visible alongside the saved alternatives.

## Verification

- Add focused tests for bounded/unique names, the five-scenario cap, valid input snapshots, recalculated results, restore/delete isolation, legacy `{ values }` storage, and unavailable or malformed local storage.
- Exercise the real calculator surface: edit two inputs, save two named scenarios, change inputs again, compare both saved results, restore each scenario, delete one, and verify the remaining scenario and live controls.
- Inspect desktop and 375px mobile layouts, including five entries, long input labels, and long names; run `screenshot-critique` on the final visual candidate.
- At 375px, the comparison rows wrap without clipping, including a long scenario name. A fresh 400px review mentioned possible right-edge scroll marks; they were not visible in the exact 375px capture and did not obscure content.
- Run repository-required typecheck, workspace tests, and production build.

## Decisions

- The user chose per-calculator, per-chat browser storage and explicitly asked to preserve existing chats and calculator values; no server data migration is needed.
- This is one implementation slice because its data owner and renderer already share the calculator's per-message state key and no backend/schema boundary changes.
