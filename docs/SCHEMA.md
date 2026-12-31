<!-- @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/SCHEMA.md §173 | docs/BALANCE_LOG.md Round 92 -->
<!-- @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.233 | docs/MANUAL_PLAN.md §10.211 -->
<!-- @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 -->
<!-- @spec docs/BACKLOG.md#O5-45 | docs/DAT.md §14.192 | docs/SCHEMA.md §171 -->
<!-- @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/SCHEMA.md §166 -->
<!-- @spec docs/BACKLOG.md#O5-46 | docs/DAT.md §14.194 | docs/DESIGN_GUIDE.md §6.0 -->
<!-- @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/SCHEMA.md §165 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 -->
<!-- @spec docs/BACKLOG.md#O5-44 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 | docs/SCHEMA.md §167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 -->
<!-- @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DAT.md §14.193 | docs/SCHEMA.md §169 -->
<!-- @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 -->
<!-- @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/SCHEMA.md §175 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 -->
<!-- @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/SCHEMA.md §162 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 -->
<!-- @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 -->
<!-- @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 | docs/SCHEMA.md §160 -->
<!-- @spec docs/BACKLOG.md#O5-38 | docs/SCHEMA.md §156 | docs/DAT.md §14.173 | docs/DESIGN_GUIDE.md §3.4.1 -->
<!-- @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/SCHEMA.md §157 | docs/DESIGN_SYSTEM_APP.md §14.175 -->
<!-- @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 | docs/MANUAL_PLAN.md §10.146 -->
<!-- @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 -->
<!-- @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/SCHEMA.md §153 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 -->
<!-- @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 -->
<!-- @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/MANUAL_PLAN.md §10.137 -->
<!-- @spec docs/BACKLOG.md#O2-51 | docs/GAME_BOOK.md §12 -->
# SCHEMA — PostgreSQL authoritative schema (ATG)

> Source of truth for the applied schema: `game/packages/server/migrations/`
> (SQL, versioned, transactional). This document explains the design, the
> conventions and the reasons, and changes in the same commit as any
> migration (CLAUDE.md §24). Aggregate overview: `docs/DAT.md` §3.

## Conventions

- **Lazy quantities `(value, rate, t0)`** (DG §1): every continuous quantity
  is stored as `(amount, rate_per_day, as_of)` and evaluated on read with
  `evalLazy` (`server/src/sim/lazy.ts`). The tick worker only materializes
  at event boundaries (`rebase`). API and worker share the same code — the
  determinism guarantee is structural (single implementation, single V8).
- **Event queue** (`events`): priority is `(due_at, id)`. Consumers take the
  timeline lock (727002) per transaction and claim the next row with
  `FOR UPDATE`. Re-read after each handler. Handlers are idempotent
  (at-least-once semantics on crash-resume).
- **Generation randomness** is never stored as state: bodies carry a `seed`
  (text) and every roll derives from it deterministically (`@atg/shared`
  `SeededStream`) — tech DNA is *recomputed*, never persisted (GB §18).
- **Hidden information stays server-side**: `bodies.star_fuel_stock` is
  never exposed by any API (GB §22 — no gauge; only the flare is public, never its threshold). The contents of a private warehouse follow the same rule.
- Quantities are `double precision` (tons/units); money does not exist.

## Tables (001_baseline)

| Table | Purpose | Notes |
|---|---|---|
| `players` | account, politics archetype | politics = personal-ship identity (GB §21) |
| `sessions` | server-side auth sessions | token stored hashed |
| `bodies` | planets, stars, black holes | planet: size/climate/quality/tiles/owner/total population + pyramid (`pop_children`/`pop_seniors`, actives derived, DG §3.2-v2), its Forged and Vess by age class (`peoples`, §120), illness, `clock_deadlines` (death clocks, fixed dates), `demo_counters` (deaths and departures per age, read by intel); star: class/fuel_type/hidden stock/`r_nova`; spatial index on 64 pc grid (DG §9.2) |
| `deposits` | finite per-planet deposits | lazy `(amount_t, rate_t_per_day, as_of)`; dry-forever at 0 (GB §3) |
| `planet_stock` | ready fungible stock per planet | lazy; capped by base allowance + depots (DG §3.3b) at evaluation |
| `buildings` | placed instances | `status ∈ constructing/active/demolishing`, `completes_at`; one tile per building (`UNIQUE(body_id, tile_index)`) except tile-free `probe_pad`; `recipe` for industry, `run_pct`, `workforce` |
| `tech_unlocks` | per-planet unlocked nodes | unlock = permanent knowledge (GB §18) |
| `npcs` | characters | people/role/rarity + individual `stat_rolls` (GB §12), binding host, account-bind timer |
| `ships` | hulls incl. personal & probe | tanks/survival/cargo as jsonb; missions: 002 |
| `events` | simulation event queue | partial index on unprocessed |
| `schema_migrations` | migration ledger | managed by the runner |

## 002_ship_missions (free flight, GB §6)

`ships` gains mission columns — one straight segment per flight, position
derived lazily at read time (pure interpolation, nothing ticks per frame):
`origin_x/y`, `dest_x/y`, `dest_body_id`, `departed_at`, `arrives_at`,
`speed_pc_per_day`; status gains `idle` (stopped in the void — distinct
from `stranded` = out of fuel). Partial index `ships_transit (arrives_at)
WHERE status='transit'` feeds the arrival scheduler.

## 003_pings_channels (the Silence protocol, GB §5)

| Table | Purpose | Notes |
|---|---|---|
| `pings` | hails (contact requests) | `status ∈ sent/answered/ignored`; partial index on pending per recipient; `(from_player, created_at)` index backs the daily quota |
| `channels` | 1↔1 conversation, opened by ping-back only | canonical pair: `CHECK (player_a < player_b)` + `UNIQUE` — one channel per couple regardless of who answered |
| `messages` | channel messages | `bigserial` id = stable ordering; `CHECK char_length(body) BETWEEN 1 AND 2000` mirrors `normalizeMessageBody` |

No unilateral contact exists at the schema level: nothing references a
channel except through the canonical pair, and the only writer of
`channels` is the ping-back service path.

## 004_landing_cargo (landing & carriage, GB §9 / DG §7)

- `ships.hover_body_id` — arrival keeps the body under the hull; landing
  is an explicit command (`docked` ⇄ `hovering` moves the reference
  between `docked_body_id` and `hover_body_id`; departure clears both).
- `buildings.config jsonb` — per-building configuration: spaceport landing
  policy (`{"landing": "self"|"everyone"}`, default self, extended by 044),
  market slots (005). Cargo sits in `ships.cargo` (jsonb, tons per
  resource, 001). Capacity is enforced in code via `containersUsed`
  (1 container = 1 T of one fungible, partial tons monopolize — DG §7).
- `buildings.config.worksMs` (O1.81) — real length in ms of the works under
  way, written with `completes_at` and removed at their end. The served start
  is `completes_at` minus this length. Absent on works opened before it: the
  length of the rule is used. `buildings.config.worksFrom` — built share, 0 to
  1, when the demolition was ordered. No migration. DAT §14.142.

## 005_market_trades (fixed-rate market L1, GB §9/§13)

`trades` — append-only journal of executed swaps (`market_building_id`,
`slot_index`, trader, gave/got resource+tons). Slot configuration lives in
`buildings.config.slots` (jsonb from 004): a slot is DIRECTIONAL (market
buys `give`, pays `get` at the posted rate — the rate IS the price, no
separate fee in fixed mode [TUNE-v1]). Daily/absolute slot limits are
enforced by summing this journal (`trades_slot_day` index); physicality is
code-enforced: trader's ship must be docked on the market's planet, cargo
containers and planet storage cap both checked, planet pays only from
evaluated stock.

## 006_innate_trading (merchant-world hospitality, GB §9)

- `bodies.config jsonb` — per-body configuration; the innate offers
  of a merchant world (`innateOffers`: sell/want/price/keepFloorT). Offers
  are stored data but only SERVED while governance stays all-mercantile
  (re-checked at read and trade time).
- `trades.market_building_id` becomes nullable: innate trades journal with
  a NULL building and `slot_index = -1`, so that every trade flow feeds the
  same ledger.

## 007_colonization (settlers & the second planet, GB §19/§12, DG §3.2/§12)

- `ships.settlers int` (CHECK ≥ 0), `ships.settlers_origin_body_id uuid
  REFERENCES bodies` (one origin per load — the toll is a property of the
  ROUTE). `ships.colony_kit boolean` is no longer read: see 041.
- `ships.status` gains `'colonizing'` (establishment window; the hull is
  consumed by the `colony_established` event).
- `settler_routes` — deterministic-toll accumulator per (origin, dest)
  pair: `loss_carry` (CHECK 0 ≤ x < 1) carries the fractional expectation
  so sub-20 cohorts still pay over time (DG §3.2, "no free sub-20
  cohorts"). Expectation is quantized to 1e-9 in code before flooring —
  the toll must not depend on IEEE dust.

## 008_hover_drain (loitering drains & stranding, GB §7/§13, DG §3.5)

- `ships.fuel_rate_u_per_day` + `ships.fuel_as_of` — the tank becomes a
  LAZY quantity (amount stays in `ships.fuel` jsonb):
  hovering/idle hulls burn 0.2/0.4/0.8 u/day (S/M/L [TUNE]) continuously.
  Hovering over your OWN world drains the planet's `fuel_<type>` stock
  instead (GB §7 — resupply round-trips), computed inside the planet's
  rate rebase; the ship's tank is then frozen (rate 0).
- `ships_hover` index — aggregating an owner's hovering hulls per body at
  rebase time.
- Edge event `ship_fuel_out` (events table, no schema change): purge +
  reschedule on every tank rebase (same pattern as `stock_edge`); firing
  with an empty tank flips the hull to `stranded` (status of
  001). Recovery paths: `refuel` from an owned world below, or
  ship-to-ship `transfer-fuel` within 1 pc [TUNE-GAP].

## 009_census (global supply census, GB §13, DG §11.5)

- `census_snapshots` — per-resource totals taken CENSUS_PER_DAY times a
  game day [TUNE] by the recurring `census_run` event (no cron; the
  worker re-seeds the chain at boot, idempotent). `totals` keeps the
  per-source breakdown (planet stock vs ship cargo) INTERNAL — for
  debugging and future server-side valuations (plunder, bonds); the API
  publishes `totalT` only, never any breakdown. `meta.sources` records
  which sources were counted.

## 010_pods (recruitment pods, GB §12/§13, DG §11.4)

- `pod_openings` — append-only journal of pod purchases: enforces the
  daily cap (10/account [TUNE]) and feeds the IMMEDIATE price impact
  (tons paid since the last census snapshot are subtracted from S_r
  before pricing). The rolled NPC lands in `npcs` with
  `account_bound_until` = opening + 60 days [TUNE] (column of
  001) — recruitment is a sink, not a mint.

The authenticated pricing projection also carries the current player's
age-gate status (`eligible`, minimum age and ISO unlock date). It is a UI aid,
not authorization: `POST /pods/open` rechecks the locked player row at the
exact command time.

## 011_docks (spaceport dock counts & dwell eviction, GB §9/§14, DG §5.1/§8.6)

- `ships.docked_at timestamptz` — timestamp of the LAST landing. The
  `dock_eviction` event carries `landedAtMs` and only evicts when
  `docked_at` still matches: undock + re-land reschedules its own
  eviction and silently expires the old one (idempotence guard). Also
  feeds the UI ("docked since"). Backfilled to `now()` for hulls already
  docked at migration time (display-only approximation — no retroactive
  eviction exists for them). Dock capacity itself needs no schema:
  counts derive from active spaceport levels, per-port `dwellHours` /
  `reservedForSelf` live in `buildings.config` (jsonb, 004 pattern).

## 012_manual_offers (manual trade channel, GB §9 / DG §6 round 7)

- `manual_offers` — buyer's manual purchase offers on a world's browsable
  stock: pins the buyer's DOCKED ship (`ship_id`) so acceptance settles
  physically (planet stock ↔ that ship's cargo, still docked); status
  lifecycle open → accepted/declined/expired/cancelled, `expires_at` =
  created + 48 REAL hours [TUNE] (lazy sweep on read — no event needed,
  expiry has no side effects). Partial index on open offers per body
  (seller inbox), (buyer, created_at) index for the 20/24 h creation
  window. Warehouse public/private visibility lives in `buildings.config`
  (004 pattern) — no dedicated schema.

## 013_retool (industry retooling, DG §5.1)

- `buildings.status` gains `retooling`: production pauses while the new
  recipe (written immediately) awaits `retool_complete`; the rebase only
  counts ACTIVE industries, so no other schema is needed. The
  last instant switch belongs to the world (`bodies.config.lastInstantRetoolMs`,
  real milliseconds since the epoch). A later mark in `buildings.config`
  counts too and survives removal of that building (DAT §14.157).

## 014_survival (death clocks & derelict, GB §6 / DG §3.5)

- `ships.owner_id` is NULLABLE: survival-out STRIPS ownership — a
  derelict is an ownerless salvageable wreck.
- `ships.survival` with `survival_as_of`: lazy reserves of the crew. Migration 116 gives them their present shape.
- `ships.flee_armed boolean DEFAULT true`: the anti-extortion
  auto-flee-home policy (DG §3.5), disarmable per ship.

## 015_harvest.sql

- `ships.harvest_rig boolean NOT NULL DEFAULT false` — effect flag of the
  mounted accessory (034).
- `ships.harvesting_star_id uuid REFERENCES bodies(id)` — harvest in progress
  (partial index `ships_harvesting`).
- `bodies.star_fuel_rate_u_per_day / star_fuel_as_of` — LAZY star stock
  (sum of the harvesters' yields).
- `bodies.star_fuel_initial` — HIDDEN initial stock. The flare threshold is a share of it, per star (§118).

## 016_wear.sql

- `ships.hull_hp / hull_wear_hp_per_day / hull_as_of` — LAZY hull HP
  (NULL = new hull; wear stops at 1 HP, only the daily wear of debris, §169,
  goes further).
- `ships.shield_hot / shield_cold / shield_radio` — active climate shield.

## 017_junk.sql

- `junk_fields` — one field per CELL of 0.5 pc (UNIQUE cell_x, cell_y),
  mass decaying exponentially at 1.5 %/day (amount_t + as_of, evaluated on
  read, §169).
- `ships.junk_collector` — effect flag of the accessory.
- `ships.last_junk_scoop` — cooldown of the scoop (24 game hours).

## 018_claim.sql

- `ships.claim_rig` — effect flag of the accessory (claims wrecks).
- `ships.claiming_target_id` — wreck being claimed (ON DELETE SET NULL, so
  an annihilated target falls back cleanly).

## 019_stargates.sql

- `stargates` — UNIQUE pair of endpoints (CASCADE on a deleted row). An
  annihilated endpoint keeps its row and its position: the active gate stays
  as a one-way exit, a gate under construction and a gate without a living
  world are deleted (DESIGN_GUIDE §9.3). Status building/active, toll
  (resource + amount), timestamp per direction (capacity 1/tick/direction).

## 020_stargate_proposals.sql

- `stargate_proposals` — 50/50 consent (canon): pinned proposal
  (open/accepted/declined/cancelled/expired), TTL of 48 real hours swept
  lazily. Acceptance creates the gate and the works of the two ends (§154).

## 021_auto_trade.sql

- `ships.auto_trade (jsonb)` — auto-trade rules of the foreign hover
  ({resource, belowT, buyT} × 3 max [TUNE-v1]), evaluated lazily by the
  `auto_trade_check` event.

## 022_pop_v2.sql

- `bodies.pop_children` / `pop_seniors` split the total `population`. Actives
  are derived. The backfill applies the stationary pyramid.
- `clock_deadlines` holds the fixed water and food dates, `demo_counters` the
  cumulated C/A/S deaths and departures for intel.

## 023_pop_v2_unemployment.sql

- `bodies.unemp_over_days` accumulates the consecutive days above the
  tolerance of unemployment before the waves of deaths.

## 024_pop_v2_settler_categories.sql

- `ships.settlers_children/actives/seniors` hold the manifest. The constraint
  `ships_settler_manifest_total` keeps their sum equal to `settlers`. The
  backfill places earlier settlers among the actives.

## 025_telescope_tile.sql (unique surface telescope, owner decision, 2026-07-20)

- Existing single telescope rows receive the lowest available surface tile,
  deterministically. The migration aborts with an explicit diagnostic if a
  legacy planet has multiple telescopes or no free tile; it never deletes a
  player asset, expands a planet or chooses silently between duplicates.
- A partial unique index enforces one telescope per body. A tile-contract
  check makes `probe_pad` the only building allowed to keep `tile_index NULL`;
  all telescope and ordinary-building writes require a tile.
- Rollback is manual and preproduction-only: drop the index/check and set
  telescope tile indices back to NULL. That loses chosen board positions, so
  no automatic down migration can be lossless.

## 026–040. Flight, equipment and fabrication

Each row gives the change of one migration. Later migrations extend some
of the initial constraints. See FLIGHT §§8–14 and MASTER_PLAN W1–W9.

| Migration | Data and invariants |
|---|---|
| 026_probe_levels.sql | Adds `ships.probe_level`, required and defaulting to 1. Initially accepts 1 and 2. Migration 029 widens that set. |
| 027_probe_fuel_order.sql | Nullable `ships.fuel_order` JSONB. A missing order uses the default consumption sequence. The quantities stay in `fuel`. |
| 028_engine_types.sql | Nullable `ships.engine_type` accepts cold, hot or gas. For hulls other than probes and personal craft, prefer an existing positive fuel, then a present fuel key, then cold. |
| 029_probe_l3_transfer.sql | Accepts levels 1, 2 and 3. Records `transfer_target_id` (self-reference cleared on deletion with a partial index for non-null targets), `transfer_fuel_type`, `transfer_units` and `transfer_started_at`. An interrupted transfer uses that start instant. |
| 030_star_fields_morph.sql | `morphing_shield` is the pending hot, cold or radio chemistry. `morph_started_at` marks the start of the rewrite. Both can be absent. |
| 031_gear_items.sql | Each `planet_items` UUID identifies a physical unit with body, item key and creation time. The body reference cascades on deletion and has an index. Ship accessories start as an empty JSON array and upgrades as an empty JSON object. `installing_item` and `install_started_at` describe work in progress. |
| 032_work_orders.sql | Each planetary order identifies a ship or item job with JSONB payload and cost, steps completed (0), total steps (20), running or starved status and creation time. Factory and time form an index. Removing the factory clears the reference. Deleting the parent world cascades. See 038 and 040. |
| 033_crusader.sql | Adds nullable `crusader_stock`, `crusader_pop` and `crusader_infra` JSONB. Deleting the lead ship clears `follow_ship_id`. Berthed or stored large combat craft with a known berth return to hover at that body and lose their berth timestamps. |
| 034_rigs_as_accessories.sql | Merges existing harvest, junk and claim fittings into the accessory array, retaining other entries and removing duplicates on affected hulls. The effect flags of 015, 017 and 018 stay. |
| 035_metamorphic_hull.sql | Adds a single `metamorphic_hull` where missing on hulls with slots. Excludes personal craft and probes. Removal and subsequent refitting are player decisions. |
| 036_conversions.sql | Each ship gets a non-null `conversions` JSONB object, empty until a conversion is recorded. |
| 037_deep_scan_intel.sql | `player_body_intel` keeps a tier from 1 to 4 and its grant time per player and body. Both references cascade on deletion. The pair is the primary key. |
| 038_crusader_fabrication.sql | Work orders may identify a ship instead of a world. The database requires at least one of `body_id` or `ship_id`. The service treats an order with a ship as onboard work. This reference cascades on deletion and is indexed with creation time. `ships.crusader_items` is nullable JSONB. |
| 039_item_cargo.sql | `ships.item_cargo` is a non-null JSONB array, initially empty. Each occurrence represents one transported item. Cargo and onboard fabrication stock are separate. |
| 040_building_work_orders.sql | Extends `work_orders.kind` to ship, item and building. Orders keep their existing costs, progress and host. |

The migration runner records file names. Restore a verified development
backup to recover exact prior berths, fitting duplicates, balances and
work in progress. Deleting columns cannot reconstruct those records.

## 041_colony_reform (anti-soft-lock colonizer, GB §18/§19.3/§12, DG §5/§6/§12, owner decision 2026-07-24)

- `bodies.free_colonizer_granted boolean NOT NULL DEFAULT false` — the persisted
  once-ever flag. Set true when the world is first granted its **free colonizer
  accessory** (active spaceport L1 + `colony_program` unlocked). A demolish/
  rebuild never re-grants; the flag **rides with the world through ownership
  transfer** (conquest/trade), so a conquered world that already spent its free
  colonizer receives no new one. Down: `ALTER TABLE bodies DROP COLUMN
  free_colonizer_granted`.
- **No other schema change.**
  - `spaceport_S` is in the **never-seed-masked** set in `techtree.ts`. DNA is a
    pure function of `(DAG, seed)` recomputed at read time, with no stored tree.
  - The **colonizer accessory** is an item key of the `@atg/shared` catalog,
    carried in `ships.item_cargo` (039) and held in `planet_items` (031).
  - The **spaceport colonizer recipe** (producer `spaceport`, minLevel 1,
    basics-only deposit-biased cost) lives in `recipes.ts`.
  - Colonize eligibility checks that the hull carries a colonizer accessory.
    The column `ships.colony_kit` (007) stays in place, unread.
- **Development data.** On a simulated development database, a world with an
  active spaceport mints one free colonizer on the next grant check.

## Rollback

Development-only baseline: rollback = `pnpm resetDb` (drop volume, re-migrate,
re-seed). Once staging/production exist, each migration must ship its
documented down-path or an explicit "irreversible" statement
(`docs/PROD_MIGRATIONS.md`). Migration 025's specific non-lossless board-position
rollback is documented in its own section above.

## O3–O4. Protection, diplomacy, exchange and combat (042–062)

The protection record (042) is the prerequisite to all title movements.
See [Combat §1 and §6](COMBAT.md). Original title and shield forfeiture
survive a change in the current owner. Preserve recruitment history through
host death. A single receipt ledger serializes new-account transfers.

[Diplomacy §§1–6](DIPLOMACY.md) defines persistent membership, invitations,
moderation, channels, shares and snapshots (043), then per-owner grants,
reservations, parking references and departure provenance (044). Visibility
of an asset cannot authorize another owner's commands. A sold world loses
its former owner's permissions and retains permanent governors.

[Exchange §§2–6](EXCHANGE.md) defines a physical display reference for
movables, counterproposals, listings, neutral bid custody, collection rights
and liquidity liens (050). Record the same quantity in only one location.
Lock disputed assets and balances before a sale, return or seizure.
[Combat §§3–6](COMBAT.md) adds physical ground-unit locations and weighted
vehicle occupancy (060), then engagements, orders, delayed operations,
damage and reports (061). Revalidate timers at settlement. A replay cannot
pay, kill, transfer or plunder twice.

### Migrations 042 to 061

| Change | Scope |
|---|---|
| 042 | Original starter, protected receipts, primary designation, capsule history |
| 043 | Charter and comms identities, role and consent, sharing and reports |
| 044 | Ownership-scoped access, warehousing, departure, hostility and grants |
| 050 | Named display, revised proposals, auctions, custody, claims and liens |
| 060 | Ground orders, vehicle location, cargo count maintained in the database |
| 061 | Engagements, operations, reports, patrol index, building damage |

### 062. Unit card projection

Unit rights have one authoritative owner, `tech_unlocks`. The card table of
060 is a projection of the same keys. The migration refuses to run if any row
of that table would be lost.

### 070. Flight programme

For the coordinated change in FLIGHT §4, copy each paid legacy kit once
to the existing ship cargo array. A per-world production history counts
built probes independently of the current fleet and allows a quota check
to lock the source world. Historical destroyed probes cannot be recreated.

### 071. Physical item manifests

For EXCHANGE §4.1 add three server-side JSONB fields on ships. Initialize
item_cargo_ids to an array and crusader_item_ids and accessory_ids to
objects. Cargo indexes match the portable cargo array. Queues hold repeated
cargo copies on board. Attached accessories keep their planetary item ID
until removal. Older hardware without IDs is identified on landing.

### 072. Combat orders

COMBAT §9.1. Add an automatic order flag to combat_participants and a
combat_screen_orders table keyed by engagement and ground unit, tied to
a live target. Delete orders with their engagement, battery or target.
Preserve an unambiguously manual legacy focus from the currently pending
round. Do not assign new unrestricted fire to an old automatic order.
No change to the round, deadline, hit points or stores.

### 073. Building condition

COMBAT §10 and ANIMATION §3. Keep the existing combat_hp convention.
Add nullable incident, abandonment and repair deadline timestamps and
a monotonically increasing condition revision. Legacy damage of unknown
age is cold. Mark abandoned sites on unowned worlds without inventing
an attack. The completion event contains the site, payer, world and
expected revision. Invalidate work on damage or transfer. Write no
repair bill or new event during the migration.

COMBAT §10.1 uses buildings.config.upgradeTo only while a new promotion
is being assembled. Keep level at the standing grade until the completion
event consumes that field. No schema change for this JSON property.

### 074. News service

BROADCAST §§1–6. Persist news_events with an internal id, event kind and
simulation time, and only the player, body, gate, faction, governor role
and people, tariff, previous tariff and scheduled opening references
necessary for that event. Never persist free-form user messages or
coordinates in this journal. Produce stories in the transaction of the
actual change. Index by scope and date. No fabricated announcements for
old worlds. Authorize from current state on every read. No global
sequence or hidden identifiers in a broadcast response.

### 075. Appointment identity

BROADCAST §7.3. Add a private nullable official_id UUID to news_events,
referencing npcs(id) with cascading delete. An index covers the reference.
Only appointments can carry this key. Require the exact person on all new
appointment writes. Do not assign subjects to legacy rows by inference.
Leave pre-upgrade rows unchanged, invisible if unprovable. No change to
the wire types. Check a populated 074, no-op replay and a fresh install.

### 076. Funded projects and permanent environmental change

CIVIL_ENGINEERING §§1–2. Store one balance per world and advanced node in
research_funds with a fixed discounted total, separate paid quantities
and a positive revision. The row represents only unfinished work.
Forbid overpayment, negative or empty commitments. Completed knowledge
lives in tech_unlocks as usual. Remove the balance on completion.

Add terraformed_at to bodies. Default NULL. Never infer a historic
operation from a grade. Store at most one temporary terraform_cycles
order per world, referencing its active machine and author with the
original grade, start and deadline. Foreign keys remove undeliverable
orders. A loss of ownership or the machine ceasing active service also
cancels the order. Only a matching order may finish. No changes to
existing balances, grades or technology. Roll back with a coordinated
snapshot including events.

### 077. Fabricated worlds and courses

ARTIFICIAL_WORLDS §§1–3. One orbital_projects row per parent world
with a unique receipt, paid totals within the fixed bill, positive
revision and paired timestamps on completed funding. Preserve it until
commissioning or world destruction. Mark artificial planets in bodies.config.
Do not infer the origin of existing bodies. One orbital_courses row per
moving world, unique order, issuer, route, cost, start, deadline,
step count and processed count. Reserve the unburned balance outside
spendable stocks. Return unburned propellant on interruption exactly once.
Remove completed orders. No retroactive changes to planets or hulls.
Restore worlds, events, hangars, gates and stocks from one backup. Verify
replay on both a populated 076 and a fresh development database.

Keep a nonnegative orbital_revision on bodies, initially zero. After
commissioning, advance it beyond the last delivery for the next new
hull. When an obstacle stops a course, bodies.config keeps orbital_stop,
{at, owner}: the instant and the owner of that course. Only that owner reads
it, while the world is still theirs. The next departure removes it. No
migration (O5.21). Clear orbital_projects and orbital_courses on a nova even if
the affected world persists as ash (ARTIFICIAL_WORLDS §5).

### 078. Signed flight programmes

FLEET_INSTRUCTIONS §§1–6. Keep one ship_programmes row per hull, keyed
by ships.id, with a unique issuance UUID, player reference, validated
strategy, approved endpoints and checks, phase, monotonically increasing
wake number, nonnegative completed count, original anchor, period in
integer game days, last departure slot, next wake or a blocking reason,
and the last accepted step and time. The phase record contains the
current receipt and the quantities attributable to this circuit, including
the proceeds of a sale not yet exchanged. Constrain JSON shapes, dates,
positive period and the waiting/blocked alternatives. Keep progress
separate from the immutable signature. An owner index supports the bridge.

A scheduled fleet_instruction uses the existing events queue, with ship,
issuance and wake number. Validate all three and the due time. No public
schedule. Remove the programme on hull deletion, loss, disposal into
storage or change of owner. Previously queued wakes become ineligible.
No inherited orders, historical backfill or new cargo. Restore events,
hulls, bodies, stocks, trade pools and programmes together. Check on a
clean development universe and on a populated 077, then replay migrations.

#### 078.1. Bounded receipts in progress

The existing progress JSON can carry a current and a previous list of
accepted {index, at, action} entries. Each list has at most one entry per
signed step. Absent lists mean no slips retained. Old rows remain valid.
The list is private to the active programme owner and deleted with the
programme. No schema migration or new table. See FLEET_INSTRUCTIONS §8.

### 079. Economic observations

O6.17, OBSERVATORY §§1–4. A database-local observation origin has an
opaque identity. Private observation facts have a sequence, unique
semantic identity (stream and source key), effective timestamp, positive
clock scale, kind and a JSON object of domain-specific observations.
Index time windows and subject transitions. The journal must survive
removal of a market, a sale, an individual or a body. There is no
foreign key to an evictable subject. A repeated observation agrees or
is a conflict. Never silently replace a divergent result. A state
transition is unique within one subject's history. Same-tick ordering
uses the sequence. Census observations use the actual census identity
and include a population denominator from the same observation.
No backfill of earlier economic events. Preserve the existing public
census response. No table is an authority for game play.

O6.45 adds the stream `house_fee`: world, owner, trader (whose receipt was charged), resource and amount in tonnes. The stream column already accepts it, so there is no migration. Earlier fees are not backfilled.

### 080. A poison-world winch

O2.21, FLIGHT §19, DAT §14.18. Optional ships.nox_work records a
single in-progress extraction. An opaque run, original world and
commander, requested and delivered mass, pull start and due time are
internal. Invalid work cannot move to another owner, location or
convoy. No new resource, deposit or hull in this migration. Existing
ships start idle. Use the existing event queue and finite deposit
balances. Restore ship data and the event queue together.

### 081 — Local charter dockets and first occupation

O5.5, OPTIONAL_SERVICES §5. A row in world_charters has its own UUID,
an issuing player and an issuing universe, the original client intent,
charge in cents and currency, count and quality minimum, creation
and real expiration timestamps, final disposition and timestamp.
A second intent with the same account and request id is a replay,
never a new quote. A payment identity cannot pay two dockets.
Only a settled docket carries a non-empty list of exactly the
requested length. A receipt records the new public identities,
coordinates, first climate, size and grades. It never includes a
private catalogue of deposits or an undiscovered neighbour.
The ordinary bodies table is authoritative after delivery. A body
can identify its paid origin and whether first occupation has yet
to occur. No historical planet starts with either marker. Deed
history does not cascade a second world into existence.
The terms (jsonb) also carry depositPercent, the share of the ordinary
deposits of these worlds (O5.20), 50 to 100. No migration: a docket
without it reads 100.
The seed of a purchased world (bodies.seed) holds a random part that the
server takes at confirmation, so the docket identity does not forecast it.
It is never sent to a player.

### 082 — Physical custody receipts and paused jobs

O5.6b, OPTIONAL_SERVICES §7 and DAT §14.21. custody_receipts stores
the immutable original owner, universe, intent, kind, subject and
physical host UUIDs, a short label, current phase and positive or
zero revision. The original host and subject are historical values.
Destruction may remove their live representations. Keep the receipt
and its history independent of that removal. Use bigint epoch
milliseconds for order, due, sealing, earliest non-minter delivery
and final disposition. Record any recipient and reason as appropriate.
Require the packing deadline to follow admission. The earliest
alternate recipient date is exactly 60 real days after sealing.
A partial uniqueness constraint limits simultaneous receipts to one
per subject. Usable types are world, ship, unit, npc, article and
card. A ship treated as a vehicle is still the same ship.

custody_events is a journal by receipt and revision. Duplicate
revisions are invalid. At creation, record revision zero. A sealed
or interrupted receipt has at least one later revision. Release,
loss, interruption and conquest are terminal. Reconcile this table
against the current state from a consistent snapshot.

custody_paused keeps the original event id, creation time, due
time, kind, payload, receipt and stopping time. Its rows never
participate in normal processing. Move rows atomically. Restore
the event queue, held jobs, physical subjects, receipts and
journal together. Start with empty tables. No pre-existing order
or expired entitlement becomes active during migration.

### 083 — Available magazine stock

O5.6c, OPTIONAL_SERVICES §7.3. The available_planet_items view
reads the existing physical inventory minus rows with active article
or card custody. It holds no data. Keep planet_items as the single
physical store for packing, capacity, recovery and loss. A lock on a
selected row of the projection is a lock on the underlying inventory
row. Keep the enclosing world lock to serialize concurrent admission.
No historical item, identity, order or resource is rewritten.

### 084 — Ordered planetary pauses

O5.6e. Allow a zero remainder in the existing custody_paused
constraint on due_at and frozen_ms for a same-instant successor
in the ordered queue. Negative delays remain forbidden. Introduce
a read-only view of sealed planetary receipt id, body, original
owner and sealed instant over custody_receipts. Reuse its active
subject index. No new copies of planets, historical records,
identities or simulated stock. No write to an existing event or
receipt during migration. The old constraint is restored only
on a consistent pre-change backup.

### 085 — Galactic Exchange and sealed convoys

O3.2b–c, BOURSE §§1–6 and 8. Keep bourse_places and bourse_shares
separate. Record a permanent entry in bourse_visits on ownership,
arrival of a crewed hull or assignment of its first operator on site.
Backfill current owners and eligible berths and orbital stops. Never
infer a historical journey or open a place by default. Opening and
per-resource shares are separate decisions. Revoke both on transfer.

Each row of bourse_orders holds principal and bond in mT. A null
depot identifies a title reservation. Record fills in bourse_trades with
an immutable trade sequence for resolving the last price. One signed
spot position per place, player and resource in bourse_positions
combines dated lots in bourse_titles and outstanding freight liens.
Its maturity is null.
The deadline of each delivery is independent. Check the sum of those
positions against the vault, including after fees, netting and loss.

Keep a distinct bourse_trips row per parcel in bourse_parcels.
Its physical amount may exceed its remaining
obligation after netting at sea. The hull occupancy trigger adds the
parcel to the existing vehicle count. The bourse_locks view covers
orders, deliveries, bonds and carrier rewards. The bourse_escrow
view counts these locks, bourse_vault and sealed parcels once. A title adds no mass. Expiry, delivery
and reservation events recheck identity and effective time. Restore
stocks, hulls, visits, orders, titles, vaults, trips, trades, ordinary
claims and the live queue from one consistent snapshot for rollback.

### 086 — Rights on a late parcel

`bourse_restitution` (`trip_id`, `player_id`, `amount_mt`) keeps the exact
quantity each holder lost when a parcel at sea could not be replaced at its
deadline (BOURSE §5). The row disappears with the parcel. It holds no stock
and no census counts it. Losses settled before this migration cannot be
attributed and are left alone.

### 087 — Remote stock exposure

O3.4, BOURSE §§3/11. Clamp earlier individual settings in bourse_shares to
0–50 before replacing the percentage check. No migration of amounts,
possessions, bonds, receipts or event times.

Migration 115 (O3.7) widens the check to 0–100. No row is rewritten: a world
without a row stays at the shared default of 50, and a stored share keeps its
value. To roll back, set every share above 50 to 50 and restore the 0–50 check;
signed orders and rewards stay as they are.

### 088 — Dated markets and covered rights

Extend 087 without re-dating spot balances or touching goods in flight.
A null date is spot. The vault is unique per place, resource and date,
including null. Dated orders, positions, title reservations and last
fills must agree on this key. Keep a single maturity event per place
and date. Several named series can expire together. Preserve history
after retirement. Dated liens retain depot principal and bond until
maturity. They never enter a hold before the date.

A live option keeps the writer's locked payment, current holder,
strike, expiry, premium resource and revision. Record paid premiums
once by revision. Store both committed payments for a queued exercise.
Register physical cover, dated liens, vaults, cargo and rewards exactly
once in the ordinary escrow census. Rights and receipts are not physical
goods. Preserve the restitution ledger of 086. Verify the migration on a
populated 087 development snapshot and a new database.

### 089 — Fleet tactics

On a populated 088 database preserve current orders, deadlines and damage. Add a regular-fire default to vessels and reset it on transfer of ownership. Store the last actual activation, one-round intent keyed to the turn, any named target, consecutive escape protection and pending gun or sensor effects on the engagement participant. A disengagement, capture or destruction must not carry a pending effect or a private instruction into another engagement. Index existing identifiers rather than keeping a second combat clock. Check legal choices and nonnegative turn numbers. No public manifest or durable second copy of the onboard supplies.

### 090 — Formations and reinforcement intent

Represent an owned formation, a deterministic leadership order and at most one membership per ship. Keep the existing unique physical ship. Independent ships require no empty placeholder records. Guard mutations against stale membership and transfers. Record a scoped late-arrival intent at the time of a signed reinforcement departure, bound to the committed flight, owner, friendly side, battle and reviewed point. Preserve mission receipts even if the battle ends first. Keep activation age for ground guns on their engagement. Migration from 089 must leave single-ship movements and existing participants untouched.

### 091 — Witnessed hostility

Keep a private observation keyed by observer and the actual aggressor at the time of the incident, dated and associated with the historical encounter. Do not store a live target position in this registry. Any operational link must cease on transfer, destruction or cancellation. A chase is a separate owned mission with a unique active commitment per member, a reviewed known arrival point and guarded events. Resuming old events must not reanimate a completed chase, a lapsed battle or a former owner’s mandate. Preserve 090 movements and unrelated diplomatic hostilities.

### 092 — Departure review

Store at most one private short-lived departure comparison per captain. Use an opaque unique key and a database transaction. A successful authorization consumes its review. Isolate historical launch receipts from the current quote. Older saves require no backfill. Keep a scheduled contact check on each live pursuit. A superseded or duplicate check has no authority over a later leg.

### 093 — Combat entry order

Keep an integer entry cohort on each combat participant, default zero for existing participants. Allocate the next cohort for an addition under the engagement lock. Do not renumber earlier participants, alter deadlines or change the withdrawal counter. Equal cohorts retain the existing deterministic identifier rule. No historical queue reconstruction on an upgrade.

### 094 — Live receipt of a vengeance order

Keep the original objective constraints. Its battle destination must remain empty for a Vengeance order. Store the resulting engagement, when known, in a separate nullable foreign key limited to successfully engaged hunts. Drop the pointer on engagement deletion and show it to a viewer only while authorized for that same battle. Do not infer a link from later fighting with the same adversary. No reconstruction of old sorties.

### 095 — The burn of a flight leg

O2.25, FLIGHT §20. The nullable ships.flight_leg holds a fresh UUID,
the ordered grade debits and, for a ram scoop, the private intervals and
actual advance paid into the tank. The owner sees the debits and current
unearned advance without the intervals. Arrival, contact, crossing and
life support events carry legId. A partial index covers pending leg events.
A successful manual turn replaces the receipt and plans under the hull
lock. Landing and loss of the crew clear the receipt. An older flight
without a receipt finishes under its existing plans. No reconstruction
of a past selector, load or payment. Restore a consistent database backup
to revert while ships are in flight.

O2.52. During a leg, `ships.fuel` holds the tank as it will be at the arrival,
advance of the scoop included. It is a balance, not the gauge. The tank at an
instant is this balance, plus the part of `draws` not burned yet, less the
advance not earned yet: `flightTank` in `shared/src/courseLeg.ts`, read by the
server and the client. No code reads `ships.fuel` of a hull in transit without
it. The two columns keep the form they had, so the legs under way when the
rule arrives need no migration: their tank rises to its real level and lands
on the same figure. A leg without a receipt shows its balance. No migration.

O2.30. The receipt may also hold `bends`, an ordered list of `{atMs, share}`:
the instant of a change of speed and the share of the leg flown by then. It
is written only when a primer boost ends before arrival. Absent, the leg is a
straight line between its two dates, as for every flight recorded earlier.
The owner sees the bends. No migration.

### 096 — Remainder of an ordinary colony's staffing calculation

Add bodies.workforce_remainder, an integer in [0, 1000000000), non-null with zero default. The stored value is the fractional part of the last retained staffing total in billionths of one job. Do not expose it as an inhabitant, a worker, a seat, an available passenger or a public reading. Read and write under the colony lock. Reset at depopulation or refounding. Existing worlds start with the actual saved staff, with no attempt to recreate earlier losses. A rollback restores the pre-change backup if the old staffing history is needed.

### 097 — Names assigned to the starting pair

Add ships.issued_name, a nullable discriminator for the personal anchor and first hauler. Shipyard orders default to no discriminator. Stamp the two initial inserts explicitly. For older accounts recognise the personal craft by its reserved class and default name. Recognise an older hauler only by an unambiguous original pair with identical owner and creation timestamp and the original cargo name. Leave ambiguous or custom names unchanged. Never change a name, ship id, owner, right, order or hull. Apply safely to a new database and to an existing one. Roll back by returning to the earlier views before removing this optional column.

### 101 — Flight hazards

O2.26, FLIGHT §21. `ships.hazard_as_of` is the end of the last paid
interval. It remains distinct from the hull balance date, which combat
can change. `hull_kinetic_hp_per_day` is the positive debris part of
the net rate before its ceiling (§169). It can take the last hull point.
Both rates are those of `hull_as_of`. The kinetic part then thins like
its field, so a field never takes more hull than its remaining mass is
worth. A write that moves `hull_as_of` writes both rates at that instant.
Retain the served `hull_repair_hp_per_day` when a change in exposure
interrupts a workshop interval. The migration copies the positive rate of
a docked hull into it.

Keep `bodies.star_flare_at` private. A change in fuel draw replaces a
future onset and preserves a past one. The chart receives only the
present warning. The migration queues one-time `hazard_rebase` work
for active draws and occupied cells so the worker applies its own
clock. `star_flare` and `debris_loss` recheck their subjects under lock.
A deposit or a scoop never waits for a neighbour's hull. It queues
`hazard_rebase` with the cell when one is busy.

Use the body and ship grids, the debris cell key and the partial
`ships_hazard_routes` GiST index for a new field along moving routes.
A later field mutation preserves the prior mass and date on a pending
`combat_crossing` already due. These readings never enter the chart.
A matching old damage report identifies a paid impact on a flight
already in progress. For rollback restore hulls, stars, fields, damage
reports and events from a single pre-migration snapshot.

### 102 — Debris contributors

`102_junk_contributors.sql` stored who had thrown cargo into a field.
Migration 169 removes the table and `junk_fields.created_by`: cargo thrown
out leaves no debris, so a field has no author.

### 103 — Vehicle freight

VEHICLE_FREIGHT.md, GAME_BOOK §9, DESIGN_GUIDE §§6–7. A stored ship can
enter `ships.status='cargo'` with a single `freight_ship_id` referencing its
physical carrier. Its independent owner, berth and host links are null.
Only the parent gives it position and title. A packed hull is neither a
contact nor a claimable derelict. The same row returns to `warehoused` with
the carrier's current owner at the destination. Its equipment, supplies,
damage and serial survive. Ground units keep the relation from 060.

`ships.freight_orders` holds the stowing captain's id and standing orders
(posture, priority, retaliation, evasion, maneuver) while the hull is
packed, because 061 and 089 reset them on any change of title. Landing
restores them for that captain only and clears the column. A check keeps
it null for every other status.

`maintain_hull_containers` adds to the existing `vehicle_containers`
meter. This counter also includes ground units (060) and sealed parcels
(085). Sizes S/M/L cost 1/2/4. The zero-content check forbids nested
carriers. The indexed parent key cascades deletion. Only the carrier's
loss event accounts for its contents. No backfill is needed. Apply before
deploying services. Restore the common pre-migration backup of inventories,
ships, events and observations for rollback once freight has moved.

### 104 — Owner of a pending claim

O2.27, FLIGHT §22. New `salvage_claimed` events bind the original owner to
the claimant and wreck. `104_claim_owners.sql` records the current owner of
each claiming hull on the claims already under way, so they finish normally.
An order that still names no owner releases its line at completion without
transferring title. Data only. The added key is ignored by earlier code.

### 112 — Resistance during a boarding

COMBAT §5, DESIGN_GUIDE §10.3. `combat_can_resist(hull)` is true when the
hull has fuel its engine can use and at least one person bound to it. The
trigger function `combat_break_hold` (061) calls it when fuel changes,
instead of testing the category of the hull. A new trigger
`combat_crew_hold` on `npcs` calls it when somebody boards. Both set
`combat_operations.interrupted`. A change of position, title or status
still interrupts as before. No table, column or stored row changes. Roll
back by restoring `combat_break_hold` from 061, then dropping the trigger
and the two new functions.

### 113 — Refusal details

O1.51, DAT §14.76. `113_refusal_details.sql` adds `ship_programmes.blocked_detail`, null or an object with a string `key`, only while `blocked` is set. It holds the name and arguments of the refusal that suspended the programme. `blocked` keeps the English sentence. Rows suspended before the migration keep null and their English sentence until they resume. Rollback: drop the column before restarting the previous code, which would otherwise clear `blocked` alone and break the check.

### 108 — Founding supplies aboard

`ships.founding_supplies` is null or a JSON object of tons per resource, taken from the world the expedition left. The check requires settlers aboard. The trigger `founding_supplies_owner` clears the column when the last settler leaves the hull, whatever the reason. The supplies use no container and no command sells or eats them.

The migration gives the former stock once to expeditions already away from their owner's worlds, because they left under the former rule. An expedition still at home, or bound for a world of its owner, pays at its next departure. Rollback drops the trigger, its function and the column. Supplies aboard at that time are lost.

### 116 — Supplies of each people

O2.38, DESIGN_GUIDE §4.2, DAT §14.90. `ships.survival` holds up to six reserves in tonnes: `food_1`, `food_2`, `food_3`, `water`, `oxygen`, `cells` (the foods are named since §138). A missing `oxygen` is a hull older than its air reserve and does not limit the crew. `ships.survival_watch` names who draws on them: null when nobody does, otherwise `{human, forged, vess}`, each a number of people times the saving of the water purifier. A check requires the three numbers. It replaces `survival_rate_t_per_day`, which is dropped.

The migration divides food and water by ten, because one ration is now 0.001 T. It then raises every crewed hull to 200 game days of what its own people need, on top of the days left on a running clock. Food and water rules of `auto_trade` are divided by ten. Pending `survival_low` and `survival_out` events are deleted, and one `crew_watch` event per crewed hull that needs it makes the worker compute the new deadlines. Paid flights, orders and contracts are not touched.

`combat_can_resist` no longer counts a Forged on standby. `combat_break_hold` also reads a change of `survival`, so that a crew that wakes resists again.

The reverse is written at the head of `116_crew_supplies.sql`. It keeps the allowance aboard. Give food to a Forged crew before restarting the former services, which would starve it.

### 114 — The deep scan picture

O2.42, DAT §14.85. `114_scan_picture.sql` adds `player_body_intel.picture`, null or a JSON object: the step 3 projection of the body (`PlanetIntel`) taken when the pulse ended. `granted_at` is now the instant of that picture, and `tier` the step it holds; a new pulse replaces all three. Rows written before the migration keep their date with a null picture and grant no step any more until the next pulse. Rollback: `ALTER TABLE player_body_intel DROP COLUMN picture` before restarting the previous code, which raises live readings to the stored step again.

### 119 — Not used by O2.40

No migration. `npcs.stat_rolls` already holds the draw of each person, one key per role, as a share: `{"industry_bonus": 0.1187}`. Since O2.40 the server reads each of the six keys. The keys keep their names because the archives of the bourse and of the custody hold copies of them. A person without a key has no effect and no sentence. Nothing to roll back.

### 118 — A secret flare threshold per star

`bodies.star_flare_fraction double precision NULL`, `CHECK BETWEEN 0.01 AND 0.2`.
Secret: no reply, notice or report carries it. A star flares when
`current < star_fuel_initial × star_flare_fraction`. New stars get it at
insertion. For older stars the migration queues one `star_threshold` event per
`body_type='star'` row (payload `{bodyId}`, due at once); the worker draws it, or
gives 0.05 to a star that already flares. `NULL` (not drawn yet, or a body that
is not a star) reads as 0.05 for a star.

Rollback, with the former server stopped: delete the pending `star_threshold`
events, drop the column, set `star_flare_at` to NULL where it is in the future,
delete those pending `star_flare` events, then queue one `hazard_rebase` per star
with a pending `star_supernova`, as migration 101 does. A flare already seen
above 5 % goes dark, and hull wear already paid stays paid.

### 120 — Residents of each people

O2.39, DESIGN_GUIDE §3.2-v2 n, DAT §14.98. `120_resident_peoples.sql`.

| Column | Holds |
|---|---|
| `bodies.peoples` | Forged and Vess of a world by age class: `{forged: {actives, seniors}, vess: {children, actives, seniors}}`. A missing part is zero. Everyone else is human |
| `ships.settlers_peoples` | the same for the settlers aboard |
| `ships.crusader_pop.peoples` | the same inside the document of a mobile world |
| `bodies.chassis_order` | Forged still to build, 0 to 10,000, to the inhabitant (`numeric(9,3)`): a day of a workshop can build a part of a unit. An order is placed in whole units |
| `buildings.staffed_at` | last change of the team. Null is a settled team |

For the Forged, `actives` are the Forged in service or on standby and `seniors` the worn ones. They have no children.

`peoples_fit(peoples, children, actives, seniors)` guards the first three rows. It refuses a negative number, a Forged child, and any age class where the two peoples exceed the total. A write that lowers a total must therefore lower the peoples with it.

The trigger `bodies_new_owner_orders` calls `forget_colony_orders()` to reset `chassis_order` to zero only when `owner_id` changes. Silicon sharing needs no stored preference (O5.33, `144_silicon_share.sql`).

`clock_deadlines` holds the families `water` and `food`; one clock counts the hunger of the Humans and the Vess (§138). The events `pop_daily`, `pop_clock` and `stock_edge` keep their names.

Every existing row reads as human. No row is rewritten. The reverse is written at the head of the file. It counts the Forged and the Vess as human: give the worlds food before restarting the former services.

### 121 — Industry of a Crusader

O2.46, DAT §14.100. `probe_builds` names the site that built a probe: `body_id` becomes nullable, `ship_id` is added, and `probe_builds_site` requires exactly one of the two. The receipt of a ship goes with the ship. `probe_builds_carrier_window` serves the count of the rolling day.

`work_orders.kind` gains `unit`. `work_orders_unit_aboard` accepts it only with a `ship_id`: on a world a vehicle keeps its line in the military district.

A ground unit may now be `stored` in a ship, without world and without warehouse row. `ground_units_place` replaces the unnamed check of 060. `maintain_vehicle_containers` counts `cargo` only, so a stored vehicle takes no container, and it also runs when only the status changes.

No existing row changes. Rollback is safe only while no receipt, vehicle or order belongs to a Crusader: its steps stand at the head of `121_crusader_industry.sql`. Otherwise restore the backup.

### 122 — The look of a character

O1.68, GAME_BOOK §12, DAT §14.102. `npcs.gender text NOT NULL`, one of `she`, `he`, `androgynous`; `npcs.face smallint NOT NULL`, at least 1. Neither has a default: an insertion that forgets them fails. `npcs_look_kept` refuses any later change of either column, whoever asks.

Existing characters receive theirs from their identifier: the first 32 bits of `md5(id)`, modulo nine, give the gender (remainder of three) and the face (quotient plus one). The same base gives the same result each time, before or after a restore.

Two stored copies are completed with the same rule, also for a character who has died since: `exchange_listings.lot -> npc` gains `gender` and `face`, and a `custody_receipts.label` of kind `npc` gains the gender as a fourth part (`pilot · human · rare · she`). The archive reads that part to agree the words and never prints it.

`face` has no upper bound in the base: `FACES_PER_LOOK` in `@atg/shared` sets how many are drawn, so a later unit can raise it without a migration. Lowering it would leave characters without a picture of their own.

Rollback, with the former server stopped: `DROP TRIGGER npcs_look_kept ON npcs`, `DROP FUNCTION keep_npc_look()`, then drop both columns. The added part of the receipts and of the listings may stay: the former client ignores the listing keys and prints the fourth part of a label as it is.

### 123 — Makers and repeated export

O5.24, OPTIONAL_SERVICES §7.7, DAT §14.103.

`asset_makers` holds one row per subject whose origin is recorded: `subject_id` (primary key, the identity that the article keeps from the store to the hold, the hull or the parcel), `kind` (`world`, `ship`, `unit`, `item`), `maker_id` and `made_at`. A NULL `maker_id` means that the game gave the subject and nobody made it. No row means that it was made before makers were recorded. A column on the article would be lost, because `planet_items` rows are deleted and written again at each move. A row is written once, never changed, and outlives its subject.

`custody_receipts` gains `maker_state` (`account`, `none`, `unrecorded`), `maker_id` and `share_bp` (basis points). The account is present exactly when the state is `account`, and the share is zero otherwise. They are written with the order. `custody_maker` serves the count of the sealed claims that name an account.

Rows written by the migration: the ground units proved by their delivery report to a single account, the artificial worlds proved by their founding, and `none` on the existing receipts of characters and natural worlds. Other existing receipts stay `unrecorded` with no share.

Rollback: stop the server, drop the index, the three columns and the table. Receipts and articles are untouched, only the makers are lost.

### 128 — The peoples of a founding report

O1.69, BROADCAST §7.1, DAT §14.109. `news_events` gains `settlers jsonb`, the headcount of the settlers who landed by people, for example `{"human": 210, "forged": 30, "vess": 60}`. `chronicleColony` writes it in the founding transaction. It is never updated. The check `news_settlers_subject` keeps it on `settled` rows only, as a JSON object. The column stays NULL on rows written before it: their peoples are not known and are not guessed. The counts stay in the base. `GET /news` sends only the names of the peoples, from the largest.

Rollback, with the former server stopped: `ALTER TABLE news_events DROP CONSTRAINT news_settlers_subject, DROP COLUMN settlers`. The recorded mixes are lost and the reports keep their former text.

### 124 — Accessory studies

O2.41, GEAR_CATALOG §4.2, DAT §14.112.

No table and no column. `tech_unlocks.node_key` also accepts `gear_<item>`: this world has studied this accessory. The draw of what a world can learn comes from its seed and is never stored.

Rows written by the migration: one for each world and each accessory that the world has made (`events` of kind `item_fabricated`, delivered or due) or is making (`work_orders` of kind `item`). An enhanced grade counts for its base. The content of a store writes nothing, since an article may have been bought. Applying it twice changes nothing.

Rollback: stop the server, then `DELETE FROM tech_unlocks WHERE node_key LIKE 'gear\_%'`. The former code would ignore these rows. The studies already paid are lost, the articles stay.

### 125 — Fuel rates of a world

O3.8, EXCHANGE §§11.1, 11.7, DAT §14.106.

`world_fuel_rates` holds one row per rate that an owner has set: `body_id`, `resource`, `fuel` (`fuel_cold`, `fuel_hot`, `fuel_gas`), the three together being the primary key, `rate` in tonnes of fuel for one tonne of the good, from 0.001 to 1,000, and `updated_at`. No row means that the world follows the proposal, which is computed at each reading and never stored. A fuel has no rate against itself. The rows go with the world, and a change of owner deletes them.

`ships.auto_trade_refusal` is a JSON object, `{resource: {at, detail}}`, with one entry per automatic order that bought nothing at its last check. It is NULL when nothing was refused, it empties when the orders change, and only the owner of the ship reads it.

No row is written by the migration.

Rollback: stop the server, drop the table and the column. The rates chosen meanwhile are lost and every world returns to the proposal. No stock, hold or tank is touched.

### 126 — Rate of the services of a world

O5.23, DESIGN_GUIDE §3.4.1, DAT §14.107.

`bodies.service_rates jsonb NOT NULL DEFAULT '{}'`, an object by `bodies_service_rates_object`. Each service rate different from one has its own key. A missing rate reads 1. See §143 for the effect of permanent posts.

The value is derived. Only the computation of the rates of a world writes it, on the row it already holds. Existing worlds start with `{}` and get their first reading at their next computation, one game day later at the latest. No existing row is rewritten by the migration.

Rollback, with the former server stopped: `ALTER TABLE bodies DROP COLUMN service_rates`. Nothing is lost.

`bodies.config.open_quays` keeps the quays that had opened when a port lost hands (DAT §14.107): an object `{ship id: instant in milliseconds at which the hull took its berth}`. Only the computation of the rates writes it, when the rate of the spaceport falls, and drops the hulls that have left. An entry counts while the hull still has that `docked_at`. A hull already at a berth when this is deployed has no entry: its quay is read from the rate of the moment and is recorded at the next fall of that rate if it is open then. No migration; a former server ignores the key.

### 131 — Star-fuel for the last payments

O3.8, EXCHANGE §§11.2, 11.7, DAT §14.133.

No table is added. Every column below is NULL for a payment made in goods, and no row is written by the migration.

`manual_offers.fuel jsonb` is `{resource, rate, maxT}`: the type that the proposer signed, the rate of the port on that day and the most that may be taken. `manual_offers.paid jsonb` records, good by good, what left the ship of the proposer when fuel was used.

`exchange_listings.fuel_rates jsonb` holds the tonnes of each star-fuel for one tonne of the asked good. A sealed sale keeps them from its opening, so that every bid is valued alike. NULL: a fixed-price sale, or a sale opened before this migration that no deposit in fuel has needed yet. `exchange_bids.deposit jsonb` is `[{resource, tons}]`, what the port holds for one bid, in the order of deposit. NULL is a bid older than this migration: its whole maximum in the asked good.

`bourse_trips.reward_fuel` and `reward_fuel_mt` are the fuel part of a haulage reward, beside `reward_mt`. `bourse_reward_fuel` keeps both or neither, and only beside a reward.

`bourse_options.exercise_good_mt`, `exercise_fuel`, `exercise_fuel_mt`, `exercise_fuel_bond_mt` and `exercise_rate` describe a signed exercise while it waits, all five or none (`bourse_exercise_fuel`). `exercise_bond_mt` stays the bond of the good.

`bourse_premiums.fuel`, `fuel_mt` and `fuel_fee_mt` are the fuel part of a premium and its fee, all three or none (`bourse_premium_fuel`).

The view `bourse_locks` is replaced under the same name. It adds one row for the fuel part of a reward and one for the fuel part of an exercise, so escrow, census and the exposed share count them.

Rollback: see `docs/PROD_MIGRATIONS.md`, migration 131. The former code does not read these columns, so it must not run while the port holds fuel for one of them.

### 132 — The switch of a beacon transponder

O2.50, GEAR_CATALOG §1, DAT §14.135. `ships` gains `transponder_on boolean NOT NULL DEFAULT false`, with the partial index `ships_transponder_on` on `owner_id`. The trigger `transponder_reset` (function of the same name), before an update of `accessories` or `owner_id`, sets it back to false when the hull changes hands or no longer carries either grade. No existing row is rewritten.

Rollback, with the former server stopped: `DROP TRIGGER transponder_reset ON ships; DROP FUNCTION transponder_reset(); DROP INDEX ships_transponder_on; ALTER TABLE ships DROP COLUMN transponder_on`. Only the positions of the switches are lost.

### 133 — Trades (O2.48)

`133_trades.sql`, after §120. `bodies.trades`, `ships.settlers_trades` are non-null JSON objects defaulting to `{}`. `ships.crusader_pop.trades` is optional. Empty means civilian. The checks bound active specialists plus pupils and retired specialists separately by rounded seats and check the five targets. Civilians are the complement, never a second written total. `cancel_school` strips orders and classes on owner change, preserving skills. Stop writers for rollback: follow the DROP statements and mobile cleanup in the migration. This discards all training and skills, without refund.

### 135 — Probe cradle

`135_probe_cradle.sql` adds `ships.cradled_probes`, a JSON array, initially
empty, at most two entries. Each stores the probe UUID, name, creation date,
level, hull points, fuel by type, total and draw order. While aboard it has
no independent `ships` row. The build receipt is independent (§070).

An ordinary removal refuses a nonempty cradle. `clear_probe_cradle` empties
it on forced removal, change of owner or abandonment. Deletion loses the
load; docking, storage and custody keep it under the same owner. For rollback
unload first, stop writers and use the drops in the migration. If a probe
cannot be unloaded, restore the pre-deployment backup.

### 137 — One probe pad per planet

O5.25, GAME_BOOK §18, DESIGN_GUIDE §3.4.1. `137_one_probe_pad.sql`. Partial unique
index `buildings_one_probe_pad_per_body` on `buildings(body_id)` for `probe_pad`
outside a demolition. On each world the pad of the highest level stays, then the one
in service, then the oldest, then the smallest id; a pad under demolition is neither
ranked nor touched. The others leave with their open work, their pending end of works
or repair, and any order of stages placed on them. What a removed pad was making is
made at the kept one.

What was paid comes back to the store of the world, above its capacity if needed:
`config.investedPaid` (the price table when a pad has no record, as for a demolition),
the share taken by an open work (all of it when prepaid) and the ore of an emergency
repair under way. A record that says nothing was paid gives nothing. The owner gets
one `combat_reports` row of kind `ground` for each world.

`removed_probe_pads` keeps each removed row, its work stopped at the instant of
removal, its pending events and what came back. The statements at the end of the file
undo the migration. The file runs before or after 138 and 139, and twice without
paying twice. Proofs: `test/integration/onePad.test.ts`.

### 138 — Foods aboard and lines of a farm

O5.27, DESIGN_GUIDE §4.2/§5.1, DAT §§14.90, 14.98. `138_farm_foods.sql`.

- `ships.survival` names each food. `food_1`, `food_2` and `food_3` replace `food` and `cultured`, and `silicon` leaves. What the two former reserves held was never written, so their tonnes become the fine food of the peoples aboard, shared by what each eats in a day. The former crew emptied the same tonnes at that pace or faster: no crew loses a day, and the tonnes are the same before and after.
- A reserve under way is first played with the former diet up to now, so that what is given back is what is really left.
- The emergency silicon goes to the stock of the port when the hull is docked at a world of its own captain, otherwise to its hold, even above their limits. An automatic purchase of silicon is removed from the hulls that carry Vess, because it only filled that reserve.
- `clock_deadlines.cultured` joins `food` on worlds awake, asleep and mobile: when both ran, the later date stays. Pending `pop_clock` events follow. A `crew_watch` event per crew and a `stock_edge` event per world make the worker compute the new dates.
- `buildings.lines jsonb` holds the foods of a farm in order: `{recipe, on, readyAt?, worksMs?}`. NULL means one line at work on `recipe`, as every farm built before. The constraint `buildings_farm_lines` accepts it on a farm only: one line by level at most, different foods, the first one equal to `recipe`. The trigger `buildings_farm_level` removes the last lines when the level falls, whatever the cause.
- `retool_complete` gains `line` in its payload: the food of the line refitted. The building stays `active`.

The reverse is written at the head of the file, server and worker stopped. The farms keep their first food, the silicon stays where it was put. Give silicon to the Vess who carry staple rations before restarting the former services.

### 139 — Paced works (O5.28)

`139_works.sql`. Table `works`: what a work costs and how far it is (DESIGN_GUIDE §6.0, DAT §14.143).

| Column | Meaning |
|---|---|
| `id` | Identifier of the work, the one that the abandon order names |
| `seq` | Order of the starts: the oldest is served first |
| `body_id`, `building_id` | World that pays and building under works. `building_id` has no foreign key on a closed row |
| `kind` | `build`, `level` or `generic` (§147) |
| `price` | Whole price, whole grams by resource |
| `total_ms`, `done_ms`, `as_of` | Quoted length and elapsed ticks at the current pace. The difference is the remaining real milliseconds at `as_of`. Read the share with `progress_step` (§149). |
| `state` | `running`, `waiting`, `held` or `suspended` (§149) |
| `waiting_for` | Goods that the store is short of, empty unless `waiting` |
| `turn_at` | Next expected change on the world. NULL for a suspension or when no change is due. |
| `prepaid` | Paid whole before this migration: takes nothing more |
| `started_at`, `told_at` | Order, and last alert of a stop |
| `closed_at`, `receipt` | Instant and answer of an abandon: the same order sent again reads it. NULL while the work is open |

`works_open` allows one open row per building. The deletion of a world deletes its works; that of a building deletes its open row (trigger `works_lost`), and so does the end of the work. Only an abandoned work keeps its row, for its receipt.

The migration opens a row for each building under construction. A building paid by instalments (`work_orders` of kind `building`) keeps the share of its paid steps, its order and its `work_step` events are deleted, and `investedPaid` loses what those steps had added. The others are `prepaid`, at the progress that their clock shows, and `investedPaid` loses the price of the stage under way: the row holds it now. The kind `building` leaves `work_orders`.

Rollback, API and simulation stopped: see the end of the migration. A work under way becomes paid in full, so no player loses by it.

### 140 — Reports of a world (O5.25, O5.28)

`140_world_reports.sql`. `combat_reports.kind` accepts `world`, a report about a world without any fight: stopped works, removed probe pads. The reports of those two events already written as `ground` take it. Rollback: put them back to `ground`, then the former constraint; see the end of the migration.

### 142 — Owner of a sale port (O3.12)

`142_sale_port.sql`. `exchange_listings.port_owner_id` identifies the host at opening. Only the owner could open a sale through the listing order, so an older row without this field uses its seller. This also keeps an old stale listing from becoming a consignment. No rate, deposit or closed record is rewritten. A different owner invalidates the sale even if the market still exists.

### 143 — A permanent post in a building (O2.51)

`npcs.building_id` is the stored generated projection of `bound_host_id`
for `bound_host_type = 'building'` only. A held post requires an owner and
a host. A unique key allows one person per building. The foreign key to
`buildings.id` deletes the person with the building, including a cascading
loss. The two binding fields remain the only writable assignment.
The trigger `atg_transfer_posts` follows a change between two owners of
a world. It transfers all holders of that world's buildings in the same
transaction, with the original host and statistic. Abandonment and dismantling
delete the person explicitly before a ruin or a clearing plot can survive.

The object in §126 keeps the crew rate under the building key. Its optional
`posts` object records active fractions by site identifier or by shared
effect, without names. An absent fraction is zero. Only the relevant
activity applies the fraction, so its effective rate can exceed one.
No new durable bonus is stored.

### 148 — Radar positions (O1.102)

`148_radar_routes.sql` indexes each owned hull’s point or swept box (`ships_radar_routes`, GiST) and the hulls using that position (`ships_radar_station`, leader or self). No stored reading or timer. Drop both indexes to roll back.

### 147 — One Autonomous Generic Mine on a planet (O5.34)

`147_generic_mine.sql` extends `works.kind` with `generic` (§139). While
a mine is changing, `buildings.config.genericMine` is true and `recipe`
still names the old extraction. At delivery one update replaces that flag
with `recipe = 'generic_mine'` and clears `workforce` and `staffed_at` (§175).
Both forms require a level 3 mine. The
partial unique index `buildings_one_generic_mine` on `body_id` covers both,
also during demolition until the row disappears. It needs no owner key,
so transfers cannot free a place. A closed receipt does not count.

No backfill. Apply before enabling orders. Roll back with writers stopped
only while no such building or receipt exists. After use, keep the schema
and compatible code or restore the pre-migration backup together. The
former concession of a finished mine may already belong to another mine.

### 146 — Port services (O3.10)

`146_port_services.sql` implements DAT §14.152. `port_prices` holds the owner's rule by world and service, including the choice for allies. Absence means the default. `port_reserves` holds private tonnes by world and good. `port_receipts` names the world, host, buyer, ship, payer, order reference and line. A unique index on the first line reserves the reference for that buyer, even across simultaneous orders at different ports. It keeps the world name at signature and indexes the buyer by date and identifier, by receiving ship and by paying ship. The receipt keeps the signed price, physical payment split, work done, amounts earned, used and returned. An open line also holds the unearned payment and unworked steel, segregated from spendable stock. A closed receipt survives the loss of the hull and change of host. `port_postings` dates the physical amounts earned and used for the rolling reading. The interval boundaries keep fractional milliseconds, including the instant the workshop switches steel. The service event names the receipt, so an old edge cannot act on a later visit.

`ships.port_repair_until_ms` limits the positive component of the net hull rate. `ships.port_collection` distinguishes a guest waiting for collection from a ship occupying the owner's buffer. A cutover rebase in the migration transaction uses the simulation clock to remove old foreign rates, including their stock flows. No payment is invented. Existing free visitors retain their ordinary exit. Reverse only after the open lines have ended and with the writers stopped. The reverse SQL is at the end of the migration.

### 145 — Solar field and wind turbine (O5.30, O5.31)

`145_sky_power.sql`. The two rows of `generator_catalogue` give the mineral prices for each design (`key`) as JSON objects in tonnes. The columns `study`, `level_1`, `level_2` and `level_3` match the shared building rules. The view is read-only. Orders take their prices from the same shared rules as other buildings.

The partial unique index `buildings_one_generator_of_each_kind` on `(body_id, key)` holds through demolition. The constraint `generator_site` requires a plot, zero workforce, no recipe or farm lines and a run setting of 0 or 100. Settled natural worlds with the four opening designs receive the two designs in `tech_unlocks`. No machine or stock is created. The ordinary `events` table carries `sky_change` with a body id (DAT §14.146.1).

Before use, remove the constraint, index and view as described in the migration. Keep the granted knowledge. After orders, restore the matching database and code together.

### 150 — Probe journals (O1.103)

`150_probe_journal.sql` binds a book to a probe and a bearer. The bearer
references `ships` with cascading deletion. In a cradle it is the carrier,
otherwise the probe itself. Loading changes the bearer before the hull
row goes away. Unloading restores the probe in the same transaction.
Loss of a load, a wreck or deletion removes the book and its readings.
A sale changes the reader via the current owner. No player keeps a copy.

`probe_journal` is keyed by book, family and subject. Dates are real
milliseconds. Only the projected reading is retained. The observed object
has no foreign key, so its later changes cannot alter a closed entry.
`probe_tracks` indexes the boxes of chart objects and of working probes
separately. A version has a start and an optional end. The private inputs
for projection never enter an API response. `probe_passages` links two
versions and dates their intersections. Due edges and changed versions
have their own indexes. The worker retires expired intervals and versions
transactionally. Existing hulls start with no invented history. See
DAT §14.156 for timing and cost.

### 149 — Teams and manual suspension (O5.35, O5.37)

`149_construction_pace.sql` extends `works` (§139, DAT §14.154).
`workers` counts the extra adults on site. `requested_workers` keeps
the last order so a loss remains visible and a resume can send it back.
Both start at zero. The `suspended` state admits neither workers nor
awaited goods, and keeps the number asked (§164). Only a
construction or a level accepts workers. §154 allows suspension of the other works. `terms` keeps
the target level, normal clock and industrial and character terms at
signature. Older quotes allow NULL until their first settlement. A crew
requires signed terms with a valid level, a positive day and industry
factor, and an engineer saving between zero and one. `progress_step`
keeps the exact fraction built per millisecond after a pace change as a
pair of positive decimal integer strings (numerator, denominator), NULL
for the ordinary 1/total_ms. The remaining whole milliseconds are always
total_ms minus done_ms. No migration of clocks, amounts or prices.

A building keeps completed work identifiers in `config.completedWorks`
to distinguish a stale order from an unknown work after the open row
leaves. The three ranks use `tech_unlocks` like the preceding study.
Apply after 148 before enabling orders. Before use the reverse procedure
is in the migration. After use restore code and backup together, since
a former writer cannot represent the fractional slope or the suspension.

### 152 — Fuel limits (O3.9)

`152_fuel_limits.sql` adds `ships.fuel_limits`, a JSON object, empty
by default. Optional numeric `maxFuelT` and `reserveU` are finite
and between zero and 1,000 inclusive. A change of owner clears these
private settings and the previous owner's automatic purchases and
refusals. Existing rows need no backfill of orders. Each entry of
`ships.auto_trade` and the trade signature in `ship_programmes` may
carry the same object as `fuelLimits`. Absence preserves the additional
basket check of EXCHANGE §11.7. Nothing here moves fuel, expires a
signature, creates an event or pauses an existing trip.

### 153 — Stops along a flight (O2.47)

`153_line_stops.sql` implements DAT §14.163. The two nullable columns have
no default. There is no rewrite of an existing leg, receipt or event.

- `bodies.line_toll` is the current price of an owned planet in a good
  (`resource`, `tons` within exchange limits). NULL switches it off. A change of owner
  or annihilation removes the price. Removing the price or moving the world
  clears the creditor of every unpaid visit. Neither a new price nor a
  return to the same coordinates can revive the debt. One paid
  right lasts until departure.
- `ships.line_course` is the continuation of an ordinary free flight.
  NULL covers old flights and the personal ship. `wave` identifies the
  hulls departing together and has a partial expression index. The fixes
  `from` and `to` are the original segment. `share` is the last projection.
  `known` contains charted stops and actual discoveries. `served` contains
  their visited identifiers. The order also holds the estimated arrival,
  duration of a day, fuel floor, free return flag and any paid assist,
  running primer and first receipt. Custody loss clears it.
- `held` binds a stop ticket to the wave. It includes the world and price,
  creditor, passage right, earliest departure, first-day protection, fuel
  readings, remaining pickup, waiting reason and requested departure.
  The guest stays attached. The waiting host uses ordinary hover fields.
  Returning or continuing creates a new wave, so an earlier event or
  payment cannot operate it. The last arrival clears the order.

The queue uses `line_watch` (wave and, at the stop, the port to lock)
and `line_ready` (wave, port and ticket). Only the worker reads future
contacts. `line_arrival` on a new or moving planet uses `ships_hazard_routes`
to wake each affected wave at the chart instant. Only a pending watch for
that wave is replaced, using `line_watches`. An unstamped leg continues
on its existing `ship_arrival`.
Rollback is described in PROD_MIGRATIONS, row 153.

### 154 — Orders on worlds and ships (O5.29)

`154_other_works.sql` extends `works` (§§139 and 149). A row belongs to one world or one ship. A ship has separate cargo and colony stores. The tank fuel key in the payload identifies a boosted winch, whose input comes from that engine tank alone. The unique open `building_id` remains the construction slot. Other orders use their own identifiers and may name a producer, a receiving ship and a production line. The price is whole grams, the duration and progress whole milliseconds. The private payload identifies the delivery, including the subject of a fitting, district ticket, gate, orbital receipt or course point. The announced date is nullable. Only construction and levels accept workers. Suspension clears the next turn. Closed rows keep an idempotent receipt.

One world can have many orders on a yard and on separate farm lines. A lost producer or hull removes its open orders. An old terminal event without a work identifier represents a paid order. It retains its original date and price. A visitor repair links `port_receipts.work_id` to its physical work. A null link on an older repair keeps its funded steel bin. The receipt survives delivery. A new receipt holds the purchase ceiling alone. Outstanding workshop steps move to `works`, with real climate goods, their order, paid share and remaining time. Their alarms leave both the live and sleeping queues. Staged orbital agreements distinguish already paid material from the new price. Deploy with writers stopped and a verified backup. The relay check `news_events_check5` lets a planned gate have no end date. A gate waiting for its goods has none yet, and the relay reads the date of the gate itself. Restore schema, data and writers together on rollback.

### 155 — Ground operations (O4.23)

`155_ground_operations.sql` leaves existing holds and passengers untouched.
`ships.ground_party` marks a subset of the passenger roll. The occupied
containers count in `vehicle_containers`. Whole counts by people and trade
must agree. `ground_reviews` binds the confirmation to one captain and hull.
`ground_orders` keeps a world's standing call, priorities, answer and revision.
A new owner starts without the former commander's instructions.

`ground_operations` reserves one open assault per world, under the same
identifier as the ordinary hold. Its record survives the loss of the M.
It keeps the two commanders, war, separate revisions, landing time, hour,
floor, pending calls, private rolls and outcome. `ground_landings` records
the actual Civil, preparation, step, due time, trip losses and survivors.
`ground_sites` keeps the stable site and gun links, opening crews, control
and whole losses with a remainder per side in ten-thousandths. A building
has status `occupied` while `ground_stop` points to a fight or
`ground_reopens_at` records a recovery deadline. Each condition ends
independently. Automatic sites, including the Autonomous Generic Mine,
follow the world and offer no position at touchdown.
Storage and assigned jobs remain recorded. `ground_descent`, `ground_hour` and `ground_reopen` use the
ordinary queue. No backfill or new setting. Stop writes for migration.
Before use remove the additions in reverse order as described in the SQL.
After use restore code and backup together to preserve the two censuses.

### 156 — Empty industrial shifts (O5.38)

`bodies.uncrewed_industries text[] NOT NULL DEFAULT '{}'` is the sorted
set of active building kinds stopped for lack of hands at settlement.
An Autonomous Generic Mine never enters this set (§175). The owner index
reads the set without setting a rate. New worlds start
empty and the normal first settlement fills it.

Back up the universe, finish due events and stop writes. Use the same
time scale as the running universe. In the migration transaction take
the timeline lock and settle open owned worlds with active recipes in
lock order, all at the same instant. The stored rates pay through that
instant. Paid orders, stock, deposits and future edges use the normal
rebase. Sealed worlds stay frozen. A failed migration rolls back as a
unit. After use restore code and backup together, since dropping the
column cannot restore the former rates or events.

### 159 — Functions with their own search path (O6.92)

`pg_dump` empties the search path before it loads the tables. Three
functions called by CHECK constraints name other functions, `trades_fit`,
`ground_party_size` and `ground_valid_order`. They now carry
`search_path = public`. No data changes. Any later function that a CHECK
calls and that names another one follows the same rule, and
`dumpReturn.test.ts` refuses it otherwise. A dump taken before this
migration needs the detour of DAT §14.178.

### 157 — Development clock (O6.91)

<!-- @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 -->

`157_dev_clock.sql` creates `dev_clock`, empty until a development
server with explicit permission first samples time. One segment per
revision, in ascending order. `base` is the fixed calendar scale and
`speed` the selected game seconds per real second, including zero.
`wall_ms`, `world_ms` and `remainder` anchor the segment. Only the
latest segment's `seen_ms` advances between turns. Earlier segments let a
reader map a past human date to the game calendar and back. No game row,
event, formula, column default or production datum changes on a turn.
Keep the register with its save. A rollback after use restores the
pre-activation backup with the matching version.

### 158 — Warning by instrument (O2.55)

`158_radar_watch.sql` takes the timeline lock. The private choice starts
on for a world and off for a hull or a probe. The probe book keeps it
through packing. A new owner takes the default. The projection of active
courses uses the existing version clock and bounds (§150). Its first
interval starts at installation, so earlier entries and occupants do not
generate mail. Index changes, retired versions and spatial searches.
Passive entries use the existing events table. The indexed intervals of
channels and active faction membership keep the relationship at the
crossing until the worker has covered their end. A per-reader, per-ship
clock limits repeat mail. A radar report keeps its dated point and names
in `combat_reports` independently of the life of either hull. A partial
index finds the private key for the bell without reading the whole log.

Stop writes and back up first. Apply API, worker and client together.
The transaction in `migrations/return/158_radar_watch.sql` removes only
this watch and its pending events. The ordinary report text remains.
Restore the matching backup to recover preferences and structured fixes.

### 160 — Market announcements (O3.14)

`160_announcements.sql` creates `market_announcements`. Public UUIDs
are independent of the indexed order of publication. The author index
serves the open count and expiry cleanup. An entry has a direction,
family, catalogue key, amount in tonnes or pieces and two real dates.
Only the three allowed intervals qualify. The read excludes expired
rows at the deadline. Withdrawn rows leave the table.

`announcement_reach` keeps the last game day and one boolean per unordered
pair of distinct player IDs, stored with the smaller ID first. No point, fleet, radius or
secret is stored. The first reader advances the day under the unique key
and finishes the answer in its transaction. The announcement ID has no
part in that key.

`pings` admits the announcement target without a body. Its structured
quote and the copy in `messages` survive removal of the announcement.
The ordinary text of a quoted message keeps a readable fallback.
The return script in `migrations/return/160_announcements.sql` removes
announcement pings, structured quotes, notices, readings and the ledger
entry. Existing channels, plain messages and other hails survive. Restore
a matching backup to recover discarded entries.

### 161 — Meetings (O3.15)

`161_meetings.sql` separates current terms in `meetings`, private ordered
lists, progress and pending departure clearance in `meeting_sides`, and dated
terms and decisions in `meeting_history` for the two captains alone.
A partial unique index admits one live
meeting per canonical pair. The two captain indexes count live appointments.
Ship references in the lists are historical identities. Losing a ship never
deletes a passage. Ships carry a meeting stamp and an arrival instant so
that leaving and returning on a different course conveys no docking right.
A change of owner, wreck, storage or carriage clears an escort's stamp.
The saved simulation queue owns the deadlines. A return migration refuses
while any commander is away. Run it with writers stopped and a backup.

### 162 — Artificial land and foreign schemas (O5.40)

`162_artificial_land.sql` changes `buildings` and `tech_unlocks`.

| Column or rule | Contract |
|---|---|
| `buildings.key='artificial_land'` | At most one per world (`buildings_one_land_per_body`). `tile_index` is NULL, as for the probe pad. No staff, no recipe, never `occupied`. |
| `buildings.tile_index` ≥ `bodies.tiles` | A plot of the structure. The unique index on world and plot covers it. |
| `buildings.status='unpowered'` | A building on such a plot without power. Only a row with a plot can take it. |
| `buildings.power_cut_at` | Game instant of the cut. On the structure only. NULL with power. |
| `tech_unlocks.level_cap` | NULL for a design of the DNA. 1, 2 or 3 for one read on a schema that the DNA lacks. |

The key of a stored schema ends with `_l2` or `_l3` above level 1. After the SQL, `gradeStoredSchemas` in `db/migrate.ts` gives the schemas in store and under print the level that their world can reach, when its DNA holds the design. The DNA is drawn by the code. A schema in a hold, under an open offer or behind a custody receipt keeps its key, which means level 1.

Apply API, worker and client together, writers stopped, after a backup. `migrations/return/162_artificial_land.sql` refuses while a structure stands, while a graded schema is under print, on offer, at auction or aboard a Crusader. It gives back the single key, forgets the foreign designs and restores the former constraints. The levels of the schemas are lost there: restore the backup to recover them.

### 163 — Settlement of an Autonomous Generic Mine (O5.41, O5.51)

`163_generic_mine_shifts.sql` takes the timeline lock. The game migrator
settles open owned planets with an Autonomous Generic Mine under the normal
world locks, at one instant of the saved clock. The stored stock and
deposit lines run through that boundary, even during an interruption.
The same transaction writes the next rates, events and owner index (§156).
The sorted list covers only industries that require a crew and have nobody
on duty. No new column. Keep sleeping worlds, waiting founders and work
in progress on their own clocks. Finish due events, stop writes
and back up before migration. Use the universe time scale. Roll back by
restoring that backup with its matching code.

### 164 — The crew of a suspended work (O5.42)

`164_suspended_crew.sql` rewrites the constraint `works_crew`: a
suspended work has no worker, no awaited good and no next turn, and may
keep `requested_workers`. A trigger on `bodies.owner_id` sets that number
to zero on the suspended works of a world that changes hands, by any
path. No row changes at the migration: works suspended before it hold
zero and resume without a crew. To roll back, drop the trigger and its
function, set `requested_workers` to zero on suspended works, then restore
the constraint of migration 154.

### 165 — Table of exchange (O3.16)

`165_exchange_table.sql` adds `meeting_tables`, one row per meeting where a
captain has sat down.

| Column | Contract |
|---|---|
| `meeting_id` | Primary key. The row goes with its meeting. |
| `revision` | Grows with every change of an offer, a cargo, a berth or a presence that cancels agreement. |
| `offer_a`, `offer_b` | Lines of the two captains, in the order of `meetings.player_a` and `player_b`. They name goods and reserve nothing. |
| `agreed_a`, `agreed_b` | Agreement of each captain with the current revision. Never both true outside a transaction. |
| `basis` | Digest of the docked ships, the goods and the fit under the first agreement. NULL without agreement. |
| `seen_a`, `seen_b` | Real instant of the last sign of each captain. NULL once they leave. It measures a connection, so it ignores the game clock. |
| `record_id` | Message of the last exchange at this meeting. |
| `reason`, `reason_by` | Why the last agreements fell, and the captain at the origin when there is one. |

`messages.exchange` is the private record of an exchange in its
conversation: what each captain gave, by player, and the two values. The
partial index `messages_exchange` pages them. The ordinary text stays as a
readable fallback.

The end of the meeting deletes its row in the same transaction. `migrations/return/165_exchange_table.sql`
removes the table and the structured records. Goods already exchanged stay
with their new owner. The messages keep their plain text.

### 166 — Attack at a meeting (O3.17)

`166_meeting_attack.sql` adds what no present table could hold.

| Column | Contract |
|---|---|
| `meeting_history.kind` | Accepts `attack`, with the attacker as `actor`. Read by the two captains. |
| `meetings.battle` | Incident of the battle that ended this meeting. No foreign key: the reports outlive the engagement. |
| `messages.battle` | The same incident on the message of the conversation. The ordinary text stays as a readable fallback. |
| `ships.berth_exposed` | The ship stands outside the first shield of its account. Set when it docks at a meeting. |

The trigger `leave_berth` clears the mark when the ship leaves the point,
follows another ship, is no longer idle or stranded, or changes owner. The
function `probe_hull` and its trigger read the mark, so that a probe sees the
same protection as the chart. Ships docked before the migration keep their shield.

`migrations/return/166_meeting_attack.sql` restores the former function and
trigger, removes the columns and keeps each recorded attack as the end of a
meeting. Battles already open go on. It comes before the returns of 165 and 161.

### 167 — The recycling order of a workshop (O5.44)

`167_chassis_recycle.sql` adds `bodies.chassis_recycle` `numeric(9,3)`, not
null, default 0, between 0 and 10000: the Forged still to take apart, to the
inhabitant. `forget_colony_orders()` also sets it to zero when a world changes
hands. No existing row changes. The return restores the former function and
drops the column; a waiting order is then lost, and nothing was taken for it.

### 169 — Debris that lasts (O4.26)

`169_lasting_debris.sql` removes what no longer has a use:
`junk_contributors` with its trigger, `junk_fields.created_by`,
`ships.dump_day` and `ships.dump_count`. It rewrites `probe_junk` and
`probe_change` without the authors and clears `dumpers` from the pictures of
the probe journals. No new column.

In the same transaction the game migrator runs `settleFormerDebris`
(`db/lastingDebris.ts`) at one instant of the saved clock:

- each field takes its mass at that instant under the former rate, 10 % a
  day. The new rate, 1.5 %, starts there and never applies to a past day;
- each hull that debris was wearing takes its hull points at that instant
  under the former wear, and never less than its last point. No hull is lost
  by the migration;
- planned losses (`debris_loss`) leave, and every cell is settled again with
  the new wear. A docked ship ends with none;
- a crossing already due keeps the mass of its own instant.

`ships.hull_kinetic_hp_per_day` is now the wear before its ceiling. Reads take
the smaller of that rate and `junkWearMost`.

Finish due events, stop writes and back up first. Use the universe time
scale. Ship the simulation, API and client together. To go back, stop writes,
set `atg.return_ms` and `atg.return_scale` in the transaction, run
`migrations/return/169_lasting_debris.sql`, then start the former code. Fields
keep their mass of that instant. The names of former authors do not come back.

### 170 — A crew on a retool (O5.46)

`works_crew` accepts a crew on `generic` and `retool` as on `build` and
`level`; `works_terms` accepts their terms, with the optional `studied`
(0 to 3): the ranks of Prefabrication already learned when the terms of a
running work were written, which do not shorten it again (DAT §14.194).

In the same transaction the migrator gives every open retool and
conversion its terms, from its signed length. No date, progress or price
moves. `migrations/return/170_retool_crew.sql` removes those terms and the
former constraints come back. It refuses while a crew is ordered on such a
work: recall it first.

### 171 — A smelter burns surplus stock (O5.45)

`works.kind` accepts `burn`: `building_id` null, `host_id` the smelter,
`price` two goods (the resource and its star fuel), payload `name` (resource),
`fuel` and `tonnes`. The unique index `works_burn` keeps one open burning for a
smelter. `migrations/return/171_burn_stock.sql` restores the former kinds; it
refuses while a burning is open: stop it in the game first.

### 173 — Loose goods in a debris field (O4.27)

`173_battle_cargo.sql` adds `junk_fields.floating`, a non-null JSON object
of resource keys and positive tonnes at `as_of`. Its empty default leaves
existing fields alone. The unique cell and its lock cover both balances.
`amount_t` measures fragments only and can be zero while goods remain.
The ordinary probe projection reads only the fragments. No source, claim
or new receipt table. A private loss hit in `combat_reports.hits` may hold
a `floating` bundle at the time of loss (DAT §14.224).

With writers stopped, the return refuses to discard live goods. For a
nonempty map supply the saved clock and scale as for §169. Empty fields
with no fragments can then go. The return preserves fragment epochs,
holds, past reports and daily receipts.


### 172 — A surrender during a landing (O4.24)

The offer belongs to the single row of `ground_operations` (§155).
Before signing, all five new fields are null. `leaflet_phase` goes
from `offered` to an optional `countered`, then to `refused`,
`surrendered`, `withdrawn` or `void`. Keep the original `leaflet_envoy`
as a historical UUID even after a death. `leaflet_sent_at` and
`leaflet_due_at` bound both signatures. While open the front must be
fighting. `leaflet_closed_at` marks the first instant outside the
truce. `ground_leaflet_site` serves the local test for a late contact.
An answered offer still bars a second offer and new relief. The
private instruction and next hourly event already belong to §155.

Stop writers, back up and ship the migration with simulation, API and
client. The return refuses while any front that sent an offer is still
open. Let those assaults finish first. In a transaction apply
`migrations/return/172_ground_leaflet.sql` before restoring the former
code. Existing titles, reports, collection rights, people and goods stay.


### 175 — The Autonomous Generic Mine frees its crew (O5.51)


`175_autonomous_mine.sql` takes the clock and timeline locks of §163 and
locks the affected worlds in identifier order. It sets `workforce` to 0 and
`staffed_at` to null for every `generic_mine`, including damaged and sealed
sites. It removes the recipe from `uncrewed_industries`. The check
`buildings_autonomous_mine` enforces zero workers. A conversion in progress
keeps the extraction recipe, its crew and the workers on the order.

Run through `db/migrate.ts` with writers stopped and the universe time scale.
In the same transaction, pay the saved stock and deposit rates through one
instant of the saved clock. Recompute the rates, events and index on open
owned worlds. Sleeping worlds and those awaiting founders keep their clocks.
`return/175_autonomous_mine.sql` drops the check and removes the migration
receipt. It leaves released adults free. For an exact restoration use the
backup and matching code.


### 174 — A civilian rescue (O3.18)

`174_people_rescue.sql` adds `bodies.rescue_loss` (false by default)
and `rescue_visit` (nullable private JSON with visit id, wall deadline
and at most one quoted offer). A local last death marks a surviving
colony. A trigger cancels the visit on a transfer and clears both fields
when the world becomes free or living residents arrive by any route.
A transferred colony keeps its loss. No cargo is reserved.

For an old save take only a world with Forged alone, local evidence
that living residents settled, recorded deaths, no exodus and no open
front. Ambiguous histories wait for a new loss. Cumulative deaths alone
include travellers and do not suffice.

`players.rescue_at` is the wall instant of the last agreement, null
until the first one. `rescue_body_id` identifies where to show the
receipt. The day belongs to the captain even after a transfer.
`migrations/return/174_people_rescue.sql` removes the trigger, function
and four fields. Save the dates and loss marks before going back. The
return leaves paid goods, residents, supplies and their clocks in place.
