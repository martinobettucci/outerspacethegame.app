<!-- @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/SCHEMA.md §173 | docs/BALANCE_LOG.md Round 92 -->
<!-- @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.233 | docs/MANUAL_PLAN.md §10.211 -->
<!-- @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 -->
<!-- @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 -->
<!-- @spec docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 -->
<!-- @spec docs/BACKLOG.md#O5-45 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.192 | docs/BALANCE_LOG.md Round 88 -->
<!-- @spec docs/BACKLOG.md#O5-44 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 | docs/SCHEMA.md §167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 -->
<!-- @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 -->
<!-- @spec docs/BACKLOG.md#O5-46 | docs/DAT.md §14.194 | docs/SCHEMA.md §170 | docs/DESIGN_SYSTEM_APP.md §14.198 | docs/MANUAL_PLAN.md §10.176 -->
<!-- @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/SCHEMA.md §175 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 -->
<!-- @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/SCHEMA.md §162 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 -->
<!-- @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 -->
<!-- @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 -->
<!-- @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/SCHEMA.md §157 | docs/DESIGN_SYSTEM_APP.md §14.175 -->
<!-- @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 | docs/MANUAL_PLAN.md §10.146 -->
<!-- @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 -->
<!-- @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/SCHEMA.md §153 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 -->
<!-- @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 -->
<!-- @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/MANUAL_PLAN.md §10.139 -->
<!-- @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 -->
<!-- @spec docs/BACKLOG.md#O2-51 | docs/GAME_BOOK.md §12 -->
# ACROSS THE GALAXIES — Design Guide (mechanics, formulae, workflows)

> **What this document is.** The complete mechanical specification: every
> system with concrete rules, numbers and formulae, plus the workflows and
> expected behaviors around them. It implements the decision canon in
> `docs/GAME_BOOK.md` and the world in `docs/GAME_BIBLE.md`.
>
> Balance findings and measures are in `docs/BALANCE_LOG.md`.
>
> **Convention:** every invented number/formula is tagged **[TUNE]** — a
> deliberate, visible placeholder, simulation-tested but not sacred. Untagged
> rules are canon. Changes here must not contradict `docs/GAME_BOOK.md`; if they
> must, change the GAMEBOOK first.

---

## 0. Units & global constants

| Thing | Unit | Notes |
|---|---|---|
| Distance | **parsec (pc)** | 1 coordinate unit = 1 pc; universe is a 2D plane |
| Time | **tick = 60 s** [TUNE] | all simulation math is per-tick; UI shows human time |
| Game day | = **1 real day at ×1** | in production **one game day lasts 6 real hours, ×4** (owner, 2026-12-25). Personal and social delays stay in real time |
| Mass | **ton (T)** | 1 container = 1 T of one fungible, or 1 large item |
| Fuel | **unit (u), 1 u = 1 T** | propulsion fuel is haulable/tradeable like any fungible |
| Population | persons | integer |
| BPS_BASE | 10 000 | percentages stored in basis points (inherited convention) |

Universe size: coordinates in **[0, 1 000 000)²** pc [TUNE], sparse.
Densities: ~1 body per 2 500 pc² in settled belts, ~1 per 40 000 pc² in the
deep void [TUNE].

---

## 1. Time & simulation model

- **Authoritative tick worker** advances the world every tick. All continuous
  quantities (production, travel, population, depletion, hover burn) are
  stored as `(value, rate, t0)` and **lazily evaluated on read**; the worker
  only materializes state when an **event** fires.
- **Event queue** (priority by due-time): arrival, interception window entry,
  deposit-dry, tank-dry, survival-dry, auction close, construction complete,
  unlock complete, loot-price recompute, supernova, star-flare, NFT-packing
  complete, mission step boundaries.
- **Catch-up:** on player load, all their entities lazily evaluate to *now*.
  Nothing requires per-entity per-tick writes.
- **Determinism:** given the same DB state and event order, re-evaluation is
  bit-identical. The only randomness happens at **generation moments** (planet
  roll, pod open, tile roll) using a server-side seeded RNG; live play
  (combat, production, travel, settler losses) is fully deterministic. (Canon.)

**Expected behavior:** a player who logs off for a week returns to find
missions executed, stocks moved, populations grown/shrunk, and an inbox of
alerts — with zero simulation drift vs. a player who watched live.

- **`TIME_SCALE` — the single game-clock accelerator.** Game
  time maps to real time by `TIME_SCALE` (game-seconds per real-second),
  with a fixed production value of 4: one game day in six real hours (owner,
  2026-12-25, BACKLOG O6.54).
  This single setting governs the
  **whole** simulation, uniformly: discrete action timers (build/retool/craft/
  travel/census), the continuous lazy economy (`evalLazy`/`whenReaches`:
  deposits, planet stock, star fuel, ship drain, harvest), **and** the
  daily-cadence sim (`pop_daily`, `crusader_daily`, `pop_clock` death clocks,
  colony grace). Every duration is scaled the same way — real elapsed × scale
  when reading, real duration ÷ scale when scheduling — so a world run at scale
  N is state-identical to one run at scale 1 fast-forwarded N×. **Social /
  real-world timers are deliberately excluded** (manual-offer TTL & daily
  quota, sessions, the shield and the resale bonds of a new account): they measure human wall-clock, not simulation, so they stay
  real (see `manualTrade.ts`). Determinism (above) holds per fixed scale:
  `TIME_SCALE` is one deployment constant shared by API and worker, so
  `evalLazy` stays a pure, reader-independent function of `(value, rate, t0,
  scale)`. Dev instance runs `TIME_SCALE=3600` (1 real second = 1 game-hour)
  with a `TICK_MS=1000` worker cadence. In an explicitly enabled development save, the clock of DAT §14.174 advances on this same fixed calendar. Only development operators see or
  set the factor. Player instruments pair game duration with elapsed real
  time.

---

## 2. Universe generation & new-player spawn

### 2.1 Body generation
Each body: `type ∈ {planet, uninhabited_planet, star, black_hole}`, position,
`seed` (uint256, the DNA — drives every roll below deterministically).

Planet rolls from `seed`:
- **Size:** small 50% / medium 35% / large 15% [TUNE]
- **Climate:** temperate 40% / hot 25% / cold 25% / poison 10% [TUNE]
- **Quality:** F 40% / E 25% / D 16% / C 10% / B 6% / A 3% [TUNE]
- **Tiles:** small 4–8, medium 6–12, large 10–20 (uniform in range; canon)
- **Deposits & tech-DNA:** §3.3, §5.
- Poison ⇒ **0 buildable tiles** (harvest-only; canon).

Star rolls: fuel type (cold/hot/gas), size class S/M/L, hidden fuel stock
`F0 = 5e6 × sizeMult × U(0.5, 1.5)` units, sizeMult ∈ {1, 4, 16} [TUNE].
**Supernova radius** `R_nova = 40 × sizeMult^(1/3)` pc [TUNE]. L-class stars
leave a **black hole** on Starfall; S/M leave nothing.
**Flare warning (owner, 2026-12-25).** At creation the engine draws a secret
threshold for each star, uniform between **1 % and 20 %** of its initial stock
[TUNE]. Below it the star visibly flares for anyone with scope on it, and a
telescope reports it as unstable. It is the only sign the universe ever gives. The
threshold comes from a secret draw, never from the public seed. No screen,
message, notice, refusal or direct request gives it, the remaining stock or
the initial stock.

### 2.2 New-player spawn (the Fermi pocket)
1. Find a region ≥ **150 pc** [TUNE] from any *active* player asset and
   ≥ `R_nova` of every star (canon: starter is supernova-safe). Assets are
   owned worlds and hulls away from port. A hull never serves as the
   guaranteed neighbour. If hulls leave no free pocket, search once more
   counting owned worlds only, so parked craft never refuse a newcomer.
   Random draws around the owned worlds come first. If they find no place,
   follow the edge of the universe from its outermost owned worlds, where
   worlds alone always leave one. This comes before accepting a place among
   hulls. Only stars can answer that the universe is full.
   Every extra founding world obeys the same star rule. Such that:
   **≥1 star ≤ 40 pc**, **≥2 uninhabited planets ≤ 60 pc**, and **≥1 active
   player asset within 150–240 pc** [TUNE] — inside a stock Cargo-S's fuel
   range, so the guaranteed neighbor is always physically reachable.
2. Guarantee a research path on starter seeds through the L1 survival,
   steel, cell and transport chain, preserving prices and the other seed
   rolls (FLIGHT §5, [TUNE]). Generate the **starter planet**: temperate, quality D–F, small or medium,
   **≥10 tiles** [TUNE, overrides the size roll: the full T1 chain must
   fit], guaranteed deposits **{ore, carbon, hydrogen, oxygen, silicon,
   climate crystal, and one of lithium|gold}** [TUNE], and the **starter
   guarantee**: extractable value ≥ cost(telescope) + cost(probe) + 25% spare
   (canon).
3. Grant starter stock: `{ore 100, carbon 44, silicon 28, hydrogen 24, oxygen
   20, food 32, water 32}` T ×U(1.0, 1.3) [TUNE]
   Food and fuel cells are fitted to the peoples of the world
   (`starterProvisions`): staple rations for the Humans, cultured meals for the
   Vess, cells for the Forged. The tonnes are those of 32 T of rations for
   humans only. Staple rations are worth 75 % (§4.2), so the Humans eat for a
   median of 97 days instead of 129 (BALANCE_LOG Round 56), and the first farm
   is paid from this stock.
   + **150 u propulsion fuel matched to the nearest star's type** [TUNE].
   The sum is 280 T before the roll and at most 514 T with the fuel, u ≈ 0.64.
   It must stay clearly below the §3.3b storage brake (0.7 × 800 T on a small
   starter), so that a colony never starts braked.
   The starter planet also begins with the **T0 never-gated set pre-unlocked
   as knowledge** — telescope, probe pad, depot, mine, solar field and wind turbine — placement still paid
   (GB §19 « starter knowledge »).
4. Starting population: **350** [TUNE], distributed
   on the stable pyramid (≈ 18/55/27). The starter is intentionally born
   below its early job capacity; the 14-day colony grace protects the build-up
   arc. Personal ship docked. 1 free small Cargo hull (unupgraded) +
   **1 Common pilot NPC** [TUNE].

**Purchased planets** spawn *as near as feasible* to the buyer's centroid with
the same generator; distance draw `d ~ 50 × LogNormal(0, 0.6)` pc [TUNE] —
usually close, occasionally far (canon: "bad luck or good luck").

**Anti-abuse:** starter planets are **account-bound for 45 days** [TUNE]
(non-tradeable, non-extractable to NFT) and **cannot be conquered while it is
the owner's only planet**. Free accounts get exactly one starter, ever.
Accounts **< 45 game days old cannot buy recruitment pods**, and accounts **< 45 real days old cannot mint NFTs** (§11.4,
§14). Assets of accounts **< 14 days old cannot be engaged in combat unless
they fire first** — but this shield **does not cover an asset beyond 100 pc of
the account's starter planet, and voids on any inter-account transfer** [TUNE]
(no invulnerable scouts or mules). Exact rule: COMBAT §1.

### 2.2b Pocket luck & far bonus worlds (owner directive 2026-07-20)

**Pocket luck.** Two independent draws from the pocket stream, in this fixed
order (stream stability): starter count, then wild count. Thresholds [TUNE]:
- **Starter planets:** draw `u`; `u < 0.001` → **3**; `0.001 ≤ u < 0.011` →
  **2** (P = 1.0%); else **1**.
- **Near uninhabited planets:** same scheme on a second draw — `u < 0.001` →
  **4**; `0.001 ≤ u < 0.011` → **3**; else **2**.
- Each **extra starter** is a full `rollStarterPlanet` on its own seed
  (`{universeSeed}:starter:{playerKey}:{i}`), placed **18–60 pc** from the
  pocket center outside `R_nova`, born **owned, colonized now**, with its own
  **350-pop stable pyramid**, its own **full stock grant ×U(1.0, 1.3)** + 150 u
  star-matched fuel, **T0 starter knowledge** pre-unlocked, `is_starter`,
  account-bound 45 d, rates rebased at spawn. The personal ship, free Cargo-S
  and Common pilot are granted **once** (primary).

**Far bonus worlds (the latent frontier).** After the pocket, roll
**N = 1–3** [TUNE] bonus candidates, seeds
`{universeSeed}:bonus:{playerKey}:{i}` (+ `:bonusstar:` for the star):
1. **Position:** direction U(0, 2π), distance from the pocket center
   **U(800, 4 000) pc** [TUNE]. The 800 pc floor exceeds the maximum possible
   starter-anchored scope (60 + 200×3 = **660 pc**), so a bonus world is born
   invisible even to a future L3 telescope on the starter — probes and
   expansion are the intended discovery paths.
2. **Invisibility invariant (hard):** the candidate position (planet AND its
   star, if rolled) must lie **outside the CURRENT visibility of every
   existing player**, computed with the same sight footprint as the galaxy
   chart (telescopes, probes by level and in transit, signal mirrors, ships) and
   evaluated at spawn time. A bonus star whose `R_nova` would hold any existing
   founding world is also refused, even when nobody can see it. Up to
   **K = 8** [TUNE] placement attempts per candidate; if none fits, the bonus
   world is **silently not spawned**. Crowding therefore self-throttles the
   reward flow (intended: the denser the universe, the rarer the bonus).
3. **Richness gradient:** `ρ_eff = 0.40 + 0.60 × clamp( dist(world, C) / 22 000, 0,
   1 )` [TUNE], where **C = the live centroid of all owned bodies** (running
   `avg(x), avg(y)` over `owner_id IS NOT NULL`). Floor **0.40**: every bonus
   world is legibly *at least* rich. When the universe is tiny
   (`n_owned < 50` [TUNE]) fall back to distance-from-pocket
   `0.25 + 0.75·clamp((d_pocket − 800)/3200, 0, 1)` so the first adventurers
   are still rewarded. The centroid puts the origin *inside* the population:
   deeper into the void is richer, and later cohorts' frontiers are richer as
   the settled area grows (measures: BALANCE_LOG Round 10).
4. **Richer rolls** (all [TUNE], blended toward a rich profile by ρ_eff):
   quality weights → `{A .25, B .30, C .25, D .13, E .05, F .02}`; size
   weights → `{s .20, m .40, l .40}`; tiles rolled in the **upper half** of
   the size range; **4–8 deposits** with `initialT × (1 + 2·ρ_eff)`. Climate
   distribution unchanged — a far poison world is a Nox jackpot (0 tiles,
   deposits only, no buildings).
5. **Richer tech DNA:** per-tier keep probability `p → p + 0.6·ρ_eff·(1−p)`
   [TUNE]; each kept node's depth cap gains **+1 (max 3)** with probability
   `0.3 + 0.5·ρ_eff` [TUNE]. Implementation: a **separate** seeded stream
   (`tech-dna-bonus`) consumed only when ρ_eff > 0, so it never changes the DNA
   of a standard world. Keys of abandoned
   buildings are **force-unioned** into availability with
   `maxLevel ≥ their level`.
6. **Abandoned buildings:** `count = round(ρ_eff × U(0, 4))`, capped at
   `⌊tiles/2⌋` [TUNE]; types drawn from the **`ruinEligible` set** — the
   catalogue predicate {usesTile, politics-free at every level, non-industry}
   **further restricted to tier ≤ 2** (a tier-4 `stargate_yard` must never
   spawn as rubble). The set: `{telescope, depot, warehouse, spaceport,
   workshop, clinic, obs_station, solar_field, wind_turbine}`. Levels: **L3 with P = 0.15 + 0.45·ρ_eff,
   L2 0.30, else L1** [TUNE]; rows born `status = 'active'`, `workforce = 0`,
   `config.investedPaid = {}` (nothing was paid — see §6 demolition),
   `tile_index` from **2 upward** (tiles 0/1 stay free for the §12.3
   colonization kit, whose inserts are ON CONFLICT-safe). Unowned worlds
   produce nothing (extinction rule): the ruins are **inert until settled,
   then inherited** by the colonizer. An abandoned field or turbine stays dark until repaired.
7. **Leftover supply:** 2–5 resources drawn from basics + food/water, each
   `ρ_eff × U(40, 200)` T [TUNE] in planet stock; the §3.3b storage brake
   governs any post-landing overflow.
8. **Bonus star — chance scales with richness:** probability
   `P_star = 0.25 + 0.5·ρ_eff` [TUNE] (0.45 at the floor, up to 0.75) — the
   farthest/richest worlds carry the highest logistics tax, so they get the
   refuel star that makes them viable waypoints. Class rolled normally
   (S/M/L 60/30/10), fuel stock `× (1 + 2·ρ_eff)` [TUNE], placed
   `U(R_nova + 5, R_nova + 30)` pc from the bonus planet (pocket-like
   geometry); the star obeys the same invisibility invariant. Starless worlds
   remain **fuel deserts by design** — wealth paid in round-trip logistics
   (stargates remain the long-term answer).

**Reachability & security.** The **800 pc floor is intentional** —
it exceeds max telescope scope (660 pc) and a probe's ~700 pc round-trip, so a
bonus world is genuinely latent, reached only as the settled network expands.
The 4 000 pc ceiling is a stargate-era target and does not enter richness once
50 worlds are owned.
- Demolition refunds only `0.5 × config.investedPaid`, the owner-paid
  investment recorded on each building (placement + level-ups). Spawn ruins and
  colony-kit conversions record **0**, so inherited value refunds nothing.
- The pocket-luck draw uses `SeededStream(HMAC(LUCK_PEPPER, email),
  'pocket-luck')` — a rotatable secret env var (injected in tests) — so
  multi-starter luck cannot be ground offline. Pocket *geometry* stays on
  `(universeSeed, email)`.
- `spawnStarterSystem` takes a `pg_advisory_xact_lock` so concurrent
  registrations cannot race the isolation or invisibility checks.
- `account_bound_until` survives extinction and supernova, and every
  ownership-transfer path checks the `is_starter` flag.

---

## 3. Planets

### 3.1 Attributes
`size, climate, quality, tiles[], deposits{}, population, popCap, techDNA,
governors[], buildings[], stargates[], owner, factionBanner`.

### 3.2 Population: capacity and settler trips
Growth, consumption, employment, illness and death are in §3.2-v2.

- **Cap:** `popCap = base(size) × qMult(quality)`;
  base: small 2 000 / medium 12 000 / large 60 000;
  qMult: F 1.0, E 1.3, D 1.7, C 2.2, B 3.0, A 4.0 [TUNE].
- **Settlers:** population moves only by **Civil ship**; loading/unloading
  needs a spaceport on inhabited worlds (colonization: §12). **Trip risk**
  `= 5% base − (sum of the pilots' draws) ÷ 6, min 0` [TUNE], decided 2026-12-26:
  a common pilot (2–6%) leaves 4.7 to 4%, a legendary one (10–30%) 3.3 to 0%.
  Only the best legendary draw, or several good pilots aboard, removes the
  whole risk. Losses are computed
  with a **fractional accumulator per route** — route = the persistent
  (origin, destination) planet pair — so deaths carry over between cohorts
  (no free sub-20 cohorts). Deterministic, a known toll, not dice.

### 3.2-v2 Population, demographics & employment (v2 — THE central mechanic)

**Design intent (owner).** Planet productivity must scale with population
*through employment*, never through a global multiplier. Growth follows
good management; neglect erodes; physical over-capacity kills in waves;
beyond a threshold **exodus (settling other worlds) becomes the rational
move** — population pressure is the engine of expansion. Keeping balance
is essential; over-expansion leaks everywhere ("Roman Empire" effect).

#### a) Demographic classes & aging
Population `P = C + A + S` (children / actives / seniors). Continuous
daily flows (materialized by the daily demographics event):

```
C → A : C / 20 per day        (childhood 20 days)   [TUNE]
A → S : A / 60 per day        (active life 60 days) [TUNE]
S → †  : S / 30 per day        (senior life 30 days) [TUNE]
```

Stable pyramid ≈ **18.2 % C / 54.5 % A / 27.3 % S** (validated anchor).
Only **actives** are employable (≈ 55 % of the population).
The planet stats page must show the ages of each people explicitly.

#### b) Consumption (per 1 000 heads per day)
- Food/water: actives 1 T each; children and seniors **0.6 ×** [TUNE]. This is the human ration of §4.2. Vess take theirs with the same weights. Forged have no ages: one in service takes a whole ration of cells and coolant, a worn one nothing.
- **Oxygen**: consumed **only on hostile climates** (hot / cold /
  poison) at 0.6 T/1 000/day [TUNE], same 0.6× ration for C/S.
  **Temperate = ambient oxygen, zero stock draw** — the life-side climate
  differentiator (owner-validated).
- **Medicine is a separate, optional ration**: base burn
  0.1 T per 1 000 adult-equivalent heads/day [TUNE], with actives **1×**,
  children **1.25×**
  and seniors **1.5×** [TUNE]. `med_1 → med_3`
  are consumed in family order. While any family stock remains, the full burn
  applies and illness receives its medication mitigation until the exact
  stock edge. At zero, stock is clamped (never negative): an insufficient
  live inflow may be consumed but gives no mitigation; a live inflow covering
  the full burn is continuous supply and keeps it. Medicine creates **no death
  clock**. Output above burn accumulates as normal stock and may be sold.

#### c) Natality (residential establishes it)
```
births/day = n(residential) × A × M_growth      → newborns enter C
n = 0                      without an ACTIVE residential   (canon)
n = 0.12 / 0.18 / 0.24     per active/day at L1 / L2 / L3
                           [TUNE]
```
No residential ⇒ **zero natality**: the planet ages out unless population
is imported by Civil transport. After the last death a civilian ship
can bring living residents under EXCHANGE §14. Housing is still needed.

#### d) Growth modulator — good management feeds the cradle
`M_growth = M_eff × M_life`, applied to natality only (aging never
modulated):

- `M_eff = 0.5 + 0.5 × Ē` where `Ē` = staff-weighted mean of building
  efficiencies `E(u)` over all employing buildings; a planet with no
  employing building uses the neutral `Ē = 0.7` [TUNE].
- `M_life = Π f(ρ_r)` over r ∈ {water, food, oxygen-if-consumed}, with
  `ρ_r = local production rate / consumption rate`:
  `ρ < 1 → 0.5` (deficit **brakes even with stock — imports never feed
  growth**, owner-validated; comptoir worlds have soft demographics);
  `1 ≤ ρ < 1.5 → 1.0`; `ρ ≥ 1.5 → 1.15` per resource, product capped at
  1.5 [TUNE].

#### e) Employment — staffed buildings and automatic sites
```
jobsOptimal(building) = baseJobs(type) × levelMult × popScale
levelMult = 1 / 2.4 / 5        (L1/L2/L3 — higher levels absorb more
                                AND out-produce at equal staff) [TUNE]
popScale  = clamp( (P / 2 000)^0.5 , 1.0 , 2.0 )              [TUNE]
```
`popScale` is THE shifting-optimum mechanic: as `P` grows, each staffed
building's optimum drifts up, and unattended staff slides LEFT on the bell →
production **erodes** (neglect ≠ stagnation). The floor of 1.0 keeps small
worlds from losing jobs, so the shift bites beyond 2 000 people only.

`baseJobs` per type [TUNE], full table:

| type | jobs | type | jobs | type | jobs |
|---|---|---|---|---|---|
| telescope | 10 | probe_pad | 15 | depot | 10 |
| warehouse | 20 | ordinary mine | 50 | farm | 50 |
| waterworks | 50 | smelter | 50 | crystal_extractor | 50 |
| refinery | 50 | fuelcell_plant | 50 | spaceport | 30 |
| workshop | 40 | market | 30 | residential | 15 |
| lab | 40 | obs_station | 30 | shipyard | 60 |
| military_district | 60 | weapon_foundry | 60 | research_center | 50 |
| diplomatic_district | 40 | casino | 50 | commerce_district | 50 |
| faction_hq | 40 | stargate_yard | 80 | terraformer | 60 |
| artificial_planet_yard | 100 | clinic | 30 | solar_field | 0 |
| wind_turbine | 0 | Autonomous Generic Mine | 0 | artificial_land | 0 |

The optimum of a staffed industry is 50 at level 1 and `popScale = 1`. Sites with no posts are excluded from assignment, employment and the average staffing curve.

#### f) Production formula
```
flow = batches(level) × I(workforcePresent / jobsOptimal) × runPct × brake × G
```
For staffed industry, `I` is zero without a team and follows the full tilted bell
`E(u)` with any hands at work (§3.4.1). There is no planet-wide multiplier by population: crowding is
handled by h), scale by `popScale`. Governance `G` is in §4.1 and the storage
`brake` in §3.3b.

#### g) Unemployment kills (waves & momentum)
```
τ = 1 − Σ staff / A                    (unemployment rate, actives only)
tolerance   = 7 %                                   (owner-fixed)
grace       = τ must exceed tolerance for 3 consecutive days   [TUNE]
deaths/day  = γ × (τ − 0.07) × P,  γ = 0.02                    [TUNE]
```
Deaths strike **all categories proportionally** and **decrement every
building's staff proportionally** (people die everywhere, not just the
unemployed): each wave drags every building's `u` left,
the erosion momentum that can spiral to extinction. Every NEW planet is
born on this death clock ("the settler's life", owner) — but the
**14-day colony grace (starter included) keeps the unemployment clock
inert** so the opening is build-up, not triage.

#### h) Over-capacity — allowed, parabolic
`P > popCap` is permitted. With `o = P/popCap − 1`:
```
illness index I in [0, 1]:
  dI/day = 1.2 × o² (×2 while medicine is unavailable) − 0.05 × I   [TUNE]
extra deaths/day += 0.25 × o² × P                             [TUNE]
```
The population settles near P/cap ≈ 1.31, with a peak near 1.48: uncomfortable
but usable. Clinics shift it upward. A Civic government speeds up the decay (§4.1).

**Clinic**: illness index reduction −0.10/−0.20/−0.35
by level [TUNE], floor 0; tier 2, politics-free [TUNE]. Illness deaths:
`0.03 × I × P`/day [TUNE], on the reduced index.

#### i) Planet death clocks (survival stocks)
When a survival stock hits **zero** and arrivals fall short of the ration:
- **water = 0 → every human and Vess dies in 3 days**;
- **no food left, of any of the three kinds → the Humans and the Vess die in 10 days**: both eat all three (§4.2), so one clock counts for both;
- **oxygen = 0 (where consumed) → every human and Vess dies at once.** The Forged remain.
Deaths are **linear to a FIXED deadline** set when the stock empties
(`deaths/day = P / daysLeft`). P counts the humans and Vess short of this
ration. A people fed in full by the harvest is safe from hunger.
On a planet or a Crusader, take each day's loss first from all the children
and seniors of those peoples in proportion to their numbers in one pool.
Only the excess falls on their adults, again in proportion. The Forged
are outside both pools. Crowding, illness and unemployment still strike
all living ages in proportion.
Each daily count charges only the time elapsed since the reserve emptied or
since the previous count, so the last residents die at the deadline and
never before it. The clock starts at the stock-out itself. It lifts as
soon as rations are fully served by a steady flow or by a reserve that
covers a game day. A smaller delivery feeds people without moving the
date, even when some of it is left at the deadline. A Crusader settles
its ration for the day that just ended. A ration it cannot serve starts
the clock at the beginning of that day.
Warn before a reserve fails, including when its maker still keeps up.
Follow the daily census and the goods the maker uses. On a world with
breathable air the waterworks can still run out of oxygen. Follow the
water into the farm too. Show the time left and the first ingredient
whose shortage cuts that supply. Its stock gives the ways to get more.
Planet stats warns when less than 30 game days remain
(`SUPPLY_FORECAST_DAYS` [TUNE], the first interval on the age chart).
This gives time to supply the maker while keeping the reading within a
month of the current orders. Use the same reading after subtracting a
departure's load, with the shorter warning period of §12. A forecast
never sets or shifts a death clock.
With no humans or Vess, only the needs of the Forged raise resident alarms (§n).

#### j) Settlers by category, reputation via intel
Embarkation picks **C / A / S counts explicitly** (extends §12; route
toll & risk apply to total heads). **No moral guardrails** (canon "no
honor"): shipping away all actives, or dumping seniors on a hospice
world, is allowed. Counterweight: per-category **death and exodus
counters** are part of planetary intel at telescope **tier ≥ 3** [TUNE]
— neighbours can see how a sovereign governs; reputation emerges.

#### k) Extinction & recolonization
`P = 0` ⇒ ownership stripped (planet reverts to wild **with its
buildings, tech unlocks, stocks and deposits preserved** — a recolonizer's bonus);
installed governors **die** (host-fate); colonization grace applies to
the newcomer; population restarts at whatever the settlers bring.
**Census precision [TUNE]**. At the daily settlement or an
embarkation, P for extinction means the number of whole residents in
the sum of the three cohorts. Keep full internal precision up to this
decision, with a tolerance of 10⁻⁹ around 1 to absorb floating point
addition. Do not truncate individual cohorts. At or above one, keep
the existing fractional cohorts and job eligibility. Below one, count
the final fractional balance once as deaths in the corresponding
classes and transition to zero. An emigrating person counts in
exodus only. An owned residual balance is resolved at its next daily tick.
Rounding and the last sailing: POP_V2_PLAN §BD.1.

Siege → starvation → extinction → recolonization is a slow, plunder-free
conquest path. It must stay measured and reported.

#### l) Spawn demographics
Starters arrive at the stable pyramid (≈ 18/55/27). Colony landings keep the
ship's delivered C/A/S manifest exactly; they do not manufacture a stable
pyramid. Starter population ≈ **350** [TUNE]: the starter is born BELOW its early
job capacity, so a managed world saturates its jobs near J+21. A competent
opening rides τ ≈ 5-7 % through the end of the grace with ~15 % early losses —
"the settler's life" — then booms.

#### m) Balance anchors
Every [TUNE] above must keep these true:
1. a well-managed starter S-F **saturates its jobs ≈ J+20** and finds
   **exodus rationally profitable ≈ J+35**;
2. **10 days of neglect** (no re-staffing) is erosion, fully
   recoverable; **30 days** tips into irreversible decline;
3. a food famine is recoverable if acted on before J+10; water is the
   3-day emergency; oxygen is binary with long-range alarms;
4. the stable pyramid holds at ≈ 18/55/27;
5. a 200-settler colony that builds normally **stabilizes**
   (losses tolerated, extinction must not be the default outcome);
6. the siege-to-extinction path is measured and reported, not
   silently discovered by players.

Measures: BALANCE_LOG Round 9 (`tools/balance/pop_v2_sim.py`), all six met.
Findings that stay true:
- Neglect of 30 days is recovered only by **amputation** (≈ ⅓ of the people
  exported or dead). A market world under siege with 30-day stocks dies near J+38.
- Boom worlds skew young, up to ~55 % children.
- Pinning τ at the tolerance by over-staffing is a TRAP (Ē floors at 0.12,
  production ÷8). The rational loop is optimal staffing and cohort exports. A
  no-export world drowns by ≈ J+55.
- A world without residential halves every ≈ 45 days, recoverable by building
  one or importing people.

#### n) Three peoples (O2.39) [TUNE]

| | Human | Vess | Forged |
|---|---|---|---|
| Ages, days (C / A / S) | 20 / 60 / 30 | 40 / 100 / 30 | none |
| Births | yes | yes | built in a workshop |
| Share of a starting world | the rest | 12 to 24 % | 8 to 16 % |

A Forged in service needs 0.3 kg of cooling water and 0.25 kg of fuel cells
a day. A shortage of either puts the unserved share on standby. Each awake
Forged also needs 0.4 kg of silicon parts a day. Each day 1 % of them wear out, 2 % without parts. On standby nobody wears out. A new Forged costs 120 kg of light steel, 40 kg of silicon and 50 kg of cells, an overhaul 40 kg of steel and 20 kg of silicon. A workshop at its best crew, 70 % of its posts, finishes 4, 10 or 20 a day by level, built, overhauled or recycled. With fewer or more workers it does less, never nothing while somebody works there. The work is counted to the inhabitant, so a day can finish a part of a thousand, and it pays exactly that part.

**Recycling (O5.44).** The workshop takes apart the number its owner orders, worn Forged first, then those in service. The day's work goes to recycling, then to overhauls, then to new Forged: an overhaul before it would repair the Forged that were to leave. A Forged in service gives back 50 % of the light steel and silicon of a new one, a worn one 25 % [TUNE], never the cells (`RECYCLE_SHARE`, BALANCE_LOG Round 87). The goods enter the store at the daily count, whole even when it is full, as after a demolition, and the workshop does not spend them that day. Free adults absorb the loss first; only the posts that the adults left cannot hold are emptied, shared between the teams. A world keeps at least one inhabitant. The order closes when nothing more can be taken, returns to zero when the world changes hands, and stopping it loses nothing already done.

A team has the mix of the residents able to work. Its Forged add 4 % of output while they receive their parts. Its Vess save 6 % of the inputs from the fourth day without a change. On the first day after a change, its Forged and Vess lose 10 % of output, its humans nothing.

When silicon runs short, the parts of the Forged are served first. The rest is shared between the farms and the industries in proportion to what they ask, as for every other resource. Nothing is asked of the player: a Vess eats every food as it is (§4.2), so cultured meals keep nobody alive on their own.

### 3.3 Deposits & depletion
Each planet rolls 3–7 deposits [TUNE] from its seed (starter minimums: §2.2):
- Basic materials: all twelve mineable at **trace level** (below), but only
  *deposited* ones support industrial mining.
- Crystal deposit: matches climate; poison worlds always roll a Nox deposit.
- **Deposit stock:** `S0 = 2 000 × sizeMult × qMult × U(0.6, 1.4)` T,
  sizeMult ∈ {1, 3, 10} [TUNE].
- **Extraction:** a mine extracts `rate = baseRate(level) × I × runPct × brake × G`/day. **max 1 extractor/mine per deposit** (no stacking on one vein);
  baseRate: basic mine 10/20/40 T/day [TUNE]; crystal extractor **8/16/32**
  T/day [TUNE].
- Deposit hits 0 ⇒ **dry forever** (canon). UI must show projected dry date.
- **Trace mining** (no deposit): flat **2 T/day** [TUNE], exempt from
  the bell. An ordinary mine still needs somebody at work (§3.4.1).
- **Autonomous Generic Mine** (O5.34, O5.51). A level 3 mine can be
  restructured for good. It works alone: no crew, no posts, no staffing
  curve, and nobody can be assigned to it. Its former crew becomes free
  when the works end. Each of the **12 basic materials** gives 2 T/day × run
  fraction × storage brake. At full run and with space, this is 24 T/day in
  all [TUNE, Round 94]. A material counts whether its deposit
  exists, is worked by another mine or is exhausted, and no deposit is drawn.
  Crystals never. **One per planet**, the works of a second one count. The
  separator gets no extra yield from quality, trades, experience or a
  foreman and gives nothing on an artificial world. The works follow §6.0: paid as they progress, mine stopped, an
  abandoned work gives half back and leaves the level 3 mine as it was. The
  former deposit is free for another mine when the works end. The works take 48 T
  of ore, 24 T of carbon and 24 T of silicon over 72 game hours before
  reductions [TUNE, BALANCE_LOG Round 62]. A crew shortens them (§6.0). The mine keeps its plot and
  level. It can be dismantled. Sale, gift and conquest keep the change.

### 3.3b Fungible storage caps (depots)
The planet's **ready** fungible stock is capped by **base allowance +
depots**. Numbers from BALANCE_LOG round 6b [TUNE]:
- **Base free allowance (the "plancher", no building): S 800 / M 1 000 /
  L 1 200 T** — without it a starter would spawn over its cap.
- **Depot ladder: +200/400/600 T** per instance (1 tile; L1 10 ore, level-up
  L2 30 ore + 10 steelL, L3 60 ore + 30 steelL) — tiles, not ore, are the
  real price; at maturity each depot-L3 tile buys ≈ +2 days of logistics
  slack; **depots double as siege endurance** (blockade pressure: starter
  24 d, active hub ~9 d — the 1–2-week target).
- **One-sided brake (never punish low stock):** production throttle = **1
  for u ≤ 0.7**, the right branch of E(u) above 0.7, **halt at u ≥ 1** —
  a freshly emptied hub must never throttle its own mines.
- **Fuel shares the cap** (1 u = 1 T, no separate tankage); ship tanks and
  parked freighters are the legitimate overflow valve.
- **AMM pool reserves COUNT against the cap** (they are physical planet
  stock) — deep-liquidity market worlds must build depot farms (Mercantile
  specialization). **Swaps/deliveries may overfill (physics); only
  production halts at cap.**
- Starter compatibility: §2.2. In the starter simulation, one depot leveled by
  ~d20 is enough for a colony in 32–45 d.

### 3.4 Efficiency (the tilted bell) — THE formula
The bell `E ∈ [0.12, 1]` sets the efficiency of a working shift. The
industrial stop and the service floor are defined in §3.4.1.

```
E(u) = max(0.12, exp( −(u−μ)² / (2σ(u)²) ))
μ = 0.70          # the sweet spot: ~70% utilization [TUNE]
σ(u) = 0.35 if u < μ (forgiving when under-used)
     = 0.15 if u ≥ μ (punishing when crammed)      [TUNE]
```

`u` is the **domain utilization** relevant to the unit:
- Every staffed building: `u = workforcePresent / jobsOptimal`, with
  `jobsOptimal = baseJobs[type] × levelMult(1/2.4/5) ×
  clamp(√(P/2000), 1, 2)` [TUNE]. Assignable workforce is the ACTIVES cohort.
  Industry has a 50/120/250 optimum at `popScale = 1`; 29 of the 32
  building types participate in employment and Ē. The solar field, the
  wind turbine and the artificial land have no posts (§§6.1–6.4). A mine
  keeps its posts until its conversion ends. The Autonomous Generic Mine
  has zero posts and its output bypasses the curve (§3.3).
- Storage acts through the one-sided brake of §3.3b. Markets and depots use the
  service rule in §3.4.1.
- There is **no planet-wide `E_planet` multiplier**. Effective production is
  `I(u) × G` for an ordinary recipe before the run setting and storage brake.
  Population scale lives in `jobsOptimal`; crowding lives in the §3.2-v2
  illness/mortality parabola.

**Expected behavior/UI (canon).** Each curve marks the current value.
Planet stats list crew and best crew for staffed buildings. Industry marks
the separator and the sky generators as automatic. The readings include
output, service level, the dominant limiting factor, the ages of each people, the work of the adults,
illness/natality factors, signed net flows and projected survival-loss alarms.

#### 3.4.1 Industry and services (O5.38, O5.23)

**Industry.** On a staffed building with a recipe, use `I(u) = 0` with nobody
at work and `I(u) = E(u)` for every positive utilisation. An ordinary mine,
crystal extractor, waterworks, smelter, refinery, fuel cell plant, laboratory
or farm then makes and uses nothing at zero. No deposit moves. Stock already
made stays available. A foreman, a trade bonus and a high run setting cannot
stand in for a team. An ordinary mine on traces needs a team and then gives
its flat rate (§3.3). The Autonomous Generic Mine, the solar field and the
wind turbine work without people under their own rules.

- A post contributes its assigned strength times the share actually working.
  A pupil attending class keeps a job and leaves the shift. A waiting class
  releases its pupils to work. A Forged on standby keeps the post and needs
  supplies to wake. If everyone is away, the recipe stops. Keep fractional
  shares before rounding for display. The census caps the share even if a
  saved roster still includes retirees. One returning worker brings back the
  same bell, subject to inputs, storage, government and the running order.
- A farm has one team. Every enabled food stops together. The choice of foods,
  disabled lines and refits survive. A timed order keeps its own workers, bill
  and clock. No work already paid is charged again.
- A military district and a weapon foundry produce by order, with the whole
  service bell including its bottom and the loss from excess staff. A Crusader
  has its own queue and workshop clock, without a planetary shift. A planetary
  workshop keeps its service for repairs. Its daily chassis work needs hands
  (§3.2-v2).

**Services without a recipe.**

Owner decision, 2026-12-25: a service slows down when people are missing and
never stops. 21 of the 32 buildings are services without a recipe. The two automatic generators use §§6.1–6.3 and the artificial land §6.4. The rate of a service is

```
needed  = floor(0.7 × jobsOptimal)                 # the crew the panel recommends
present = workforce × hands × teamWork.output      # the team, as the industries read it
rate    = 1                                        if present ≥ needed
        = E(0.7 × present / needed)                otherwise
```

- **Service floor.** The bell gives `E(0) ≈ 0.135` with nobody present.
- **Peoples, standby, first day.** `hands` and `teamWork` come from the same
  reading of the world as its industries and its military district. A crew that
  is exactly the recommended one can therefore lose a few thousandths during
  its first day when it holds Forged or Vess.
- **Never above 1.** Extra hands change nothing. The staff bonus of the Forged only
  helps to reach the full rate. The staff setting of each building says it, with
  the number of people who add nothing (`DESIGN_SYSTEM_APP.md` §14.153). The two
  military lines follow the whole curve of the industries, above the recommended
  staff too, and their setting says that.
- **One team per kind.** Active buildings of the same kind on one world add
  their crews and their needs, because most services are counted for the world
  (docks, daily starts, best workshop).
- **Governors and the run setting do not count.** A service has no run setting,
  and government already acts on its own policies. The military district and the foundry keep both.
- **An improvement raises the crew needed**, as in the industries.
- **A new colony or habitat opens staffed**: its first buildings receive the
  recommended crew, as far as adults are free. Otherwise every founding would
  start with a slow port.

| Building | What slows down | With nobody |
|---|---|---|
| Spaceport | wait at the quay before cargo, articles, vehicles and settlers can move: retrieval time of the hull (1, 3 or 6 h) × (1/rate − 1), counted from the moment the hull took its berth. Work on articles made at the port takes 1/rate | 6.4 h, 19 h, 38 h |
| Market | daily limits × rate. A pair without a limit receives one for as long as the crew is short: base storage of the world × rate/(1 − rate) | small world: 125 T a day for each pair |
| Warehouse | retrieval of a hull, deployment of ground units: time × 1/rate. Never its capacity | 7.4 times longer |
| Depot | the storage it adds before production brakes × rate. Nothing stored is lost, a delivery may still overfill | base storage + 13.5% of the depots |
| Telescope | the range it adds to the naked eye × rate, for its owner and for those it is shared with | level 1: 87 pc instead of 260 |
| Probe pad | probes started in a day × rate, at least one. One pad per planet, 5, 10 or 15 a day by level [TUNE] | 1 a day |
| Workshop | hull repair a day × rate; articles 1/rate. Chassis already follow their crew | 13.5% |
| Residential | births it brings × rate | 13.5% |
| Clinic | illness it removes × rate | 13.5% |
| Observation station | radius of its support × rate | 13.5% |
| Shipyard, stargate yard, terraformer, artificial planet yard | duration of a work × 1/rate, fixed at the order | 7.4 times longer |
| Research centre | reduction of the study price × rate | 13.5% of the reduction |
| Commerce district | raise of the daily limits × rate | 13.5% of the raise |
| Diplomatic district | signals and shares it adds × rate, whole numbers. What is already shared stays | none added |
| Military district, weapon foundry | duration of a work, as before (E × government × run setting). With nobody they now run at the bottom of the curve instead of stopping | 7.4 times longer |
| Casino | nothing: its only effect is the fee of the house, a price. Left to the payment rules of EXCHANGE §11 | unchanged |
| Faction headquarters | nothing: it opens the right to found and to sit, which has no delay, quantity or range | unchanged |

**An open quay stays open.** Once the quay of a hull has opened, it stays open
until the hull leaves its berth, whatever the crew becomes. A hull that still
waits counts the crew of the moment: a stronger crew opens sooner, a weaker one
later. A new landing is a new wait.

**Food always arrives.** Landing, take-off, refuelling and provisions never
wait. The longest wait at a quay, 38 h, stays under the 72 h of the water clock.
The smallest daily limit of a pair without a limit, 125 T, is far above what
the largest starting population eats in a day. The innate trade of a merchant world and
offers between captains have no crew and do not slow down.

A world whose recommended crews are present reads 1 everywhere: no duration,
limit, range or rate changes.

### 3.5 Hovering
Ships in orbit burn upkeep: `idle fuel 0.2 u/day × sizeMult(1/2/4)`, survival per crew member per day: the needs of their people, §4.2. The atmosphere of a temperate host covers oxygen when it supplies an entire orbital ration. Each reserve holds the same number of crew-days, at its own rate.
For existing ships, empty yards, stasis, alarms, physical resupply,
automatic return and carrier support see [Flight §§9–11](FLIGHT.md).
- Over **own planet**: drained from planet stock (canon).
- Over **foreign planet**: drained from ship stock; ship may run auto-trade
  policies against the local market (canon). **Default policy bounds:**
  auto-buy pays at most **3 × the latest census conversion** [TUNE].
  Divide the global pod price in the payment resource by the pod price
  in the requested resource, using parity before the first census.
  Compare gross payment per net tonne received, including price impact
  and both pool fees. Count the entire price in the named good even
  when fuel replaces some of it. Also apply the ship and order limits
  of [Exchange §11.4](EXCHANGE.md#114-the-last-resort). By default
  accept up to 30 T of fuel per missing tonne, or per service [TUNE,
  BALANCE_LOG Rounds 71–73]. Keep at least the loaded return to fuel
  and a day of hover when in range. A price at the limit is eligible. If no pair
  qualifies, the ship keeps drawing from its tank
  ([Exchange §3](EXCHANGE.md)). A survival-dry alarm fires at 25%
  remaining with a default **auto-flee-home** policy armed
  (owners can disarm). (Anti survival-extortion.)

---

## 4. Governance

### 4.1 Archetypes & masks
Six politics (personal-ship choice at start uses the same set):

| Archetype | Allows (beyond common) | Denies |
|---|---|---|
| **Militarist** | military branch, ground units, weapon foundries, conquest ops | casino, diplomatic district |
| **Industrialist** | heavy industry, advanced refineries, artificial-planet yard | casino |
| **Mercantile** | marketplace T2+, casino, toll routes, auction house | military branch |
| **Scientific** | research centers, labs T2+, scanner/probe advanced tech | casino, military T3+ |
| **Civic** | residential T2+, medicine, terraforming, settler programs | weapon foundries |
| **Diplomatic** | diplomatic district, faction HQ, shared-route treaties, embassy | military T3+ |

Common set (any politics): T0–T1 basics, spaceport, workshop, basic market,
basic mine/refinery, **harvest accessory crafting** (§8.8 — the fuel economy
is never politics-gated). [TUNE: exact matrix lives in data.]

- Small planet: no governor → mask = common set, *unless* the personal ship is
  parked there (then = your archetype's mask).
- Medium: 1 governor or ×0.75 efficiency (owner, 2026-12-25). Large: 3
  governors or ×0.5 efficiency (canon).
- **Effective mask = intersection of all governors present** (canon).
- **G multiplier:** fully governed = 1.0; below the requirement = 0.75
  on a medium world, 0.5 on a large one; +2% per rarity tier of the lowest-tier governor [TUNE].
- **Preview (canon):** the governance screen simulates any candidate set and
  renders the resulting allow/deny mask *before* the irreversible install.
- **Disclosure:** any trade/auction listing of a planet **must render its
  effective governance mask** (anti poisoned-world sales).
- **Conquest transfers planet-bound governors with the world** (§10.3) — they
  serve the *world*, not the owner. Permanence is not launderable.
- **Innate privileges (canon, per archetype) [TUNE values]:**
  - Militarist: unit/weapon production monopoly (§5.1) + conquest ops.
  - Mercantile: innate survival+fuel trading w/ keep-floor (§11.2).
  - Industrialist *forge world*: **one instant retool per world every
    24 game hours** under industrialists alone. Timed work is shorter
    (stacking below).
  - Scientific *deep sight*: telescope/probe scans reveal **tech-DNA branches,
    deposits and quality** of scanned planets (**+1 intel tier** on §9.2's
    L1/L2/L3 ladder); scan results are shareable/sellable like telescope
    shares.
  - Civic *haven world*: illness decay **×2**; settler accident risk **÷2**
    on departure AND arrival legs; **zero landing wear for all visitors**.
  - Diplomatic *neutral ground*: docking + trading **without established
    contact** (no ping-back needed — localized exception) — **waives the
    contact requirement, never the owner's blacklist** (default-open,
    ban-capable; dwell and eviction of §6 apply unchanged); hosts
    **multi-party chat channels** (mediation).
- **Full-diplomatic sanctuary (ground truce, never an orbital umbrella):** ALL governors Diplomats (1/medium, 3/large) ⇒ **no hostile
  action can be initiated on the planet** — its ground, and ships **docked
  with landing rights** (Combat hulls dock only with explicit owner grant;
  no-contact docking is for Cargo/Civil). **The hover band is normal space:**
  hovering ships, whoever owns them, are engageable — no third-party fleet
  ever parks under sanctuary protection; undocking re-enters normal space
  immediately. Sanctuary zone = ground + docks only [TUNE]. The planet is
  **unconquerable** (changes hands by trade only). Costs: military branch
  foreclosed forever + full permanent-governor commitment — **and the mask
  forecloses market L2+ (Mercantile-gated): sanctuaries are mediation grounds
  and manual-channel bazaars, never AMM hubs. This asymmetry is the balance —
  do not "fix" it.** Fencing stolen goods there is politics, not a bug.
  **Activation requirement:** sanctuary requires
  **full-diplo governors AND a built diplomatic_district L3** — an earned
  status (~cost of a defense package), never a single-governor trick.
- **Same-type stacking:** magnitude(N same-type) =
  base × {1, 1.6, 2.0} [TUNE]. Per archetype: Militarist production interval
  ×0.85/×0.75 (a rate, NOT extra queues);
  Industrialist −25/−40/−50% on **durations only (build/retool/queue), never
  batches/day**, instant retool ≤ 1 switch/24 h **for the whole world**
  (2026-12-27, any building counts), the others at the normal duration; Civic illness decay
  ×2/×2.5/×3, settler risk ÷2/÷3/÷4; Mercantile daily limits +0/50/100%;
  Diplomatic +10 pings & +2 share slots per extra; Scientific **intel bonus
  hard-capped at +1 tier** (extras give unlock −5% each, inside the −50%
  research cap). **Permission privileges never stack** (ops, no-contact,
  wear-waiver); sanctuary requires full-diplo regardless.
- **Privilege magnitudes are archetype CONSTANTS** — never scaled by a
  governor's individual stat roll (a 1.5× Legendary Industrialist is still
  −25%); the G +2%/tier term uses rarity tier only, not the roll.

### 4.2 NPC roles
The six roles are **pilot**, **engineer**, **merchant**, **diplomat**,
**soldier** and **scientist**. The post determines how the statistic
applies (§4.3 for a building, §11.4 for a ship or an office). Governors
need at least Rare. Each role maps to an archetype
(pilot→Civic, soldier→Militarist, merchant→Mercantile,
scientist→Scientific, engineer→Industrialist, diplomat→Diplomatic) [TUNE].
**People (human / Forged / Vess) is orthogonal to role: any people can hold
any role, any rarity, and govern** (canon, GAMEBOOK §12). People decides supplies, with the same needs aboard and on a world. One basis for both, that of a resident: 0.001 T of food and of water a day (BALANCE_LOG Round 35). Tonnes per person and per game day [TUNE], served aboard ships by O2.38 and on worlds by O2.39.

| People | Water | Oxygen | Food | Other |
|---|---:|---:|---|---|
| Human | 0.001 | 0.0006 | 0.001 of fine food | — |
| Forged | 0.0003 coolant | — | — | 0.00025 fuel cells |
| Vess | 0.0008 | 0.0003 | 0.0008 of fine food | — |

**What a tonne of each food is worth (owner, 2026-12-27; O5.27) [TUNE].**

| Food | Made with carbon, water and | Human | Vess |
|---|---|---:|---:|
| Staple rations | phosphor | 75 % | 75 % |
| Preserved food | sulfur | 100 %, fine food | 50 % |
| Cultured meals | silicon | 50 % | 100 %, fine food |

A ration weighs the need of the people divided by this value: 0.001 T of
preserved food, 0.00133 T of staple rations or 0.002 T of cultured meals for a
Human. The 75 % and the two fine foods come from the owner, who also accepted the
50 %: the fine food of the other people is the last choice, so staple rations
stay the reserve of both. The first supplies of a new world keep their
quantities: the start is a little harder, and the farms make up for it.

Each people eats its own fine food first, then the staple rations, then what
the other people leaves of its fine food. When the staple rations do not cover
both, they are shared in proportion to what each still lacks. The same table
and the same order hold on a world, aboard a ship, in the first supplies of a
colony, in the vital minimum of the exchange and in every forecast. Reserves
are counted in days of real meals, never in plain tonnes. Silicon is no longer
needed to feed a Vess.

A mixed crew adds the needs of its members. A Forged without cells or without coolant goes on standby: it draws nothing, gives no bonus and wakes when supplied. The first living member without a ration puts the whole crew in distress (GAME_BOOK §6). A departure needs the minimum crew of the hull, active. A flight under way goes on. The first pilot of any people starts with 200 days of its own needs [TUNE].

Civil pilots: settler-risk minus a sixth of their draw (crew, §3.2) or landing-wear waiver (governor).

### 4.3 A character runs a building (O2.51) [TUNE]

One person per finished building. Every people and every rarity can serve. A
vacancy leaves the building exactly as it is. This is a permanent choice at
the cost of the character. They cannot leave, be exchanged or take a second
post. They die with the site, including a dismantling, or when the colony
ends. They stay through repairs, changes of line and levels, and follow a
world conquered, sold or given away.

Read the statistic drawn in the pod. For an engineer it is `industry_bonus`,
a scientist `intel_bonus`, a pilot `settler_risk_reduction`, a soldier
`combat_bonus`, a merchant `trade_bonus` and a diplomat `diplomacy_bonus`.
Call this fraction **S**, from 2 to 30 % on a new draw. A missing statistic
gives zero. The same six figures serve here, without a new draw or gear slot.
Equipment fitted to a hull keeps its usual effect on that hull.

**P = 0.4 × S** (0.8 to 12 %). A gain multiplies by 1 + P, so a faster
job takes its old time divided by 1 + P. A price cut multiplies by 1 − P.
The three posts marked S compete for an existing speciality at its full
strength. Take the strongest alone, including the governor and any eligible
crew at the docks (§11.4). No post grants a seat, a policy or a right.
Round 60 of BALANCE_LOG sets the limits.

| Building | Who and why | What changes |
|---|---|---|
| Ordinary `mine`, `crystal_extractor` | Engineer or scientist, machinery or geology | Deposit batches +P. Trace mining keeps its fixed yield. |
| Autonomous Generic Mine | No appointment | A character already bound to the mine stays with the site under the permanent rule. There is no bonus. |
| `waterworks`, `smelter`, `refinery`, `fuelcell_plant` | Engineer or scientist, machines or chemistry | Batches +P |
| `farm` | Scientist or engineer, crops or irrigation | Batches +P before sharing between foods |
| `lab` | Scientist, medicines | Batches +P |
| `clinic` | Scientist, treatments | Illness points removed +P |
| `depot` | Merchant or engineer, storage or shelving | Tonnes added by this depot +P |
| `warehouse` | Merchant or engineer, handling or lifts | Speed of bringing hulls and ground units out +P |
| `spaceport` | Engineer or pilot, preparing flight equipment | Speed of making articles +P |
| `workshop` | Engineer or scientist, hull repairs | Hull repair rate +P with the same steel per point |
| `shipyard` | Engineer or pilot, assembly or trials | Hull construction speed +P |
| `weapon_foundry` | Engineer or soldier, weapons | Arms production speed +P |
| `military_district` | Soldier or pilot, ground vehicles | Unit production speed +P |
| `telescope` | Scientist or pilot, reading the sky | Extra reach from its level +P |
| `obs_station` | Scientist or pilot, spotting targets | Support radius +P |
| `probe_pad` | Scientist or pilot, instruments or trials | Materials for a new probe −P. Fuel and starts unchanged. |
| `research_center` | Scientist, studies | Study price −S, total discount at most 50 % |
| `market`, `commerce_district` | Merchant or diplomat, contracts | Daily limits set for trade +P, strongest of the two services only |
| `casino` | Merchant or diplomat, collecting the house share | House fee earned +S |
| `residential` | Diplomat or merchant, welcoming families | Birth rate +P |
| `diplomatic_district` | Diplomat, contacts | Extra hails per day from S, one per two percentage points rounded to the nearest, at least one for a positive draw |
| `faction_hq` | No post | It grants permission to found a faction. There is no quantity or time to improve. |
| `solar_field`, `wind_turbine` | No post | They run with nobody on site and follow the sky (§6.3). |
| `stargate_yard`, `artificial_planet_yard` | Engineer or scientist, orbital works | Speed of building gates or artificial worlds +P |
| `terraformer` | Scientist or engineer, climate works | Speed of a cycle +P |

A bonus follows the site that does the work. On a service shared by the
world the best active holder alone counts. Depots add their own tonnes first.
A production line pays for every extra batch, takes it from its deposit
where applicable, and still obeys its crew, throttle, ingredients and room.
An order keeps the duration fixed at its start. The post has no wage or
extra ration bill. It works while the building is active and the colony has
supplies in its stores. Humans and Vess need water, any of the three foods
and oxygen where the air cannot be breathed. Forged need water and cells.
When a supply runs out the benefit stops until the colony has it again.

### 4.4 Trades of the population [TUNE]
O2.48. Whole seats by age, rounded like the census. Civilians fill the remainder.
New adults and chassis enter as civilians before the order is applied. Trades are pooled across peoples.
Retirement and wear move seats to the senior roll; overhauls restore them. Deaths and
journeys take proportional shares within each age by largest remainder. A pupil leaves
as a civilian. Sale and conquest preserve both rolls but cancel orders and classes.

**Forged alone (O2.57).** As soon as no human or Vess remains, including
children and seniors, the class ends. Apply the standing shares to everyone
in service, including those on standby. A new order takes effect in the
order itself, for free, without housing, a lesson or an absence. Each
specialist trade gets its share of the rounded seats, rounded down, and
civilians get the rest. The daily count does this again after workshop work.
Worn chassis keep their roll. Without a target, existing skills stay.

**With any human or Vess**, including one who just arrived, the next change
uses the common class for everyone. Classes meet in active housing.
At the daily count, graduate the class if its course is complete, release excess specialists to civilian
work and enrol up to 5% of adults (floor, at least one if possible), in table order,
against whole percentage targets totalling 100. No order means keep existing skills.
A pupil leaves one post vacant across the shifts for one game day and lives at the
training centre: one extra daily ration on top of the ordinary one, 1 kg [TUNE] of what
their people live on (§4.2), food for Humans and Vess, cells for the Forged (owner,
2026-12-28; O2.54). Pupils are shared between peoples like the adults. The ration is
taken along the day (§6.0), never in advance. Residents are served first and the
death clocks never count the extra ration. When it is missing the course waits, keeps
its progress and starts again by itself. The pupils keep their posts while waiting.
Pupils in class count as employed. One class moves together. Without all the
meals and cells it needs, it takes nothing. There is no extra drink, air or coolant.
Occupying the school pauses the class and its extra ration. Losing the last
school at a count cancels the class without refund. A revised
order applies next count. Numbers [TUNE], measured in Round 70.

| Trade | Effect per share of active adults [TUNE] |
|---|---|
| Civilian | ordinary rate, no course |
| Engineer | ordinary extraction |
| Medic | food and medicine batches |
| Official | steel and water batches |
| Soldier | cell batches (supply corps) |

Each line takes one multiplier only: +10% at 60% specialists, linear below, capped
above. Inputs and deposit draws follow batches. Trace mining stays fixed. A party leaves the active rolls at embarkation
or muster. A pupil leaves as a civilian only once the other civilian seats
are used. The colony settles the class and the works at that instant and
cuts shifts and construction crews together. Soldiers hold sites, engineers
break cover, medics save lives and officials delay advances or shorten
reopening (COMBAT §29). Survivors ashore return to the local census on
either outcome, with their own people and trade. This includes a surrender
and a negotiated withdrawal. During talks the two rolls stay apart.
No call, new posting or exchange occurs. Work already stopped stays
stopped. The colony still eats, produces and counts its living and dead.
A party already ashore enters the next posting or the final census once
(COMBAT §29.5).

- Only working adults have a trade. Children learn none and seniors keep theirs
  without practising it.
- A trade is a bonus, never a key: a building always runs with civilians. No
  existing world may stop because of this rule.
- A class takes time, a job left empty and an extra ration. Reprogramming costs nothing.
- Trades cross peoples (O2.39): every people can learn every trade.
- Settlers and landing parties leave with their trades and keep them.
- One reading on the planet screen: numbers per trade, training under way, one
  target share per trade. No assignment person by person.

---

## 5. Tech tree (v0 content)

Structure per canon §18. **Placement cost = 50% of unlock cost** unless stated
[TUNE]. Telescope, probe_pad, depot, mine_basic, solar_field, wind_turbine, **colony_program**, and the
**base spaceport (`spaceport_S`)** are **never seed-masked**: free expansion must
never be seed-locked, and the spaceport is the structure that both embarks
settlers and mints colonizers (§12). Higher spaceport levels stay maskable.

**T0 (universal, tile rule noted explicitly)**
- `telescope` — none — 20 ore, 10 silicon — **+200 pc scope/level, max 1
  instance per planet** [TUNE]; **occupies exactly one tile**
- `probe_pad` — none — 15 ore, 10 carbon — builds probes; **max 1 instance per
  planet**, its level sets the starts of a day (§3.4.1); **no tile**
- `depot` — none — 10 ore — +200 T storage/level
- `mine_basic` — none — 15 ore — extracts basic deposits
- `solar_field` — none — 8 ore, 4 silicon — one plot, one per world (§6.1)
- `wind_turbine` — none — 6 ore, 2 carbon — one plot, one per world with weather (§6.2)

**T1 (common mask)**
- `spaceport_S` — depot — 40 ore, 20 steelL — small docks ×2; **never
  seed-masked; mints colonizer accessories, first per world
  free (§12)**
- `workshop` — mine_basic — 30 ore, 10 silicon — repairs; from the level given in GEAR_CATALOG, crafts harvest &
  utility accessories (§8.8)
- `market` — depot — 25 ore, 10 carbon — trading post (§11)
- `residential` — depot — 20 ore, 20 carbon — births by level (§3.2-v2 c)
- `farm` — none — 15 carbon, 5 hydrogen — food
- `waterworks` — none — 15 ore, 5 hydrogen — water
- `smelter` — mine_basic — 30 ore, 5 uranium — steel (L/H)
- `crystal_extractor` — mine_basic — 25 ore, 10 lithium — climate crystal
- `refinery` — crystal_extractor — 60 ore, 20 steelL — **crystals → fuel cells**

**Prefabrication [TUNE], Round 63.** Three successive studies in the
smelter branch, without a political condition or further draw. The first
requires the smelter technology, each later one the preceding rank. No
building to place. Each rank applies to the whole world (§6.0).

| Rank | Tier | Ore | Light steel | Silicon | Total time saved |
|---|---|---:|---:|---:|---:|
| I | T2 | 24 | 8 | 0 | 5% |
| II | T3 | 60 | 20 | 10 | 10% |
| III | T4 | 120 | 40 | 20 | 15% |

**T2** (politics-gating begins)
- `spaceport_M`, **`shipyard` (common: builds S *and* M hulls)** (free
  colonization must never be politics-gated), `lab` (medicines),
  `obs_station` (ground OBS), `turret_light` (Militarist), `market_T2`
  (Mercantile: AMM pools + auctions), `fuelcell_plant` (2× refinery rate).
- `workshop` L2 does not gate colonization: the colonizer is minted at the
  spaceport (§6/§12).

**T3**
- `shipyard_M` (Industrialist; bulk/faster M production, prerequisite for L),
  `military_district`, `weapon_foundry`, `turret_heavy`, `tank_*`
  (Militarist), `research_center` (Scientific), `diplomatic_district`
  (Diplomatic), `casino` (Mercantile), `residential_T3` (Civic),
  **`colony_program` (never masked; tile-free** — it is a program, not a
  structure**)** — unlocked + an active spaceport L1 arms the **free-first
  colonizer grant** and the spaceport colonizer recipe (§12).

**T4**
- `shipyard_L`, `stargate_yard` (§9.3), `terraformer` (Civic; +1 quality grade
  once per world, huge cost) [TUNE].

**T5 (endgame)**
- `artificial_planet_yard` (Industrialist) — §13.

**Seed mask:** branch kept with probability by tier: T1 95%, T2 80%, T3 55%,
T4 30%, T5 12% [TUNE]; kept branches roll a depth cap. Exempt nodes above.
Ship accessories are nodes of the same mask, one tier above their host and at
the price of two copies [TUNE] (GEAR_CATALOG §4.2, BALANCE_LOG Round 45).
Unlock paid in on-planet resources (canon); the best scientist
at work takes off the percentage of their own draw (§11.4), inside the
−50 % cap [TUNE].

### 5.1 Building catalog (v0 — complete; every effect [TUNE])

One building instance, 3 levels (level-up in place); `spaceport`, `shipyard`
and `market` tech nodes (`spaceport_M`, `shipyard_M/L`, `market_T2`) are the
**level-2/3 unlocks of the same building**, matching the 3-level art.

A world whose host is capped below the level an accessory asks for does not
carry that accessory in its DNA; a study already paid stays listed.

| Building | Tier | Politics | Effect L1 → L2 → L3 |
|---|---|---|---|
| telescope | T0 | — | scope +200 pc/level; **max 1 instance; exactly 1 tile** |
| probe_pad | T0 | — | builds probes, 5/10/15 starts/day by level across grades (§8.1-v3); **max 1 instance**, no tile |
| solar_field | T0 | — | fuel cells by daylight and sky (§6.1), no crew, one per world |
| wind_turbine | T0 | — | fuel cells by wind (§6.2), no crew, one per world with weather |
| depot | T0 | — | +200/400/600 T **fungible** storage (caps = gameplay: see §3.3b) |
| warehouse | T1 | — | vehicle+item reserve: **L1 = 2 L / 4 M / 6 S vehicles + 50 items**; L2 ×2, L3 ×3 [TUNE]; allied parking configurable per warehouse; contents consume NOTHING |
| mine | T0 | — | basic extraction 10/20/40 T/day |
| farm | T1 | — | food 10/20/40 batches/day, shared by one, two or three foods at levels 1, 2 and 3 |
| waterworks | T1 | — | water 10/20/40 batches/day |
| smelter | T1 | — | steel 10/20/40 batches/day |
| crystal_extractor | T1 | — | climate crystal 8/16/32 T/day |
| refinery | T1 | — | fuel cells 20/40/80 batches/day |
| fuelcell_plant | T2 | — | own line: **40/80/160 batches/day × I** (2× same-level refinery); recipe yields unchanged |
| spaceport | T1 | — | **base node never seed-masked (§5)**; docks cumulative: **L1 = 2 S; L2 = +2 M; L3 = +2 L** [TUNE]; a dock accepts hulls ≤ its size; docks = max simultaneous grounded visitors, reservable; **mints colonizer accessories — first per world free, rest basics-priced (§6/§12)** |
| workshop | T1 | — | repair 5%/h ×1/2/4; L2+: crafts accessories; builds, overhauls and recycles Forged (§3.2-v2 n) |
| market | T1 | — (L2+: Mercantile) | **trade slots = level (1/2/3)**; L1 fixed-rate; L2 AMM pools + auctions; L3 **LP fee 25→20 bp** |
| residential | T1 | (L2+: Civic) | births **0.12 / 0.18 / 0.24** per active and day (§3.2-v2 c). Capacity depends on size and quality alone |
| lab | T2 | — | medicines 10/20/40 batches/day |
| obs_station | T2 | — | ground OBS umbrella radius 5/8/12 pc |
| shipyard | T2 | — (L3: Industrialist) | L1 builds S+M hulls; L2 bulk M (−25% cost); L3 builds L hulls |
| military_district | T3 | Militarist | enables conquest ops; garrison cap +50%/level; **UNIT PRODUCTION: 1 unit / 48·24·12 h × E** by level (one queue; mints unit levels ≤ district level; per-unit cost = §10.1 cost column, taken as the unit is built, §6.0) |
| weapon_foundry | T3 | Militarist | **continuous mint: 1 item / 168·84·42 h × E** (no weekly burst buckets) |
| research_center | T3 | Scientific | unlock costs −10%/level; **discounts multiply, best scientist only, total capped −50%** |
| diplomatic_district | T3 | Diplomatic | **ping quota +10/day/level; share-grant slots +2/level** (treaty = standing share/route grant; targeting stays telescope-scope-limited — canon) |
| casino | T3 | Mercantile | house-cut income **+5% RELATIVE/level** (never percentage points) |
| commerce_district | T3 | Mercantile | market daily limits +50%/level |
| faction_hq | T3 | Diplomatic | faction charter/moderation seat; banner broadcast |
| stargate_yard | T4 | — | builds Stargates (§9.3); 1 concurrent build/level |
| terraformer | T4 | Civic | +1 quality grade, once per world (huge cost) |
| artificial_planet_yard | T5 | Industrialist | builds artificial planets (§13) |

**warehouse unlock: 40 ore + 20 steelL; level-up L2 80 ore + 40 steelL, L3 160 ore + 80 steelL [TUNE]** (T1, common mask).

**Unit-card unlocks (once per planet, Militarist mask) [TUNE]:**
turret_light 30 ore+10 steelL; tank_ground 40 ore+20 steelL; tank_antiair
50 ore+25 steelL; tank_combined 80 ore+40 steelL+10 cells; turret_heavy
100 ore+50 steelH+20 cells; cannon 80 ore+40 steelH+15 cells.

**Unlock costs (T2+; placement = 50 % rule; T0-T1 costs in §5) [TUNE]:**
spaceport L2 120 ore+60 steelL; shipyard 75 ore+40 steelL+10
cells (measured, BALANCE_LOG Round 43; its levels keep their price);
lab 80 ore+30 silicon+10 lithium; obs_station 60 ore+40 silicon;
market L2 100 ore+40 carbon+25 cells; fuelcell_plant 120 ore+40 steelL+20
crystal; shipyard L3 400 steelL+100 steelH+50 cells; military_district
300 ore+150 steelH+100 cells; weapon_foundry 250 steelH+150 cells+20 gold;
research_center 300 ore+200 silicon+100 cells; diplomatic_district 250
ore+100 steelL+100 cells+20 gold; casino 200 ore+100 steelL+150 cells+30
gold; commerce_district 250 ore+150 steelL+100 cells; faction_hq 300
ore+150 steelL+100 cells; residential L3 150 ore+150 carbon+50 cells;
colony_program 100 ore+50 steelL+25 cells (light: never-masked, keeps
the second world inside its window, §19); stargate_yard 1 000 steelH+500 cells+200
crystal; terraformer 2 000 steelH+1 500 cells+500 crystal+5 cores;
artificial_planet_yard 5 000 steelH+3 000 cells+1 000 crystal.

All buildings 512×256, 3 levels, hot/cold climate-adaptation overlays; full
sprite contract in `docs/ASSET_PIPELINE.md`.

---

## 6. Buildings & industry

### 6.0 Everything is paid as it is used (owner, 2026-12-27; O5.28, O5.29, O2.52)

DAT §14.164 lists the works and the store of each. Buildings, hulls, articles, printed plans, units, fittings, emergency repairs, gates, batches, assembly and the course of an artificial world share the rules below. A visitor purchases a repair under EXCHANGE §12. Its steel follows this clock and respects the private reserve of the host. A boosted winch takes the last fraction of fuel from the engine tank as it works. A class takes rations (§4.4). A trip burns with distance (FLIGHT §20). Probes are ready at once. A change of recipe and removal of equipment cost time alone.

A thing that lasts takes its goods all along, never at the signature. It holds for the fuel of a trip, a construction, a level, a ship, a unit, an item, a repair, a refit, a retool, a training, and for whatever is added later.

- **At the pace of the work.** Half of the works done, half of the price taken. No good is set aside: the store shows what is really there, and the screen shows what the works will still take.
- **Starting asks for no full store.** The review names the total, the daily take, what the store covers and when it runs short. Missing goods are a warning, never a refusal: the player may plan to bring them from elsewhere (owner, 2026-12-27). An order given on an empty store is accepted; its work waits from the start, takes nothing, names what it lacks and starts by itself when the good arrives.
- **A missing good stops the work.** It keeps its progress, takes nothing, and says which good it waits for. It starts again by itself once the store covers one hour of its work. The screen gives that amount and the time left: « Restarts at 4.2 T of ore, in 7 hours » (O5.42, owner, 2026-12-28). Its end moves by the time lost. The player is told once when it stops.
- **A crew never delays a start** (O5.42, owner, 2026-12-28). A work starts when the store covers its first hour at the pace it would have without workers. A larger crew takes the goods faster once at work, but does not raise that amount. The one exception is the minimum run of « Paced works, numbers » below, when production nearly feeds the works.
- **Several works on one store.** The oldest is served first, the others with what is left. Food, water, air and the reserves already protected for people come before any work.
- **The only source of a good.** A building stops while its level rises or a mine is being restructured. When it alone digs or makes a good that the works take, the works can stop for good. The review says it before the order: no end can be foreseen. Bringing the good or abandoning gets out of it. The same happens when works started together ask more than the store holds (Round 57).
- **The player can suspend a work** (O5.37, owner, 2026-12-28). It keeps its progress, takes no good, gives none back and leaves its turn to the next works. Only the player's order starts it again: a full store never does. Its workers (O5.35) are free meanwhile and the site remembers how many it had. Resuming sends that number back, or as many as are free, and the screen says so when some are missing (O5.42). It can be abandoned while suspended, at the usual half. A building whose level rises stays out of service while its works are suspended. No limit of time or number. The suspension follows the world to a new owner.
- **Abandoning is like demolishing.** Any work can be given up. Half of what it has really taken comes back, and nothing for what it had not taken yet. Round down to a whole gram or a whole physical module. A fitting releases the article it held. A shared gate opens once both ends are paid. Each end can suspend its share. Giving up closes the two shares and returns each part to its own world. An abandoned construction frees its plot after the demolition time. An abandoned level gives the building back at its former level, at work again.
- **A trip burns its fuel along the way.** The tank goes down with the distance. A launch is still refused when the tank does not cover the trip: a crew is not sent to be lost. A trip that is cut, diverted or lost keeps in the tank what it had not burned. The fuel that the trip will still burn is promised to it: an order that wants it is refused and says so. Fuel lost on the way for another reason leaves the ship adrift where it runs dry.
- **What shortens a construction, a level or a retool** (O5.35, owner, 2026-12-27; O5.46, 2026-12-29). An industrial government and the best engineer character set the starting terms. Assign free adults on a slider at the order or during the works. With x the fraction of a full crew (20, 50, 100 by the level built, or by the level of the building that retools), q = 2x/(1+x), capped at one. Multiply duration by (1 − 0.30q) and by (1 − q times the engineer benefit of §4.4). The latter reaches 10% at 60% trained engineers among adults. No crew means no trade benefit. Multiply by 1 − 0.05 per rank of Prefabrication (one factor of 0.95, 0.90 or 0.85). Never go below one quarter of normal time. All values [TUNE], Rounds 63 and 89. The price stays the same and the daily take rises. The review shows normal time, each reduction, the result, the daily take and the improvements the player knows.
- **A retool follows the same rule** (O5.46, 2026-12-29): a building that changes its product, one line of a farm, the engine of a shipyard (24 h) and a mine that becomes generic (72 h, full crew of level 3). A retool has no price: a crew saves only time. The instant change of §4.1 and the food fitted in a free line take no time and no crew. The staff of the building stays assigned and idle, and is not the crew of the works. A farm keeps the shifts of its other lines. A retool already running keeps its date, takes a crew from then on, and never takes twice a reduction it was ordered with.
- **Changing the crew.** Work done and paid stays. Each adult holds one place. A missing good leaves the crew on site until recalled, with no employment credit during the wait. Deaths or departures can thin a crew. The site says so and goes on at its new pace even without helpers. A study or a change of trained share also changes the remaining time. Completion and abandonment free the crew. Suspension frees it too, the site remembers its number and manual resume sends it back (O5.42).
- **What has no duration is still paid at once:** a technology, a purchase, a toll, a gift.
- **Works already paid** keep their date and finish without paying twice. For an order paid in part only the remaining amount is due. A prepaid construction abandoned part way also returns what it has not yet used.

Every amount follows from the start, the pace and the stops, computed in closed form (§1): the same result whether the server looks every minute or after a long absence.

- All buildings: **exactly 1 tile** (canon; only `probe_pad` remains exempt as
  tile-free infrastructure), 3 levels, climate-variant art. Level-up in place.
- **Demolish:** any building → **50% resource refund**, tile freed, 6 h [TUNE].
- **An ordinary industry makes one output.** Choose its recipe at
  construction. Changing it takes a 24 h retool [TUNE] before the
  reductions of §6.0 and the instant change of §4.1. An Autonomous Generic Mine
  gives all basic materials together (§3.3) and cannot be retooled.
- **The farm makes up to one food per level** (owner, 2026-12-27; O5.27). Its
  batches are shared equally between the foods in service, and each consumes
  its own resources. At level 2, two foods run at 10 batches each, or one at
  20. When a resource is missing, its food stops and the others take its share.
  A new level opens a free line: the player fits any food in it at once.
  Replacing a fitted food follows the retool. A line can be stopped and
  started again at will. The crew is that of the farm, whatever the lines.
- **Throughput (generic):** **10/20/40 batches/day × I** by level [TUNE];
  refinery: 20 batches/day base [TUNE].
- **Recipes:**
  - steelL = 2 ore + 1 carbon; steelH = 3 ore + 1 uranium [TUNE]
  - water = 2 hydrogen + 1 oxygen; heavyWater = water + 1 deuterium
  - food×3 = carbon + water + phosphor (staple rations), sulfur (preserved food) or silicon (cultured meals)
  - med×3 = lab: water + (lithium | sulfur | phosphor)
  - **fuel cells: 1 crystal + 1 silicon → 2 cells** [TUNE]; **Nox crystals →
    4 cells** [TUNE]
  - colonizer accessory (**spaceport L1 — politics-free**): **first per planet free** (granted on
    active spaceport L1 + `colony_program` unlocked, once ever), then crafted for
    a **basics-only, deposit-biased** cost [TUNE — e.g. 200 ore + 100 of the
    world's most-abundant rolled basic]. **Never priced in refined resources or
    crystals** — only the 12 basics are always-mineable (trace fallback), so the
    price is soft-lock-proof.
  - weapon/accessory items (weapon_foundry): e.g. beamLaser = 4 steelH +
    2 Ignis + 1 gold + 20 cells [TUNE] — **per-unit derived items**
- **Construction workflow:** unlocked card → tile reserved → build
  6 h / 24 h / 72 h by level [TUNE] (before the reductions of §6.0), its goods taken from the on-planet stock at the
  pace of the works (§6.0) → active. Resources may be hauled from other owned
  planets (canon), also while the works go on.
- **Paced works, numbers [TUNE]:** a stopped or new work sets off with one game
  hour of its goods in the store, at the pace it would have without workers, and
  stops when less than one game minute is left. A work with a crew also needs
  what it takes beyond production in 15 game minutes at its own pace, which only
  counts when production nearly feeds it (DAT §14.190). Three days of what the
  residents eat, drink, breathe and wear out stay out of its reach. Half comes
  back on abandon.
- **BUILD ≠ INSTALL (canon, GAMEBOOK §9) — the economy's keystone.**
  Ground units, ship upgrades, weapons, accessories and derived items are
  **manufactured as portable items** where tech/politics/industry allow, then
  hauled, traded and **installed anywhere** (never politics-gated).
  **Vehicle size classes: S** = turret_light; **M** = tank_ground,
  tank_antiair; **L** = turret_heavy, cannon, tank_combined; ships use their
  hull size. **Cargo cost: S = 1, M = 2, L = 4 containers** [TUNE].
- **WAREHOUSE:** stores ground AND space vehicles +
  items in **separate balances** (§5.1 capacities). **Warehoused = zero
  consumption** — upkeep applies ONLY to installed units. Offline-unfed installed units still don't count as garrison.
  **Free ground buffer without warehouse: 2 M + 2 S vehicles + 10 items**
  [TUNE]. Heavy (L) units have no free place. **Automatic arrivals
  use an active private warehouse first, then the owner's free buffer.**
  A full private reserve blocks the line even when a public display has
  space ([Exchange §2](EXCHANGE.md)). **Allied parking**: per-planet master switch
  + per-warehouse config; ally = faction member or whitelist; **only the
  owner retrieves its vehicle**; allied goods present at conquest are
  captured with everything else (warehouses are THE spoil — ready-to-use,
  undamaged).
- **Allied installation:** an ally MAY install its units in your garrison —
  they occupy YOUR slots and consume YOUR resources, but **the ally alone
  controls their policies and movements**.
- **Deployment times [TUNE]:** ground unit warehouse→field: S 10 min /
  M 1 h / L 2 h, no dock needed; ship warehouse→space: needs a **free dock**
  + 1–6 h by hull size. **Docks = max simultaneous grounded visitors** (trade
  throughput); docks can be **reserved** (self/allies, "ready to depart").
  **Crew release: only while warehoused** (GAMEBOOK §12 exception) — crews
  return to the player's hand; re-crewing happens at the warehouse too.
  **Crewed sales:** listing a warehoused vehicle **auto-releases its crew to
  the seller's hand** (listing is a warehouse act; crew sells separately as
  NPCs, account-bind rules apply). **Heavy rule:** the free buffer holds no L slot —
  heavy production (turret_heavy, cannon, tank_combined) **requires
  warehouse space** from unit #1: warehouses are mandatory infrastructure
  for heavy industry.
  **Impound (ally betrayal):** on ally-status loss (faction leave,
  whitelist removal, war declaration) foreign installed units enter
  **IMPOUND** — hold-fire, no orders, still occupying slots and consuming
  upkeep — then auto-uninstall to the guest's warehouse space or dockside
  escrow **72 h later**; under siege lock the clock starts when the lock
  lifts; off-siege the host may evict to impound at any time.
  **Gate-raid doctrine:** free-flight gives days of telescope
  warning, but a **Stargate raid arrives with 0–12 h warning** (exit
  scatter) — warehouse ground reserves (S 10 min / M 1 h / L 2 h) are the
  ONLY reactive defense there; L-hull ship reserves (6 h) may not make it,
  and once combat starts the siege lock freezes everything: the
  pre-installed garrison remains the true answer. Raids through YOUR OWN
  gate are deniable (toll whitelist is a hard gate); the exposure is nearby
  third-party gates.
  **Siege lock:** during an ACTIVE combat event at the
  planet, install, uninstall, warehouse in/out and dock deployments are all
  blocked — prepare before they arrive. Off-siege install concurrency: 3.
- **Sales:** per market building, **ONE automated
  trade slot PER LEVEL (L1 = 1, L2 = 2, L3 = 3)** — each slot holds one item
  listing (spot buy-now OR timed auction) or one fungible trading pair.
  Market breadth costs buildings, levels and tiles.
  Continuous sales: no seller limit; the buyer is bound by physical loading.
  **Manual channel (always open):** any player **docked at a commerce dock**
  may browse **public** warehouses and send a manual offer at any price;
  resolution is manual between players. **Allies holding a share grant may
  browse public warehouses from orbit** (no dock consumed).
  **Private warehouses:** content hidden, unusable as sales stock —
  strategic reserve, manual in/out only. **Public = advertisement AND leak:**
  anything sale-browsable is enemy-censusable — war reserves belong in
  private warehouses; the public/private split IS the strategic choice.
  **Anti-DoS docks:** owner-configurable max grounded dwell,
  default 24 h, auto-undock-to-hover eviction (off-siege only); reserving
  1–2 docks for self is the intended floor. **Offer limits:** max
  1 open offer per (buyer, item), 20 open offers/day/account, auto-expire
  48 h [TUNE].
- **Ground units**: no tiles (garrison slots — §10.1), upkeep 0.2 cells/day
  [TUNE]. **Building HP: 1 500/3 000/6 000 by level.**

### 6.1 Solar field (O5.30)

Owner decisions, 2026-12-27. A building that makes a few fuel cells from sunlight, without crystal. It helps out: it is to energy what trace mining (§3.3) is to minerals, never an industry.

- **Output** = level output × sun × sky. Fixed otherwise: no crew, no efficiency curve, no recipe.
- **Level output** at 100 %: 0.25, 0.35 and 0.42 cells a game day at levels 1, 2 and 3 [TUNE].
- **Sun:** `min(1, hours of sun in a day / 6)`, in game hours. The hours of sun are those of the world (DESIGN_SYSTEM_APP §14.151): 10 % of daylight gives 2.4 h and 40 %; 25 % and more gives 100 %. The value is that of the whole day, so the output does not stop each night.
- **Sky,** by the weather of the moment [TUNE]:

| Sky | Weathers | Output |
|---|---|---|
| Open | clear, heat haze, wind | 100 % |
| Light veil | high cloud, low mist, cloudy | 70 % |
| Covered | overcast, fog, ice fog, spores, rain, snowfall, acid rain | 40 % |
| Storm | thunderstorm, dry thunder, electric storm, blizzard, dust, sandstorm | 15 % |

- **One per world**, as the telescope and the probe pad. Two would let a player replace the refinery by a row of panels.
- An artificial world has no weather: its sky counts 100 %.

### 6.2 Wind turbine (O5.31)

Same role and same level outputs as the solar field: 0.25, 0.35 and 0.42 cells a game day at 100 % [TUNE]. One per world, no crew.

- **Output** = level output × speed of the wind, from 0 to 1, as `worldSky` gives it for the weather of the moment. A sandstorm or a blizzard gives nearly 100 %, the wind about 70 %, a clear sky about 10 %.
- The two complete each other: a storm lowers the solar field and drives the turbine.
- A world without weather has no wind: the server refuses the turbine there and says why.

### 6.3 Bounds of the two

- **Garrison.** A deployed unit uses 0.2 cells a day. The two buildings together feed the daily upkeep of two to three units on a level 3 pair, and no more: a larger garrison needs crystals. At level 1 the pair feeds a little more than one, which steadies the start of the game. The bound is on the average output, because the store carries the good hours over to the bad ones.
- **Measured on `worldSky`**, 300 worlds of each climate over 30 game days, 6 hours of sun or more: sky and wind together give 1.0 time the level output on an ordinary world, 0.7 on a poor one and 1.3 on a good one. In Round 59 the pair feeds 1.26 units at level 1, 1.76 at level 2 and 2.11 at level 3, from 1.46 to 2.84 by the world at level 3. The best thirty-day average in the independent wind test supports 2.98 units. A world with few hours of sun gets less.
- **Crystals.** The two together make on average about 1 % of the cells of a level 1 refinery with its crew and its crystals. The balance round checks it.
- **Price [TUNE].** Both are basic knowledge (T0, no prerequisite, never masked or capped) so a world out of cells can make some. Each takes a plot. The solar field costs 4 T of ore and 2 T of silicon. The turbine costs 3 T of ore and 1 T of carbon. Study where needed costs twice the placement price, the second level three times and the third six times. This follows the ordinary ladder and leaves ore for a mine even if a starter builds both to the top.
- **Reading.** The rate uses the wind of the current spell, including a change of speed under the same sky. The picture alone eases into it. Between these boundaries a second reading leaves the rate unchanged. Weight each interval of the coming game day by its duration for the average, with levels and operating conditions held fixed. Divide by the daily upkeep of one deployed unit for the equivalent number of units. This is a forecast, not an assignment.
- **Stops.** Only a working site on an inhabited, unsealed world with room in store produces. No staff, governor, team, production slider or recipe changes its yield. A full store stops it. The daily share of daylight keeps counting at night.
- **Rate.** The output changes with the weather. The worker brings the world to the instant of each change and computes its rates again, for the worlds that hold one of the two only.
- **Shown.** Before the placement, the card gives the output now, the average over a day and the number of units it can keep. Once built, the panel says what raises or lowers it now, and the weather bulletin says it for each of the coming weathers.

---

### 6.4 Artificial land and foreign schemas (O5.40)

Decided with the owner on 2026-12-28 (OWNER_DIRECTIVES).

**The structure.** Artificial land is always in the DNA. It stands on the shore, outside the plots, one per world. Each level adds one plot beside the main land, joined by a small bridge. A small world stops at level 1, a medium one at level 2, a large one at level 3. Poison worlds and artificial worlds cannot have it. It needs no staff once built. Its works take a crew like any other.

| Level | Materials [TUNE] | Normal time [TUNE] | Upkeep [TUNE] |
|---|---|---|---|
| 1 | 1,000 T heavy steel, 500 T fuel cells, 40 T gold | 96 h | 4 cells a game day |
| 2 | 1,500 T, 750 T, 60 T | 144 h | 8 cells |
| 3 | 2,000 T, 1,000 T, 80 T | 192 h | 12 cells |

The study costs half of level 1: it is paid at once and must fit the 800 T store of a small world. Level 1 costs the price of a stargate yard study in steel and cells. The three levels together cost 4,500 T of heavy steel, below the 10,000 T that a terraformer takes to its third level. Four cells feed 20 deployed units. The best sun and wind pair gives less than one, so a plot needs a real cell industry.

**The plots.** They hold ordinary buildings, never a crystal extractor or a mine, which need natural ground. The plot of a level opens when its works end.

**Power.** The upkeep is served after the residents. It is all or nothing for the whole structure. When the store of cells is empty and what arrives does not cover it, the structure and every building on its plots stop with their lights out. They make nothing and lose nothing. Their staff stay assigned and wait. They start again once the store holds one game hour of upkeep. Works already open on those plots go on.

**Dismantling.** One level at a time, from the last plot. It is refused while a building stands on the plot concerned, and returns half of the materials of that level. A conquered world passes with its land. If the structure falls in battle, the buildings on its plots fall with it.

**Foreign schemas.** Any world can read any schema. A design the DNA lacks is then built only on an artificial plot. A design the DNA holds keeps its rules and can stand on either ground. The technologies that come before a design remain required. When the world lacks those too, their own schemas can be read. A design that needs natural ground can be learned that way as a step towards another, but never built where the DNA lacks it.

**Level.** A schema carries the level limit of the world that printed it, and a foreign design never rises above it. The market, the stock and the hold show that level. A better schema of the same design raises the limit. One that teaches nothing new is refused and kept. A Crusader prints schemas of level 1. Schemas printed before this rule and still in a world's store take the limit of that world when its DNA holds the design. All others are level 1.

**Said to the player.** Before a purchase or a reading, the screen says that the design can only be built on artificial land here, and how many of those plots are free.

### 6.5 Burning surplus stock (O5.45)

Decided by the owner on 2026-12-28 (OWNER_DIRECTIVES). A last resort: the
player pays to destroy stock that can be neither sold nor used.

**The order.** One resource, a whole number of tonnes, one smelter and one
star fuel. It is given from the stock window of the world, by its owner. The
smelter must be at work and free. With several, the highest level is offered
first. One smelter burns one order at a time.

| Smelter level | Burned a game day at its best crew [TUNE] |
|---|---:|
| 1 | 40 T |
| 2 | 80 T |
| 3 | 160 T |

**Pace.** The team rule of production: the curve of §3.4 on the hands present
and the output of a new or mixed team (§3.2-v2). Nobody at work burns
nothing. The run setting, a full store, governors, trade skills and the
character who runs the building change nothing.

**Fuel.** 1 T of star fuel for 10 T burned [TUNE]. Cold, hot or gas, chosen at
the order, the most plentiful offered first. It is never the resource being
burned. Both goods are taken little by little, as any work (§6.0).

**What cannot burn.** The reserve of the people (§6.0), goods held by a market
pool, an open offer or the port. Items and vehicles are not concerned.

**Waiting.** A burning is served after every construction, order and class of
the world, whatever their order: when the store runs short it is the first to
wait. A missing fuel or resource makes it wait; it starts again by itself.
A shortage never refuses the order: the review warns.

**The smelter.** It smelts nothing while an order burns or waits. Its recipe,
team and setting stay. It goes back to its recipe at the end, with no retool.

**Stopping.** At any time. What is burned is lost, with its fuel. The rest
stays in the store.

**Events.** Demolition, even of one level, or destruction ends the order. A
smelter under works, occupied or without power makes it wait. Damage changes
nothing while the smelter works. A sealed or unowned world holds it. A new
owner of the world keeps the order, as they keep its production, and can stop
it.

## 7. Resources & carriage

Master list per GAMEBOOK §24. Carriage:
- 1 container = 1 T of a single fungible OR 1 large item; partial tons still
  monopolize their container.
- Fungible stacks live in planet stock, ship containers, or market pools.
- Derived items AND ground units are entities with `location` (planet /
  garrison / ship slot / cargo / system escrow / NFT-locked); a vehicle in
  transit takes 1, 2 or 4 containers by size S, M or L (§6, VEHICLE_FREIGHT).

---

## 8. Ships

An agreed meeting in a direct channel is the sole open-space voyage
available to the personal ship (§15 and EXCHANGE §13.1). Its help and long
sight cease on departure. Help requires a fresh landing. The commander
keeps its protection and comes home on its own. Independent escorts
spend fuel and supplies and keep ordinary stops and course controls.

### 8.1 Hull table (Category × Size) [TUNE all numbers]

| Hull | Speed pc/day | Armor HP | Tank (u) | Burn u/pc | Containers | Slots (E/A/F/OBS/W/Acc/C) | Survival (crew-days) | Build cost (sketch) |
|---|---|---|---|---|---|---|---|---|
| Combat S "bee" | 30 | 60 | 40 | 0.20 | 0 | 1/1/2/0/1/1/0 | 2 | 30 steelL, 10 cells |
| Combat M "bird" | 22 | 180 | 90 | 0.40 | 0 | 2/2/2/2/1/1/0 | 14 | 90 steelL, 20 steelH, 40 cells |
| Combat L "crusader" | 12 | 700 | 400 | 1.00 | 4 | 2/4/4/4/4/4/4 | 60 | 400 steelH, 200 cells, 2 items |
| Cargo S | 24 | 80 | 60 | 0.25 | 3 | 2/2/2/0/0/1/1 | 14 | 40 steelL, 10 cells |
| Cargo M | 18 | 160 | 120 | 0.50 | 6→18 | 2/2/2/0/0/1/4 | 30 | 120 steelL, 30 cells |
| Cargo L | 10 | 400 | 400 | 1.25 | 24→72 | 2/2/4/0/0/2/16 | 365 | 300 steelH, 150 cells |
| Civil S | 26 | 70 | 50 | 0.22 | 1 (200 pax) | 2/1/2/0/0/1/1 | 14 | 35 steelL, 10 cells |
| Civil M | 20 | 150 | 100 | 0.45 | 2 (800 pax) | 2/2/2/0/0/1/2 | 30 | 110 steelL, 30 cells |
| Civil L | 11 | 380 | 350 | 1.10 | 4 (3 000 pax) | 2/2/4/0/0/2/4 | 180 | 280 steelH, 140 cells |

Slots: Engine/Armor/Fuel/OBS/Weapon/Accessory/Cargo. Upgrades: 2 levels each
(canon). **Only Combat mounts weapons; only Cargo mounts container upgrades**
(canon).

**Probes** (§8.1-v3) are the only crewless class: built at probe_pad, or by the fixed level 3 pad of a Crusader, for **15 ore +
10 silicon** [TUNE], **120 pc/day** (nothing catches the scout), real fuel:
**tank 70 u × 0.05 u/pc** (range 1 400 pc ≥ 2× the largest telescope +5 %),
hover burn **0.06 u/day** (≥3× leaner than the leanest hull; dry tank =
probe LOST, not stranded), **50 HP** hull, attackable. Born hovering
their homeworld with 25 % fuel (§8.1-v3 birth rule, natal star type);
**star scoop** ≤8 pc refills the tank for −10 HP. **Multi-fuel tank**:
separate stocks per chemistry, per-probe consumption order, burned in that order along the way.
Three levels, pad-level gated, surcosts stack [TUNE]: **L1** base (60 pc
continuous radar) · **L2** +20 ore +10 silicon — onboard L1 telescope (260 pc
continuous, swept even IN TRANSIT) and HALF hover burn · **L3** +40 ore +25 silicon — L2 +
**tanker**: anchors to one of your hulls, BOTH stopped in openspace, and
pumps the receiver-engine's fuel at **20 u/game-hour** [TUNE], settled at
the edge (cancel = pro-rata); probe→probe forbidden; 1 anchored probe per
receiver (2 with the advanced-refueling accessory); anchored pair =
valid target, attack 0. No cargo, no survival clock, no hijack
value. The pad of a world permits 5, 10 or 15 starts per rolling game day by
level, times the crew rate, at least one (§3.4.1); the pad of a Crusader
permits five. Orders
issued by that world or that ship occupy its quota even if their probes have
left the system or been lost. A probe built by a Crusader is born idle beside
it, on its own tank, filled to 25 % at most with the fuel type of the ship,
then with the others aboard. Without any star-fuel the order is refused. See
FLIGHT §§2, 9, 12 and 14.

### 8.2 Upgrade effects (level 1 / level 2) [TUNE]
- Engine: speed ×1.15 / ×1.30. The engine type of the hull does not change (§8.3)
- Armor: HP ×1.3 / ×1.6, weight +8% / +16%
- Fuel tank: tank ×1.5 / ×2.0
- OBS: accuracy ×1.2 / ×1.4, targeting range +25% / +50%
- Cargo (Cargo hulls): containers ×2 / ×3 (M: 6→12→18; L: 24→48→72)
- Weight penalty: `speedEff = speed × (1 − 0.15 × loadFrac)`,
  `burnEff = burn × (1 + 0.5 × loadFrac)`; loadFrac = carried/capacity + armor
  weight [TUNE].

### 8.3 Fuel × engine matrix [TUNE]
**Engines are typed at build.** Every hull
except probes (multi-fuel, §8.1) and the personal ship (no tank) has an
`engine_type` **frozen at build**. Default = the natal star's fuel type.
The shipyard carries an **engine tooling** (industry retool pattern:
recipe `engine_<type>`, 24 h retool [TUNE] subject to the same reductions (§6.0)
and world window (§4.1) as every other change, NULL tooling = natal default) and every keel leaves the yard with
its current tooling; laying a keel for another engine requires a yard
tooled for it. Birth fuel (25 % of tank, §8.1) is drawn in the ENGINE's
type. **Refuel and ship-to-ship transfers only accept the engine's fuel**;
a typed hull flies only on its own fuel type, at 100 % efficiency.

No hull can burn a foreign fuel. The efficiencies it would have are defined in
`shared` and unused:

| Engine \ burning | cold | hot | gas |
|---|---|---|---|
| cold | 100% | 60% | 40% |
| hot | 60% | 100% | 55% |
| gas | 45% | 55% | 100% |

**Travel effects of the engine (O2.29) [TUNE].** They apply once, to a typed
hull on its own fuel. Probes and the personal ship keep neutral values.

| Engine | Both speeds | Burn per pc | Unshielded stellar wear in transit |
| --- | ---: | ---: | ---: |
| Cold | ×1.00 | ×0.98 | ×1.02 |
| Hot | ×1.02 | ×1.00 | ×1.02 |
| Gas | ×1.01 | ×0.988 | ×0.97 |

The gaps stay small so that no star of birth condemns a pilot. The yard and
the course preview show them before the order.
The wear factor covers the stellar toll of a leg. Wear at rest, combat
cruise, the gravity sling and debris keep their own rules.

**Primer boost (O2.30).** The boost lasts three times the charge (4.5 when
enhanced) and stops there, even in flight. The rest of the trip runs at
ordinary speed. One hour of charge must not shorten a month of travel.
Fuel burn does not change. A fleet flies at every moment at the speed of its
slowest hull. A new course keeps the same end of boost.

### 8.4 Range (derived, canon)
`range = tank × matrixEff / burnEff` (Cargo-S base ≈ 240 pc; tanks L2 ≈
480 pc). Crewed ships also show `rangeSurvival = survivalDays × speedEff`
(Cargo-S ≈ 336 pc). UI shows both circles for the current loadout.

### 8.5 Crew
Min crew: S 1, M 3, L 8 [TUNE]. NPCs bind permanently (canon). Only active members count: a Forged on standby does not (§4.2). No crew ⇒ cannot fly (probes exempt — and *only* probes; no other crewless variant may
be defined via accessories).

### 8.6 Landing
Personal ship always; Combat-S anywhere; colony-fitted Civil-M/L on wild
worlds; **forced combat-landing** (Combat-M, prepare for fire — COMBAT §29.2);
everyone else needs a spaceport dock ≥ hull size. Landing wear: 1% armor per
landing [TUNE], waived where a Civic/civil-pilot governor sits, −50 % / −75 %
with gyro stabilizers (GEAR_CATALOG §1).

### 8.7 Repair & rearm
Workshop repairs 5% HP/h × level mult (×1/×2/×4) [TUNE]; requires the hull
DOCKED on the planet; costs steel proportional to HP restored, payable in
**light OR heavy steel**: light first at
0.1 T/HP, heavy covers any shortfall at 0.05 T/HP [TUNE]; policy:
whom to serve (canon). At a port that wears hulls, a full hull is held at
full for its owner. The workshop repairs exactly the wear at the same steel price.
A visitor signs a finite number of points in advance (EXCHANGE §12). The
workshop sets aside only steel available above the reserve, light first.
It spends steel per point worked, even when wear offsets part of the gain.
At the end of the work, on departure or when steel or permission runs out,
any unworked part comes back in the goods paid, in Claims. The Crusader never
docks: its repair path is the
**fab_bay** active accessory (GEAR_CATALOG §2).

### 8.8 Accessories (workshop-crafted, politics-free)
- **Harvest rig** — 20 steelL + 5 crystal + 5 gold [TUNE]:
  `yield/day = R_max × (1 − d/d_max)²`, `hullDmg/day = D_max × max(0,(d_safe −
  d)/d_safe)²`; d_max 8 pc, d_safe 5 pc, R_max 120 u/day, D_max 80 HP/day
  [TUNE]. Draws down the star's hidden stock.
- **Junk collector** — 15 steelL + 5 silicon [TUNE]: 30 T junk/day.
- **Claim rig** — 25 steelL + 5 gold [TUNE]: claims ownerless hulls after 2 h
  proximity [TUNE].
- **Climate adaptation — MORPHIC HULL.** The hull is molecularly REWRITTEN on
  the spot, as `shield_hot`, `shield_cold` or `shield_radio`. It requires the
  removable `metamorphic_hull`
  accessory installed by default on hulls with accessory slots. Probes
  and personal craft have no such slot. Removing the lattice clears the
  active chemistry. Fabricating or refitting a lattice has its own cost.
  Morphing costs **time only** (24 h [TUNE]), needs no workshop, no
  resources, works at any stopped status (docked/hovering/idle/stranded);
  the hull is **held immobile** during the rewrite; **one chemistry
  active at a time** (finishing a morph clears the others, also on a hull
  that still holds several). Probes
  never morph (no shields: closeness to stars wears them).
  **Rule:** a ship landing on/hovering over a hot or
  cold planet, harvesting a poison deposit, or operating within 5 pc of a
  black hole or flaring star, without the matching adaptation, takes
  **deterministic hull wear 5 % max-HP/day pro-rated per tick** [TUNE] — a
  toll, never a kill nor a movement block. **Temperate worlds never require
  shields** (starters are temperate ⇒ no starter grief). Buildings never
  need shields (climate-adaptation art is cosmetic; canon: climate gates
  resources, not operation). Combat unaffected — environmental only.
- **Star climate fields** — every star radiates its
  climate into openspace over **0.5 × R_nova** [TUNE] (S 20 / M ~31.7 /
  L ~50.4 pc; field kind: hot→hot, cold→cold, gas→radio). A hull
  STOPPED in space inside an unmatched field wears +5 % max-HP/day per
  field (additive with the other sources above); docked hulls are exempt
  (the world's own climate already rules them). CROSSING a field in transit costs 5 % max-HP/day for the time spent inside, floored at 1 HP (a toll, never a kill). It is settled at each debris impact, at a turn and on arrival. The
  field disc is PUBLIC — visualized on star click (like the flare, a
  radius, never the stock).
- A colony starts from a colonizer (§12).
- **Item pipeline**: accessories and
  upgrades are fabricated as NON-FUNGIBLE items (host building active:
  workshop for accessories, shipyard for engine/armor/fuel/obs, foundry
  for weapons; cost + hours [TUNE]) stored under the warehouses' ITEM
  balance (50 × level-mult), and installed on a WAREHOUSED
  hull. The shop sets the chosen copy aside and immobilizes the hull for
  12 h [TUNE]. Fitting materials leave the store as the work advances
  (§6.0). Abandon releases the same copy and returns half the materials
  used. Only hull slots can receive an item. Full list in GEAR_CATALOG. Upgrades are items:
  a higher level installs DIRECTLY and replaces (the old one is not
  returned [TUNE]); effects: engine speed ×1.15/×1.30, armor HP
  ×1.3/×1.6, tank ×1.5/×2.0; obs/weapon upgrades act in
  combat (COMBAT §2). Cargo grades and local orders: GEAR_CATALOG §4.1 (O2.28).

---

## 9. Movement, interception & the network

### 9.1 Free flight
A straight segment A→B runs at `speedEff` and burns `burnEff` per pc.
A turn in flight starts a leg at the interpolated position. Every world
within 1 pc of the open segment, including the rim, holds each flying hull
except the personal ship once per leg for at least one game day [TUNE].
A gate skips the segment. Probes and formations stop. The review counts
only worlds on the chart. The moving radar adds discoveries and delays
the arrival. At the stop the ordinary hover rules apply, including trade
and attack. Only the compulsory day of a surprise spares the crew stores.
An unpaid toll leaves the way back free. See FLIGHT §29 and DIPLOMACY §4.

### 9.2 Detection & interception
- **Radar watch** (O2.55). Chart and Defense use the strongest single reading
  at the current position. Only owned, running instruments with « Warn me »
  on contribute to the warning area. A crossing of its closed rim counts,
  including a tangent and a complete visit between worker wakes. A stop
  inside or a handoff without a gap is the same visit. Starting inside,
  arming a watch and loading a universe establish a silent baseline.
  Friends and active members of the same faction are silent. Ships of one
  formation entering together share one report. For the same observer and
  hull allow a new report after one game minute [TUNE], measured from the
  last report. This short interval damps repeated turns at the rim without
  extending the silence on each turn. The warning orders no combat.
- **Telescope intel** (canon): L1 heading; L2 + destination estimate; L3 +
  full loadout manifest **and star-harvest attribution** in scope
  [TUNE].
- **Attack radius:** attack-postured ship projects `r_engage = 3 pc × OBS
  range mult` [TUNE]. Tick worker solves segment-circle intersection per
  spatial bucket (grid hash 64 pc [TUNE]); crossing schedules a combat event.
- **Disengage rules [TUNE]:** engagements have an **initiator** — the
  first ship to schedule a hostile event in the group; ships responding under
  defensive policies are non-initiators. The initiator is locked in for
  20 rounds (commitment — no zero-cost hit-and-run). A non-initiator leaves
  after `ceil(3 × attackerSpeedEff / victimSpeedEff)` rounds, capped at 8:
  fast ships slip away in 3, heavy loaded haulers need armor to survive to
  their escape round. Structures never disengage. Full rule: COMBAT §3.

### 9.3 Stargates
- Build at `stargate_yard`: **250 cells + 400 steelH + 100 crystals** [TUNE];
  cost **split 50/50** between different owners (both consent; canon).
- Traversal instant; per-ship toll if public (any resource; hard gate, canon).
  Capacity 1 ship/tick/direction [TUNE].
- **Loss of an endpoint (canon GB §6).** A finished gate stays on the surviving
  world as a one-way exit to the coordinate of the lost world. The survivor's
  owner holds it. Toll, permits, crew, stores and the one-ship-per-tick limit
  still apply at the entry. Settlers and the personal craft cannot take it,
  and a programmed flight stops before it. The portal names the loss before
  the crossing. A frame still under construction is lost with its deposit.
  When both endpoints are gone the gate is removed. There is no decay by time,
  use or neglect.
- **Exit scatter:** arrivals (and
  dead-gate exits) materialize **U(0–15) pc** off the fixed point [TUNE],
  computed as a **seeded hash(shipId, arrivalTick)** — deterministic, but
  unpredictable to campers; beats the widest engage radius (~4.5 pc).
- Gates on artificial planets move with them (canon).

### 9.4 Tolls & public routes
Route owner sets `tollResource, tollAmount, whitelist`. Collected into the
gate's planet stock. Factions tolling chokepoints is intended politics.

---

## 10. Combat (deterministic)

### 10.1 Stats
- **ATK** = Σ weapon power × OBS accuracy. Power (L1/L2): light a2a 12/20,
  light a2g 10/16, medium 30/48, **heavy (L-only) 55/85** [TUNE].
  Small Combat without external OBS (ground obs_station or crusader umbrella,
  radius 5 pc [TUNE]): **ATK ×0.6** [TUNE].
- **DEF** = armor HP. Mitigation `mit = 0.15 × armorLevel`; **turrets mit
  0.30** [TUNE].
- **Ground-unit catalog (complete, v0 — all [TUNE], L2/L3 ≈ ×1.4/×1.9 the
  L1 line):**

| Unit | Levels | ATK (L1) | HP (L1) | Cost (L1) | Notes |
|---|---|---|---|---|---|
| turret_light | 2 | 40 | 150 | 10 steelL | cheap screen; **mit 0** |
| turret_heavy | 2 | 160 | 400 | 40 steelH | mit 0.30; backbone |
| cannon | 2 | 120 | 200 | 25 steelH | anti-orbital: **range = the hover band only (~1 pc [TUNE])** — never out-shoots the 3 pc engage bubble |
| tank_ground | 3 | 40 | 250 | 15 steelL | fires on **landed & force-landing ships ×1.5** — punishes the 24 h conquest hold |
| tank_antiair | 3 | 60 | 220 | 20 steelL | ×1.5 vs atmospheric ships |
| tank_combined | 3 | **70** | 260 | 30 steelL | premium generalist: hits atmospheric AND landed |

  Upkeep 0.2 cells/day each. **Garrison cap = 2 × tiles in SLOTS; units cost
  slots by level (L1=1, L2=2, L3=3).** **"Atmospheric ship" = hovering over, landed on, or force-landing
  at the planet.** Turrets & cannons fire on hovering ships at full ATK;
  tank_antiair & tank_combined fire on atmospheric ships (AA ×1.5);
  tank_ground fires on landed/force-landing only. Ground units are **placed
  on the planet view like buildings** (3D models) but
  occupy **no tile** — placement is visual, the slot cap is the limit.

#### 10.1.1 Ammunition of the garrison
Owner decision, 2026-12-27 (BACKLOG O4.25). A garrison unit spends
materials of its planet each time it fires, and only then. Every unit needs
ore. With ore alone it fires at **50 %** of its power. One of two other
materials raises it to **75 %** or **100 %**. The unit takes the best one in
stock and never pays for both.

| Unit | Needed to fire | 75 % with | 100 % with | Ore per shot, L1 | Other material per shot, L1 |
|---|---|---|---|---|---|
| turret_light | ore | carbon | steelL | 0.4 T | 0.1 T |
| turret_heavy | ore | steelL | steelH | 1.6 T | 0.4 T |
| cannon (orbital) | ore | steelL | steelH | 1.2 T | 0.3 T |
| tank_ground | ore | carbon | steelH | 0.4 T | 0.1 T |
| tank_antiair | ore | silicon | steelL | 0.6 T | 0.15 T |
| tank_combined | ore | silicon | steelH | 0.7 T | 0.175 T |

All quantities [TUNE]: ore = L1 attack / 100, other material = a quarter of
the ore, both × 1.4 and × 1.9 at levels 2 and 3 like the attack. The orbital
cannon follows the owner's example to the letter. The other rows are proposals
made on the same pattern. `shared/src/ammunition.ts` holds the table and the
one function that reads a stock with it; Round 58 of BALANCE_LOG measures it.
- **A shot is whole.** Less ore than one shot: the unit does not fire, and the
  turn goes to the next battery that can. Less of the other material than one
  shot: the next lower power applies.
- **The planet pays,** also for the unit of an allied guest, as it already
  does for its fuel cells.
- **A battery without ore still stands.** It takes hits, screens the buildings
  and counts as garrison. Only the daily fuel cells decide that (0.2 a day per
  installed unit, §10.1), and firing never uses fuel cells.
- **Every shot is charged the same way,** at hover, during a descent and on a
  landed ship. Ships still fire without spending anything.

### 10.2 Resolution (at arrival — canon)
Simultaneous rounds, 60 game seconds each. One eligible vessel fires per side
(COMBAT §12):
```
dmg_to_B = max(0, ATK_A × (1 − mit_B)); armor_B −= dmg_to_B  (and vice versa)
```
At 0 HP a ship breaks up. Separate the surviving cargo before counting
the debris (§10.4).
**Buildings are untargetable by a2g while the planet's garrison > 0**, and
building HP is **1 500/3 000/6 000** by level: razing an
undefended world is an hours-long commitment. Withdrawal: COMBAT §3.
Survivor keeps damage. Both-zero: both die. Fleets:
policy targeting (focus-fire default); a2a hits ships, a2g hits ground/
buildings (HP §6) only (canon).

### 10.3 Defenselessness, hijack & conquest
- **Defenseless** = no operational weapons/turrets, or no fuel to respond
  (canon).
- **Hijack (ship):** Combat ship within 0.5 pc of a defenseless ship for
  **2 h** claims it + cargo (canon). Crewed, fueled ships are immune.
- **Conquest (planet):** clear orbital defenders →
  **forced combat-landing** (Combat-M; no dock needed; a powered screen
  requires preparation, COMBAT §29.2) → clear garrison and hold 24 h [TUNE] → ownership transfers: buildings & population
  stay, **planet-bound governors transfer with the world** (§4.1), ship/
  building-bound NPCs die with their hosts (canon), stock plunder **25%** —
  **warehoused unit/derived ITEMS count as stock** (conqueror takes
  floor(25%) by census value, deterministic pick) and **installed units are
  captured with the world**
  [TUNE]. Starter-only-planet exemption (§2.2). **Fresh colonies carry a
  14-day grace: no conquest and no a2g bombardment of their buildings**
  (blockade and tolls remain legal — siege the cradle, don't burn it) [TUNE].
- **With a Civil party**, control on the ground replaces that hold
  (COMBAT §29). The attacking diplomat may seek surrender once. Cession
  uses the same division with one [TUNE] exception. The old owner keeps
  the first of their non-personal ships in store by stable ID for guest
  collection. A counter asks for withdrawal. It changes neither the
  deadline for talks nor the last hour of the assault.
- **Personal ship** unattackable/unhijackable everywhere (canon).
- **Escort rule of thumb:** one armored hovering Combat-M trades
  ~1:1 with a raider bird; two escorts beat one raider — orbit defense is
  affordable protection for production-less worlds (upkeep from own stock).

### 10.4 Junk fields
One 0.5 pc cell holds **one field**. A ship lost in battle leaves **15 %
of each loose good intact**. Any free ship stopped or hovering there with
room may take it first (COMBAT §32). The collector (§8.8) gathers the
fragments, **15 % of destroyed mass** including the rest of the hold.
A dump leaves nothing. Each material and the fragments separately keep
**98.5 % of their mass each day** and vanish at 0.1 T. Only fragments hurt.

- **One hit** on landing, on take-off and per field crossed in flight:
  **0.05 HP per tonne, 3 HP at most**, then the plating (−50 %, −75 %
  enhanced). It always leaves the last hull point.
- **Wear while the ship stays in the cell**, in orbit or stopped: one twentieth
  of that hit per day, so **0.15 HP a day at most**. It alone can finish a hull.
  The last hull point then wears nine times more slowly and holds at least
  60 days.
- **Nothing on the ground.** A personal ship ignores debris.

All values [TUNE], measured in BALANCE_LOG Rounds 86 and 92. The shared
rules in `junk.ts`, `battleCargo.ts` and `combat.ts` govern field and loss.

---

## 11. Economy

### 11.1 Markets (physical, canon)
A market trades **only stock physically on its planet**. Owner configures:
pairs, rate mode (fixed | AMM), absolute & daily limits, whitelist (canon).
Landing rights gate access. Fixed-rate re-pricing ≤ 1/min [TUNE].

### 11.2 AMM & liquidity (the no-currency answer)
- **Star-fuel is accepted in payment everywhere**, at the rate of each world,
  with a proposed fair value (EXCHANGE §11, state by payment in §11.7). It is
  sold through a market pair, an offer of hospitality or a posted pump
  to a compatible tank (EXCHANGE §12).
- **Pool = one market trade SLOT = ONE pair** (canon — slots = market
  level, L1/L2/L3 = 1/2/3; pairs are physical). Reserves x, y, constant
  product.
  **Tile arithmetic makes the cells-star the only feasible multi-resource
  topology** (N−1 buildings vs N(N−1)/2 all-pairs): cells-as-reserve is a
  design fact, not merely an expectation. **Hospitality triad convention:**
  hubs wanting visitor traffic run food/cells + water/cells + fuel/cells
  (3 tiles) — UI nudges when no food pair exists within telescope range.
  Spot = y/x. **The owner's initial deposit ratio *is* the initial price** —
  seeding is a pricing decision, not a magic 50/50 (mispricing is the owner's
  tuition).
- **Fees (basis points, never ambiguous): 25 bp/leg to LPs + 25 bp house cut** to the market owner [TUNE]. Market L3 lowers the **LP leg** to 20 bp.
  A merchant changes the house cut by the percentage of their draw: less for the trader whose docked ship carries them, more for the world they govern (§11.4).
  Cross-denominated trades route two legs = double fee (canon).
- **Liquidity provenance:** planetary surplus; visiting players may LP if the
  owner allows. **LP withdrawal is system-guaranteed** — landing-rights
  revocation cannot ransom deposits [TUNE]. **Custody:** pool reserves live
  physically in planet stock, but LP claims are liens that survive conquest —
  the conqueror inherits the pool *with its obligations* [TUNE].
- **Never use AMM spot as an oracle** for any other mechanic (pods use the
  census §11.5). Self-wash trading is thereby pointless, not dangerous.
- Expected behavior: cells emerge as the reserve leg; thin pairs = spreads =
  arbitrage hauling — a core loop, not a bug.

### 11.3 Auctions & buy-now (non-fungibles)
Stop-price buy-now, or sealed max-bid auction (24/48/72 h):
- Bids **escrow in a system-held bonded account** (not physical planet stock;
  plunder-exempt; auto-refunded on loss — the one deliberate exception to
  physicality, because escrow must be neutral) [TUNE].
- **Winner pays max(second-highest + 5%, reserve)**; single bidder pays
  reserve [TUNE]. Listing bond: **1% of census value, paid in cells**,
  non-refundable (anti-shill; not gameable via a self-abundant reserve
  resource) [TUNE]. Relist cooldown per asset: 72 h [TUNE].
- Escrow custody applies to **movable assets only**. **Listed planets remain
  attackable and conquerable — the sale voids on conquest.** No auction
  vaulting. **Conquest also voids the planet's outbound item listings:
  escrowed items return to planet stock BEFORE plunder is computed** (no 1%-bond vault against the 25% plunder).
- Planet listings display tiles, deposits (surveyed level), **and the
  effective governance mask** (§4.1).

### 11.4 Recruitment pods (loot boxes)
- Main interface; pay in **any resource**; price recomputed 4×/day [TUNE] and
  **fixed between two counts** (O1.113, 2026-12-29): the price read is the price
  paid. For one real minute after a count, an order that carries the price of
  the count before is still honoured. An order never pays more than the price it
  carries, and pays less when the price has fallen. The former immediate effect of a purchase
  only lowered the price of the good just paid; it is dropped, because a price
  that moves under the hand cannot be understood. Pods paid leave the stores, so
  the next count sees them:
  `price_r = max(5, B × (S_r / S̄)^0.7)`, B = 40 [TUNE], S̄ = **trimmed
  supply-weighted mean** (not median) [TUNE].
- **My own stock never counts** (owner, 2027-01-01; O1.134, not in the game
  yet): `S_r` and `S̄` leave out everything the paying player owns at the time
  of the count (worlds, ships, goods on the way, goods set aside), so that
  saving is never punished. The holdings of each owner are written with the
  count, otherwise the price would move between two counts. When others own
  almost nothing, the price must not fall to the floor for every good [TUNE]:
  a balance round sets the fallback before any code.
- Cap: **10 pods/day/account**; **no pods for accounts < 45 game days** (owner,
  2026-12-25).
- Contents: **1 NPC** (canon). Rarity: Common 62 / Uncommon 24 / Rare 10 /
  Epic 3.4 / Legendary 0.6 (%) [TUNE]; role uniform; people 60/30/10
  human/Forged/Vess [TUNE]. Governor-grade = Rare+. Bonuses +4%/tier [TUNE].
- **Individual stat rolls (canon):** each NPC rolls its
  archetype-relevant stat boosts **individually at pod-opening** (seeded
  generation-moment RNG, §1): boost = rarity-tier baseline × **U(0.5, 1.5)**
  per stat [TUNE] — two Rare pilots are never equal; pods gamble on quality
  as well as role/rarity.
- **What a statistic does [TUNE]** (O2.40). A building uses §4.3. On a
  world, the governor and the crews of the owner's docked ships can work.
  Only the best eligible specialist counts, except for pilots. A Forged on
  standby gives nothing.
  - Engineers shorten building and level works on the world.
  - Scientists cut the cost of studies on the world.
  - Diplomats add one hail per 24 h for each two percentage points, at least one, for the account.
  - Merchants cut the house fee paid at the port where their ship is docked or raise the fee collected by the world they govern.
  - Soldiers improve the battery fire of their ship or the fire of the owner's ground weapons on the world they govern.
  - Each pilot reduces the risk for settlers aboard by a sixth of their draw (§3.2).
- **Pod-sourced NPCs are account-bound for 60 days** (no trade, auction, or
  NFT mint until aged) [TUNE] — recruitment is a sink, not a mint. **Host
  transfers inherit the strictest account-bind of any bound NPC** (no
  laundering an NPC by auctioning the ship it's bound to).

### 11.5 Global supply census
4×/day aggregation over planet stocks + cargo + pools + escrow → per-resource
totals. The market census publishes those totals and sets pod prices.
The server also uses the last snapshot for the common proposal of
EXCHANGE §11.5. The proposal carries no census or calculation.
**Publication = GLOBAL totals only — per-planet/per-warehouse breakdowns are
never published**; private-warehouse contents count in server-side value
computations (plunder, bonds) but are never enumerated to other players.

---

## 12. Colonization & planet trading

**Rescue on an owned world.** When Forged alone survive the last death
of a Human or Vess, the owner can buy a group at the table (EXCHANGE §14,
BALANCE_LOG Round 93). Add their ages and peoples to the local census and
their stores to the world, after payment. They arrive as free residents.
Keep the existing title, census day, illness, shifts, work and colony
dates. All ordinary needs and growth rules of §3.2-v2 apply.

**Colonize (mid-game, canon):**
1. Prereqs: unlock
   `colony_program` (T3, never masked) **and** build an **active spaceport L1**
   (never masked, §5) on a world you own → the world mints its **first colonizer
   accessory free**, once ever (persisted flag `bodies.free_colonizer_granted`;
   no re-grant on demolish/rebuild, and a conquered world keeps the spent flag).
   Further colonizers are crafted at the spaceport for a
   **basics-only, deposit-biased** cost (§6). Carry the colonizer on a
   Civil-**M or L** hull (it is an item; a Civil hull also carries the pax).
   No workshop and no fitting fee: the chain is politics-
   and DNA-free by construction.
2. Load the **colonizer accessory** + an explicit **C/A/S manifest totalling
   ≥ 200 settlers** [TUNE] + seed stock (12 T food, 12 T water, 8 T oxygen for
   a group of humans: measured, BALANCE_LOG Round 43), taken from the departure
   world at launch. It is
   lost with the ship. Nothing is
   created on arrival (BACKLOG O2.37). Each people takes its own goods for the
   same number of days (`foundingSupplies`): a Forged group 3 T of fuel cells
   and 3.6 T of water; a Vess group 9.6 T of cultured meals, 9.6 T of water and
   4 T of oxygen. The 12 T and the 9.6 T are those of the fine food; another
   food weighs more (§4.2);
   a mixed group in proportion to its rations. For 200 settlers each load lasts
   60 game days, its air 66. Before the order, the review names each good the
   travellers take that the departure world would have for less than 14 game
   days [TUNE] after the launch: food, counted in real meals, fuel cells,
   water, the air of a world that needs it, and an empty tank farm.
   Follow the census and the makers after taking the load (§3.2-v2 i).
   Leave out a good nobody at home consumes. The review warns and never
   forbids (BACKLOG O6.49). Counts are
   bounded by the origin cohorts, but there is no moral/workforce guard;
   departing actives reduce assigned jobs pro rata.
3. Fly to an **uninhabited planet**; land (colony ships land wild — canon);
   72 h establishment [TUNE]; planet becomes yours: tiles/DNA roll from seed,
   population/pyramid equals the delivered C/A/S manifest exactly, the
   **colonizer accessory is consumed**, and the hull converts into `depot` +
   `spaceport_S` (the ship is spent) [TUNE].
4. Settler-risk per §3.2 (civil pilots matter). If the colonizer is lost with
   its ship en route, the origin world simply crafts another (a lost accessory
   never bricks a planet).

**Planet trading (canon):** planets list like any non-fungible. Ownership
transfers; **bound governors transfer with the world**; population stays;
listings disclose the governance mask (§11.3).

---

## 13. Artificial planets (endgame)

- Prereq: `artificial_planet_yard` (T5) + Industrialist governance.
- Cost: **15 000 steelH + 8 000 cells + 2 000 crystals + 10 derived cores**;
  build 60 days [TUNE]. The derived cores are stored colony modules. The hull is
  placed at any free position, 1 pc from any other body, at any distance from
  the yard world. The captain must see the whole disc of 1 pc around it
  (ARTIFICIAL_WORLDS §2).
- Result: planet-entity, size M, quality C fixed, **no deposits, no climate
  crystals** (canon), popCap ×0.8 of natural M, tiles 8–12, **integral
  Stargate** (endpoint; moves with it) [TUNE].
- **Mobility:** 0.5 pc/day, burns 200 cells/day under way [TUNE]. Docked/
  garrisoned assets move with it.
- Attackable and conquerable like a planet.

---

## 14. NFT bridge (opt-in, out of the hot path)

- **Extract = 48 h "packing"** [TUNE]: the asset stays in-world and
  vulnerable; **only actual damage taken cancels packing** (a hostile flyby
  cannot deny extraction forever); blocked while the asset sits in
  escrow/auction. Then: DB lock → mint (chain: **Polygon PoS** [TUNE],
  contracts from `.blockchain` minus GameEngine) → frozen in-game (canon).
- **Frozen planet = custodial mode:** population snapshot frozen, production
  halted, **still physically present — and still attackable and
  conquerable.** Conquest rewrites the in-game deed; a burned token yields
  the world only if its minter still controls it, else it yields nothing.
  A supernova likewise leaves the token pointing at a dead world. *The token
  is a deed, not a bunker — and wars rewrite deeds.* [TUNE]
- **Burn:** relayer observes → asset rematerializes at its recorded location,
  live (canon). **Burned assets credit only the minting account for 60 days**
  [TUNE]; **no minting for accounts < 45 real days** (§2.2) — the bridge is a
  vault, not a teleporter.
- **Repeatable export** (owner, 2026-12-25): once burned, an asset may be
  extracted again with a new packing window and a new token. The former token
  stays void, so two live tokens never name the same asset. The 60 days of the
  minter restriction run again from each mint.
- **Maker's share** (owner, 2026-12-25): each resale of the token pays
  **5 %** [TUNE] to the account that made the asset. The share is written in the
  token by the standard royalty interface (ERC-2981). A marketplace may ignore
  it, which the game says before the export. No maker, no share: discovered
  worlds, recruited characters, hulls and modules given by the game. The maker
  is the owner of the workshop at the delivery, so a conquered yard signs for
  its new owner. An asset older than this rule names a maker only when the
  records prove one. OPTIONAL_SERVICES §7.7, BACKLOG O5.24.
- Mintable: planets, ships, NPCs, derived items, building cards (canon),
  **and ground units & ships-as-vehicles** (must be **warehoused** — the only freezable state; standard 48 h packing).
  Factions: DB entities in v0; banner mint = v2 [TUNE]. Starter planet never
  mintable.

---

## 15. Social, factions, comms

Per canon §5/§23. Concrete:
- Pings free; 20/day/player [TUNE]. Ship-pings: reaction is the intel.
- Faction charter: 3+ founders, 500 cells [TUNE], minted by one owner;
  moderators invite/ban; banner on all member planets (canon); leave/ban =
  24 h banner grace [TUNE].
- Planet-view & telescope shares are revocable grants [TUNE].
- **Deep space meetings.** One current proposal or agreement per pair,
  three per captain [TUNE]. Only the proposer's own radar counts. Leave
  the minimum free-flight distance from every body. A new offer passes
  the choice back. Each side signs its own list, commander first, up to
  64 ships [TUNE]. Allow for the slowest ship and known stops. Confirm
  each departure separately after the review of fuel, food and absence.
  The window opens one game day before the date and closes one game day
  after it [TUNE]. Each side keeps its chosen berths. Extra ships wait
  nearby. The card names the commanders only once present.

---

## 16. Monetization (fiat only — canon)

- €2.99 one random planet / €9.99 pack of 5 (canon). Stripe. Minted near
  buyer via §2.2 generator.
- **Premium floors:** +€2 ⇒ quality ≥ E, +€5 ⇒ ≥ D, +€10 ⇒ ≥ C [TUNE],
  applied as a **clamp** (a below-floor roll becomes exactly the floor —
  A/B odds never rise above their base rates). **A/B never purchasable** —
  top grades stay luck.
- **Before the payment** (GAME_BOOK §19, owner, 2026-12-26): the offer shows the
  price, the number of worlds, the minimum grade and the odds of each grade.
  It never shows the world, its size, its deposits or a range of tonnes. When
  the regulator (O5.20) lowers the deposits of the worlds on sale, one sentence
  says so with its percentage, because the buyer pays real money. The draw
  comes after the payment and is final.
- **Law.** Selling a random draw for real money is regulated or forbidden in some
  countries. To check for each country before any real sale.
- No other real-money surface. Ever. (Canon.)
- **Regulator of purchased worlds** (O5.20): each purchased planet injects
  deposits. When cells inflate past the target of §19 while worlds are being
  sold, the worlds sold next hold less. Price, grade, size, tiles, climate and
  technologies never move.
  - **Trigger.** Measure M1 (OBSERVATORY §2): the cells in circulation per
    resident, read by the last census against the census **30 game days**
    [TUNE] earlier. The regulator acts when the ratio grew by more than the
    **20 %** of §19 and at least one world was sold in that window. The figure is
    the one of M1, not a second one.
  - **Unknown is normal.** No reduction without two complete censuses, with a
    ratio that starts at zero, across a change of the clock speed, or in a
    universe whose first census is younger than **two windows**: the opening of
    a universe multiplies its cells by more than ten without any sale
    (BALANCE_LOG Round 44).
  - **Reduction.** Every deposit of the world is multiplied by
    `(100 + 20) / (100 + growth in %)`, rounded up to a whole percent, never
    above 100 % nor under **50 %** [TUNE]. The rule meets 100 % at the threshold,
    so there is no jump and no second threshold for the return: the share rises
    again with each census, and is whole again once the growth is back under
    20 % or 30 days have passed without a sale. Deflation adds nothing.
  - **Frozen.** The share is written in the quote and applies to it whatever
    the next census says, up or down. A world already delivered is never read
    again by the rule.

---

## 17. Player journeys (expected behavior)

**First hour:** spawn (350 people on the stable pyramid, under early job
capacity and protected by colony grace; fuel in store and an empty
hauler to fill; a pilot on the roster) → telescope (+600 pc when maxed — the guaranteed neighbor shell is
visible) → probe the ≤60 pc uninhabited worlds → mine/farm → the efficiency
lesson (UI: "mine at 34% — assign workforce"). Session-one takeaways: tilted
bell + finite deposits + *someone is out there*. Until ore comes in, an order
that leaves less ore than the first ore mine costs, or still has to take while
it is built, says so before the click.
It stays possible.

**First contact (< 3 days; first physical trade ~7–8 days median):** scope
finds a banner → ping → ping-back → chat → share → first trade (Cargo-S,
240 pc fuel range, 336 pc survival ceiling — carry a container of fuel or
refuel at the neighbor for the return leg; the trip is real but safe if
planned). Traders open, warlords stalk, hermits go dark: all valid.

**The trade loop (mid):** scripted Cargo-M: "load steel at A → gate to B (pay
toll) → sell vs cells → buy Glace → home → refuel < 30%" + Combat-M escort
policy "engage whatever engages the convoy".

**The colonization arc (mid):** probe/lab surveys (DNA branches, deposits,
quality) → build a spaceport → its **free first colonizer** (colony_program
unlocked) → settler run (civil pilot!) → establish → the new world's DNA forces
a *different* specialization → intra-empire logistics begin.

**War (mid-late):** L3 intel (manifests, harvest attribution) → toll
strangulation or siege → turret grind (heavy turrets now bite: 160 ATK) →
forced landing → 24 h hold → occupied world (governors inherited, 25%
plunder) → junk fields → salvage rush → faction politics react (the game only
displays).

**Endgame:** artificial planet as mobile capital: walk your Stargate to a
dead region, re-link the isolated (end someone's Fermi era on purpose), or
park a fortress by a rival's star — and let them wonder how much fuel it has
left.

---

## 18. Anti-abuse & guardrails (consolidated)

- Starter: account-bound 45 d; unconquerable while only-planet; never
  mintable.
- New accounts: no pods/mint < 45 d; can't be engaged < 14 d unless they fire
  first (shield **limited to 100 pc of own starter, void on inter-account
  transfer**, COMBAT §1); receive-cap 100 T/day for 14 d [TUNE].
- Burn-to-minter-only 60 d (bridge ≠ transfer channel).
- No teleporting value (canon co-location) — escrow is the sole, system-held
  exception.
- Rate limits: pings 20/day; fixed-price re-pricing 1/min; pods 10/day.
- Toll gouging is legal politics. Debris cannot be laid on purpose, and its
  ceiling per hit keeps a battlefield a nuisance, never a prison.
- Supernova play: flares below a secret share of the reserve + L3 harvest attribution = restraint is
  player-enforceable.

---

## 19. Balance targets

- Time-to-first-contact (median active): **< 3 days**; first physical trade:
  **< 8 days** [TARGET]
- Second planet without paying (colonize or trade): **45–60 game days** [TARGET,
  46 of 48 scripted careers inside it, the two others within a day:
  BALANCE_LOG Round 43]. The first recruitment opens on game day 45
  (owner decision, BACKLOG O6.54) and a founding hull needs three recruits, a
  crossing and three days of establishment: no price can bring the median
  under 49 days. The industry must be ready before the crew, never after it
  (BACKLOG O6.49)
- Small-planet build-out ~2 weeks; large ~2 months [TARGET]
- Cells inflation within ±20% of population growth [TARGET]
- Piracy-vs-hauling ROI at chokepoints: **2–3×** (profession, not dominant
  strategy) [TARGET]
- No strategy > 60% win-share in sim cohorts [TARGET]
- New-player 7-day retention path never blocked by another player [HARD]

*Findings & patch history: `docs/BALANCE_LOG.md`.*
