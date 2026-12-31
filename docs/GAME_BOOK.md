<!-- @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/SCHEMA.md §173 | docs/BALANCE_LOG.md Round 92 -->
<!-- @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.233 | docs/MANUAL_PLAN.md §10.211 -->
<!-- @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 -->
<!-- @spec docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 -->
<!-- @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 -->
<!-- @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/SCHEMA.md §166 | docs/BALANCE_LOG.md Round 85 -->
<!-- @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 -->
<!-- @spec docs/BACKLOG.md#O5-44 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 | docs/SCHEMA.md §167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 -->
<!-- @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 -->
<!-- @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/SCHEMA.md §175 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 -->
<!-- @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/SCHEMA.md §162 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 -->
<!-- @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 -->
<!-- @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 -->
<!-- @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 -->
<!-- @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 -->
<!-- @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/SCHEMA.md §153 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 -->
<!-- @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 -->
<!-- @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 -->
<!-- @spec docs/BACKLOG.md#O2-51 | docs/GAME_BOOK.md §12 -->
# ATG — Across The Galaxies · GAMEBOOK (canonical rules)

> This file is the single source of truth for game rules and architecture
> decisions. When a rule changes, edit it *here* so the canon never contradicts
> itself. Dated decisions live in `docs/JOURNAL.md`.
>
> Anything marked **(OPEN)** is not yet settled — do not treat it as canon.

---

## 0. Vision & philosophy

A space exploration, colony-management and inter-player commerce game.
3D planet views (Diablo × StarCraft feel) under a 3D star field
(à la *Out There*). **The game is a real game first.** The chain is an optional export layer, never in the
gameplay hot path and never pay-to-win.

Core loop: **explore → open planets → manage finite resources & population under
efficiency pressure → trade with other players to get what your planets can't
produce.** Scarcity, logistics and diplomacy are the game.

---

## 1. Architecture (the split)

- **Postgres is the single source of truth** for 100% of gameplay: universe,
  planets, land, buildings, ships, NPCs, resources, routes, telescopes,
  visibility, chat, tolls, markets, missions. The **server is authoritative**.
- **The chain is an opt-in vault/passport** for non-fungible assets only. See
  §16. It is never read or written during normal play.
- **No game logic runs on-chain.** A real-time, tick-based simulation cannot.

---

## 2. The universe

- **A single, global, persistent universe.** No rooms, no shards, no resets.
- **Space is a continuous 2D coordinate plane, rendered in a 3D style.**
  Navigation and interception are computed in 2D; depth is decorative.
- A ship may travel to **any Cartesian coordinate** in the known universe. The
  only limits are **fuel** and **survival stock** (see §6).
- **Isolation is emergent (the Fermi paradox).** New players spawn in a sparse
  pocket, far in graph/space distance from populated clusters. They cannot see
  or reach anyone until their telescope scope and routes grow. There is no
  special "starter zone" system — isolation is simply the default state of a
  fog-of-war universe.

---

## 3. Celestial bodies

- **Body types:** **inhabited planets** (owned/colonized), **uninhabited planets**
  (wild — must be **colonized** to become yours, §19), **stars/giants** (§22), and
  **artificial planets** (player-built, mobile space stations, §25).
- **Three landable planet classes: small, medium, large.** Class is intrinsic to
  the planet (it is *not* derived from tile count).
- **Giants are stars, not planets.** They cannot be landed on or conquered.
  They are finite fuel distributors — see §22.
- Sprite sizes `128 / 256 / 512 / 2048` px are **art assets only**, not game
  classes.
- **Tile count is rolled at discovery/mint time**, within the planet's class:
  - Small: **4–8 tiles**
  - Medium: **6–12 tiles**
  - Large: **10–20 tiles**
  - (Ranges overlap by design; class comes first, tiles are rolled within it.)
- **Tech DNA:** at discovery each planet rolls a *partial* subtree of the global
  tech tree. Some cards can **never** be unlocked on a given planet. No planet is
  self-sufficient — this is the primary driver of the trade economy. Full model
  in §18.
- **Climate** — one of **hot / cold / temperate / poison** — determines the
  **presence or absence of advanced resources** on the planet (§8) and shapes
  what can operate there. **Poison planets are unbuildable but still yield poison
  crystals** — a harvest-only body. (Propulsion fuel is **not** climate-derived —
  it comes from stars, §22; the crystals refined into *fuel cells* are, §24.)
- **Quality** (rarity band, e.g. **Class A–F**), orthogonal to size, sets a
  planet's **caps and abundance**: how high its deposit/population ceilings are
  and how rich its deposits start.
- Each planet has **finite natural resource deposits** that **deplete with
  extraction — planets can run dry.** Higher quality lasts longer, but nothing is
  infinite; exhaustion is a core driver of expansion (buy / colonize / trade /
  conquer) and helps keep the mature economy from stagnating.
- Each planet has a **maximum population** feeding the efficiency curve (§10).

---

## 4. Discovery, telescopes & fog-of-war

- **Scope** = the combined range of all telescopes across a player's planets.
- A planet can host **one telescope exactly**. It is a normal, immovable
  building: it consumes **one surface tile** and gains +200 pc of scope per
  level (L1/L2/L3). Scope therefore grows by upgrading that instrument and by
  developing additional worlds, never by stacking telescopes on one world.
- **Weather by telescope** (O2.53). The owner reads the forecast. A working
  ground telescope from level 2 also reads it for every world within its
  current circle, including the rim. Its holder and anyone with a live share
  of that instrument can read the sky. Output on the ground stays private.
  Radar, a shared planet and a better intelligence rating grant no forecast.
- A player can **ping any planet within scope**.
- New zones/planets are discovered by traveling there or by sending a **probe**
  to map the void. Exploration requires the right equipment/capacity.
- **The radar of every hull counts as sight** (O1.102). What its circle covers is
  on the chart, whether the hull is stopped or in flight, and leaves the chart
  once the circle has passed, unless another instrument still sees it. This holds
  everywhere, the space of another player included.
- **Ships are seen by the same radar** (owner, 2026-12-28, O2.55). A foreign ship
  inside the circle of a world, a hull or a probe is drawn on the chart and
  listed in Defense at once, in flight or stopped. Both give the ship and
  captain names. A telescope adds heading at level 1, an estimated destination
  at level 2, cargo and fittings at level 3. The last circle to lose it clears
  the live contact. The personal ship stays hidden. On an agreed meeting
  trip its own sight and watch fall silent too. Only the two captains see
  their commanders come alongside on the meeting card (§21).
- **Warn me** is private to the owner. It starts on for each world and off
  for each ship and probe, including after a change of owner. A borrowed
  telescope gives sight only. Defense records the first crossing into the
  combined reach of the instruments switched on, even in the captain's
  absence. Existing contacts stay quiet when a watch starts. Friends and
  faction mates pass silently. A formation entering together gets one line
  with its count. The report opens the place of entry on the chart.
- **A probe explores** (owner, 2026-12-27). Sent to any point of space, it shows
  every world that enters its radar on the way. While a world is visible, its
  finder can send hulls there or hail its owner. Once stopped, the probe keeps
  watch where it stands, so a captain may post several of them as outposts. An
  adversary who finds one can destroy it, and its sight is lost with it.
- **A probe keeps a journal** (owner, 2026-12-27, O1.103). For each thing that
  entered its radar, it holds the last reading taken before the sight was lost:
  position, date and the stats that were visible. Opened from the probe, the
  journal is a text to read, and the chart draws these memories at 25 % of
  opacity. They cannot be selected and never follow what happened since. The
  journal lives with the probe: once the probe is lost, its journal is lost too.
- **What is made keeps the level of its making** (owner, 2026-12-27). A better
  probe pad changes only the probes built afterwards. The same holds for every
  thing that is made: ground units, accessories, parts of a hull. Nothing
  already made improves by itself.

---

## 5. Communication & sharing

- A **ping** must be **answered by a ping-back** for contact to establish. No
  one-way contact.
- On mutual ping, a **chat channel** opens between the two players.
- In that channel either captain can propose a **meeting in deep space**.
  Pick a point in your own radar, a reachable date and the maximum ships
  that can dock on each side. The other captain can accept, decline or
  send new terms back. Time lists the appointment. The channel keeps the
  decisions and each captain's own sailing orders (EXCHANGE §13.1).
- Each player may then **share planets** and **share telescopes** with the other.
- **Routes can carry tolls** if public, payable **in any resource the route
  owner chooses**.

---

## 6. Movement & navigation

- **Two ways to move:**
  1. **Stargate** — an optional instant shortcut between two planet points. The
     *safe* path. Not mandatory.
  2. **Free-flight** — a straight line to any coordinate, over time, burning
     fuel + survival per distance.
- **A world on the line is a stop.** Each world within 1 pc of the straight
  course between the endpoints holds the ship once per leg for at least one
  game day. Probes stop too. A formation stops together. The personal ship
  is exempt and a gate crosses nothing. Only worlds in sight affect the
  review. The ship adds a discovery and corrects its arrival when its radar
  reaches the world. The ship pays a toll when it can or waits for orders.
  Refusal takes it back to the start, free of tolls. A stop never counts as
  a passenger arrival. See FLIGHT §29.
- **A Stargate route exists only if** you own both endpoints and build the
  Stargate, **or** the price is split between the two owners.
- **Stargates are tied to their planet endpoints.** If a destination planet
  ceases to exist, its Stargate disappears; entering from the origin then drops
  you **near a fixed void coordinate** (empty space) — arrivals scatter
  deterministically (seeded, not live RNG) within a small radius, so exits
  cannot be pinpoint-camped. Void travel is allowed and encouraged. The
  surviving portal keeps this one-way exit, at the place where the lost world
  stood. When both endpoints are gone, nothing remains (DESIGN_GUIDE §9.3).
- **A completed gate never decays.** Only the loss of its endpoints changes it.
  An endpoint without a living host keeps the gate shut until someone settles
  there again.
- **A Stargate endpoint can move:** an **artificial planet / space station**
  (§25) carries its own Stargate and drifts **slowly**, so that Stargate's exit
  coordinate moves with it — mobile network infrastructure.
- **Tolls are hard gates:** no resources to pay ⇒ you cannot take that Stargate.
  Full stop. Fuel is always accepted in payment (§13).
- **Two depletion clocks per ship in transit:**
  - **Fuel runs out → stranded, still owned.** The owner can recover it.
  - **Survival (the food, water or oxygen of a living member) runs out → crew dead, ownership stripped
    ("no honor"). Anyone with the right equipment (e.g. a recycler) can claim
    it.** This is the salvage economy.
- **Interception / piracy:** an attack-mode ship has an activity radius. A
  free-flight path that enters that radius during its travel window triggers
  automatic combat — damage, loss, or destruction. Dead-Stargate void exits
  become natural **pirate chokepoints**. Stargates are the safe way to avoid all
  of this; free-flight is the risky, opportunity-rich way.

---

## 7. Hovering

- A ship is either in space or **hovering over a planet**; both consume resources.
- **Hovering over your own planet** drains **that planet's** stock (as if running
  resupply round-trips).
- **Hovering over a planet that is not yours** drains **the ship's own stock**.
  The ship may **auto-trade** to top up (e.g. `if food < 20, buy 200 food best
  effort` — best effort = the first available matching market pair).
- **At a stop on the way** the ship trades, burns hover fuel and can come
  under attack. Pack the known days and a spare day. A compulsory day at a
  world unseen at launch uses no crew stores. Ordinary consumption resumes
  when that day ends, even while the ship waits for payment or orders.

---

## 8. Resources & materials

Three material tiers:

| Tier | Availability | Fungibility |
|------|--------------|-------------|
| **Basic** | Always mineable on a planet | **Fungible** (tons/stacks) |
| **Advanced** | Sometimes present per planet | **Fungible** (tons/stacks) |
| **Derived** | Only via industry, combining materials | **Non-fungible, per-unit** |

- **Derived materials are intrinsically rare** — their recipes/conditions make
  large quantities extremely hard; expect only a few units at a time.
- **Which advanced materials a planet offers is set by its climate** (hot / cold
  / temperate / poison, §3): climate gates advanced-resource presence/absence.
  Basic materials are always mineable regardless of climate. Full v0 resource
  list in §24.
- **Deposits are finite and deplete with mining — planets run dry** (§3); a
  planet's **quality** sets its starting abundance and its caps.
- **Non-fungible entities:** derived materials, items, NPCs, planets.
- **Fungible = numbers, never touch the chain.** Non-fungibles are the entire
  mint/burn surface (§16).
- **Two different "fuels" — do not conflate:**
  - **Propulsion fuel** — fungible, **star-sourced**, three types (cold / hot /
    gas), each alters travel (§22). Burned to move.
  - **Fuel cells** — the **universal refined resource / "spice"** (à la Dune),
    made in a **refinery from crystals**, usable for anything, and the natural
    **reserve** of the no-currency economy (§13, §24).
- Ships also burn **survival** stock (the reserves of the people aboard, §§6, 12).

---

## 9. Buildings (autonomous policy agents)

A deployed planet is **autonomous**; its buildings run on **player-defined
instructions** (the §15 engine). Capability is gated by building type:

- **Spaceport** → enables landing (needed to use the planet at all).
- **Marketplace** → enables trading.
- **Workshop** → enables repair of ships/accessories. A visitor can buy repairs by the point. The counter holds the quoted price and the workshop takes steel along the work. The host or the visitor can stop or resume it. Unused payment comes back in Claims.
- **Mining / industry** → mint materials from the planet or transform them.

**BUILD ≠ INSTALL — the economy's keystone (canon).** Manufacturing something
and putting it in service are **two separate acts, everywhere**:
- **Ground units (turrets, cannons, tanks), ship upgrades, weapons,
  accessories, derived items** are **manufactured as portable items** where
  the tech tree, politics and industry allow it ("raising the card" on a
  military world) — then **hauled, traded or sold like any item**, and
  **installed elsewhere** by whoever owns them. Installation is gated by
  *physics and permissions* (delivery on-planet, garrison/ship slots, landing
  rights) — **never by the installing planet's politics**.
- This is why worlds with no military production of their own are still
  defensible: they **import their cannons** (or keep **defensive ships
  hovering in orbit**). Production is specialized; protection is a market.
- **Buildings are the exception in one direction only:** the **card** is
  tradeable (canon §9 card acquisition), but the **construction** is local —
  pay on-planet resources, consume a tile; a built building never moves.

**The warehouse (canon).** A dedicated building stores the planet's
**ready-to-deploy reserve**: ground vehicles AND space vehicles (built there,
conveyed, or bought), plus non-fungible items. Capacity is expressed in
**separate balances — small / medium / large vehicle slots + an item count**
(e.g. 2 L + 4 M + 6 S + 50 items). **Warehoused vehicles consume nothing**
(§ the capacity IS the limit). Allied parking is possible, configured **per
planet AND per warehouse** ("ally" = faction member or per-planet whitelist —
the player decides how to serve the lore); **only the owner may retrieve**
their vehicle. Without warehouse space, a small free ground buffer exists;
when buffer and warehouses are full, **factories BLOCK** until the produced
unit is installed, sold or stored. **On conquest the victor takes the ships
in store.** A negotiated surrender lets the old owner collect one [TUNE]
of their own non-personal ships at that port, with its crew and cargo.
It still needs a berth, a crew and fuel to leave. COMBAT §§5 and 29.5
settle the stores and the other vehicles. The siege lock applies to warehouses too
— war starts, too late: prepare before they arrive in range.

**Markets & manual trade (canon).**
- **Per market building, ONE automated trade slot PER LEVEL** (L1 = 1,
  L2 = 2, L3 = 3): each slot holds one vehicle/item listing (spot buy-now OR
  timed auction) or one fungible trading pair — market breadth costs
  buildings, levels and tiles; upgrading a trade centre adds a slot.
- **This limit applies to FULL-AUTO trade only.** A player may always send a
  **manual purchase offer, at any price, on anything visible in a public
  warehouse**; manual offers resolve manually between players (accept /
  decline / counter).
- **Warehouses are public or private.** Public: content browsable — but
  **only by a buyer docked at a commerce dock** of the planet. Private:
  content hidden, **cannot be used as sales stock** — a strategic reserve
  with **exclusively manual entry/exit**.
- **The merchant-planet exception (canon).** A planet under **Mercantile
  governance** trades **survival resources (water, food, oxygen) AND
  propulsion fuel** innately —
  **always available to trade, no market building required**. The owner sets
  a **minimum keep-for-self floor per resource**; everything above the floor
  is available to trade. This is the true privilege of a merchant world —
  hospitality is its nature, not its infrastructure.

**Spaceport docks = trade throughput (canon).** The number of docks limits
how many ships sit grounded WITHOUT entering a warehouse — i.e. **the max
simultaneous traders** on the planet. Docks can be **reserved** for self and
allies ("ready to depart"). Deploying a ship OUT of a warehouse takes time
AND requires a free dock; ground units deploy from warehouse to field
directly (minutes to a few hours).

**Warehouse exceptions (canon):** a vehicle in a warehouse is the ONLY state
where (a) it can be **frozen for NFT export**, and (b) **its crew can
disembark and return to the player's hand** — binding holds elsewhere,
apart from a founding expedition (§12).

**Construction vs. minting — two different acts:**
- **Constructing a building** = pay its resource cost from resources available on
  the planet, and consume one free tile (§18). Any *discovered/unlocked* building
  can be built as soon as you can pay. You may **convey resources from your other
  owned planets** (via freighters) to accelerate the planet you're focused on.
- **An ordinary industry mints one thing.** Each industry building has a single
  recipe. With a team at work, materials and room in store, it consumes its
  inputs and makes its output at the chosen rate and efficiency (§10). To
  produce three different outputs you need **three industries** = three tiles —
  another reason large planets matter for diversity (§18).
- **Everything is paid as it is used** (owner, 2026-12-27). A trip burns its
  fuel along the way, buildings, ships, units, articles, repairs, refits, gates, batches and orbital works take their goods as they progress. A boosted winch draws the remaining fuel as it hauls. A
  missing good stops the works, which start again when it is there. The owner can suspend a work, which then waits for a manual restart. Abandoning it returns half of what it has taken. What
  has no duration is paid at once (DESIGN_GUIDE §6.0).
- **One level 3 mine per planet can become an Autonomous Generic Mine for good.**
  The mine stops for the works. Free adults can shorten them. Abandoning
  them restores the mine with its crew. At delivery its crew becomes free.
  The new mine keeps its plot, level and run setting. It works alone. All
  twelve basic materials come out at the trace rate,
  including those with a deposit, even a dry one. It takes
  nothing from the deposits and makes no crystal. The former deposit
  becomes free when the works finish (DESIGN_GUIDE §3.3).
- **The farm can make several foods at once** (owner,
  2026-12-27). One food at level 1, two at level 2, three at level 3, each
  consuming its own resources. A food whose resources are missing stops alone.
  The foods share one team and stop together when it leaves.
- **Three foods, not equal, all eaten by Humans and Vess** (owner, 2026-12-27).
  Staple rations are the reserve of both peoples: they feed less per tonne.
  Preserved food is the fine food of the Humans, cultured meals that of the
  Vess. Three different resources lead to food, so almost every world can feed
  its people, more or less well (DESIGN_GUIDE §4.2).

Per-building configuration includes:
- **Mining/industry:** the **% of current efficiency level** to run at (you
  deliberately run below max — see §10).
- **Repair shop:** which items you fix, which ships, or friends-only, and at
  which price. A port sells landing, berths, guest parking, repairs, fuel,
  provisions and air for the crew (EXCHANGE §12).
- **Marketplace:** which trades are accepted, rates, and **limits (absolute and
  daily)**.
- **Landing (spaceport):** who may land — **self / friends / neighbours** (a
  neighbour = arrived from a nearby planet) **/ everyone**, with exclusions,
  sanctuary and reserved berths (DIPLOMACY §4).

**Card acquisition** (how you get a building card to place):
1. **Burn an NFT.**
2. **Per-planet tech tree** — spend resources to unlock the card (this is also a
   production-balancing sink). The available tree is the planet's rolled tech DNA
   (§3); not everything is unlockable everywhere.
3. **Buy from other players** — directly or via automated trade.

---

## 10. Efficiency, population & employment

The quantified rules are in DESIGN_GUIDE §3.2-v2.

- Efficiency follows a **right-shifted bell curve**: you never want to
  overstaff or max out any single stock — the optimum leaves headroom on
  every axis. **The curve is per-domain AND per-resource**, and it is kept
  whole for each working shift. Under-staffing is punished too. This is a survival game — keeping
  balance is the craft, and over-expansion leaks everywhere (the "Roman
  Empire" effect).
- **A world's population is a mix of peoples** (§12), each drawing its own
  supplies. The world remembers who lives there: founding, conquest, sale and time never
  draw the mix again. Settlers keep their people from boarding to landing. A
  new home holds all three peoples. Humans and Vess are born and grow old.
  Forged are built in a workshop, wear out in service and are overhauled.
  Every job is open to everyone.
- **The workshop takes Forged apart.** The owner orders a number. Worn ones
  go first, then those in service. The workshop does one amount of work a day:
  recycling first, then overhauls, then new Forged. The population falls as
  they are taken apart, and the store receives half of the light steel and
  silicon of a new one for each Forged in service, a quarter for a worn one,
  never the fuel cells. A post empties only when no adult is left to hold it.
  A world never loses its last inhabitant this way. The order can be stopped:
  what is done stays done.
- **Population reads in thousands.** One person of the simulation stands for
  one thousand inhabitants, so 178 of 12300 is shown as 178k of 12300k. The
  unit is display only: every rule, cost and rate below uses the plain number.
- **The people live somewhere.** Every inhabited world shows a settlement dome
  on its surface, even without a single building. Selecting it opens the
  affairs of the world. It takes no plot, costs nothing and has no effect on
  any rule. It falls derelict when the world loses its people and stands as
  new once the world is settled again.
- **Humans and Vess have three ages** — children, actives, seniors — aging on
  fixed epochs; only actives work; children and seniors eat smaller
  rations but produce nothing. The stats page shows ages for these peoples
  and service and wear for the Forged.
- **The solar field and wind turbine employ nobody.** One of each per world, on a plot, supplies a few fuel cells without crystals. Sunlight over the day and the current sky govern the field. Wind governs the turbine, which needs a world with weather. The pair supplements the store and helps pay a small garrison (DESIGN_GUIDE §§6.1–6.3).
- **Artificial land employs nobody.** One per world, on the shore and outside the plots. Each level opens one more plot, up to one, two or three by the size of the world. It uses fuel cells every day. Without them the buildings on its plots stop and lose nothing. Poison worlds and artificial worlds cannot have it (DESIGN_GUIDE §6.4).
- **The Autonomous Generic Mine has no jobs.** Its output follows the run setting and free storage (§9).
- **Other buildings employ.** A building's optimal staffing **scales with
  the planet's total population**: productivity scales with population
  *through employment*, never through a global multiplier. Leave a grown
  planet un-rebalanced and every staffed building drifts left on its bell —
  neglect **erodes**.
- **Staffed industries need a team.** With nobody at work the recipe takes
  nothing and makes nothing. The machine stops, its working lights go out
  and it falls silent. A team away at school or entirely on standby is absent
  until it returns. A farm stops all its foods together. The first hand
  restores the usual curve. An ordinary mine needs hands even for traces.
  A running order follows its own terms, including aboard a Crusader.
- **A smelter can burn surplus stock.** A last resort for goods that can be
  neither sold nor used. The player picks one resource and an amount. While it
  burns, the smelter smelts nothing; its recipe, team and setting stay, and it
  goes back to work by itself at the end, with no retool. It burns one tonne of
  star fuel for every ten, both little by little. Nothing comes back, and it can
  be stopped at any time (DESIGN_GUIDE §6.5).
- **A service slows down without its people and never stops for lack of staff.** A port, a
  market, a warehouse, a clinic, a telescope and every other service without
  a recipe keeps its full service as soon as its recommended crew is present.
  Below that crew it follows the same bell as the industries. With nobody at
  all it still gives the bottom of the curve, about an eighth of its service.
  A larger crew adds nothing. The military district and weapon foundry
  keep the whole curve, including the loss for a crowded line. Food can always
  be landed and bought, whatever the crews. The list of what slows down in
  each building is in DESIGN_GUIDE §3.4.
- **Natality needs residential districts** (L1 establishes it, higher
  levels boost it) and follows good management: average efficiency and
  local surplus of water/food/oxygen feed the cradle; deficits brake it
  **even when imported stock fills the warehouses** — imports feed
  bellies, not growth.
- **Unemployment kills.** Past a small tolerance and a grace period, the
  jobless die in waves that strike the whole population — employees
  included, dragging every building's staffing down with them (momentum).
  Every new world is born on this clock; the colony grace shields the
  opening. Beyond a threshold, **exodus — settling other worlds — becomes
  the rational move**: population pressure is the engine of expansion.
- **Over-capacity is allowed** but illness and mortality grow
  **parabolically** past the cap; **clinics** (a dedicated building)
  push illness down.
- **Hunger and thirst.** Humans and Vess die over 3 days without drinking
  water or 10 days without food. On a planet and aboard a Crusader, each
  day's losses come from children and seniors together, in proportion to
  their numbers among the peoples short of that ration. Only the rest
  comes from adults. Running out of oxygen where the air cannot be breathed
  kills every human and Vess at once.
- **A world of Forged alone** keeps its owner. Only their own needs raise
  supply warnings. Without cooling water or fuel cells they go on standby.
  Without silicon parts they wear out faster.
- When the last Human or Vess dies and Forged keep the world, its owner
  can call a civilian ship from Population. It sells a party with five days
  of supplies for goods of that world. One purchase per captain in 24 real
  hours. The usual needs apply on landing (EXCHANGE §14).
- **Medicine is optional, never a survival clock.** Its burn follows the
  demographic pyramid (children and seniors consume more medicine than an
  active). A supplied population receives the illness mitigation; the bonus
  ends at the exact exhaustion of the medicine reserve, resources never go
  negative, and any production surplus remains ordinary tradable stock.
- **Extinction strips ownership.** The world reverts to wild **keeping
  its buildings and unlocked knowledge** (a recolonizer's windfall);
  its governors and the holders of its building posts die with the colony.
- **No moral guardrails** on demographic choices (ship away your actives,
  dump your seniors — "no honor"); the counterweight is **observability**:
  good telescopes read a world's deaths and exoduses by category, so a
  sovereign's conduct is legible to the neighbourhood.
- **Required UI:** viewing a resource/unit shows its exact curve and
  current position. Each planet's **stats page** lists every building with
  its goods, its crew or automatic operation, its service level and what holds it back. It shows
  the peoples present, their work and the supplies they risk losing.
  Births and health appear only where humans or Vess live.

---

**Trades (O2.48).** Every people can learn every trade. With any humans or Vess present, housing teaches working adults, a class at each daily count. Forged alone change trades at once for free, even without housing. Civilians can run every building. Specialists speed one family of batches; settlers carry their trades and seniors retain them without giving a bonus. See DESIGN_GUIDE §4.4 for the targets, bill and ceilings.

## 11. Governance

- **Small planets** run with **no governor**.
- **Medium planets** require **1 governor**.
- **Large planets** require **3 governors**, else they run at **half efficiency**.
  A **medium planet** without its governor runs at **three quarters** of its production. A parked personal ship
  fills one post (§21).
- A **governor is an NPC** acting as a governing agent.
- **Governors are permanent — once installed, never changeable.**
- **The effective capability of a planet is the intersection (most-restrictive
  mask) of all its governors.** More governors = more constraints = large planets
  are powerful but hard to steer.
- **A governance preview** (resulting allow/deny mask before committing) is a
  **required** part of the mechanic, not polish — because the choice is permanent.
- **Governance specializations (canon).** Beyond its building mask, each
  archetype grants its planet an **innate privilege**:
  - **Militarist** — the war monopoly: unit & weapon production, conquest ops.
  - **Mercantile** — innate trading of survival resources + fuel with a
    keep-for-self floor (the merchant-planet exception).
  - **Industrialist** — *forge world*: industrialists governing alone can change
    one building at once every 24 game hours across the whole world. A
    docked personal ship counts. They shorten timed changes and construction.
  - **Scientific** — *deep sight*: its telescopes & probes reveal scanned
    planets' tech-DNA, deposits and quality (+1 intel tier) — intel becomes a
    sellable good, shareable like telescopes.
  - **Civic** — *haven world*: illness decays faster, settler accident risk
    is halved departing AND arriving, visitors take no landing wear.
  - **Diplomatic** — *neutral ground*: any player may dock and trade WITHOUT
    established contact (localized exception to ping-back — the Silence
    breaks *at their table*), and the world hosts multi-party chat channels
    (mediation).
- **A diplomat at the landing.** A diplomat serving on the combat M can
  ask for surrender once. The guns of both captains fall silent at this
  world while the offer stands. The defender can yield the world, refuse
  or ask the invader to withdraw. The defender can leave instructions
  before the assault. Without them, silence means refusal. The clock
  keeps running and the invader gives up further reinforcements. The
  survivors ashore stay with the colony either way (COMBAT §29.5).
- **The full-diplomatic sanctuary (canon).** If **every governor of a planet
  is a Diplomat** (1 on medium, all 3 on large) **AND a diplomatic district
  of the highest level is built** — sanctuary is an EARNED status, not a
  governor trick — then **hostilities cannot be initiated ON the planet** — its ground and its docks; the **hover band
  stays normal space** (no third-party fleet ever parks under sanctuary
  protection). It **cannot be conquered**; it changes hands only by trade.
  The price: the intersection mask forecloses the military branch — and
  market L2+ — forever, and the governor commitment is permanent: sanctuaries
  are mediation grounds, never AMM hubs.
- **Same-type stacking (canon).** Installing **several governors of the same
  archetype stacks their planetary stat advantages** — a triple-Mercantile
  large is a deeper merchant world, a triple-Militarist a harder fortress.

---

## 12. NPCs & characters

- NPCs are obtained by **loot boxes** or by **burning an NFT**. Loot boxes yield
  **only NPCs** — nothing else.
- **Individual stat rolls (canon):** even two NPCs of the same type/rarity
  carry **different stat boosts, rolled at loot time** — every character is
  unique; opening pods is a gamble on quality, not just on role.
- **Characters can be human, robot, or humanoid alien**, and are **he / she /
  androgynous**. **Any people can hold any role — including governor.** No
  race gates any capability, rarity or politics.
- **A look for life.** Gender and face are drawn at creation, at equal odds, and never change: neither a sale, a transfer nor an appointment touches them. They have no effect on ability, rarity or price. English says *they* of an androgynous character; French describes them without agreement.
- **People decides supplies.** A person has the same needs aboard a ship as in the population of a world. Humans and Vess take food, water and oxygen. Both eat the three foods: preserved food is the best for Humans, cultured meals for Vess, staple rations serve both less well (DESIGN_GUIDE §4.2). Forged take coolant water and fuel cells.
- **A Forged never starves.** Without cells or coolant it goes on standby, gives no bonus and wakes when supplied. A ship cannot leave with too few active hands. A flight under way goes on.
- **A character's role is flexible** — a **pilot** can serve either as **ship
  crew** or as a **governor**, or run a **spaceport**. Each post accepts its own roles.
- **Civil pilots** specifically:
  - in a ship's **crew** → **reduce the accident risk of population/settler
    trips** (§19);
  - as a **governor** → enable **safer landing & leaving**, both for you and for
    your planet's visitors.
- **Binding is permanent and shares the host's fate — with TWO exceptions.**
  An NPC is installed on a ship, a vehicle, a planet or a building. A resource
  cannot hold a character. If the ship is destroyed, the NPC dies with it. A ship
  without fuel keeps its crew alive until the rations of its living members run out (§6).
  **Warehouse (canon): while a vehicle is stored there, its crew may
  disembark and return to the player's hand. Founding: the ship that founds
  a colony is spent, and its crew steps off with the settlers** (FLIGHT §7).
  Everywhere else a crew never steps off alive.
  Governors are never releasable (planets have no warehouse state).
  If the **planet is conquered**, its bound governors are **lost to the
  conqueror** — they serve the *world*, not the owner, so they transfer with
  it (exactly as they do when a planet is traded). Permanence is never
  launderable: no event un-binds a living NPC.
- **A character can run a building** (owner, 2026-12-26). One
  post for each building, which accepts only some roles: a spaceport takes an
  engineer or a pilot, never a merchant. The character gives that building a
  bonus drawn from their own statistic. The assignment is permanent, as for a
  governor: the character is lost with the building, demolition included, and
  passes to the winner of a conquest or the recipient of a sale or gift.
  A dismantling names the person lost before the order. The end of a
  colony also costs its holders. DESIGN_GUIDE §4.3 gives the roles and
  effects, including the headquarters that grants only a right.
- This closes an economic loop: loot boxes (a resource sink) → NPCs → bound to
  assets → lost on destruction → buy more.

---

## 13. Economy & trading

- **There is no invented currency. Ever.** All value is denominated in
  **resources available in the universe**; the seller decides which resource(s)
  they want.
- **Fuel is accepted everywhere** (owner, 2026-12-25). Whatever is offered, a good, a service, an item or a passage, can be paid in
  pure star-fuel: cold, hot or gas. Every world sets its own rate for each type
  and cannot refuse one. This is the way out when a buyer lacks the good that
  the seller asked for. Fuel stays a physical good: it is only extracted or
  produced, it is carried, and it can be bought from a pair, an offer of
  hospitality or a port pump. Paying a toll in fuel is therefore a real choice.
  EXCHANGE §§11–12 and 14 cover all twenty-one payments, including a rescue.
  Each ship and each automatic order has a fuel price limit and a tank
  reserve (O3.9, EXCHANGE §11.4). The ship uses the asked good first. Only
  the captain paying immediately can accept an exception for that payment.
- **Meeting in person.** An announcement can start a conversation. A
  meeting requires a separate agreement. Each side brings its commander
  and chooses its own escorts. They fly on their own reserves. The card
  shows who has docked. While both are docked the two captains sit at a
  **table**. Each puts resources, pieces, plans, packed vehicles, ground
  units, passengers or free characters on their own side and sees both
  offers. When both agree, all of it changes hands at once, without fee.
  Never a whole ship, its crew, a mounted part or a character at a post. The
  goods must fit in the docked ships. Uneven exchanges are allowed. Only
  the two captains read the record (EXCHANGE §13.2).
- **Attack at a meeting.** While both are docked, either captain can attack.
  The meeting and the table end, nothing changes hands and an ordinary battle
  opens on the spot between the escorts. Both commanders go home, never a
  target. Cargo and escorts are the stake. Only the captain attacked learns
  who struck. A ship docked at a meeting has no new-player shield until it
  leaves the point, and the departure review says so (EXCHANGE §13.3).
- **Goods are planet-local.** A building, industry or market operates only on
  resources **physically present on its planet**; a market trades that planet's
  stock. To use resources elsewhere you **haul them** with freighters (§14) —
  value and goods never teleport.
- **Management is remote, goods are not.** You configure and manage **any planet
  you own from the interface, without moving your personal ship there** — only
  *resources* must be co-located, not *you*. (The personal ship adds governance
  capability when parked, §21, but is never required for routine management.)
- **The Galactic Exchange** lets a Sovereign trade by correspondence on the
  places already visited. The goods still travel by ship (BOURSE).
- **Fungible resources** trade via an **AMM**: a constant-product pool per
  resource pair per market; **the seeder's deposit ratio sets the initial
  price**, and the price drifts as the pool skews. Expect **N² pair
  fragmentation** and emergent reserve resources — this is intended; smart
  marketers exploit pair scarcity. (Auction/bid **escrow** is system-held —
  the sole exception to physical co-location, because escrow must be neutral.)
- **Non-fungible entities** (derived materials, items, NPCs, planets) trade via:
  - **Stop-price buy-now**, or
  - **Timed sealed max-bid auction** — buyers submit a max price; funds are
    escrowed/locked until the auction ends and pulled directly from the winner.
    "Price" is whatever resource the seller named.
- **Any planet-available resource can be used to buy/sell.** If a trade is
  denominated across two resources both available on the planet (e.g. pay gold,
  seller wants copper), it routes as **two legs**, and the **marketplace levies
  its fee on each leg** ("double fee"). Smart marketers leverage pair scarcity.
- **Loot box pricing** is dynamic, recomputed several times per day
  (admin-configurable), based on the **total universe supply of each resource**:
  the more abundant a resource, the more *units* of it a box costs. This sinks
  common resources. Requires a periodic **global-supply aggregation job**.

---

## 14. Ships

**Taxonomy = `Category × Size`**:

- **Categories:** **Combat**, **Cargo**, **Civil**.
- **Sizes:** **Small**, **Medium**, **Large**, so 9 hulls.

Named ships are **roles/loadouts within a category**, not separate hulls:
freighters = **Cargo**; civilian/settler transporters = **Civil**; fighters
(bee/bird/star crusader) = **Combat**. **Harvesting is not a hull category — it is
an accessory role:** mount the **harvest accessory** (or another accessory of GEAR_CATALOG) to mine
stars, collect junk, or scan (harvest accessory below).

**Every ship is one entity = hull + slots + tanks + crew + cargo:**
- **Hull** (category × size): base stats + the **slot layout** (how many
  engine / fuel / armor / OBS / weapon / accessory / cargo slots, and which are
  allowed).
- **Modules:** engine optimizations, fuel tanks, armor, OBS, weapons, cargo
  containers, and **special accessories** (harvest rig, junk collector,
  metamorphic hull… full list in GEAR_CATALOG). Visible fittings attach to
  the hull as 3D geometry (§26, ASSET_PIPELINE §10).
- **Climate adaptation.** Hulls with accessory slots come
  with a removable metamorphic lattice. Probes and personal craft have
  no such slot. The lattice enables a molecular rewrite to one of three
  chemistries, for heat, cold or radiation. A ship can begin the rewrite
  when docked, hovering, idle or stranded. It stays still until the
  rewrite finishes. This costs time alone and needs no workshop.
  Finishing a rewrite replaces the previous chemistry. Removing the
  lattice clears the adaptation.
- **Upgrade slots** (2 levels each): **engine, armor, cargo capacity, fuel tank,
  primary weapon (air-to-air), secondary weapon (air-to-ground)**. Business
  rules: **only Combat ships carry weapons; only Cargo ships carry cargo-capacity
  upgrades.**
- **Tanks:** fuel **by type** (cold/hot/gas) + **survival** stock
  (water/food/oxygen).
- **Crew:** NPC(s), permanently bound, share the ship's fate (§12).
- **Cargo:** fungible tons in containers + non-fungible items.

**Range is derived, not a fixed stat:** reach ≈ fuel capacity × fuel-type
efficiency (from the installed engine build) − weight penalties (weapons / armor
/ cargo slow the ship and raise consumption). **Survival capacity** separately
caps how long a *crewed* trip lasts before the crew-death clock trips (§6).
Figures: DESIGN_GUIDE §8.4.

**Fuel × engine:** a hull has one engine type, cold, hot or gas, fixed when it
is built, and burns that fuel only. The type changes speed, burn and stellar wear
slightly (DESIGN_GUIDE §8.3). You build a ship for the fuel your local stars
provide, a specialization and logistics driver like tech DNA for planets.

**Landing rules (who can land without a spaceport):**
- **Personal ship** — always (§21).
- **Small Combat ships** — land anywhere, no dock needed.
- **Colony ships** — can land on a **wild/uninhabited planet** (the colonization
  bootstrap, §19).
- **Crusader (Combat L)** — never lands or enters planetary storage.
  A flying dock cannot take another Crusader.
- **Other landing craft** — require an eligible spaceport berth.

**The flying colony.** A Crusader launches into orbit. At launch,
one quarter of the source population moves aboard in its existing age
proportions, up to 2,000 people [TUNE]. Those people and their starting
supplies come out of the colony. Staffing on the ground falls accordingly.
The daily shipboard census tracks births, ageing, employment against 400
jobs [TUNE], deaths and survival. Residents breathe oxygen from inventory
and cannot survive its exhaustion.

Housing and factories at level three, full technology, three level-three
spaceports and three level-three warehouses form the fixed infrastructure.
There is no onboard market. Carry up to 800 tonnes [TUNE] in stores,
separate from cargo, equipment, crew provisions and fuel. Use shuttles
to trade with the surface. The onboard queue can build eligible ships,
equipment, every printed plan and ground vehicles, taking materials from shipboard stores as work progresses. Finished vehicles wait in the three warehouses,
with separate places by size, and leave in the hold of a docked ship. One
level-three pad builds five probes per game day [TUNE] while the ship is
stopped. The ship never builds another Crusader nor a colonizer (owner,
2026-12-25). A
Crusader is a mobile planet: it is shown like a world on the ground, turrets
included, in a view of its own (DESIGN_SYSTEM_APP §14.168). A docked ship can fit gear
from the carrier.

Each hull size has six berths [TUNE]. Everything hovering with
the carrier moves with it (owner, 2026-07-21): every own hull within escort
range that could take an escort order joins at departure, unless the captain
keeps it behind. Once residents are fed,
guest crews draw rations from shipboard stores and escorts draw hover
fuel. A shortfall falls back to the guest's own supplies under FLIGHT
§§14.4–14.5. An escort can be stranded. For a gate crossing, docked
guests go inside the carrier. Exterior escorts must detach and cross
separately. No crossing may scatter settlers into open space.

**Harvest accessory (stars & remote resources):** harvesting requires the
**harvest accessory** (any hull with a free accessory slot; Cargo hulls suit it
best for storage). Yield scales with proximity — **the closer you harvest, the
more you extract, but the more hull damage you take** — with a **zero-damage /
low-reward standoff distance** at the safe edge. This is the moment-to-moment risk
dial that pairs with the star's *unknowable* remaining fuel and supernova risk
(§22).

**Salvage:** ships fitted with the **junk-collector accessory** (recyclers)
collect **space junk** and claim ownership-stripped dead ships (§6, §22).

---

## 15. The policy / instruction engine (the spine)

**One system powers every autonomous behaviour in the game.** Ship missions,
free-flight attack/defence rules, building production %, repair rules, marketplace
terms, landing permissions, governor masks and auto-trade are all the *same
object*: **an entity + a declarative ruleset + a tick evaluator.**

- The player picks from a **library of predefined strategies** (escort,
  patrol-and-engage, trade loop every N days, fleet support…) with conditions,
  not free-form programming (FLEET_INSTRUCTIONS).
- **Manual-first:** automation is always optional. A player can directly order a
  hovering ship to attack a planet or a ship in range *right now*, with no policy
  at all. Instructions merely automate what you could do by hand.
- **Stackable conditions:** rules compose. Defensive postures range from *attack
  everything in range* → *only unknowns* → *respond to attack only*, and stack
  (e.g. *attack unknowns in orbit* **+** *respond to attack* — the latter
  retaliates even against a friend who fires first).
- The **simulation is tick-based** with on-demand catch-up when a player loads;
  the client interpolates for a real-time feel. This is what makes the world
  live while players are offline.

---

## 16. Blockchain / NFT bridge (opt-in)

- The registry is local, not a real chain (OPTIONAL_SERVICES §5).
- **Fungibles never touch the chain.** Only **non-fungibles** (derived materials,
  items, NPCs, planets, building cards) are mintable.
- **Extract** → vehicles must be **in a warehouse** (the only freezable
  state for units/ships); then, after a **vulnerable packing window**, the server
  **locks/escrows** the DB row and **mints** a matching NFT. While minted, the
  asset is **frozen in-game** (unusable, immune to routine simulation decay) —
  but it remains **physically present**: supernovae and conquest still apply.
  *The token is a deed, not a bunker.*
- **Burn** → the server **credits the asset back** as live in-game state
  ("burned net as assets").
- **Repeatable.** An asset may be extracted again after it came back. Each
  extraction goes through a new packing window and a new token. The former
  token is void for ever.
- **Maker's share.** A small share of each resale of the token goes to the
  player who made the asset. The maker is the account that held the workshop
  when the asset was delivered, and never changes. An asset that nobody made,
  such as a discovered world, has no such share.
- A **relayer/oracle** watches chain Mint/Burn events and reconciles DB lock
  state. That relayer is the *entire* blockchain surface area of the live game.
- `Planet.sol`, `Ship.sol`, `Building.sol` and the ERC1155 `Tokens.sol` can serve
  as mint targets. No contract runs game logic.

---

## 17. Rendering

- **Galaxy map:** true 3D bodies, ships and star field in three.js. Navigation
  and intersection use the same planar coordinates as §2.
- **Planet interior:** 3D terrain and structures seen through a rotatable
  isometric camera with a **card hand** at the bottom.
  Card types: **constructions** (mines, refineries, commerce, industry,
  residential…) and **NPCs** (pilot, starfighter, diplomat, engineer, merchant…).
  The player can also select a surface tile with the keyboard.

---

## 18. Tech tree

The engine of specialization, progression and production-balancing.

- **One global tech DAG.** Nodes are capabilities/cards (buildings primarily).
  Each node carries:
  - `category` — mining · industry · commerce · residential · military ·
    research · …
  - `prerequisites` — parent nodes (the DAG edges).
  - **unlock requirements** (to *reach* the node, once per planet):
    - resource cost;
    - required **buildings present** + minimum building **stats**;
    - required **governor politics** (e.g. anything military ⇒ military politics);
    - required **industry present** on the planet.
  - **placement cost** — resources per placed instance.
  - **tile cost** — **always exactly one tile** per building, the probe pad
    excepted (DESIGN_GUIDE §6), so large planets
    are valuable for *diversity* of discovery, not just quantity. A planet has
    one probe pad at most, and its level sets how many probes start there in a
    game day: 5, 10 or 15 [TUNE] (owner, 2026-12-27).
- **Per-planet seed → availability mask.** Each planet's seed deterministically
  (a) selects *which branches exist* on that planet — some are **never**
  available — and (b) caps *how deep* you can go per branch. Availability is a
  pure function of `(global DAG, seed)`: recomputable, reproducible, no per-planet
  tree stored.
- **The never-gated set.** A handful of nodes sit at the **very first level of
  every planet's tree**, always available regardless of seed: **telescope,
  probe pad, depot, mine, solar field, wind turbine, `colony_program`, the base spaceport and the artificial land**. The artificial land is the only one that asks for a study everywhere and that a poison or artificial world refuses. Placement
  is still paid. This
  underwrites the starter guarantee (§19); for the spaceport it further
  guarantees that **every ownable world can always host a launch base and mint
  a colonizer**, so a poor tech-DNA roll can never soft-lock expansion (§19.3).
  Higher spaceport levels (M/L docks) remain normal depth-capped tech.
- **Accessories are part of the tree.** Each ship accessory is a node behind the
  building that makes it. The seed decides which ones a world can learn, one study
  unlocks one of them, and its building then makes it. The colonizer, the
  metamorphic hull and the harvest rig are always available and need no study. A
  bought accessory mounts anywhere without study. Draw and cost: GEAR_CATALOG §4.2.
- **Two phases:**
  1. **Unlock** (once per planet): meet all prerequisites + pay the unlock
     resource cost → the card becomes available on that planet. **Unlock is
     permanent knowledge** — a later loss of a prerequisite building does **not**
     re-lock the node. **But usage can be capped by lost infrastructure:** if the
     industry that *mints* an accessory (e.g. beam lasers) is destroyed, you keep
     your existing stock yet cannot produce more until you rebuild that industry.
     *Knowledge is permanent; production depends on live infrastructure.*
  2. **Place** (repeatable unless the catalog declares the building unique):
     pay the placement resource cost, consume free tile(s). The telescope is
     explicitly unique per planet; every placement is still rechecked by the
     server against tile, instance and governor constraints.
- **Consequences:** seed → forced specialization → mandatory trade; governor
  politics gate whole branches, so on a **large planet a node needs *all 3*
  governors to permit it** (intersection mask, §11) — one off-politics governor
  forecloses a branch permanently; resources spent at both unlock and placement
  form a **double sink**.

---

## 19. Starting the game & monetization

- **Every player starts free** with **one random planet** (rarely two or three,
  DESIGN_GUIDE §2.2b), the T0 knowledge, 350 residents and a few **lower-bound
  random resources** to begin building.
- **Starter guarantee (canon):** a planet's minimum *extractable* resource total
  is always **≥ the price of a telescope + a probe + some spare**, and
  **telescope + probe are never gated** (first level of every tree, §18). Every
  player can therefore always bootstrap toward exploration.
- **Foreign schemas (O5.40).** A world can read a printed schema of a design that its tree lacks. It then builds it on artificial land only, never above the level limit of the world that printed the schema. The technologies before it stay required (DESIGN_GUIDE §6.4).
- **Starter knowledge (canon):** the starter planet
  begins with the **T0 never-gated building set already unlocked as knowledge**
  — telescope, probe pad, depot, **mine**, solar field and wind turbine (placement is still paid), so that a
  player can never spend the grant before affording the mine. A colony receives
  the same T0 knowledge when it is founded (FLIGHT §7). A purchased planet does
  not (OPTIONAL_SERVICES §5.2).
- **Planet spawn:** the free first planet and bought planets alike spawn **as near
  to the player as possible** — but placement is random, so you sometimes draw a
  **distant** planet (bad luck or good luck; the game never tells you which).
- **Pocket luck (canon):** the pocket's composition is
  slightly randomized — always **1 star**; **1 starter planet, with a 1% chance
  of 2 and a 0.1% chance of 3**; **2 near uninhabited planets, with a 1% chance
  of 3 and a 0.1% chance of 4** [TUNE]. Every *extra* starter planet is born
  **colonized, populated and granted exactly like the primary** (same starter
  guarantees, same 45-day account binding); the personal ship, free Cargo hull
  and pilot are granted **once**, docked at the primary.
- **The latent frontier (canon):** every new join also
  seeds **a few very-far, uninhabited bonus worlds**, placed strictly **outside
  the current visibility of every existing player** — if no such position can be
  found, the world is simply **not spawned** (a crowded universe self-throttles
  the flow; intended). The farther from the settled center, the **richer** they
  are: better quality, larger, denser deposits, **richer tech DNA**,
  **abandoned buildings** of increasing count and level, leftover supplies —
  and **~25% keep their own star** [TUNE]; the rest are fuel deserts whose
  wealth is paid in expedition logistics. They are the slowly-accumulating
  reward that later explorers uncover: production on unowned worlds stays zero
  (§10), and everything standing is **inherited on colonization** (§19.3).
- **Buying planets is the business model** and **the only place real money enters
  the game** (fiat, via Stripe). A purchase **mints a new random planet** entity
  for the buyer. Indicative pricing: **€2.99** (one random planet) / **€9.99**
  (pack of 5). The first planet is always kept.
- **A purchase is a draw, never a choice** (owner, 2026-12-26). The world is drawn
  after the payment. Nobody sees it before, nor any figure of what it could
  hold, and it cannot be refused, exchanged or drawn again. Otherwise everybody
  would keep only the best worlds. The offer says the price, the number of
  worlds, the minimum grade paid for and the odds of each grade.
- **Three ways to expand your holdings:**
  1. **Buy** a planet (fiat) — the **fast pass**, spawns near you (§ spawn rule).
  2. **Colonize** an **uninhabited planet** (§3) with a **colony ship** — the
     explorer's payoff. Building a **spaceport** (never gated, §18) on any world
     you own mints your **first colonizer for that world free** once the
     `colony_program` is also unlocked; further colonizers are crafted at the
     spaceport for resources (§19.3). Establishing the colony requires **moving
     population as settlers** from an existing planet (via **Civil** transport),
     and the trip carries an **accident risk**; a **Civil pilot** in the crew
     reduces it (§12). The barrier is **population + logistics** (200
     settlers, a Civil hull, a real trip), not a tech-DNA or resource wall — it
     ties expansion to your population economy (§10).
  3. **Trade** — **planets can be traded between players** (like any non-fungible
     asset, §13), and are also won by **conquest**.
- **Not pay-to-win:** you buy *board presence and more rolls of tech DNA*, not
  power — every planet is still gated by tiles, efficiency caps and management,
  and colonization/trade/conquest are all fully non-paid paths.
- **Guardrail (canon):** buying is the *fast* escape from a stuck start, **never
  the only one** — the starter guarantee above ensures a patient free player can
  always eventually reach the network and trade out.

### 19.3 The colony program — the anti-soft-lock reform (canon, owner decision 2026-07-24)

Colonization must never be locked by a planet's tech-DNA roll. Two structural
rules guarantee it:

- **The base spaceport is never seed-masked (§18).** Every ownable, non-poison
  world can therefore always build a spaceport L1 — the structure that both
  embarks settlers and mints colonizers.
- **The colonizer is minted at the spaceport, not the workshop.** Reaching an
  **active spaceport L1 while `colony_program` is unlocked** grants **one free
  colonizer accessory** into that planet's stock — **once per planet, ever**
  (a persisted flag). Demolishing and rebuilding does **not** re-grant, and a
  **conquered** world that already spent its free colonizer never gets another
  ("that's life" — the flag rides with the world through ownership transfer).
  Additional colonizers are crafted at the spaceport for resources, **priced
  only in the 12 basic (always-mineable) resources and biased to the planet's
  own deposits**, so a colonizer is always locally payable and no
  scarce-resource wall can re-introduce a soft-lock.

A colonizer is a portable item: load it — with the settler manifest and seed
stock — onto a **Civil M/L** hull, fly to a wild world, and establish (§12); the
item is consumed on establishment. No workshop is required.

---

## 20. Combat resolution

- **Pure stats, fully deterministic, no RNG.** Exactly one eligible vessel fires
  per side and per round, both at once. Numbers bring relief, not extra shots.
  Tactics, fleets, reinforcement and vengeance: COMBAT §§12-15, FLIGHT §§23-24.
- **Resolved at effective range** using the target's state **at the moment of
  arrival** — not at launch. Because travel takes real time (days), the target
  may have changed by the time the attacker arrives. **The risk is temporal, not
  random:** stale intel and slow ships lose battles that looked winnable at
  launch.
- **Design consequences (intended):** telescopes / fresh shares gain military
  value (intel has a shelf life); **ship speed buys certainty** (less time for
  the target to change); feints, reinforcement-in-transit and bluffing emerge for
  free; no save-scumming.
- **Detection is telescope-gated intel (not binary).** Depending on telescope
  level a defender reads an incoming ship's **heading, destination and
  equipment** — an unknown ship loaded with beam lasers on a course for you
  forces a judgement call on intent. You can also **ping a ship** and read how it
  reacts. Better telescopes = earlier, richer warning (telescopes are scope +
  combat-intel + defense, all at once).
- **Manual override always available:** drop all automation and order an attack
  (a ship in range, or a planet) by hand at any moment (§15).

---

## 21. Personal ship

- The **player incarnated** normally moves between owned and allied
  worlds. The only voyage into open space is an agreed meeting (§5).
  The ship is invulnerable and consumes nothing. It serves three purposes.
  1. **Identity:** you choose a governor archetype ("politics") at game start;
     the personal ship is that avatar.
  2. **New-player governance bootstrap:** lends *your* politics to the planet it's
     parked on, so a player with no spare governor NPC can still access
     politics-gated tech on a starter planet. (This is the planet-opening
     bootstrap.)
  3. **Governance preview instrument (§11):** park it to see, live, what a
     governor of your type would unlock — *before* committing a permanent one.
- **Away at a meeting.** Before departure the captain sees which world
  loses help and that the commander loses long sight. The commander docks
  first at the meeting. Either captain can end the visit and the closing
  time ends it automatically. An attack ends it too, and sends both
  commanders home unharmed (§13). The commander can always turn home from its
  current position, including after the loss of every escort. Landing on
  an owned world restores help there.

---

## 22. Stars, black holes & space junk

**Giant stars — fuel distributors.**
- A star holds an **enormous but finite** supply of fuel across **three types —
  cold, hot, gas** — each of which **alters how ships travel** (§8).
- Harvesting a star requires a **special accessory**.
- **Supernova:** when a star's fuel runs out it **supernovas, annihilating
  everything within a radius** — ships, planets, anything. There is **no way to
  read how much fuel remains**, so over-harvesting is a blind, *shared* risk — a
  natural tragedy-of-the-commons around rich stars (generates diplomacy,
  sabotage, and high-yield/high-danger star-adjacent real estate). **One
  exception: a star near its end flares visibly** to anyone with scope on
  it, and a telescope reports it as unstable. The moment is a secret of each
  star, drawn at its birth between a fifth and a hundredth of its fuel. A
  warning, never a gauge. High-level telescopes can also **attribute who is harvesting** a star
  in scope, so restraint is player-enforceable.
- **The free starter planet is never generated within any star's supernova
  destruction radius** — it is guaranteed safe. Bought/discovered/conquered
  planets carry the risk.

**Space junk.**
- **Debris comes from battles only.** What a battle destroys litters its cell:
  hulls, buildings, units and the stores of a broken hold. Cargo that a captain
  throws out scatters and is lost: it leaves nothing. A supernova and a hull
  worn out by neglect leave no debris either.
- **Some cargo survives.** A ship lost in battle leaves 15 % of each loose
  good intact [TUNE]. On the spot the closed containers show what is left.
  Stop or hover there and choose what to take. Only room in the hold is
  needed. The first ship gets it, whoever fought. The captain's daily limit
  on receipts still applies (COMBAT §32).
- **It lasts.** Each material and the fragments lose 1.5 % of what remains
  each game day and vanish separately at 0.1 T. Only fragments hit a ship.
- **It annoys, it never punishes.** A hull takes one hit on landing, one on
  take-off and one for each field that its flight crosses. The hit follows the
  tonnes, stays under a few hull points even in the densest field, and always
  leaves the last hull point. A ship that stays in the cell, in orbit or
  stopped, wears a little each day: only a hull left alone for a very long time
  is in danger. A ship on the ground takes nothing. Plating reduces all of it
  (DESIGN_GUIDE §10.4, BALANCE_LOG Round 86).
- **Junk is recoverable** with the correct equipment (feeds the recycler/salvage
  economy, §6).
- Battlefields stay on the chart, and captains choose their ports and their
  courses with them in mind.

**Black holes.** A black hole holds no fuel, offers no harvest and never
explodes. Approaching one wears a hull (§14).

**Owned and purchased worlds get no supernova mitigation.** The founding world
alone is safe by placement. FLIGHT §16 fixes the exact radius and losses.

Fuel-type travel effects: DESIGN_GUIDE §8.3.

---

## 23. Factions

- Players can **collectively mint a faction** (a non-fungible faction entity).
  The **minter owns it and decides its members**, and may grant **moderators**
  who can **invite or ban** other members.
- A faction is **pingable**, like a planet or a player.
- **Affiliation is visible:** every player and every planet displays the faction
  it belongs to (badges / banners — the art already exists).
- **Faction rules are player-authored lore, NOT enforced by the game.** A faction
  may *demand* tribute and threaten to attack/ban non-payers, but the game only
  **enables and displays** membership — it never enforces a faction's rules. Same
  philosophy as tolls and diplomacy: the game supplies the levers, players supply
  the politics.

---

## 24. Resources (v0 master list — extensible for 2026)

- **Basic** (fungible, always mineable, climate-independent): **oxygen, carbon,
  hydrogen, ore, lithium, sulfur, gold, uranium, deuterium, aluminium, phosphor,
  silicon** (12).
- **Crystals** (fungible, **climate-gated**, mined): one family per climate —
  **hot / cold / temperate / poison** (color-coded). Poison crystals only from
  (unbuildable) poison planets (§3).
- **Refined** (fungible, industry-combined): **steel** (light, heavy), **water**
  (normal, heavy), **food** (×3 types), **medicine** (×3 types).
- **Fuel cells** (fungible) — the **universal refined resource / "spice"**:
  refined from crystals in a **refinery**. A **solar field** (O5.30)
  or a **wind turbine** (O5.31) provides a small supplement. Fuel cells serve
  as the **reserve** of the no-currency economy (§13).
- **Derived items** (non-fungible, per-unit, rare, §8): scarce crafted
  items/accessories (e.g. beam lasers) — a few at a time.
- **Propulsion fuel** (fungible, **star-sourced**, cold / hot / gas): travel only
  (§22) — *distinct from fuel cells*.
- Survival stock (the reserves of the people aboard, §§6, 12) draws from the above.

**Tier split:** *fungible-refined* (steel / water / food / medicine /
fuel cells) vs *per-unit derived items* (rare crafted accessories). Recipes and
yields: DESIGN_GUIDE §6.

---

## 25. Content catalogue (buildings, districts, ground units — v0)

> Feeds the tech tree (§18). The complete list is in DESIGN_GUIDE §5.1.

- **Buildings / districts:** space station, spaceport, casino, business &
  commerce district, diplomatic district, military district, research center,
  industrial district / factories, **faction HQ** (§23), **refinery**
  (crystals → fuel cells), **solar field** and **wind turbine** (a few fuel
  cells from the sun and wind, one of each per world, O5.30 and O5.31), mines, workshop, marketplace, **artificial land** (one to three more plots on the shore, O5.40). Buildings exist in
  **3 levels — basic / normal / advanced** (level = building stats, §18), each
  with **climate-adaptation** art per planet type.
- **Ground units** (planet defense, 6 types, DESIGN_GUIDE §10.1): light
  turret, heavy turret, cannons, ground tank, anti-air tank, combined ground+air
  tank. Air-to-air / air-to-ground targeting ties to OBS (§14, §20).
- **Space stations = artificial planets (endgame).** A space station is a
  **player-manufactured planet**: it reuses the planet model (land tiles,
  buildings, population) but is **built from scratch in empty space** for
  **tremendous resources and time** — the ultimate sink. It is placed
  at an **arbitrary position**, **moves slowly**, and **carries its own Stargate**
  (which moves with it, §6). Artificial planets have **no natural deposits or
  climate crystals** — they live on imports — so they are **strategic
  infrastructure** (positioning, population, a mobile Stargate anchor), not
  resource sources. The captain must see the place at that moment, and it lies at
  least 1 pc from any other body (ARTIFICIAL_WORLDS §2).

---

## 26. Visual direction

- **A real-time 3D world seen from a late-nineties ship console** (ART_DIRECTION,
  DESIGN_SYSTEM_APP §14), very **colourful and bright**, **old-school**-inspired: deep
  **blacks**, dark **purples**, vivid accents like **yellow**. Consistent with
  Anna's space environments (backgrounds) and the existing `palette.jpeg`.
- **Modular assets assembled dynamically by the engine:** ships and stations are
  a **3D model + fitted parts** (upgrades / modules) assembled at runtime,
  not pre-rendered per configuration.
- Sprite sizes, colour depth, PSD sources and delivery cadence are **art-pipeline
  notes**, not game rules.

---

## 27. Open questions & unspecified mechanics

No question awaits the owner. The decision in force on each subject is in
DESIGN_STATE. Values still to be tuned carry [TUNE] in their chapter.

- **Artificial planets:** capacity, speed and movement bill in
  ARTIFICIAL_WORLDS §§2–3.
- **Climate protection:** hot and cold worlds,
  poison harvesting and close approaches to black holes or flaring stars
  inflict deterministic hull wear without the corresponding chemistry
  (§14). The operation remains possible. Temperate worlds and buildings
  need no adaptation. DESIGN_GUIDE §8.8 specifies the rates and ranges.
- **Renewal:** each new pilot brings a hidden frontier of one to
  three bodies. There is no periodic region and no refilled deposit. Scarcity
  near home is what gives transport its value (BALANCE_LOG Round 25).
- **Server language:** TypeScript for the API and the worker.
