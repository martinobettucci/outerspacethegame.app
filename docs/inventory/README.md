# Inventories

`@spec` docs/BACKLOG.md#O6-97. Owner rule, 2026-12-31 (CLAUDE_PROJECT.md, « Un inventaire par tâche »).

One file for each open unit, named after its anchor: `O1-122.md`. Written right after the unit and its specification, before any code. Updated first when the unit is taken up again, and in the commit of each delivery.

- **First lines:** `@spec` with the unit, how the list was drawn (command, catalogue, screens visited), date of the last update.
- **Table:** `| Place | What it needs | State | Proof |`. One line for each place. The place is a file, a key of the catalogue, a screen, a rule or a document, precise enough to be found.
- **States:** `to do`, `doing` (with its mission), `done` (with its proof), `not concerned` (with the reason). « done » without a proof is `to do`.
- **Last line:** `Count: N places, D done, T to do.`

A register that already lists every place of a unit is its inventory: the file then names that register and keeps only what it does not hold. Example: INTERIORS.md for O1.59.

A unit closes only when no line is `to do` or `doing`. Its file then goes away with the closing commit.
