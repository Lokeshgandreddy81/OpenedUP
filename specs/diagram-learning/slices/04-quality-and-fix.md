# 04 — Quality checks and safe correction

## Contract

Show structural diagnostics with severity and clear wording. Offer an explicit
left-to-right layout correction only when it is a safe direction-only source
edit. Let users preview/apply and undo the change. Never rewrite node labels,
connections, or factual content. The original chat answer is never mutated.

## Verification

Check missing/default direction, disconnected components, unlabeled edges,
long labels, explicit apply, undo, and preservation of the original diagram.
Check that diagnostics never claim semantic correctness.
