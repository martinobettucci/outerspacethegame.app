# INCONSISTENCY REPORT

Audit date: 2026-07-21  
Audit started from commit `62e9c61`. The branch advanced concurrently through
W8a (`e594787`) and W8b (`f38b188`); the final traceability sweep includes every
code file present in the W8b worktree.

This report records inconsistencies found while retrospectively linking code to
specifications. In accordance with the owner's instruction, none of the
underlying behavior or documents listed below has been corrected as part of
this audit.

## IR-012 — `pnpm test` is documented as unit tests but also runs the E2E suite

- **Evidence (measured 2026-12-23):** `README.md` §Tests says “unit tests (all
  packages)”. `game/package.json` defines `test` as `pnpm -r test`, and
  `game/packages/e2e/package.json` defines its own `test` as `playwright test`.
  Without the dev database, the command ran past 400 s and failed E2E specs
  while the unit suites were not at fault.
- **Impact:** a unit-test run needs the whole stack and reports E2E failures.
- **Workaround:** filter the three packages, as listed in `CLAUDE_PROJECT.md`.
- **Status:** unresolved; to be settled in the next resolution loop
  (`CLAUDE.md` §5).

## IR-013 — Surface pointer hides a live incident

- **Measurement:** in both development raids damage_8-1 and damage_9-1
  the Fire alert and 2,250/3,000 integrity are visible while the surface
  caption for site 01 identifies the level-two telescope only as Active.
  See frame 05-flames in each keyboard and mouse run.
- **Cause:** ColonyBoard.tsx prints tip.status alone in surface-plot.
  Operation and physical condition are separate attributes.
- **Expected:** identify fire, cold damage, abandonment and paid work
  when applicable without concealing operational state or exposing
  another player's data.
- **Status:** unresolved.
