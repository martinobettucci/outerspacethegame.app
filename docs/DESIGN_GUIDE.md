# ACROSS THE GALAXIES — Design Guide (mechanics, formulae, workflows)

> **What this document is.** The complete mechanical specification: every
> system with concrete rules, numbers and formulae, plus the workflows and
> expected behaviors around them. It implements the decision canon in
> `docs/GAME_BOOK.md` and the world in `docs/GAME_BIBLE.md`.
>
> **Version v0.11** — Spawn and inherited worlds (§2.2b, Round 10,
> owner-approved 2026-07-21). See the patch ledger in BALANCE_LOG.md.
>
> **Prior version v0.10** — Population & Employment v2 (§3.2-v2, owner canon
> 2026-07-19) simulated & patched by **Round 9** (numerical simulator,
> all six anchors green), with the owner-approved medicine-age addendum
> implemented 2026-07-20 ; previously: sanctuary = earned status
> (owner-approved F1d) + rounds 1–2 system patches + round-4 content
> patches + the **build ≠ install** keystone — see `docs/BALANCE_LOG.md`.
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

- **`TIME_SCALE` — the single game-clock accelerator (dev/test only).** Game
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
  quota, sessions): they measure human wall-clock, not simulation, so they stay
  real (see `manualTrade.ts`). Determinism (above) holds per fixed scale:
  `TIME_SCALE` is one deployment constant shared by API and worker, so
  `evalLazy` stays a pure, reader-independent function of `(value, rate, t0,
  scale)`. Dev instance runs `TIME_SCALE=3600` (1 real second = 1 game-hour)
  with a `TICK_MS=1000` worker cadence. Only development operators see or
  set the factor. Player instruments pair game duration with elapsed real
  time. A lab running at parity is one test case only.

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
the initial stock. The game still uses 5 % everywhere (BACKLOG O2.49).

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
   rolls (FLIGHT §5, [TUNE], 2026-12-23). Generate the **starter planet**: temperate, quality D–F, small or medium,
   **≥10 tiles** [TUNE — overrides the size roll; the full T1 chain must
   fit], guaranteed deposits **{ore, carbon, hydrogen, oxygen, silicon,
   climate crystal, and one of lithium|gold}** [TUNE], and the **starter
   guarantee**: extractable value ≥ cost(telescope) + cost(probe) + 25% spare
   (canon).
3. Grant starter stock: `{ore 100, carbon 44, silicon 28, hydrogen 24, oxygen
   20, food 32, water 32}` T ×U(1.0, 1.3) [TUNE — raised from
   `{60/40/30/20/20/30/30}` on 2026-07-19: the old grant could not cover a
   natural telescope-first opening plus the mine, softlocking the account.
   Ceiling constraint: the MAX roll (×1.3) + the 150 u fuel grant must stay
   clearly below the §3.3b storage brake (0.7 × 800 T on a small starter) —
   colonies start *healthy*, never pre-braked; sum 280 → max 514 T, u ≈ 0.64]
   + **150 u propulsion fuel matched to the nearest star's type** [TUNE].
   The starter planet also begins with the **T0 never-gated set pre-unlocked
   as knowledge** — telescope, probe pad, depot, mine — placement still paid
   (GB §19 « starter knowledge », owner decision 2026-07-19).
4. Starting population: **350** [TUNE — Population v2 Round 9], distributed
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
Accounts **< 45 game days old cannot buy recruitment pods or mint NFTs** (§11.4,
§14). Assets of accounts **< 14 days old cannot be engaged in combat unless
they fire first** — but this shield **voids beyond 100 pc of the account's
starter planet, and on any inter-account cargo transfer** [TUNE] (no
invulnerable scouts or mules).

### 2.2b Pocket luck & far bonus worlds (owner directive 2026-07-20)

**Pocket luck.** Two independent draws from the pocket stream, in this fixed
order (stream stability): starter count, then wild count. Thresholds are
literal per the directive [TUNE]:
- **Starter planets:** draw `u`; `u < 0.001` → **3**; `0.001 ≤ u < 0.011` →
  **2** (P = 1.0%); else **1**.
- **Near uninhabited planets:** same scheme on a second draw — `u < 0.001` →
  **4**; `0.001 ≤ u < 0.011` → **3**; else **2**.
- Each **extra starter** (owner decision 2026-07-20: *colonized + full grant*)
  is a full `rollStarterPlanet` on its own seed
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
3. **Richness gradient (re-anchored — Balance Round 10, owner decision
   2026-07-21):** `ρ_eff = 0.40 + 0.60 × clamp( dist(world, C) / 22 000, 0,
   1 )` [TUNE], where **C = the live centroid of all owned bodies** (running
   `avg(x), avg(y)` over `owner_id IS NOT NULL`). Floor **0.40**: every bonus
   world is legibly *at least* rich. When the universe is tiny
   (`n_owned < 50` [TUNE]) fall back to distance-from-pocket
   `0.25 + 0.75·clamp((d_pocket − 800)/3200, 0, 1)` so the first adventurers
   are still rewarded. **Why the centroid, not the universe centre:** the
   original `d_center` model was proven **dead on arrival** (Round 10 F1) —
   the settled cluster is a √N random-walk (`max d_center ≈ 13 600 + 117.6·√N`)
   that reaches only ~31 k pc at 40 k players while `d_center` needed 100 k pc
   to saturate, so **0 %** of worlds were ever rich. Anchoring on the centroid
   puts the origin *inside* the population, giving richness real spatial
   variance (deeper into the void = richer) AND — because mean-distance-from-
   centroid = ⅔·R grows as R ∝ √N — an **emergent temporal lift**: later
   cohorts' frontiers are richer. Sim (final config): ρ climbs **0.53 → 0.77**
   across cohorts, **97.5 %** of worlds ρ>0.5.
4. **Richer rolls** (all [TUNE], blended toward a rich profile by ρ_eff):
   quality weights → `{A .25, B .30, C .25, D .13, E .05, F .02}`; size
   weights → `{s .20, m .40, l .40}`; tiles rolled in the **upper half** of
   the size range; **4–8 deposits** with `initialT × (1 + 2·ρ_eff)`. Climate
   distribution unchanged — a far poison world is a Nox jackpot (0 tiles,
   deposits only, no buildings).
5. **Richer tech DNA:** per-tier keep probability `p → p + 0.6·ρ_eff·(1−p)`
   [TUNE]; each kept node's depth cap gains **+1 (max 3)** with probability
   `0.3 + 0.5·ρ_eff` [TUNE]. Implementation: a **separate** seeded stream
   (`tech-dna-bonus`) consumed only when ρ_eff > 0, so the DNA of every
   standard world remains **byte-identical** to today. Keys of abandoned
   buildings are **force-unioned** into availability with
   `maxLevel ≥ their level`.
6. **Abandoned buildings:** `count = round(ρ_eff × U(0, 4))`, capped at
   `⌊tiles/2⌋` [TUNE]; types drawn from the **`ruinEligible` set** — the
   catalogue predicate {usesTile, politics-free at every level, non-industry}
   **further restricted to tier ≤ 2** (Round 10 PATCH 10-3: the raw predicate
   swept in the tier-4 `stargate_yard`; the network megastructure must never
   spawn as rubble). Current set: `{telescope, depot, warehouse, spaceport,
   workshop, clinic, obs_station}`. Levels: **L3 with P = 0.15 + 0.45·ρ_eff,
   L2 0.30, else L1** [TUNE]; rows born `status = 'active'`, `workforce = 0`,
   `config.investedPaid = {}` (nothing was paid — see §6 demolition),
   `tile_index` from **2 upward** (tiles 0/1 stay free for the §12.3
   colonization kit, whose inserts are ON CONFLICT-safe). Unowned worlds
   produce nothing (extinction rule): the ruins are **inert until settled,
   then inherited** by the colonizer.
7. **Leftover supply:** 2–5 resources drawn from basics + food/water, each
   `ρ_eff × U(40, 200)` T [TUNE] in planet stock; the §3.3b storage brake
   governs any post-landing overflow.
8. **Bonus star — chance scales with richness (Round 10 PATCH 10-2, owner
   decision 2026-07-21):** probability `P_star = 0.25 + 0.5·ρ_eff` [TUNE]
   (0.40 at the floor, up to 0.75) — the farthest/richest worlds carry the
   highest logistics tax, so they get the refuel star that makes them viable
   waypoints (sim star% 54 → 63 % across cohorts). Class rolled normally
   (S/M/L 60/30/10), fuel stock `× (1 + 2·ρ_eff)` [TUNE], placed
   `U(R_nova + 5, R_nova + 30)` pc from the bonus planet (pocket-like
   geometry); the star obeys the same invisibility invariant. Starless worlds
   remain **fuel deserts by design** — wealth paid in round-trip logistics
   (stargates remain the long-term answer).

**Reachability & security (Round 10).** The **800 pc floor is intentional** —
it exceeds max telescope scope (660 pc) and a probe's ~700 pc round-trip, so a
bonus world is genuinely latent, reached only as the settled network expands
(an epic late-game goal); the 4000 pc ceiling is a stargate-era target and no
longer gates richness (10-M2). Three hardening patches ship with the round:
**(10-4)** demolition refunds only `0.5 × config.investedPaid` — the owner-paid
investment recorded on each building (placement + level-ups); spawn ruins and
colony-kit conversions record **0**, so inherited value refunds nothing.
**(10-5)** the pocket-luck draw uses `SeededStream(HMAC(LUCK_PEPPER, email),
'pocket-luck')` — a rotatable secret env var (injected in tests) — so
multi-starter luck cannot be ground offline; pocket *geometry* stays on
`(universeSeed, email)`. **(10-6)** `spawnStarterSystem` takes a
`pg_advisory_xact_lock` so concurrent registrations cannot race the isolation
or invisibility checks. **Monitor 10-M1:** carry `account_bound_until` across
extinction/supernova (done, migration 042) and check the `is_starter` flag in every
ownership-transfer path before planet trade/conquest ship.

---

## 3. Planets

### 3.1 Attributes
`size, climate, quality, tiles[], deposits{}, population, popCap, techDNA,
governors[], buildings[], stargates[], owner, factionBanner`.

### 3.2 Population — ⚠ SUPERSEDED
> **Superseded by §3.2-v2 (owner decision 2026-07-19, JOURNAL).** The
> growth/illness model below is retained only as historical v1 context; it no
> longer describes the runtime. Do not build anything new on it: §3.2-v2 is
> simulated and implemented through chunk BD plus the medicine follow-up.

- **Cap:** `popCap = base(size) × qMult(quality)`;
  base: small 2 000 / medium 12 000 / large 60 000;
  qMult: F 1.0, E 1.3, D 1.7, C 2.2, B 3.0, A 4.0 [TUNE].
- **Growth (per day):** `ΔP = r × P × (1 − P/popCap) × H − illnessDeaths`
  - `r = 0.05` [TUNE]
  - **Habitability** `H = min(foodSat, waterSat) × (0.8 + 0.2 × medSat)`
    [TUNE] — food/water hard-gate, medicine boosts (and gates illness, below).
    Sat = `min(1, dailyConsumptionMet/need)`; needs per 1 000 pop per day:
    food 1 T, water 1 T, medicine 0.1 T [TUNE].
- **Illness:** crowding `u = P/popCap`; illness index `I ∈ [0,1]`:
  `dI/day = 1.5 × max(0, u − 0.9) − 0.05 × I` [TUNE], ×2 growth while
  medSat < 1. `illnessDeaths/day = 0.03 × I × P` [TUNE].
- **Settlers:** population moves only by **Civil ship**; loading/unloading
  needs a spaceport on inhabited worlds (colonization: §12). **Trip risk**
  `= 5% base − 2% × civilPilotLevel (0–2), min 0` [TUNE]; losses are computed
  with a **fractional accumulator per route** — route = the persistent
  (origin, destination) planet pair — so deaths carry over between cohorts
  (no free sub-20 cohorts). Deterministic, a known toll, not dice.

### 3.2-v2 Population, demographics & employment (v2 — THE central mechanic)

> **Status: CANON v2 — decided with the owner on 2026-07-19, balanced in
> Round 9, implemented through chunks BA–BD plus the medicine follow-up,
> including categorical settlers, extinction and intel.** Supersedes §3.2
> (growth/illness) and the
> `E_planet` global multiplier of §3.4. Values explicitly labelled [TUNE]
> remain balance knobs even after implementation.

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
Only **actives** are employable. The old flat `assignable = 60 % × P`
rule is **retired** — the actives count replaces it (≈ 55 % naturally).
The planet stats page must show the pyramid explicitly.

#### b) Consumption (per 1 000 heads per day)
- Food/water: actives 1 T each; children and seniors **0.6 ×** [TUNE]. This is the human ration, served to every resident until O2.39 applies the table by people of §4.2. Its basis (0.001 T a head) must first be reconciled with the crew ration (0.010 T).
- **Oxygen** (NEW): consumed **only on hostile climates** (hot / cold /
  poison) at 0.6 T/1 000/day [TUNE], same 0.6× ration for C/S.
  **Temperate = ambient oxygen, zero stock draw** — the life-side climate
  differentiator (owner-validated).
- **Medicine is a separate, optional ration (implemented post-BD)**: base burn
  0.1 T per 1 000 adult-equivalent heads/day [TUNE], with actives **1×**,
  children **1.25×**
  and seniors **1.5×** [TUNE-v1, owner-approved 2026-07-20]. `med_1 → med_3`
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
                           [TUNE — Round 9: raised from 0.020/0.030/
                           0.040; the demography must BOOM (+~4 %/day)
                           for exodus pressure to reach the J+35-40
                           anchor — at 0.020, net growth ≈ +0.2 %/day
                           and exodus never came (J+500)]
```
No residential ⇒ **zero natality**: the planet ages out unless population
is imported (Civil transports; deliberately no mechanized population
market — lore and chat do the rest).

#### d) Growth modulator — good management feeds the cradle
`M_growth = M_eff × M_life`, applied to natality only (aging never
modulated):

- `M_eff = 0.5 + 0.5 × Ē` where `Ē` = staff-weighted mean of building
  efficiencies `E(u)` over all employing buildings; a planet with no
  employing building uses the neutral `Ē = 0.7` [TUNE-interp].
- `M_life = Π f(ρ_r)` over r ∈ {water, food, oxygen-if-consumed}, with
  `ρ_r = local production rate / consumption rate`:
  `ρ < 1 → 0.5` (deficit **brakes even with stock — imports never feed
  growth**, owner-validated; comptoir worlds have soft demographics);
  `1 ≤ ρ < 1.5 → 1.0`; `ρ ≥ 1.5 → 1.15` per resource, product capped at
  1.5 [TUNE].

#### e) Employment — every building employs
```
jobsOptimal(building) = baseJobs(type) × levelMult × popScale
levelMult = 1 / 2.4 / 5        (L1/L2/L3 — higher levels absorb more
                                AND out-produce at equal staff) [TUNE]
popScale  = clamp( (P / 2 000)^0.5 , 1.0 , 2.0 )
            [TUNE — Round 9: floor raised 0.5 → 1.0. With a 0.5 floor,
            small worlds' jobs shrank so far that the starter was
            job-saturated from day 3 (target: J+20); with floor 1.0 the
            shifting optimum bites beyond pop_ref only, and the managed
            starter saturates at J+21.1]
```
`popScale` is THE shifting-optimum mechanic: as `P` grows, every
building's optimum drifts up; unattended staff slides LEFT on the bell →
production **erodes** (neglect ≠ stagnation, owner 2nd-round decision —
the 1st-round "35 workers always produce the same" invariant is
ABANDONED).

`baseJobs` per type [TUNE — full table, complétude]:

| type | jobs | type | jobs | type | jobs |
|---|---|---|---|---|---|
| telescope | 10 | probe_pad | 15 | depot | 10 |
| warehouse | 20 | mine | 50 | farm | 50 |
| waterworks | 50 | smelter | 50 | crystal_extractor | 50 |
| refinery | 50 | fuelcell_plant | 50 | spaceport | 30 |
| workshop | 40 | market | 30 | residential | 15 |
| lab | 40 | obs_station | 30 | shipyard | 60 |
| military_district | 60 | weapon_foundry | 60 | research_center | 50 |
| diplomatic_district | 40 | casino | 50 | commerce_district | 50 |
| faction_hq | 40 | stargate_yard | 80 | terraformer | 60 |
| artificial_planet_yard | 100 | **clinic (NEW)** | 30 | | |

Industries keep their historical optimum (50) at `popScale = 1`,
preserving current early-game feel.

#### f) Production formula (E_planet removed)
```
flow = batches(level) × E(staff / jobsOptimal) × runPct × brake × G
```
The tilted bell `E(u)` of §3.4 is kept **whole** (under-staffing is
punished too — survival game, owner-validated). `E_planet(P/popCap)`
is **deleted**; its anti-crowding role moves to §h, its scale role to
`popScale`. Governance `G` and the storage `brake` are unchanged.

#### g) Unemployment kills (waves & momentum)
```
τ = 1 − Σ staff / A                    (unemployment rate, actives only)
tolerance   = 7 %                                   (owner-fixed)
grace       = τ must exceed tolerance for 3 consecutive days   [TUNE]
deaths/day  = γ × (τ − 0.07) × P,  γ = 0.02                    [TUNE]
```
Deaths strike **all categories proportionally** and **decrement every
building's staff proportionally** (people die everywhere, not just the
unemployed — owner decision): each wave drags every building's `u` left,
the erosion momentum that can spiral to extinction. Every NEW planet is
born on this death clock ("the settler's life", owner) — but the
**14-day colony grace (starter included) keeps the unemployment clock
inert** so the opening is build-up, not triage.

#### h) Over-capacity — allowed, parabolic
`P > popCap` is permitted. With `o = P/popCap − 1`:
```
illness pressure += 1.2 × o²  per day        [TUNE]
extra deaths/day += 0.25 × o² × P
    [TUNE — Round 9: raised from 0.015; at 0.015 the boom (+4 %/day)
    outran the parabola and worlds settled at 2.3 × cap. At 0.25 the
    equilibrium is P/cap ≈ 1.31 (peak 1.48) — uncomfortable, usable,
    and clinics still shift it upward]   (parabolic, owner)
```
**Clinic (NEW 29th building)**: illness index reduction −0.10/−0.20/−0.35
by level [TUNE], floor 0; tier 2, politics-free [TUNE]; card, tech node,
costs and **asset stubs** to produce (ASSET_PIPELINE). Illness deaths:
`0.03 × I × P`/day (§3.2 value carried over) [TUNE].

#### i) Planet death clocks (survival stocks)
When a survival stock hits **zero** and local net flow is negative:
- **water = 0 → the whole population dies in 3 days**;
- **food = 0 → dies in 10 days**;
- **oxygen = 0 (where consumed) → instant total death.**
Deaths are **linear to a FIXED deadline** set when the stock empties
(`deaths/day = P / daysLeft`) — Round 9: a naïve `P/horizon` rate decays
exponentially and never finishes; the canon says *everyone* dies. Each
daily count charges only the time elapsed since the reserve emptied or
since the previous count, so the last residents die at the deadline and
never before it. The clock starts at the stock-out itself. It lifts as
soon as rations are fully served by a steady flow or by a reserve that
covers a game day. A smaller delivery feeds people without moving the
date, even when some of it is left at the deadline. A Crusader settles its ration for the day that just ended. A ration
it cannot serve starts the clock at the beginning of that day.
Projected dry dates + loud alarms are mandatory UI (inverse of the
deposit projected-dry-date pattern). Oxygen being binary, its alarm must
fire far in advance.

#### j) Settlers by category, reputation via intel
Embarkation picks **C / A / S counts explicitly** (extends §12; route
toll & risk apply to total heads). **No moral guardrails** (canon "no
honor"): shipping away all actives, or dumping seniors on a hospice
world, is allowed. Counterweight: per-category **death and exodus
counters** are part of planetary intel at telescope **tier ≥ 3** [TUNE]
— neighbours can see how a sovereign governs; reputation emerges.

#### k) Extinction & recolonization
`P = 0` ⇒ ownership stripped (planet reverts to wild **with its
buildings and tech unlocks preserved** — a recolonizer's bonus, owner);
installed governors **die** (host-fate); colonization grace applies to
the newcomer; population restarts at whatever the settlers bring.
**Census precision [TUNE, Round 14]**. At the daily settlement or an
embarkation, P for extinction means the number of whole residents in
the sum of the three cohorts. Keep full internal precision up to this
decision, with a tolerance of 10⁻⁹ around 1 to absorb floating point
addition. Do not truncate individual cohorts. At or above one, keep
the existing fractional cohorts and job eligibility. Below one, count
the final fractional balance once as deaths in the corresponding
classes and transition to zero. An emigrating person counts in
exodus only. There is no separate change to the low staffing
efficiency curve, rights, deposits, service rates or grace period.
An already owned residual balance is resolved at its next daily tick.

**Watch in simulation/P5**: siege → starvation → extinction →
recolonization is a slow, plunder-free conquest path.

#### l) Spawn demographics
Starters arrive at the stable pyramid (≈ 18/55/27). Colony landings keep the
ship's delivered C/A/S manifest exactly; they do not manufacture a stable
pyramid. Starter population ≈ **350** [TUNE — Round 9: lowered
from 650; the starter must be born BELOW its early job capacity so the
managed arc saturates jobs ≈ J+21, not day 3. At 350 a competent
opening rides τ ≈ 5-7 % through grace end with ~15 % early losses —
"the settler's life" — then booms].

#### m) Balance anchors (owner-validated 2026-07-19)
The Balance Round must tune every [TUNE] above so that:
1. a well-managed starter S-F **saturates its jobs ≈ J+20** and finds
   **exodus rationally profitable ≈ J+35**;
2. **10 days of neglect** (no re-staffing) is erosion, fully
   recoverable; **30 days** tips into irreversible decline;
3. a food famine is recoverable if acted on before J+10; water is the
   3-day emergency; oxygen is binary with long-range alarms;
4. the stable pyramid holds at ≈ 18/55/27;
5. (added) a 200-settler colony that builds normally **stabilizes**
   (losses tolerated, extinction must not be the default outcome);
6. (added) the siege-to-extinction path is measured and reported, not
   silently discovered by players.

**Round 9 verdict (2026-07-19, `tools/balance/pop_v2_sim.py`) — ALL SIX
GREEN with the patched values above:**
1. saturation **J+21.1**, first real exodus cohort **J+39.1** (export
   fires at the 200-head colonization minimum);
2. neglect 10 d → full recovery; neglect 30 d → recovery only by
   **amputation** (≈ ⅓ of the people exported/dead) — irreversible in
   trajectory terms;
3. clocks measured exact: water cut → extinct in stock+3 d; food →
   stock+10 d; oxygen → instant at stock-out;
4. stationary pyramid ≈ 18.2/54.5/27.3 (structural, from 20/60/30);
   boom worlds skew young (up to ~55 % children) — accepted identity;
5. colony 200 → min 195, then 1 406 by J+60;
6. comptoir under siege with 30-day stocks → **extinct J+38**.
Strategic findings: pinning τ at tolerance by over-staffing is a TRAP
(Ē floors at 0.12, production ÷8) — the rational loop is optimal
staffing + cohort exports; a no-export world drowns by ≈ J+55; a
no-residential world halves every ≈ 45 days (slow senescence,
recoverable by building one or importing people).

### 3.3 Deposits & depletion
Each planet rolls 3–7 deposits [TUNE] from its seed (starter minimums: §2.2):
- Basic materials: all twelve mineable at **trace level** (below), but only
  *deposited* ones support industrial mining.
- Crystal deposit: matches climate; poison worlds always roll a Nox deposit.
- **Deposit stock:** `S0 = 2 000 × sizeMult × qMult × U(0.6, 1.4)` T,
  sizeMult ∈ {1, 3, 10} [TUNE].
- **Extraction:** a mine extracts `rate = baseRate(level) × E × runPct`/day; **max 1 extractor/mine per deposit** (no stacking on one vein);
  baseRate: basic mine 10/20/40 T/day [TUNE]; crystal extractor **8/16/32**
  T/day [TUNE].
- Deposit hits 0 ⇒ **dry forever** (canon). UI must show projected dry date.
- **Trace mining** (no deposit): flat **2 T/day** [TUNE], exempt from
  efficiency — a bootstrap floor, never an industry.

### 3.3b Fungible storage caps (depots) — sim-derived, round 6b
The planet's **ready** fungible stock is capped by **base allowance +
depots**. All numbers below were derived by the round-6b storage study
(owner directive) [TUNE]:
- **Base free allowance (the "plancher", no building): S 800 / M 1 000 /
  L 1 200 T** — mandatory: without it the starter spawns over-cap (mines
  halted day 0) and the 10-tile budget breaks.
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
- Starter compatibility: worst-roll grant = 449 T → u 0.56 with zero
  buildings; the round-3 colony window (32–45 d) holds with exactly 1 depot
  leveled by ~d20.

### 3.4 Efficiency (the tilted bell) — THE formula
Every producing/consuming unit has an efficiency `E ∈ [0.12, 1]`:

```
E(u) = max(0.12, exp( −(u−μ)² / (2σ(u)²) ))
μ = 0.70          # the sweet spot: ~70% utilization [TUNE]
σ(u) = 0.35 if u < μ (forgiving when under-used)
     = 0.15 if u ≥ μ (punishing when crammed)      [TUNE]
```

`u` is the **domain utilization** relevant to the unit:
- Every building: `u = workforceAssigned / jobsOptimal`, with
  `jobsOptimal = baseJobs[type] × levelMult(1/2.4/5) ×
  clamp(√(P/2000), 1, 2)` [TUNE]. Assignable workforce is the ACTIVES cohort.
  Industry keeps its historic 50/120/250 optimum at `popScale = 1`; all 29
  building types participate in employment and Ē.
- Storage acts through the one-sided brake of §3.3b. Markets and depots use the
  same staffing curve as every other building.
- There is **no planet-wide `E_planet` multiplier**. Effective production is
  `E_unit × G`; industry additionally applies the player throttle `runPct`.
  Population scale lives in `jobsOptimal`; crowding lives in the §3.2-v2
  illness/mortality parabola.

**Expected behavior/UI (canon, implemented BC):** every resource/unit view
renders its curve with the live position marked; the per-planet ledger lists
every unit's jobs/optimum, `u`, `E`, output and dominant limiting factor, plus
the demographic pyramid, employment, illness/natality factors, signed net
flows and projected survival-loss alarms.

### 3.5 Hovering
Ships in orbit burn upkeep: `idle fuel 0.2 u/day × sizeMult(1/2/4)`, survival
per crew member per day: 0.01 T food and 0.01 T water plus the sealed
habitat oxygen ration from §3.2 (0.0006 T) [TUNE]. The atmosphere of a
temperate host covers oxygen when it supplies an entire orbital ration.
Each reserve holds the same number of crew-days, at its own rate.
For existing ships, empty yards, stasis, alarms, physical resupply,
automatic return and carrier support see [Flight §§9–11](FLIGHT.md).
- Over **own planet**: drained from planet stock (canon).
- Over **foreign planet**: drained from ship stock; ship may run auto-trade
  policies against the local market (canon). **Default policy bounds:**
  auto-buy pays at most **3 × the latest census conversion** [TUNE].
  Divide the global pod price in the payment resource by the pod price
  in the requested resource, using parity before the first census.
  Compare gross payment per net tonne received, including price impact
  and both pool fees. A price at the limit is eligible. If no pair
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
  governors or ×0.5 efficiency (canon). The game still applies ×0.5 to a
  medium world (BACKLOG O5.22).
- **Effective mask = intersection of all governors present** (canon).
- **G multiplier:** fully governed = 1.0; below the requirement = 0.75
  on a medium world, 0.5 on a large one; +2% per rarity tier of the lowest-tier governor [TUNE].
- **Preview (canon):** the governance screen simulates any candidate set and
  renders the resulting allow/deny mask *before* the irreversible install.
- **Disclosure:** any trade/auction listing of a planet **must render its
  effective governance mask** (anti poisoned-world sales).
- **Conquest transfers planet-bound governors with the world** (§10.3) — they
  serve the *world*, not the owner. Permanence is not launderable.
- **Innate privileges (owner canon, per archetype) [TUNE values]:**
  - Militarist: unit/weapon production monopoly (§5.1) + conquest ops.
  - Mercantile: innate survival+fuel trading w/ keep-floor (§11.2).
  - Industrialist *forge world*: **retool 24 h → instant; build & production
    times −25%**.
  - Scientific *deep sight*: telescope/probe scans reveal **tech-DNA branches,
    deposits and quality** of scanned planets (**+1 intel tier** on §9.2's
    L1/L2/L3 ladder); scan results are shareable/sellable like telescope
    shares.
  - Civic *haven world*: illness decay **×2**; settler accident risk **÷2**
    on departure AND arrival legs; **zero landing wear for all visitors**.
  - Diplomatic *neutral ground*: docking + trading **without established
    contact** (no ping-back needed — localized exception) — **waives the
    contact requirement, never the owner's blacklist** (default-open,
    ban-capable; round-7 dwell/eviction apply unchanged); hosts
    **multi-party chat channels** (mediation).
- **Full-diplomatic sanctuary (round 8 — ground truce, never an orbital
  umbrella):** ALL governors Diplomats (1/medium, 3/large) ⇒ **no hostile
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
  **Activation requirement (owner-approved, round 8):** sanctuary requires
  **full-diplo governors AND a built diplomatic_district L3** — an earned
  status (~cost of a defense package), never a single-governor trick. This
  re-closes R5-5 plunder-proofing.
- **Same-type stacking (round-8 formula):** magnitude(N same-type) =
  base × {1, 1.6, 2.0} [TUNE]. Per archetype: Militarist production interval
  ×0.85/×0.75 (rate stack — NOT extra queues, preserves M7 siege math);
  Industrialist −25/−40/−50% on **durations only (build/retool/queue), never
  batches/day**, instant retool ≤ 1 switch/24 h; Civic illness decay
  ×2/×2.5/×3, settler risk ÷2/÷3/÷4; Mercantile daily limits +0/50/100%;
  Diplomatic +10 pings & +2 share slots per extra; Scientific **intel bonus
  hard-capped at +1 tier** (extras give unlock −5% each, inside the −50%
  research cap). **Permission privileges never stack** (ops, no-contact,
  wear-waiver); sanctuary requires full-diplo regardless.
- **Privilege magnitudes are archetype CONSTANTS** — never scaled by a
  governor's individual stat roll (a 1.5× Legendary Industrialist is still
  −25%); the G +2%/tier term uses rarity tier only, not the roll [round 8].

### 4.2 NPC roles
Roles: **pilot**, **engineer**, **merchant**, **diplomat**, **soldier**,
**scientist** — bonuses per §11.4; governor-grade = rarity Rare+, role maps to
archetype (pilot→Civic, soldier→Militarist, merchant→Mercantile,
scientist→Scientific, engineer→Industrialist, diplomat→Diplomatic) [TUNE].
**People (human / Forged / Vess) is orthogonal to role: any people can hold
any role, any rarity, and govern** (canon, GAMEBOOK §12). People decides
supplies, with the same needs aboard and on a world. The game does not hold that equality today: a crew member draws 0.010 T of food and water a day (`ships.ts:412`), a resident 0.001 T (§3.2-v2 b, `formulas.ts:106`), oxygen being equal. The table below is on the crew basis. O2.38 fixes one basis before it writes the shared table. Tonnes per person and per
game day [TUNE], studied in BALANCE_LOG round 17, to serve with BACKLOG O2.38
and O2.39 (the game still serves human rations to everyone):

| People | Water | Oxygen | Food | Other |
|---|---:|---:|---|---|
| Human | 0.010 | 0.0006 | 0.010, any | — |
| Forged | 0.003 coolant | — | — | 0.0025 fuel cells |
| Vess | 0.008 | 0.0003 | 0.008 cultured | — |
| Vess, emergency | 0.008 | 0.0003 | 0.010 ordinary | 0.001 silicon |

Civil pilots: settler-risk −2%/level (crew) or landing-wear waiver (governor).

### 4.4 Trades of the population [PROPOSED]
Owner decision, 2026-12-25: the population has trades. The list, the numbers
and the effects below are proposals to test (BACKLOG O2.48).

| Trade | Trained in | On the world | In an assault (COMBAT §29) |
|---|---|---|---|
| Civilian | everyone at first | every job, at the ordinary rate | does not fight |
| Engineer | workshop or research centre | industry, mines and repairs work a little better | reduces or restores the defences |
| Medic | clinic | less illness, fewer deaths | fewer dead on their side |
| Official | diplomatic district or residential level 2 | faster changes of recipe and training | slows or hastens the change of hands |
| Soldier | military district | mans the defences | occupies or holds the buildings |

- Only working adults have a trade. Children learn none and seniors keep theirs
  without practising it.
- A trade is a bonus, never a key: a building always runs with civilians. No
  existing world may stop because of this rule.
- Training takes time and a job left empty. It costs supplies, no new resource.
- Trades cross peoples (O2.39): every people can learn every trade.
- Settlers and landing parties leave with their trades and keep them.
- One reading on the planet screen: numbers per trade, training under way, one
  target share per trade. No assignment person by person.

---

## 5. Tech tree (v0 content)

Structure per canon §18. **Placement cost = 50% of unlock cost** unless stated
[TUNE]. Telescope, probe_pad, depot, mine_basic, **colony_program**, and the
**base spaceport (`spaceport_S`)** are **never seed-masked** [colony added in
v0.2; spaceport added v0.3 — owner decision 2026-07-24: free expansion must
never be seed-locked, and the spaceport is the structure that both embarks
settlers and mints colonizers (§12). Higher spaceport levels stay maskable].

**T0 (universal, tile rule noted explicitly)**
- `telescope` — none — 20 ore, 10 silicon — **+200 pc scope/level, max 1
  instance per planet** [TUNE]; **occupies exactly one tile** (owner decision
  2026-07-20)
- `probe_pad` — none — 15 ore, 10 carbon — builds probes; **no tile**
- `depot` — none — 10 ore — +200 T storage/level
- `mine_basic` — none — 15 ore — extracts basic deposits

**T1 (common mask)**
- `spaceport_S` — depot — 40 ore, 20 steelL — small docks ×2; **never
  seed-masked (owner 2026-07-24); mints colonizer accessories, first per world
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

**T2** (politics-gating begins)
- `spaceport_M`, **`shipyard` (common: builds S *and* M hulls)** [v0.3 — free
  colonization must never be politics-gated], `lab` (medicines),
  `obs_station` (ground OBS), `turret_light` (Militarist), `market_T2`
  (Mercantile: AMM pools + auctions), `fuelcell_plant` (2× refinery rate).
- `workshop` L2 **no longer gates colonization** (owner 2026-07-24): the
  terraform-core recipe is retired and the colonizer is minted at the spaceport
  instead (§6/§12). Workshop keeps repair + harvest/utility accessory crafting.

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
Unlock paid in on-planet resources (canon); scientists −5%/rarity tier [TUNE].

### 5.1 Building catalog (v0 — complete; every effect [TUNE])

One building instance, 3 levels (level-up in place); `spaceport`, `shipyard`
and `market` tech nodes (`spaceport_M`, `shipyard_M/L`, `market_T2`) are the
**level-2/3 unlocks of the same building**, matching the 3-level art.

| Building | Tier | Politics | Effect L1 → L2 → L3 |
|---|---|---|---|
| telescope | T0 | — | scope +200 pc/level; **max 1 instance; exactly 1 tile** |
| probe_pad | T0 | — | builds probes, five starts/day per active pad across grades (§8.1-v3), no tile |
| depot | T0 | — | +200/400/600 T **fungible** storage (caps = gameplay: see §3.3b) |
| warehouse | T1 | — | vehicle+item reserve: **L1 = 2 L / 4 M / 6 S vehicles + 50 items**; L2 ×2, L3 ×3 [TUNE]; allied parking configurable per warehouse; contents consume NOTHING |
| mine | T0 | — | basic extraction 10/20/40 T/day |
| farm | T1 | — | food 10/20/40 batches/day |
| waterworks | T1 | — | water 10/20/40 batches/day |
| smelter | T1 | — | steel 10/20/40 batches/day |
| crystal_extractor | T1 | — | climate crystal 8/16/32 T/day |
| refinery | T1 | — | fuel cells 20/40/80 batches/day |
| fuelcell_plant | T2 | — | own line: **40/80/160 batches/day × E** (2× same-level refinery); recipe yields unchanged |
| spaceport | T1 | — | **base node never seed-masked (§5)**; docks cumulative: **L1 = 2 S; L2 = +2 M; L3 = +2 L** [TUNE]; a dock accepts hulls ≤ its size; docks = max simultaneous grounded visitors, reservable; **mints colonizer accessories — first per world free, rest basics-priced (§6/§12)** |
| workshop | T1 | — | repair 5%/h ×1/2/4; L2+: crafts accessories (terraform core retired 2026-07-24 → colonizer at spaceport) |
| market | T1 | — (L2+: Mercantile) | **trade slots = level (1/2/3)**; L1 fixed-rate; L2 AMM pools + auctions; L3 **LP fee 25→20 bp** |
| residential | T1 | (L2+: Civic) | births **0.12 / 0.18 / 0.24** per active and day (§3.2-v2 c). Capacity depends on size and quality alone |
| lab | T2 | — | medicines 10/20/40 batches/day |
| obs_station | T2 | — | ground OBS umbrella radius 5/8/12 pc |
| shipyard | T2 | — (L3: Industrialist) | L1 builds S+M hulls; L2 bulk M (−25% cost); L3 builds L hulls |
| military_district | T3 | Militarist | enables conquest ops; garrison cap +50%/level; **UNIT PRODUCTION: 1 unit / 48·24·12 h × E** by level (one queue; mints unit levels ≤ district level; per-unit cost = §10.1 cost column, paid at queue time) |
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
spaceport L2 120 ore+60 steelL; shipyard 150 ore+80 steelL+20 cells;
lab 80 ore+30 silicon+10 lithium; obs_station 60 ore+40 silicon;
market L2 100 ore+40 carbon+25 cells; fuelcell_plant 120 ore+40 steelL+20
crystal; shipyard L3 400 steelL+100 steelH+50 cells; military_district
300 ore+150 steelH+100 cells; weapon_foundry 250 steelH+150 cells+20 gold;
research_center 300 ore+200 silicon+100 cells; diplomatic_district 250
ore+100 steelL+100 cells+20 gold; casino 200 ore+100 steelL+150 cells+30
gold; commerce_district 250 ore+150 steelL+100 cells; faction_hq 300
ore+150 steelL+100 cells; residential L3 150 ore+150 carbon+50 cells;
colony_program 100 ore+50 steelL+25 cells (light: never-masked, preserves
the day-32-43 colony window); stargate_yard 1 000 steelH+500 cells+200
crystal; terraformer 2 000 steelH+1 500 cells+500 crystal+5 cores;
artificial_planet_yard 5 000 steelH+3 000 cells+1 000 crystal.

All buildings 512×256, 3 levels, hot/cold climate-adaptation overlays; full
sprite contract in `docs/ASSET_PIPELINE.md`.

---

## 6. Buildings & industry

- All buildings: **exactly 1 tile** (canon; only `probe_pad` remains exempt as
  tile-free infrastructure), 3 levels, climate-variant art. Level-up in place.
- **Demolish:** any building → **50% resource refund**, tile freed, 6 h [TUNE].
- **Industry mints exactly one output** (canon): one recipe per instance,
  chosen at construction; re-targeting = 24 h retool [TUNE].
- **Throughput (generic):** **10/20/40 batches/day × E** by level [TUNE];
  refinery: 20 batches/day base [TUNE].
- **Recipes (v0):**
  - steelL = 2 ore + 1 carbon; steelH = 3 ore + 1 uranium [TUNE]
  - water = 2 hydrogen + 1 oxygen; heavyWater = water + 1 deuterium
  - food×3 = carbon + water (+phosphor | +sulfur | +silicon variants)
  - med×3 = lab: water + (lithium | sulfur | phosphor)
  - **fuel cells: 1 crystal + 1 silicon → 2 cells** [TUNE]; **Nox crystals →
    4 cells** [TUNE]
  - colonizer accessory (**spaceport L1 — politics-free; the "terraform core"
    item realized**, owner 2026-07-24): **first per planet free** (granted on
    active spaceport L1 + `colony_program` unlocked, once ever), then crafted for
    a **basics-only, deposit-biased** cost [TUNE — e.g. 200 ore + 100 of the
    world's most-abundant rolled basic]. **Never priced in refined resources or
    crystals** — only the 12 basics are always-mineable (trace fallback), so the
    price is soft-lock-proof. Replaces the retired workshop-L2 terraform core
  - weapon/accessory items (weapon_foundry): e.g. beamLaser = 4 steelH +
    2 Ignis + 1 gold + 20 cells [TUNE] — **per-unit derived items**
- **Construction workflow:** unlocked card → pay from on-planet stock → tile
  reserved → build 6 h / 24 h / 72 h by level [TUNE] (engineers −10%/tier) →
  active. Resources may be hauled from other owned planets (canon).
- **BUILD ≠ INSTALL (canon, GAMEBOOK §9) — the economy's keystone.**
  Ground units, ship upgrades, weapons, accessories and derived items are
  **manufactured as portable items** where tech/politics/industry allow, then
  hauled, traded and **installed anywhere** (never politics-gated).
  **Vehicle size classes: S** = turret_light; **M** = tank_ground,
  tank_antiair; **L** = turret_heavy, cannon, tank_combined; ships use their
  hull size. **Cargo cost: S = 1, M = 2, L = 4 containers** [TUNE].
- **WAREHOUSE (owner spec, round 6):** stores ground AND space vehicles +
  items in **separate balances** (§5.1 capacities). **Warehoused = zero
  consumption** — upkeep applies ONLY to installed units (supersedes
  round-5 "upkeep everywhere"; the capacity limit replaces the upkeep
  anti-abuse). Offline-unfed installed units still don't count as garrison.
  **Free ground buffer without warehouse: 2 M + 2 S vehicles + 10 items**
  [TUNE, owner figure]. Heavy (L) units have no free place. **Automatic arrivals
  use an active private warehouse first, then the owner's free buffer.**
  A full private reserve blocks the line even when a public display has
  space ([Exchange §2](EXCHANGE.md)). **Allied parking**: per-planet master switch
  + per-warehouse config; ally = faction member or whitelist; **only the
  owner retrieves its vehicle**; allied goods present at conquest are
  captured with everything else (warehouses are THE spoil — ready-to-use,
  undamaged).
- **Allied installation:** an ally MAY install its units in your garrison —
  they occupy YOUR slots and consume YOUR resources, but **the ally alone
  controls their policies and movements** [owner spec].
- **Deployment times [TUNE]:** ground unit warehouse→field: S 10 min /
  M 1 h / L 2 h, no dock needed; ship warehouse→space: needs a **free dock**
  + 1–6 h by hull size. **Docks = max simultaneous grounded visitors** (trade
  throughput); docks can be **reserved** (self/allies, "ready to depart").
  **Crew release: only while warehoused** (GAMEBOOK §12 exception) — crews
  return to the player's hand; re-crewing happens at the warehouse too.
  **Crewed sales:** listing a warehoused vehicle **auto-releases its crew to
  the seller's hand** (listing is a warehouse act; crew sells separately as
  NPCs, account-bind rules apply). **Heavy rule (owner CONFIRMED):** the free buffer holds no L slot —
  heavy production (turret_heavy, cannon, tank_combined) **requires
  warehouse space** from unit #1: warehouses are mandatory infrastructure
  for heavy industry.
  **Impound (ally betrayal, round 6):** on ally-status loss (faction leave,
  whitelist removal, war declaration) foreign installed units enter
  **IMPOUND** — hold-fire, no orders, still occupying slots and consuming
  upkeep — then auto-uninstall to the guest's warehouse space or dockside
  escrow **72 h later**; under siege lock the clock starts when the lock
  lifts; off-siege the host may evict to impound at any time.
  **Gate-raid doctrine (round 6):** free-flight gives days of telescope
  warning, but a **Stargate raid arrives with 0–12 h warning** (exit
  scatter) — warehouse ground reserves (S 10 min / M 1 h / L 2 h) are the
  ONLY reactive defense there; L-hull ship reserves (6 h) may not make it,
  and once combat starts the siege lock freezes everything: the
  pre-installed garrison remains the true answer. Raids through YOUR OWN
  gate are deniable (toll whitelist is a hard gate); the exposure is nearby
  third-party gates.
  **Siege lock [round 5, extended]:** during an ACTIVE combat event at the
  planet, install, uninstall, warehouse in/out and dock deployments are all
  blocked — prepare before they arrive. Off-siege install concurrency: 3.
- **Sales (owner spec, CONFIRMED):** per market building, **ONE automated
  trade slot PER LEVEL (L1 = 1, L2 = 2, L3 = 3)** — each slot holds one item
  listing (spot buy-now OR timed auction) or one fungible trading pair.
  Market breadth costs buildings, levels and tiles.
  Continuous sales: no seller limit; the buyer is bound by physical loading.
  **Manual channel (always open):** any player **docked at a commerce dock**
  may browse **public** warehouses and send a manual offer at any price;
  resolution is manual between players. **Allies holding a share grant may
  browse public warehouses from orbit** (no dock consumed) [round 7].
  **Private warehouses:** content hidden, unusable as sales stock —
  strategic reserve, manual in/out only. **Public = advertisement AND leak:**
  anything sale-browsable is enemy-censusable — war reserves belong in
  private warehouses; the public/private split IS the strategic choice.
  **Anti-DoS docks [round 7]:** owner-configurable max grounded dwell,
  default 24 h, auto-undock-to-hover eviction (off-siege only); reserving
  1–2 docks for self is the intended floor. **Offer limits [round 7]:** max
  1 open offer per (buyer, item), 20 open offers/day/account, auto-expire
  48 h [TUNE].
- **Ground units**: no tiles (garrison slots — §10.1), upkeep 0.2 cells/day
  [TUNE]. **Building HP: 1 500/3 000/6 000 by level** [round 4b].

---

## 7. Resources & carriage

Master list per GAMEBOOK §24. Carriage:
- 1 container = 1 T of a single fungible OR 1 large item; partial tons still
  monopolize their container.
- Fungible stacks live in planet stock, ship containers, or market pools.
- Derived items AND ground units are entities with `location` (planet /
  garrison / ship slot / cargo / system escrow / NFT-locked); a ground unit
  in transit = 1 large item in 1 container.

---

## 8. Ships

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

**Probes** are their own crewless class [only crewless class in the game] —
**v3 implemented (2026-07-20/21)**: built at probe_pad for **15 ore +
10 silicon** [TUNE], **120 pc/day** (nothing catches the scout), real fuel:
**tank 70 u × 0.05 u/pc** (range 1 400 pc ≥ 2× the largest telescope +5 %),
hover burn **0.06 u/day** (≥3× leaner than the leanest hull; dry tank =
probe LOST, not stranded), **50 HP** hull, attackable. Born hovering
their homeworld with 25 % fuel (§8.1-v3 birth rule, natal star type);
**star scoop** ≤8 pc refills the tank for −10 HP. **Multi-fuel tank (W1)**:
separate stocks per chemistry, per-probe consumption order, ordered preburn.
Three levels, pad-level gated, surcosts stack [TUNE]: **L1** base (60 pc
arrival sky) · **L2** +20 ore +10 silicon — onboard L1 telescope (260 pc
continuous, swept even IN TRANSIT — W4 implemented) and HALF hover burn · **L3** +40 ore +25 silicon — L2 +
**tanker**: anchors to one of your hulls, BOTH stopped in openspace, and
pumps the receiver-engine's fuel at **20 u/game-hour** [TUNE], settled at
the edge (cancel = pro-rata); probe→probe forbidden; 1 anchored probe per
receiver (2 with the advanced-refueling accessory, W6); anchored pair =
valid target, attack 0. No cargo, no survival clock, no hijack
value. Each active pad permits five starts per rolling game day. Orders
issued by that world occupy the shared quota even if their probes have
left the system or been lost. See FLIGHT §§2, 9 and 12.

### 8.2 Upgrade effects (level 1 / level 2) [TUNE]
- Engine: speed ×1.15 / ×1.30; carries the fuel-tuning (§8.3)
- Armor: HP ×1.3 / ×1.6, weight +8% / +16%
- Fuel tank: tank ×1.5 / ×2.0
- OBS: accuracy ×1.2 / ×1.4, targeting range +25% / +50%
- Cargo (Cargo hulls): containers ×2 / ×3 (M: 6→12→18; L: 24→48→72)
- Weight penalty: `speedEff = speed × (1 − 0.15 × loadFrac)`,
  `burnEff = burn × (1 + 0.5 × loadFrac)`; loadFrac = carried/capacity + armor
  weight [TUNE].

### 8.3 Fuel × engine matrix [TUNE]
Each engine is **tuned** at install to one fuel chemistry:

| Tuning \ burning | cold | hot | gas |
|---|---|---|---|
| cold-tuned | 100% eff | 60% | 40% |
| hot-tuned | 60% | 100% | 55% |
| gas-tuned | 45% | 55% | 100% |

Efficiency divides the burn rate. Mixed tanks burn worst-first by default;
policy-configurable.

**v1 implemented (W2, 2026-07-21) — engines typed at build.** Every hull
except probes (multi-fuel, §8.1-v3) and the personal ship (no tank) has an
`engine_type` **frozen at build**. Default = the natal star's fuel type.
The shipyard carries an **engine tooling** (industry retool pattern:
recipe `engine_<type>`, 24 h retool [TUNE], all-Industrialist governance =
instant; NULL tooling = natal default) and every keel leaves the yard with
its current tooling; laying a keel for another engine requires a yard
tooled for it. Birth fuel (25 % of tank, §8.1-v3) is drawn in the ENGINE's
type. **Refuel and ship-to-ship transfers only accept the engine's fuel**;
a typed hull flies only on its own fuel type. The cross-chemistry
efficiency table above (off-diagonal burns) stays dormant: a typed hull
cannot load foreign fuel, and the diagonal of the matrix is 1.0.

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
Min crew: S 1, M 3, L 8 [TUNE]. NPCs bind permanently (canon). No crew ⇒
cannot fly (probes exempt — and *only* probes; no other crewless variant may
be defined via accessories).

### 8.6 Landing
Personal ship always; Combat-S anywhere; colony-fitted Civil-M/L on wild
worlds; **forced combat-landing** (Combat-M, defenses destroyed — §10.3);
everyone else needs a spaceport dock ≥ hull size. Landing wear: 1% armor per
landing [TUNE], waived where a Civic/civil-pilot governor sits.

### 8.7 Repair & rearm
Workshop repairs 5% HP/h × level mult (×1/×2/×4) [TUNE]; requires the hull
DOCKED on the planet; costs steel proportional to HP restored, payable in
**light OR heavy steel** (owner decision 2026-07-22): light first at
0.1 T/HP, heavy covers any shortfall at 0.05 T/HP [TUNE, owner 2026-07-25]; policy:
whom to serve (canon). Today the host pays this steel, even for a visitor. The
visitor will pay the host (EXCHANGE §12, BACKLOG O3.10). The Crusader never docks — its repair path is the
**fab_bay** active accessory (GEAR_CATALOG, W9e).

### 8.8 Accessories (workshop-crafted, politics-free)
- **Harvest rig** — 20 steelL + 5 crystal + 5 gold [TUNE]:
  `yield/day = R_max × (1 − d/d_max)²`, `hullDmg/day = D_max × max(0,(d_safe −
  d)/d_safe)²`; d_max 8 pc, d_safe 5 pc, R_max 120 u/day, D_max 80 HP/day
  [TUNE]. Draws down the star's hidden stock.
- **Junk collector** — 15 steelL + 5 silicon [TUNE]: 30 T junk/day.
- **Claim rig** — 25 steelL + 5 gold [TUNE]: claims ownerless hulls after 2 h
  proximity [TUNE].
- **Climate adaptation — MORPHIC HULL (W5, 2026-07-21 — supersedes the
  workshop accessory)** — `shield_hot` / `shield_cold` / `shield_radio`
  are no longer fitted items: the hull is molecularly REWRITTEN on the
  spot. **W9a (2026-07-22)** requires the removable `metamorphic_hull`
  accessory installed by default on hulls with accessory slots. Probes
  and personal craft have no such slot. Removing the lattice clears the
  active chemistry. Fabricating or refitting a lattice has its own cost.
  Morphing costs **time only** (24 h [TUNE]), needs no workshop, no
  resources, works at any stopped status (docked/hovering/idle/stranded);
  the hull is **held immobile** during the rewrite; **one chemistry
  active at a time** (finishing a morph clears the others; legacy
  multi-shield hulls are grandfathered until their first morph). Probes
  never morph (no shields — closeness to stars wears them, coherent with
  the scoop).
  **Rule (closes GAMEBOOK §27):** a ship landing on/hovering over a hot or
  cold planet, harvesting a poison deposit, or operating within 5 pc of a
  black hole or flaring star, without the matching adaptation, takes
  **deterministic hull wear 5 % max-HP/day pro-rated per tick** [TUNE] — a
  toll, never a kill nor a movement block. **Temperate worlds never require
  shields** (starters are temperate ⇒ no starter grief). Buildings never
  need shields (climate-adaptation art is cosmetic; canon: climate gates
  resources, not operation). Combat unaffected — environmental only.
- **Star climate fields (W5, 2026-07-21)** — every star radiates its
  climate into openspace over **0.5 × R_nova** [TUNE] (S 20 / M ~31.7 /
  L ~50.4 pc; field kind: hot→hot, cold→cold, gas→radio [interp]). A hull
  STOPPED in space inside an unmatched field wears +5 % max-HP/day per
  field (additive with the other sources above); docked hulls are exempt
  (the world's own climate already rules them [interp]). CROSSING a field in transit costs 5 % max-HP/day for the time spent inside, floored at 1 HP (a toll, never a kill). It is settled at each debris impact, at a turn and on arrival. The
  field disc is PUBLIC — visualized on star click (like the flare, a
  radius, never the stock).
- The terraform core is retired: a colony starts from a colonizer (§12).
- **Item pipeline (W6, 2026-07-21 — v1 implemented)**: accessories and
  upgrades are fabricated as NON-FUNGIBLE items (host building active:
  workshop for accessories, shipyard for engine/armor/fuel/obs, foundry
  for weapons; cost + hours [TUNE]) stored under the warehouses' ITEM
  balance (50 × level-mult — awakened), and installed on a WAREHOUSED
  hull (item consumed on order, install cost + 12 h [TUNE] immobilized;
  hull slots only, no slot rnd — canon). First accessory: **advanced
  refueling system** (2 anchored tanker probes, W3). Upgrades are items:
  a higher level installs DIRECTLY and replaces (the old one is not
  returned [TUNE-v1]); wired effects: engine speed ×1.15/×1.30, armor HP
  ×1.3/×1.6, tank ×1.5/×2.0; obs/weapon upgrades act in
  combat (COMBAT §2). Cargo grades and local orders: GEAR_CATALOG §4.1 (O2.28).

---

## 9. Movement, interception & the network

### 9.1 Free flight
Straight segment A→B at `speedEff`; burns `burnEff`/pc + idle rates when
loitering. Course changes any time (new segment from interpolated position).
A world within 1 pc of the line is a stop of at least one day [TUNE] (FLIGHT §29,
BACKLOG O2.47, not served).

### 9.2 Detection & interception
- **Telescope intel** (canon): L1 heading; L2 + destination estimate; L3 +
  full loadout manifest **and junk-dump / star-harvest attribution** in scope
  [TUNE].
- **Attack radius:** attack-postured ship projects `r_engage = 3 pc × OBS
  range mult` [TUNE]. Tick worker solves segment-circle intersection per
  spatial bucket (grid hash 64 pc [TUNE]); crossing schedules a combat event.
- **Disengage rules [TUNE, v0.3; COMBAT §3 prevails]:** engagements have an **initiator** — the
  first ship to schedule a hostile event in the group; ships responding under
  defensive policies are non-initiators.
  - Only the **non-initiator** may disengage; the initiator is locked in for
    20 rounds (commitment — no zero-cost hit-and-run).
  - Non-initiator escape round = `ceil(3 × attackerSpeedEff /
    victimSpeedEff)`, capped at 8: fast ships slip away in 3, heavy loaded
    haulers need armor to survive to their escape round. Armor + speed
    *together* decide who gets away — canon's risk/reward on cargo weight.
  - **No disengage against structures** (turrets/garrisons have speed 0 and
    fight while a hostile is in range — no siege-salami).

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
  slots by level (L1=1, L2=2, L3=3)** [round 4b — no 40-heavy unbreakable
  turtles]. **"Atmospheric ship" = hovering over, landed on, or force-landing
  at the planet.** Turrets & cannons fire on hovering ships at full ATK;
  tank_antiair & tank_combined fire on atmospheric ships (AA ×1.5);
  tank_ground fires on landed/force-landing only. Ground units are **placed
  on the planet view like buildings** (3D models) but
  occupy **no tile** — placement is visual, the slot cap is the limit.

### 10.2 Resolution (at arrival — canon)
Simultaneous rounds, 60 game seconds each. One eligible vessel fires per side
(COMBAT §12, owner 2026-12-24):
```
dmg_to_B = max(0, ATK_A × (1 − mit_B)); armor_B −= dmg_to_B  (and vice versa)
```
0 HP ⇒ destroyed ⇒ **space junk** (canon): junk mass = **15%** build-mass,
cargo salvage **15%** [TUNE — piracy is a profession, not a printing press].
**Buildings are untargetable by a2g while the planet's garrison > 0**, and
building HP is **1 500/3 000/6 000** by level [round 4b ×10 — razing an
undefended world is an hours-long commitment, not minutes]. The initiator
may withdraw after the 20-round lock expires by leaving weapons range.
Survivor keeps damage. Both-zero: both die. Fleets:
policy targeting (focus-fire default); a2a hits ships, a2g hits ground/
buildings (HP §6) only (canon).

### 10.3 Defenselessness, hijack & conquest
- **Defenseless** = no operational weapons/turrets, or no fuel to respond
  (canon).
- **Hijack (ship):** Combat ship within 0.5 pc of a defenseless ship for
  **2 h** claims it + cargo (canon). Crewed, fueled ships are immune.
- **Conquest (planet):** destroy turrets/garrison + orbital defenders →
  **forced combat-landing** (Combat-M; no dock needed once defenses are
  dead) → hold 24 h [TUNE] → ownership transfers: buildings & population
  stay, **planet-bound governors transfer with the world** (§4.1), ship/
  building-bound NPCs die with their hosts (canon), stock plunder **25%** —
  **warehoused unit/derived ITEMS count as stock** (conqueror takes
  floor(25%) by census value, deterministic pick) and **installed units are
  captured with the world**
  [TUNE]. Starter-only-planet exemption (§2.2). **Fresh colonies carry a
  14-day grace: no conquest and no a2g bombardment of their buildings**
  (blockade and tolls remain legal — siege the cradle, don't burn it) [TUNE].
- **Personal ship** unattackable/unhijackable everywhere (canon).
- **Escort rule of thumb (round 5):** one armored hovering Combat-M trades
  ~1:1 with a raider bird; two escorts beat one raider — orbit defense is
  affordable protection for production-less worlds (upkeep from own stock).

### 10.4 Junk fields
Dump/kill drops junk at site: hazard **15 HP per 30 T** in a 0.5 pc cell,
**max 1 field per cell**, **decay 10%/day**, dump limit 5/day/ship [TUNE];
attribution readable at telescope L3; **no-dump zone: 50 pc around any
only-planet starter** [TUNE]. Black holes accept dumps with zero consequence
(canon). Collectable (§8.8).

---

## 11. Economy

### 11.1 Markets (physical, canon)
A market trades **only stock physically on its planet**. Owner configures:
pairs, rate mode (fixed | AMM), absolute & daily limits, whitelist (canon).
Landing rights gate access. Fixed-rate re-pricing ≤ 1/min [TUNE].

### 11.2 AMM & liquidity (the no-currency answer)
- **Star-fuel is accepted in payment everywhere**, at the rate of each world,
  with a proposed fair value (EXCHANGE §11, BACKLOG O3.8, not served). It is
  sold only as a pair of a market.
- **Pool = one market trade SLOT = ONE pair** (owner canon — slots = market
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
- **Fees (basis points, never ambiguous): 25 bp/leg to LPs + 25 bp house cut** to the market owner [TUNE — house cut raised in round 4a so T3 commerce buildings pay back]. Market L3 lowers the **LP leg** to 20 bp.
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
  escrowed items return to planet stock BEFORE plunder is computed** [round
  5b — no 1%-bond vault against the 25% plunder].
- Planet listings display tiles, deposits (surveyed level), **and the
  effective governance mask** (§4.1).

### 11.4 Recruitment pods (loot boxes)
- Main interface; pay in **any resource**; price recomputed 4×/day [TUNE] AND
  **purchases count into supply immediately** (price impact within the
  window):
  `price_r = max(5, B × (S_r / S̄)^0.7)`, B = 40 [TUNE], S̄ = **trimmed
  supply-weighted mean** (not median) [TUNE].
- Cap: **10 pods/day/account**; **no pods for accounts < 45 game days** (owner,
  2026-12-25; the game still counts real days, BACKLOG O6.54).
- Contents: **1 NPC** (canon). Rarity: Common 62 / Uncommon 24 / Rare 10 /
  Epic 3.4 / Legendary 0.6 (%) [TUNE]; role uniform; people 60/30/10
  human/Forged/Vess [TUNE]. Governor-grade = Rare+. Bonuses +4%/tier [TUNE].
- **Individual stat rolls (owner canon):** each NPC rolls its
  archetype-relevant stat boosts **individually at pod-opening** (seeded
  generation-moment RNG, §1): boost = rarity-tier baseline × **U(0.5, 1.5)**
  per stat [TUNE] — two Rare pilots are never equal; pods gamble on quality
  as well as role/rarity.
- **Pod-sourced NPCs are account-bound for 60 days** (no trade, auction, or
  NFT mint until aged) [TUNE] — recruitment is a sink, not a mint. **Host
  transfers inherit the strictest account-bind of any bound NPC** (no
  laundering an NPC by auctioning the ship it's bound to).

### 11.5 Global supply census
4×/day aggregation over planet stocks + cargo + pools + escrow → per-resource
totals; drives pod pricing; published in-game ("market census").
**Publication = GLOBAL totals only — per-planet/per-warehouse breakdowns are
never published**; private-warehouse contents count in server-side value
computations (plunder, bonds) but are never enumerated to other players.

---

## 12. Colonization & planet trading

**Colonize (mid-game, canon):**
1. Prereqs (owner reform 2026-07-24 — replaces colony fitting): unlock
   `colony_program` (T3, never masked) **and** build an **active spaceport L1**
   (never masked, §5) on a world you own → the world mints its **first colonizer
   accessory free**, once ever (persisted flag `bodies.free_colonizer_granted`;
   no re-grant on demolish/rebuild, and a conquered world keeps the spent flag —
   "that's life"). Further colonizers are crafted at the spaceport for a
   **basics-only, deposit-biased** cost (§6). Carry the colonizer on a
   Civil-**M or L** hull (it is an item; a Civil hull also carries the pax).
   **No workshop L2, no terraform core, no fitting fee** — the chain is politics-
   and DNA-free by construction.
2. Load the **colonizer accessory** + an explicit **C/A/S manifest totalling
   ≥ 200 settlers** [TUNE] + seed stock (≥ 30 T food, 30 T water). The seed
   stock is taken from the departure world and lost with the ship. Nothing is
   created on arrival (decided 2026-12-25, BACKLOG O2.37, not served yet). Counts are
   bounded by the origin cohorts, but there is no moral/workforce guard;
   departing actives reduce assigned jobs pro rata.
3. Fly to an **uninhabited planet**; land (colony ships land wild — canon);
   72 h establishment [TUNE]; planet becomes yours: tiles/DNA roll from seed,
   population/pyramid equals the delivered C/A/S manifest exactly, the
   **colonizer accessory is consumed**, and the hull converts into `depot` +
   `spaceport_S` (the ship is spent) [TUNE].
4. Settler-risk per §3.2 (civil pilots matter). If the colonizer is lost with
   its ship en route, the origin world simply crafts another (a lost accessory
   never bricks a planet — the free-first rule guarantees the bootstrap, paid
   crafting guarantees recovery).

**Planet trading (canon):** planets list like any non-fungible. Ownership
transfers; **bound governors transfer with the world**; population stays;
listings disclose the governance mask (§11.3).

---

## 13. Artificial planets (endgame)

- Prereq: `artificial_planet_yard` (T5) + Industrialist governance.
- Cost: **15 000 steelH + 8 000 cells + 2 000 crystals + 10 derived cores**;
  build 60 days [TUNE]. The derived cores are stored colony modules. The hull is
  placed at any free position, 1 pc from any other body. The present release
  limits it to the parent world's own observation disc (ARTIFICIAL_WORLDS §2,
  BACKLOG O5.21).
- Result: planet-entity, size M, quality C fixed, **no deposits, no climate
  crystals** (canon), popCap ×0.8 of natural M, tiles 8–12, **integral
  Stargate** (endpoint; moves with it) [TUNE].
- **Mobility:** 0.5 pc/day, burns 200 cells/day under way [TUNE]. Docked/
  garrisoned assets move with it.
- Attackable and conquerable like a planet (GAME_BOOK §27, settled).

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
  is a deed, not a bunker — and wars rewrite deeds.* [TUNE — revisit for the
  v2 on-chain UX.]
- **Burn:** relayer observes → asset rematerializes at its recorded location,
  live (canon). **Burned assets credit only the minting account for 60 days**
  [TUNE]; **no minting for accounts < 45 days** (§2.2) — the bridge is a
  vault, not a teleporter.
- **Repeatable export** (owner, 2026-12-25): once burned, an asset may be
  extracted again with a new packing window and a new token. The former token
  stays void, so two live tokens never name the same asset. The 60 days of the
  minter restriction run again from each mint.
- **Maker's share** (owner, 2026-12-25): each resale of the token pays
  **5 %** [TUNE] to the account that made the asset. The share is written in the
  token by the standard royalty interface (ERC-2981). A marketplace may ignore
  it, which the game says before the export. No maker, no share: discovered
  worlds, recruited characters. BACKLOG O5.24.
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

---

## 16. Monetization (fiat only — canon)

- €2.99 one random planet / €9.99 pack of 5 (canon). Stripe. Minted near
  buyer via §2.2 generator.
- **Premium floors:** +€2 ⇒ quality ≥ E, +€5 ⇒ ≥ D, +€10 ⇒ ≥ C [TUNE],
  applied as a **clamp** (a below-floor roll becomes exactly the floor —
  A/B odds never rise above their base rates). **A/B never purchasable** —
  top grades stay luck (recovered rule).
- No other real-money surface. Ever. (Canon.)
- **Supply monitor:** each purchased planet injects deposits; if sales volume
  pushes the cells-inflation target (§19), the generator's regional deposit
  budget would throttle new-planet richness. Only the monitor exists: neither the
  trigger nor the reduction is defined, and nothing reduces a purchase today.

---

## 17. Player journeys (expected behavior)

**First hour:** spawn (350 people on the stable pyramid, under early job
capacity and protected by colony grace; fuel in store and an empty
hauler to fill; a pilot on the roster) → telescope (600 pc when maxed — the guaranteed neighbor shell is
visible) → probe the ≤60 pc uninhabited worlds → mine/farm → the efficiency
lesson (UI: "mine at 34% — assign workforce"). Session-one takeaways: tilted
bell + finite deposits + *someone is out there*. Until ore comes in, an order
that leaves less ore than the first ore mine costs says so before the click.
It stays possible.

**First contact (< 3 days; first physical trade ~7–8 days median):** scope
finds a banner → ping → ping-back → chat → share → first trade (Cargo-S,
240 pc fuel range, 336 pc survival ceiling — carry a container of fuel or
refuel at the neighbor for the return leg; the trip is real but safe if
planned). Traders open, warlords stalk, hermits go dark: all valid.

**The trade loop (mid):** scripted Cargo-M: "load steel at A → gate to B (pay
toll) → sell vs cells → buy Glace → home → refuel < 30%" + Combat-M escort
policy "engage whatever engages the convoy" — the old gamebook's freighter
#296/fighter #552, now first-class.

**The colonization arc (mid):** probe/lab surveys (DNA branches, deposits,
quality) → build a spaceport → its **free first colonizer** (colony_program
unlocked) → settler run (civil pilot!) → establish → the new world's DNA forces
a *different* specialization → intra-empire logistics begin.

**War (mid-late):** L3 intel (manifests, junk/harvest attribution) → toll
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
  mintable; 50 pc junk-free zone.
- New accounts: no pods/mint < 45 d; can't be engaged < 14 d unless they fire
  first (shield **voids beyond 100 pc of own starter or on inter-account
  transfer**); receive-cap 100 T/day for 14 d [TUNE].
- Burn-to-minter-only 60 d (bridge ≠ transfer channel).
- No teleporting value (canon co-location) — escrow is the sole, system-held
  exception.
- Rate limits: pings 20/day; fixed-price re-pricing 1/min; pods 10/day; junk
  dumps 5/day/ship.
- Toll gouging & area denial are legal politics; decay + scatter + no-dump
  zones keep them tactics, not prisons.
- Supernova play: flares below 5% + L3 harvest attribution = restraint is
  player-enforceable.

---

## 19. Balance targets

- Time-to-first-contact (median active): **< 3 days**; first physical trade:
  **< 8 days** [TARGET — v0.3: honest vs the 150–240 pc shell geometry]
- Second planet without paying (colonize or trade): **30–45 days** [TARGET,
  missed: 51.97 to 61.87 days measured, BALANCE_LOG rounds 30 and 31,
  BACKLOG O6.49]
- Small-planet build-out ~2 weeks; large ~2 months [TARGET]
- Cells inflation within ±20% of population growth [TARGET]
- Piracy-vs-hauling ROI at chokepoints: **2–3×** (profession, not dominant
  strategy) [TARGET]
- No strategy > 60% win-share in sim cohorts [TARGET]
- New-player 7-day retention path never blocked by another player [HARD]

*Findings & patch history: `docs/BALANCE_LOG.md`.*
