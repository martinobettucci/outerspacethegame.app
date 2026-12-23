# Population & Employment v2 — implementation plan (chunks BA → BD)

> **Persisted plan (owner rule, CLAUDE.md §5 « Persistance immédiate des
> décisions »).** The design spec is `docs/DESIGN_GUIDE.md §3.2-v2` (canon
> `docs/GAME_BOOK.md §10`, balancing `docs/BALANCE_LOG.md` Round 9 → guide v0.10).
> This document is the *implementation decomposition* of that single
> spec into shippable chunks — it is an artifact in its own right, not
> conversation narration. Backlog sub-items live in `docs/BACKLOG.md`
> under **P2.pop**; this file maps them onto chunks with scope, status
> and ordering so the plan survives even if the originating
> conversation is deleted.

## Ordering rationale (why this split)

The chunks are ordered by **hard dependencies**, discovered at design
time:

1. **BA (demographics core) ships alone** — it introduces the 3-age
   pyramid, natality, death clocks and the over-capacity parabola
   *without* touching how production is scaled, so nothing existing
   breaks.
2. **BB is an indivisible block** — universal employment, `popScale`,
   the removal of `E_planet`, the starter=350 change and unemployment
   mortality **must ship together**: unemployment mortality would kill
   every existing world if only industries employed; and starter=350
   would cripple production if `E_planet` (E(0.17)≈0.32) still applied.
3. **BC (UI + clinic)** makes the mechanic legible and adds the illness
   lever. It has no back-end ordering constraint on BD.
4. **BD (settlers + extinction + intel)** closes the loop: per-category
   embarkation, ownership-strip on extinction, and reputation via
   observation.

## Chunk BA — demographics core — ✅ DONE (commit `356ee1d`)

DG §3.2-v2 a/b/c/d/h/i. Migration `022`.

- 3-age pyramid (children 20 d → actives 60 d → seniors ~30 d),
  `bodies.population` = TOTAL, `pop_children`/`pop_seniors` columns,
  actives derived; backfill to the stable pyramid.
- Weighted rations (children/seniors ×0.6); **oxygen** breathed from
  stock on hostile climates only (temperate = ambient); +20 T oxygen in
  the colony kit.
- Natality gated by an active `residential` × `M_growth`
  (`(0.5+0.5·Ē) × M_life`, ρ per life-resource — imports never feed
  growth). Ē is industries-only until BB.
- Over-capacity parabola (illness + deaths), clinic reduction hook.
- Death clocks: fixed deadlines (`clock_deadlines`), `pop_clock` event,
  water 3 d / food 10 d linear-to-deadline, oxygen instant (checked at
  the `stock_edge` zero-crossing and daily). Per-category
  death/exodus counters in `demo_counters`.
- Tests: shared 167, integration 285 (natality/aging, water clock,
  oxygen), full E2E regression 36/36.

## Chunk BB — universal employment + E_planet removed + unemployment kills — ✅ DONE (commit `bda36a8`)

DG §3.2-v2 e/f/g. Migration `023`.

- `BASE_JOBS` (exhaustive: 28 catalog buildings + clinic),
  `jobsOptimal = base × [1/2.4/5] × popScale`, `popScale =
  clamp(√(P/2000), 1, 2)` — the shifting optimum. Industries keep their
  historical optimum at `popScale=1`.
- **`E_planet` deleted**: `planetMultiplier = G`; view
  `planetEfficiency` = staff-weighted Ē (neutral 0.7); assignable
  workforce = the ACTIVES (the old 60%×pop rule is retired).
- Starter population = **350** at the stable pyramid.
- Unemployment mortality: τ on actives, 7% tolerance, 3-day
  consecutive grace (`unemp_over_days`), inert during the 14-day colony
  grace (starter included); deaths `γ(τ−0.07)×P` strike the whole
  pyramid AND decrement every building's staff (waves/momentum).
- Embarking settlers draws from actives; `/test/grant-population`
  instrumentation (§15).
- **[TUNE-v1 interp, announced]** non-industrial buildings' FUNCTION
  stays binary (active/inactive); functional gating by staffing is a
  future refinement.
- Tests: shared 171, integration 286 (unemployment wave + staff
  decrement + counters; spawn 350; colonization on matured fixtures),
  E2E green (stargates/hover-drain fixtures matured via
  `/test/grant-population`).

## Chunk BC — clinic building + stats/alarms UI — ✅ DONE

DG §3.2-v2 h + GB §10 UI clause. **No back-end ordering dependency.**

- **Clinic = the 29th building**: catalog entry, construction card,
  tech node (tier 2, politics-free [TUNE-v1]), costs [TUNE-v1], **asset
  stubs generated** (`generate_stubs.py` → `assets/game/buildings/`,
  3 levels × base/bump/light × hot/cold overlays). Effect: illness
  index reduction −0.10/−0.20/−0.35 by level (hook already wired in BA).
- **Planet stats page** (canon GB §10 required UI): demographic pyramid
  (children/actives/seniors, with the consuming-but-idle share shown),
  employment vs unemployment rate, illness, natality factors (Ē,
  M_life), and **net production per resource per day (+ and −)** — this
  folds in the owner's 2026-07-19 « stats nettes/jour » directive
  (BACKLOG line for « production NETTE par ressource/jour »).
- **Death-clock alarms**: projected dates + loud UI when a survival
  stock trends to zero (inverse of the deposit projected-dry-date
  pattern); oxygen alarm fires far in advance (binary outcome).
- Verification: shared **172/172**, server unit **37/37**, client unit
  **11/11**, integration on PostgreSQL **288/288**, typecheck and production
  build green. Full Playwright sweep on a reset database: **38/38**, one
  deterministic worker, no retry. The dedicated E2E constructs the real
  waterworks → lab → clinic chain and observes pyramid, employment, signed
  net production and projected alarms; capture
  `game/packages/e2e/captures/pop-bc-clinic-stats-alarms.jpeg` inspected at
  1440×900 (§16), with no clipping or overlap.

## Chunk BD — per-category settlers + extinction + intel — ✅ DONE (implementation `db8b9c8`)

DG §3.2-v2 j/k + GB §10 observability clause.

- **Per-category embarkation**: pick children/actives/seniors counts
  explicitly (extends the §12 settlers flow + the seed). No moral
  guardrails (« no honor »); the counterweight is intel (below). The
  legacy aggregate `ships.settlers` remains the compatibility total and
  is constrained to equal the three category columns. Existing settlers
  are migrated as actives because that is the only category the old flow
  could embark. Embarking actives may empty the workforce: assigned jobs
  are then reduced pro rata to the remaining actives instead of refusing
  the order. Children/seniors do not alter staffing.
- **Route deaths by category** [TUNE-v1 interp]: keep the existing route
  mortality and deterministic fractional accumulator, then apportion its
  integer deaths proportionally over the embarked C/A/S mix by largest
  remainder (stable tie order children → actives → seniors). This conserves
  both the total and each non-negative cohort without adding randomness.
  Origin `demo_counters.exodus` records the selected cohorts at embark;
  route deaths are recorded by category against that origin when the trip
  resolves. Disembarkation does not erase cumulative history.
- **Extinction = ownership strip**: `population = 0` → planet reverts to
  wild **keeping its buildings and tech unlocks** (recolonizer's
  windfall), installed governors die (host-fate), colony grace applies
  to the newcomer. The centralized extinction transition replaces BA's
  former owned-but-empty intermediate state. Watch: siege→starvation→
  extinction→recolonization is a plunder-free slow conquest — flag to
  P5. The transition is centralized and applies to every path reaching
  zero (death clock, daily simulation and test instrumentation): clear
  owner/account binding, starter flag, innate offers and population clocks;
  zero staffing and all live population fields; cancel pending population
  events; preserve buildings, unlocked tech, stocks and deposits. An
  ownerless planet has production multiplier 0 even if inherited industrial
  staffing/data are stale. Recolonization starts from the ship's selected
  C/A/S mix, resets `demo_counters`, and receives a fresh grace period.
- **Intel**: per-category deaths/exodus (from `demo_counters`) visible
  at telescope tier ≥ 3 [TUNE] — reputation emerges from observation.
  The field is absent, not merely redacted, below tier 3 and uses the same
  normalized zero-filled schema as the simulation.
- **Seed**: the real registration/landing paths are the seed contract:
  starters expose the stable C/A/S pyramid and colonies the exact embarked
  mix; the dev seed validates/logs those real values rather than injecting
  fictitious demographic history.
- **Medicine follow-up (owner, 2026-07-20; ✅ implemented post-BD)**:
  medicine is optional
  and physically burned at 0.1 T/1 000 weighted heads/day, but unlike the
  survival families its weights are A=1, C=1.25 and S=1.5 [TUNE-v1]. A
  deficit world keeps the illness mitigation only until its family stock
  reaches the exact zero edge; no resource may become negative. Full live
  supply also medicates, partial supply at zero does not. Surplus production
  remains in stock and is tradable; medicine never creates a death clock.
  Shared `MEDICINE_AGE_WEIGHTS` and `medicineWeightedHeads` feed the
  authoritative rebase; `hasFullMedicineSupply` is the single all-or-nothing
  mitigation predicate used by `pop_daily`. The obsolete v1 habitability
  helper no longer grants medicine any natality effect. The player Codex
  renders the base burn and C/A/S weights from those live shared constants.
- Medicine follow-up DoD on freshly reset local PostgreSQL: shared **178/178**,
  server unit **42/42**, client unit **15/15**, integration **290/290**,
  typecheck and production build green. The complete Playwright sweep passed
  **39/39** in 32.2 min with one deterministic worker and zero retry; the final
  Codex-only replay passed **1/1** after the last wording/1280×800 proof. Both
  final captures were inspected without clipping, overlap or unreadable text.
- Tests delivered: unit (deterministic route-death split, manifest helpers,
  intel whitelist), integration on real PostgreSQL (ownership revert,
  buildings/tech/stocks preserved, governor host-fate, every zero-population
  path centralized, recolonization and tier-3 intel with direct refusals), and
  E2E (embark-by-category UI, extinction→recolonize, intel read). The four
  captures `col-02-ark-ready.jpeg`, `col-06-extinct-recolonization-ready.jpeg`,
  `col-07-recolonized-windfall.jpeg` and `int-03-strategic.jpeg` were inspected
  at 1440×900 without clipping, overlap or unreadable text.
- Final DoD on a freshly reset local PostgreSQL database: shared **176/176**,
  server unit **38/38**, client unit **15/15**, integration **289/289**,
  typecheck and production build green; complete Playwright sweep **39/39**
  in 29.8 min, one deterministic worker and zero retry. The sweep also locks
  the adjacent post-unlock card-hand consistency fix.

## Not part of this plan — queue reopened after BD

Four 2026-07-19 owner directives were **suspended** to prioritise pop v2.
BD is now complete, so the queue is eligible again. Chunk AO's functional
filter has already landed; the remaining order stays with the owner. The
authoritative, persisted list is the « ⏸ FILE SUSPENDUE » block in
`docs/BACKLOG.md` (P2 section); mirrored here so the plan is
self-contained:

- **Chunk AO** — card-hand v2: contextual filter delivered (pre-unlock
  blockers stay in Technology DNA; unlocked cards remain visible with an
  explicit temporary blocker); final fold = a 64 px named spine per non-last
  card, fully raised on hover/focus/selection.
- **Telescope = unique building on one tile** (owner decision 2026-07-20):
  `usesTile: true`, `maxInstances: 1`, standard board panel; the existing 27
  asset stubs are reused. `probe_pad` remains tile-free in this queue.
- **Net production per resource/day** — delivered and verified in BC.
- **Recruitment** — show the « account < 45 days » lock and unlock date before
  interaction; keep the server-side refusal authoritative.

## BD.1. Last resident (Round 14)

DESIGN_GUIDE §3.2-v2 k defines P at the last resident. Test the actual
milliperson rounding trap before the correction, the 0.999 and 1.000
aggregate limits across three cohorts, total departure, residual after
a partial departure, lost governor, trace mining and the first tick of
a recolonized world. Keep the existing central transition usable for
a demise, a last sailing and both kinds of world. Never let a sub-person
own an industrial line indefinitely. Keep the accelerated test at the
same logical time as the ordinary test. The age histogram and the
census proofs must distinguish modeled people from employable adults.

### BD.1.1. Conserving one daily total

Round the modeled aggregate once to a milliperson. Distribute this
integer number of thousandths by largest remainders among the
three non-negative cohorts (children, actives, seniors in a tie).
Class floors + residuals must equal the aggregate. Before precision
reduction, decide loss of the last whole resident using BD.1. Expose
whole seats by class for an embark offer separately from the age
histogram. A last sailing needs an explicit confirmation for the
specific world. A change to whether this is the last sailing voids
the approval under lock.
