# INCONSISTENCY REPORT

Audit date: 2026-07-21  
Audit started from commit `62e9c61`. The branch advanced concurrently through
W8a (`e594787`) and W8b (`f38b188`); the final traceability sweep includes every
code file present in the W8b worktree.

This report records inconsistencies found while retrospectively linking code to
specifications. In accordance with the owner's instruction, none of the
underlying behavior or documents listed below has been corrected as part of
this audit.

## IR-002 — Canon still calls climate protection an accessory

- **Evidence A:** `docs/GAME_BOOK.md` §14 lists shields among special accessories.
- **Evidence B:** `docs/GAME_BOOK.md` §27 closes the climate/shield question with a
  “matching shield accessory”.
- **Evidence C:** `docs/DESIGN_GUIDE.md` §8.8 says W5's morphic hull explicitly
  supersedes the workshop accessory and requires one active, time-only hull
  chemistry rather than a fitted item.
- **Evidence D:** `docs/MASTER_PLAN.md` §W5 marks the morphic-hull behavior
  delivered.
- **Impact:** the highest-precedence rules document describes a different item
  model from the delivered W5 model and its numerical specification.
- **Status:** unresolved; canon and implementation left unchanged.

## IR-003 — Probe level count is contradictory inside the active backlog

- **Evidence A:** `docs/BACKLOG.md` §P3 “Sondes L3 & multi-carburant” and
  `docs/MASTER_PLAN.md` §W3 describe and mark delivered an L3 tanker probe.
- **Evidence B:** the adjacent `docs/BACKLOG.md` §P3 “Sondes v3 : le carburant”
  text still says “2 niveaux” / “DEUX niveaux” and enumerates only L1 and L2.
- **Evidence C:** `docs/DESIGN_GUIDE.md` §8.1-v3 says “Three levels” and enumerates
  L1, L2, and L3.
- **Impact:** the backlog gives mutually exclusive acceptance boundaries for
  probe construction and pad-level gating.
- **Status:** unresolved; backlog and implementation left unchanged.

## IR-004 — Authoritative schema documentation stops at migration 025

- **Evidence A:** `docs/SCHEMA.md` documents migrations 001 through 025 and then
  proceeds directly to its rollback section.
- **Evidence B:** the repository contains migrations 026–033 for probe levels,
  probe fuel order, engine types, L3 transfer, star fields/morphing, gear items,
  work orders, and the Crusader W8a schema.
- **Evidence C:** `docs/PROD_MIGRATIONS.md` already lists migrations 026–033, and
  `docs/MASTER_PLAN.md` §W1–§W8 describes their functional contracts.
- **Impact:** `docs/SCHEMA.md` is no longer a complete description of the
  authoritative PostgreSQL schema, despite CLAUDE.md §24 requiring schema
  documentation alongside migrations.
- **Status:** unresolved; schema document and migrations left unchanged.

## IR-005 — DAT delivery snapshot predates most delivered systems

- **Evidence A:** `docs/DAT.md` §6 labels its current state 2026-07-12 and says
  “Delivered so far (chunks A–L)”.
- **Evidence B:** `docs/BACKLOG.md`, `CHANGELOG.md`, and
  `docs/MASTER_PLAN.md` record later delivered chunks through W7, including
  population v2, probes v3, typed engines, morphic hulls, gear, and work orders.
- **Impact:** the architecture dossier's current-state inventory materially
  understates the implemented system and its database/API surface.
- **Status:** unresolved; DAT left unchanged.

## IR-006 — DAT says implemented seed and authentication work are pending

- **Evidence A:** `docs/DAT.md` §9 says the reproducible starter seed is “To be
  built in P1”. The same document's §6 and `docs/BACKLOG.md` §P1 describe the
  seed and real registration-based demo accounts as delivered.
- **Evidence B:** `docs/DAT.md` §11 says the account authentication scheme is to
  be finalized in the auth chunk. `docs/DAT.md` §5 already specifies the
  implemented e-mail/password, scrypt, opaque-token, server-session design, and
  `docs/BACKLOG.md` §P1 marks that portion implemented and tested.
- **Impact:** readers receive conflicting guidance about whether two foundational
  contracts exist and may incorrectly design duplicate replacements.
- **Status:** unresolved; DAT left unchanged.

## IR-007 — Legacy public-site content is acknowledged as conflicting canon

- **Evidence:** `docs/BACKLOG.md` §P0.2 explicitly states that the legacy Jekyll
  whitepaper and economics pages contradict the 2026 canon and leaves their
  reconciliation unchecked.
- **Impact:** public-facing legacy material may describe rules or economics that
  differ from `docs/GAME_BOOK.md` and `docs/DESIGN_GUIDE.md`.
- **Status:** known and already backlog-tracked; legacy content left unchanged.

## IR-008 — Theme-audio build scripts have no dedicated product specification

- **Evidence A:** `assets/tunes/build-theme.mp3.sh` and
  `assets/tunes/build-theme.ogg.sh` mix seven source stems into the shipped
  theme formats.
- **Evidence B:** no audio/music contract, acceptance criteria, or named audio
  backlog unit exists in `docs/GAME_BOOK.md`, `docs/DESIGN_GUIDE.md`,
  `docs/ASSET_PIPELINE.md`, or `docs/BACKLOG.md`.
- **Impact:** the scripts can only be linked to the broad P0.3 art-direction
  unit; their inputs, mix policy, codecs, quality targets, and regeneration
  contract are not specified.
- **Resolution (2026-07-24):** the owner requested a full generated audio layer;
  `docs/AUDIO_PLAN.md` now specifies the contract (families, generation source
  `fal-ai/stable-audio`, mix buses, loudness/loop/codec policy, layout,
  acceptance criteria), tracked by backlog unit §P0.3-audio and documented in
  DESIGN_SYSTEM_APP §13 / ASSET_PIPELINE §9 / DAT §2. The orphan
  `assets/tunes/theme.*` + `build-theme.*.sh` are superseded by that pipeline
  (`game/scripts/genAudio.mjs`); they will be removed or re-homed when the new
  layer ships.
- **Status:** resolved (spec written); implementation tracked under §P0.3-audio.

## IR-009 — Full-suite verification is not isolated consistently

- **Evidence A:** the out-of-sandbox run of `pnpm test:integration` on the
  audited head completed 43 files successfully but reported 9 failures in
  `docks.test.ts`; after the first two dock cases, its shared fixture bodies
  disappeared and later assertions consequently observed null coordinates or
  unknown planets/ships.
- **Evidence B:** an immediate isolated run of the same file,
  `vitest run test/integration/docks.test.ts --no-file-parallelism`, passed all
  12 tests.
- **Evidence C:** the full Playwright run lost its API process after starting;
  two tests failed with the Vite proxy receiving `ECONNREFUSED` on port 8081,
  one test was interrupted, one passed, and the remaining 41 did not run.
- **Evidence D:** `CHANGELOG.md` and `docs/MASTER_PLAN.md` record the recent
  suites as green, while `docs/MASTER_PLAN.md` §R5 identifies only the census
  pair as a known cross-suite flake.
- **Impact:** isolated test success does not currently prove that the complete
  integration/E2E run is repeatable, so documented green counts cannot be
  reproduced reliably from the audited head.
- **Status:** unresolved; no test, fixture, server, or application behavior was
  changed during this traceability-only audit.

## IR-010 — W8 implementation claims a GAME_BOOK amendment that is absent

- **Evidence A:** migration `033_crusader.sql` and
  `server/test/integration/crusader.test.ts` describe `docs/GAME_BOOK.md` as amended
  on 2026-07-21 for the Crusader's never-land rule.
- **Evidence B:** the W8a commit `e594787` changed `CHANGELOG.md`, `docs/JOURNAL.md`,
  `docs/PROD_MIGRATIONS.md`, and `docs/MASTER_PLAN.md`, but did not change
  `docs/GAME_BOOK.md` or `docs/DESIGN_GUIDE.md`.
- **Evidence C:** the subsequent W8b commit `f38b188` added the live onboard
  population simulation and changed `docs/MASTER_PLAN.md`, but again did not
  amend `docs/GAME_BOOK.md`; the master plan itself now says “GB à amender”.
- **Evidence D:** `docs/GAME_BOOK.md` §14 only identifies “star crusader” as a Combat
  role/loadout; it does not specify the W8 fixed infrastructure, onboard
  population, never-land rule, 25% migration, or follower-fleet behavior.
- **Impact:** implementation and tests cite a canonical amendment that cannot be
  found in the highest-precedence rules document.
- **Status:** unresolved; W8a/W8b code, tests, and canon left unchanged.

## IR-011 — Fourteen code files cite no backlog or master-plan unit

- **Evidence (measured 2026-12-23 with `scripts/git-hooks/lib.sh`):** 312 code
  files checked, 296 traced, 16 without a unit; two were fixed while adopting
  the factory method. The remaining fourteen:
  `game/packages/e2e/global-setup.ts`, `game/packages/e2e/tests/lib.ts`,
  `game/packages/server/migrations/034_rigs_as_accessories.sql`,
  `035_metamorphic_hull.sql`, `036_conversions.sql`, `037_deep_scan_intel.sql`,
  `game/packages/server/src/db/pool.ts`,
  `game/packages/server/src/services/junk.ts`,
  `game/packages/server/test/integration/helpers.ts`,
  `game/packages/server/vitest.config.ts`,
  `game/packages/shared/src/passives.ts`,
  `game/packages/shared/src/passives.test.ts`,
  `game/packages/shared/src/types.ts`, `tools/balance/gear_v1_sim.mjs`.
- **Impact:** the `pre-commit` guard rejects the next commit that touches one of
  these files until its header names a unit.
- **Status:** unresolved; to be settled in the next resolution loop
  (`CLAUDE.md` §5).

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
