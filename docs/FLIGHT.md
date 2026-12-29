<!-- @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 -->
<!-- @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/SCHEMA.md §153 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 -->
<!-- @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 -->
# Flight, relief and settlement

O2 execution contract for GAME_BOOK §§4–10, 12, 14–15, 18–22,
DESIGN_GUIDE §§1, 2, 3, 5–9, 12, 18 and MASTER_PLAN W1–W9, R3–R7.
The colony program of GAME_BOOK §19.3 and the always-orbiting Crusader (§14)
take precedence.
The game world and server-visible positions remain authoritative.

## 1. Embarkation

A piloted hull carries a complement of one, three or eight people for S,
M and L. The minimum is also the number of seats [TUNE]. All professions
can fill a seat. The pilot alone contributes their settler safety roll.
The Sovereign commands the personal craft in person. Probes are autonomous.
The free Cargo-S appears with a pilot ready for the first voyage. Preserve
existing bindings, allow an unbound original pilot at the same starter to
be assigned through the normal controls. Show crew and a way to recruit
before asking for an order that requires them.

Require crew for departures, gates and colonization, including an automatic
flight. A ship docked without its complement remains safe at berth.
Assignments use the owner's available people and capacity, subject to
rights at ports, warehouses and a Crusader's own world while hovering. A
warehouse is the only voluntary unbinding point. A recovered wreck without
a crew needs an expedition. Within 1 pc an operational crewed friendly
hull can escort an unbound recruit aboard the owner's stationary ship
[TUNE]. Do not move an already bound character to provide relief. Stop
all crew movement during combat, siege or transfer locks. Any change in
crew count rebases provisions before the new ratio takes effect.

## 2. Departure and discovery

On the chart and in the fleet, show the current fit, total fuel, ordered
probe reserves, hull, time, occupied containers including ground vehicles,
and the reserves of the people aboard when crewed. Let the player configure the burn order
using all three distinct fuel types, choose a real body or a free course,
and see the consequences before launch. The reference circle measures
fuel with current load and the overlap with crew endurance. A camera
gesture cannot issue a flight. Wrecks, debris and a choice of eligible
gates remain explorable with pointer or keyboard.

Keep the starts of a rolling day as a production limit (one pad per planet, 5, 10
or 15 by level [TUNE]; five for the pad of a Crusader), independent
of a probe's subsequent fate. Record the producing world or Crusader at construction.
Anchor transfers preserve the fuel contract of DESIGN_GUIDE §8.1. Rebase local workshop,
hover and survival clocks at departure, arrival, depletion, rescue and
changes in the host, including foreign repair customers. Combat reads
the same position and flight clocks. Gates do not draw a crossing segment.

## 3. Colony program

A working spaceport and the colony program issue exactly one free portable
colonizer per planet. Preserve this history through demolition, extinction,
sale and capture. Display eligibility, issuance and stock on the spaceport
and in the tech tree. For later fabrication keep 300 T total in basic
resources. Choose the most abundant two local basic deposits, using
stable catalogue order to break ties. Use ore and silicon as fallback,
excluding duplicates. Quote 200 T of the first and 100 T of the second
[TUNE]. Persist no client quote as authority.

The colonizer is portable cargo, never a fitting. Do not silently discard
goods in a full hold. An overfull hold can unload. A Civil M/L carries a
colonizer and the settler manifest to a habitable wild world. Check the
origin binding and mission eligibility at ordering and after the 72 game
hours of establishment. Consume a single colonizer on success. Retain
standing structures, equipment, physical cargo, deposits, stock and the
spent grant flag. The grace period is 14 game days. Explain the spaceport
and new-world next steps through the Player Codex.

## 4. Rollout and proof

Kits and probe production are recorded by migration 070
([SCHEMA](SCHEMA.md), [PROD_MIGRATIONS](PROD_MIGRATIONS.md)). Recover from the
previous snapshot, since removing the ledger would lose usage and converting
another time would duplicate freight. No service credentials are involved.
Test empty and upgraded development databases, quotas after loss, ordering,
anti-laundering, late races, right-of-way changes and conservation.
Use home-to-chart playthroughs with keyboard and mouse for preparation,
dispatch, discovery, failure, return, warehousing, recruitment, display of
the manufacturing quote and settlement. Include accelerated real events
and refresh. Keep technical fixtures separate from those playthroughs.

## 5. Starter viability

A starter depends on its world's random tech tree. The spaceport consumes light steel. The colony
programme and a Civil M also require fuel cells. A world missing its
smelter, crystal extractor, refinery or shipyard cannot make the voyage
alone. A missing waterworks or farm can kill its population before there
is a trading network. Uranium and lithium have a legal trace-mining path,
even without a deposit. Do not grant ore, cells or artificial deposits.

For natural starter seeds only, restore missing farm, waterworks, smelter,
crystal extractor, refinery, warehouse and shipyard **at L1** after the
regular seed roll and dependency pruning [TUNE]. Keep all previously
available grades, unlock prices, placement, spaceport depth and individual
planet differences. No free technology is unlocked by this rule. Reserve
the deployment berth of a newly built M colony ship for its initial
departure from its own construction site even on an L1 port. Normal
visitor sizes, crew barriers and subsequent docking limits still apply.
The initial owner can prepare a manned expedition over time. A working
mine on a trace resource remains a way to fund the programme.

The free pilot starts aboard. Registration on the public player
route continues to use the current time. For reproducible demonstrations
only, the internal registration service accepts an independent clock as
its third argument and passes that time to spawn. This keeps crew, title,
account age, docking and stock clocks coherent in historical development
scenarios. No age, level or progress override is exposed over HTTP.

## 6. Voyage planning

Always show the surviving settler threshold. For a conservative load,
divide it by one minus the base trip risk and round up. Display the
actual manifest, selectable ages and crew safety contribution alongside
the estimate. A player can choose to send fewer and resupply at a later
stage. Do not promise zero losses. A Civil transport may require a new
trip if it cannot establish a colony. Preserve its resources on refusal.
See OVERHAUL §O6.3 for historical development demonstrations.

## 7. Physical continuity during flight and settlement

A return ordered by the survival alarm is a real flight. Apply the same
crew, fuel, capacity, hold weight, work locks, current position, risk,
workshop and intercept rules as for a manual departure. If refused, leave
the ship and its pending death deadline alone. A running transfer of
anchored fuel also blocks relief. A recruit uses an independent crewed
ship belonging to their commander as an escort in open space. A probe
cannot escort them. A Sovereign in their own craft can. At a berth check
the normal host access rules.

Resolve a settlement only for the recorded commander and target. Recheck
the minimum crew and headcount, the actual age manifest, the Civil seats
and the portable colonizer. A lost reservation leaves the whole load on
the ship. A prior or replayed event cannot consume a later expedition.
Never replace an existing building. Install the two converted modules
on empty tiles, reserving existing active equivalents. Prefer the
spaceport when only one tile is free [TUNE]. Inherited structures take
precedence even on a full planet. Preserve existing knowledge and grant
the same initial T0 knowledge as a new settlement. The new port still
requires its technology for further construction.

Return loose cargo, removable equipment, shipboard rations and vehicles
to private storage on the new world. Allow unloading even when settlement
temporarily puts the ground reserve over capacity. EXCHANGE §4.1 governs
identities. The normal room checks apply to subsequent deposits. Seat only
eligible governors, by descending rarity and then ascending persistent
identity, up to the world's seat limit. The remaining crew become available.

The appointment is permanent, so it is previewed (GAME_BOOK §11). The course
review to an unclaimed world and the confirmation of the establishment name
each crew member who will be seated, with the effect of each one, by the rule
that the founding applies. Nothing is chosen there: an officer the captain
refuses is unloaded in port before the ship leaves.

## 8. Course review and reserve selector

A body picked by clicking, its label or the contact index opens the same
course review. The free-space alternative uses the ground coordinate of the
clicked point, or of the central reticle with Enter or Space. A drag and a
cancel are inert. No inventory or mission changes until **Launch**. Escape
from the review returns to the chart with the target cursor still active.
Escape from the cursor restores the original inspector. The board remains
readable after any camera adjustment.

The review shows hull, distance, travel duration both in game days and wall
time, tank capacity, usable fuel, the projected local refill and the
fuel that the trip will burn. Include the effect of cargo, passive fittings, an active
primer and gravity assist near a known star. Show the limit set by the actual crew: the reserves its people use, the purifier, the first loss and the survival alarm.
Quote a powered range for the current load with DG §8.4 and preserve the
owner's 95% red and 45% green fuel circles. Show crew endurance separately.
Warn about fuel or stores, hostile contact and relevant course restrictions.
Do not leak unknown stars, ambushes or undiscovered planets. Estimates use
the current observations. The server checks rights, locks, position, fuel,
gear and all other costs again when it receives the order.
Name the effect of the hull's engine on speed, burn and stellar wear
(O2.29). When a primer boost is running, show when and how far out it stops
and the speed that follows. The travel duration already counts both speeds
(O2.30).

The local probe rack quotes every level available at an active pad, shows
remaining rolling capacity and next slot time, and identifies the first
ready probe in launch order. The fleet and chart must show actual probe
reserves. Reorder all three fuel grades as one permutation, follow fuel
depletion in the same order and preserve incumbent balances. Keep typed
engines restricted to their grade. Cover mixed tanks and elapsed-time
boundaries with integration tests, and exercise the controls, cancellations
and a real launch using only player input.

## 9. Arrival and carrier edge cases

Loss of a vital supply at the exact instant of arrival is fatal. Compare
the effective instants in the same game clock, to the millisecond. A
late worker must produce the same result as a timely one. A stale alarm
cannot kill a ship already resupplied in time. Freeze the wreck at the
position and state reached at the lethal instant, including the fuel and
provisions remaining after consumption. Reclaiming a wreck must preserve
these balances. Keep hull damage under one HP when applying environmental
wear with a nonlethal floor. For stars crossed in flight use the actual
elapsed trip and intersected segment. A transport carrying settlers may
only target a planet.

A mobile shipyard is a berth for the commander's own attached hulls.
While the host is stationary and operational, its commander may bind
free recruits to those hulls. This includes the overflow escort born
when all matching berths were occupied. Keep the host responsible for
their provisions while attached. Check the carrier's identity, existing
restrictions and movement locks for both ships. No hiring, transfer
from another binding, or restoration of missing stores is implicit.
Leaving the carrier (including a new course during its flight) starts at
its actual position at that time. A guest cannot use stale coordinates
to travel or transfer cargo.

A probe receipt posted under lock cannot be ignored by the next lock
holder just because the latter began the request earlier. Use the same
time boundary for rolling availability and issuance. Test five orders,
a reverse timestamp and expiry.

In the home berth the supply shelf and manifest share the inspected
object. A dose may complete a partial tonne of the same cargo. Include
vehicles and discrete items. Display berth stock, amount aboard, total
containers, fader and direct entry. Fit and All choose quantities before
loading or unloading. Use the same commands and server checks as the
chart. Expose no private stock to visitors.

## 10. Fuel for the return

DG §§1, 8.3, 17. A canister in cargo is physical freight. A stopped
commander can route it into their own matching engine tank, including
when stranded. Consume exactly the amount selected, once, at 1 T per
unit. Refuse an overfill, a substitution, another commander's fuel,
or use during a locked operation. Depleted holdings disappear. An
empty tank starts burning once service resumes. Keep the other clocks
and local service rights intact. Provide the same physical supply path
into each reserve that the crew uses, food, water, oxygen and cells included. Food uses its actual grade.
Settler seed stores are sealed until establishment.

A mercantile world can also transfer hospitality purchases directly to
the visiting ship's matching reserves. Keep cargo delivery as the
default. Quote a destination, available tonnes, unrounded payment,
remaining capacity and resulting balance. Require the exact offered
pair and a bound on the total price before delivering to the reserves.
Respect the merchant's retained stock, permissions, locks, active
governance and both daily transfer limits. Take payment from real cargo
and write the trade once. Where the requested amount cannot be delivered
in full, decline the transaction. Never blend fuel grades or accept a
remote purchase. Preserve the ordinary market and automatic order
channels, including their different access rules.

For an outbound review, calculate the return trip at identical load
and ordinary thrust. Do not assume the same field boost at the other
end. A round trip estimate subtracts the burn of the first leg first.
Show the shortfall even if the first leg is possible. Only show precise
local prices and inventory once in contact at that port. Preserve
one-way expeditions, colonization and rendezvous plans. Include a
keyboard and mouse round trip using legitimately acquired supplies.
In the balance study distinguish reaching the neighbor from being
able to afford and complete a return.

## 11. Air, time and service

O2, GB §§6–7 and 14, DG §§3.2, 3.5 and 8. Normal crew ships use sealed reserves in free space, those of DESIGN_GUIDE §4.2 for the people aboard. Scale every reserve the crew draws by the purifier, and all capacities by the larder. The reserves empty in phases, each at its own rate (DAT §14.90). Express days, the first loss, the remaining percentage and the return alarm on the reserve that fails first. Surplus from the starter grant remains available in full. Never truncate existing stock to a new capacity. Aboard, cultured meals have their own reserve while a Vess is in the crew. The other grades are fungible in the galley. All grades are stored separately while still in cargo.

- A stocked two-resource manifest with no oxygen key keeps its
  two-resource clock until its first oxygen delivery. Identify it on the bridge. An explicit zero really
  is empty. A newly built ship starts with empty tanks. A crew must
  provision before independent travel. A new keel is safe while being
  fitted and staffed at its berth. Do not arrange a death at the yard.
- Provide for ships at an owned port, from accessible cargo or from
  another of the owner's stationary ships within 1 pc, including a
  stationed factory carrier. Preserve cargo grade, price and ownership.
  Respect locks, exclusivity and any active factory or flight. A guest
  draws host rations only while attached. On departure, reassess service
  at the origin. Recalculate in both directions after a change of state.
- At an owned world the resident population takes priority. Service after that is all-or-nothing for each people of each hovering crew, the Vess first, including air from stock on hostile worlds. An incomplete ration remains ashore
  and the crews consume their own stores. Likewise, only charge the
  station for a fuel grade it can fully serve. Avoid debiting fractions
  from the station and then full cost from the ship. Sleeping pilots
  do not count as diners. Converting fuel preserves its active drain.
- At or beyond the actual death deadline a delayed worker still owns
  the event. Replenishment, movement, crew assignment, market orders,
  a new service decision or a passenger transfer must never cancel it.
  Current reserves and wear are settled at death. A dry tank without an
  operating clock has no overdue event. Loss of propulsion does not
  cancel survival. Trigger the homeward attempt at the current clock
  speed. Re-evaluate the alarm on arrival if it fell due in transit.
  No immediate repeat on a failed attempt or at the home berth.
- The bridge must report air and a limiting reserve in game days,
  including expected shortfalls, before committing to a course. Keep
  one-way missions possible with positive reserves. Cover the three
  clocks, stale and late edges, split payment and reloads in development.

## 12. Mass, tanks and service boundaries

Follow DG §§8.1–8.4. The cargo fraction counts full or partial containers,
ground units and boxed gear, up to 100%. Add the current armour upgrade's
weight even to an empty ship, including a combat hull with no holds. A
loaded and armoured ship can therefore exceed 100% effective load. Apply
the existing load modifiers once after the sum. Show the difference
between filled containers and total weight. Use this same speed and burn
for flight orders, range, the return estimate, interceptions, retreat and
actual exposure. A departure in progress retains its recorded ETA.

Fuel drawn from a star must stop at physical capacity, even before a late
worker handles the full event. Leaving harvest settles the three stocks,
releases the star and reads the new balance before the launch. A pump,
cargo hose and star collector cannot draw or fill the same tank at once.
Reject either order when already committed. Keep completed or cancelled
transfers, collected quantities and subsequent idle charges consistent.

For a probe, settle depletion in the old fuel order before changing it,
filling, scooping, starting a transfer or leaving. Consume any excess time
from the following reserves. A terminal dry probe cannot be rescued after
the deadline by changing its order, including when a worker is delayed.
An unserved probe draws the appropriate loitering amount per game day in
open space or orbit. An owned world paying the full bill exempts that
probe's own reserves. Re-evaluate the payer after a scoop. Observe loss
of the last HP on the last scoop and preserve all normal location rules.
Use 1× and 3600× with worker delays across at least two compartments.

## 13. Rendezvous and survey operations

O2. At departure let a ship choose a point at the reported position
of an owned, stopped hull in open space. Include idle and stranded
hulls, exclude the initiating ship and hosted vessels. Also support
charted wrecks and debris. The contact selector and the review display
name, category or grade, coordinates and enough identity to distinguish
similar hulls. Treat this as a fixed coordinate order, with the ordinary
fuel, crew and travel rules. Do not follow a moving target, reveal hidden
traffic, disclose unseen positions, or auto-start a transfer. Recheck
eligibility on refreshed data before signing. An expired contact prompts
the pilot to adjust. Selecting a known world from the survey rack must
use the same destination binding as the main helm.

Let the operator choose a particular waiting probe, see its identity,
grade and reserve, and distinguish its local allowance from the highest
available design. Describe the real cost of stellar refuelling and any
terminal hull loss before execution. Show the applicable rate even for
a very small daily draw. At anchor display the stopped recipient, fuel
chemistry, available amount, room and duration. Permit exact keyboard
entry and a tactile fader for the approved transfer. Preserve a clear
route to partial cancellation. Apply the server limits at authorisation
and settlement. Movements and transfers stay separate decisions.

## 14. Supplying the flying colony

O2, MASTER_PLAN W8 and W9. Preserve the fixed Combat L shape, birth,
non-landing rule, stock and population caps. A flying dock is a working
freight berth. A ship docked **to its own Crusader** can load a fungible
good from the carrier store or unload one into it. Escorting is not
docking. At a stop, the Crusader itself can shift goods between its four
normal containers and its own stores, e.g. to feed a fitted repair bay.
The two holdings, engine tank, crew supplies, item balance and planetary
warehouse remain distinct. Access to the surface still requires a cargo
run. No free cargo, credit, planetary stock connection or new market.

Bind a transfer to the named carrier and hull. In one transaction check
both owners, the current mooring, stationary status, combat, claim, line,
siege and listing restrictions applicable to the participants. Respect
the existing fractional-tonne and occupied-container rules including
vehicles, fittings and items. Apply the 800 T store limit to the sum of
all commodities. Never silently truncate, switch hosts or turn a stale
order into a planetary trade. A full or over-capacity store can
still supply a withdrawal. The normal carrier consumption and workshop clock read the updated stock. Do not lose or mint goods on a
refused order, concurrent loads, cancellation or release of the berth.

Show every already entitled operation. Over an owned world the carrier
can change its own fittings using that world's inventory and eligible
workshops (GAME_BOOK §14, COMBAT §2). Docked guests fit from their carrier.
Present the connected inventory, free tonnage and the name of the
other end before confirmation. Filter impossible onboard products
(including another flying colony or a colonizer). Keep the carrier's
own FIFO visible with its progress, daily take and supply
condition. Keep ownership-gated information in the flying colony
chapter of the Codex. The diagram of three mobile ports, the occupancy
ledger and the racks report actual attachments and holdings.

Prove the supply loop with ordinary controls. From a local industry with
a level-three yard, build the flying colony, find it in orbit, move actual
goods via a ship, verify the hold, workshop balance, a finished item,
installation and departure. Exercise insufficient space, a stale link,
ownership, two concurrent consignments and intervening combat in the
development checks. No proof preparation may grant an assembled carrier,
free crew or fabricated stock.

### 14.1 · Shuttles and initial life support

A guest has two distinct choices at a Crusader stopped over an owned,
live planet. Ordinary separation continues to leave the craft in open
space. Allow a shuttle to request release **into that planet’s orbit**
so it can use the existing Land command on a subsequent order. A body
name is a condition of the order. Recheck that exact body and actual
position, carrier, crew, holds and locks on release. No automatic
landing, free repair, waiver of port checks or release into a foreign
system. A moving host has no planetary shuttle service. An unready
guest still needs its life-support stores.

At construction fill the food allocation, 50 T of real meals, from the same
three foods the colony and crews actually eat, in the order of the table
(DESIGN_GUIDE §4.2).
Debit the exact grades from the birth world. Take only what is available
and preserve the existing water and oxygen limits. The interface must
show shortages and the quantity of each grade. An empty birth-world
supply is a real risk. Keep the 25 percent population transfer and
actual demand. Check that the host's queue also respects combat holds
and public custody on submission (gear and hulls alike).

### 14.2 · Launch estimate in the planetary yard

Before the commander lays a keel, show the selected class in the
catalogue and how many pilots and crew it needs, its unmodified speed,
cargo slots and nominal construction time. Distinguish partial machining
from a guaranteed delivery date. A Combat L order needs a special launch
estimate next to its bill, visible without opening another screen. Include
the share and cap, estimated people and workers leaving, the populations
remaining and the initial food, water and oxygen available now versus
the targets. Expose a shortfall even if the build can be placed. Use
the same migration and payment rules as the worker. The actual debit
happens at delivery and can differ with the census, consumption and
other orders. This estimate reserves no people, resources or berths.
Mention that the carrier always starts in orbit and cannot land.

### 14.3 · Delivery after fractional demography

Use the actual fractional census, including the fractional demographic
carry, at the planetary yard. Only whole people change residence. Leave
the carry on the source world, debit no cohort beyond its available
headcount and preserve the capped migration total. Where the ordinary
proportional split would borrow an absent adult for rounding, use
available children and seniors. Recalculate the workforce against the
floor of the remaining working-age population. Reduce the largest
shifts first in a stable order including sites still in progress. Never
write a fractional worker. Apply the same estimate to the current
census in the yard. A blocked last payment resumes with the normal
worker after repair. Do not forgive, duplicate or edit the order.

### 14.4 · Guests at risk

The guest always travels with the actual trajectory of the carrier.
Keep any changes of order or release subject to current locks. A
docked guest is sheltered by the hull, an escort is exposed to its
own stellar-field wear along the actual route, including a partial
trip. Re-evaluate the stationary hazard on separation and arrival.
Settlers still pay their route risk. Include the manifests in every
validity check and bill them on the same origin and destination leg
as an independent transport. No bypass through separation, a passage
or a destination in the void.

The colony's daily ledger continues to support guests where it can.
Process the population first. Keep enforcing the individual life-support
and fuel rules of §11 for guests if the colony cannot serve them,
including after loss of the last resident. A host without residents
or attached guests requires no daily wake-up. A new attachment restarts
the necessary clocks. Take no double ration and do not resurrect an
expired crew. Uncrewed shipyard deliveries await staffing safely.

Lock the actual item and cargo balance against conflicting changes
during a refit, including loss of a container. Do not debit the wrong
party after transfer of title or loss of the host. Check the last
payment under a changed workforce, stopped and moving services,
wear in and out of a field, loads competing with refits and guests
present at, and after, depletion in development regression tests.

### 14.5 · Escort and passage decisions

For a transport carrying settlers, the trip ends over the selected
planet. Prevent a mid-flight transfer into the void while a passenger
manifest belongs to that leg. This applies to direct departure as well
as separation. Unloaded guests retain their regular mid-flight release.
Show all attached passenger manifests on the course review. Gate scatter
is an open-space destination. No settler crossing. A craft inside the
hangar travels as stowed cargo. Exterior escorts must detach and request
their own slot under the one-ship-per-tick and toll rules. Synchronise
the contents of the hangar on exit, even before a later launch.

While attached, use the daily shipboard census, including for
guests present at the first census after boarding. Bill the carrier
for whole guest rations and individual escort fuel only after residents.
When a complete ration cannot be served, charge that day's deficit to
the guest's own stores at its actual crew rate. If the guest cannot
cover even one census it loses its crew at that census, subject to the
same oxygen and cryo rules. Empty crew positions do not eat.
Charge a shorted escort its own idle fuel for that day. If even that
is insufficient, leave it stranded at the convoy's true position and
arm the ordinary distress clocks. An exhausted guest cannot clear
an already due alarm by changing state. Keep residents, pilot stores,
and provisions of stowed hulls separate. Tell the owner how the
fallback works and when to stock or transfer.

At inspection distance show the occupied side of the flying docks by
default. Display whole counts adding up to the total aboard and the
actual supply names and amounts used. Do not lose fractional
people from the simulation or round a workshop debit to tenths.

### 14.6 · The orbit leaves with the carrier

A departing Crusader takes its berths, its escorts and, by default, every
other own hull idle or hovering within `ESCORT_RANGE_PC` (1 pc, the range of
the escort order). A candidate joins only if the escort order would accept
it: it stays, with the reason named, when it is a probe, a personal craft or
another Crusader, when crew, stores, listing, battle, work, line, harvest or
claim refuse it, when it is stranded, holds its own flight programme or an
unreleased fleet passage, or carries settlers on a course that does not end
at a planet. An expedition above an own world that has not taken its founding
supplies (§5) also stays. A candidate never blocks the departure. The captain keeps a
follower behind for one departure; an escort kept behind is detached at
departure, into orbit when the carrier hovers an owned world, and the
departure is refused if that release is refused. A berthed hull cannot be
kept: release it first. Departures without a review (flight programme,
emergency return, pursuit legs) take every eligible hull. Gate crossings and
changes of course add nobody. Joined hulls remain escorts after arrival.

## 15. Recovery authority

O2, O6. GAME_BOOK §§4, 6, 22. DESIGN_GUIDE §§3.5, 8.8, 10.4.
An attempt may reference only a contact still visible to the acting
player at command time. A disappeared contact, an unseen contact and
an unknown identifier give the same refusal and no ranging information.
Use the same observed area as the chart. Retain the selected wreck
identifier on the approach and show the name and short code of every
reachable wreck. Never silently substitute a nearer or newly arrived
contact. Identification only encodes what the commander can see.
The authorized claim still uses the full identifier, locked owner,
equipment, status and radius. Recheck on completion.

Prefer a working rescue vessel over one that first needs an intervention.
A stopped, equipped ship already in range can use the appropriate
recovery command. A distant ship needs a crew and the ability to depart.
If no action is immediately available, direct the captain to the current
obstacle. A cancelled line has no effect after its deadline. Exercise
interruption and independent recoveries of named near-duplicates.
Check the actual contents of the hold after reconnecting and the
dimensions of each window used for proof.

## 16. The warehouse in a supernova

O2.18. GAME_BOOK §§21–22, EXCHANGE §§4–6, GAME_BOOK §16.
The strict open blast radius at the instant of depletion also covers
physical reserves. Determine the position of a stored ship from the
planet hosting it, even for an ally and even if its own old coordinates
are stale. An object exactly on the boundary stays safe. In particular the
generator places its primary starter and small star exactly one blast
radius apart. Treat their common founding geometry as exact at that
point, including a ship there, even if converting their absolute
coordinates to floating point moves the calculated distance by a
rounding unit. Do not erode the radius by a fixed safety band or
immunize any other planet, star or nearby point. The personal
ship survives and remains able to travel. A planetary store, the
occupants of a parked ship, attached staff on buildings and all
unclaimed physical goods on display follow the fate of their hosts.
Keep the ordinary loss of the hull and its crew, breakup, cancellation
and debris paths. A guest of a carrier shares the carrier's position.
There is no second wreck for a second reference to the same loss.

Settle interrupted sales first, including refunds. An item restored to
the displayed inventory on that world is then lost. Existing settled
claims in neutral custody retain their recovery rights on another
owned world. No second trade, allocation, or auction on replay. A
star's unknown reserve remains private, even in a warning or report.

Test the blast with a neighbouring control, an allied stored ship,
warehouse articles, staff, existing claims, an open listing and an
invulnerable personal ship. Inspect the new Codex advice and a real
flare or blast with keyboard and mouse in a local development universe.

## 17. Working near the photosphere

O2.19. A course to the star itself enters hover and cannot start
a deep-space collection. A rig-equipped ship can explicitly choose
a free-space working position in its course review. Suggest the safe
heat distance on the near side of the star, derived from the ship's
current position. Allow a deliberate closer or further approach in
range with a precision slider, preview nominal yield, heat damage,
engine compatibility and fuel use. A safe heat distance never implies
protection against a blast. Keep normal star targeting, ordinary
clearance, chart limits and explicit confirmation. Invalidate the
working position if the star becomes unavailable before dispatch.
Only an order issued at rest starts collecting. Stop or leave before
the explosion to retain the ship, with ordinary depletion and wear.

An open body contact tracks the latest authorized chart on each poll.
When the contact disappears clear it, remove actions and refresh the
owned-world list after a loss. Never infer a blast from scope loss.
A real flare can animate the star with three-dimensional plasma loops,
using the visible class of fuel and the warning bit alone. Keep the
warning readable in reduced motion and with fallback graphics.

## 18. Confirmed Starfall

O2.20. The affected commander receives a hazard report for a
supernova that took one or more ships or worlds. Group one event
per affected account, count that account’s assets only. Preserve the
ordinary losses of attached personnel, equipment and visiting ships.
A witnessed loss may be shown on the chart at the location of the
previously visible sun. An unrelated survey change, fog-of-war loss
or a stale report can never trigger a false stellar explosion.
No broadcast of isolated losses or other accounts’ holdings.

At the collector, show the vessel's own tank, current intake and wear,
with a steady readable status in reduced motion. Provide explicit stop
and restart, real results after a full tank and the last surviving
hull after loss. Prevent duplicate requests and spurious success cues.
Use a short sound for a confirmed local hazard with the current effects
and silence policy. Keep every command available while it plays.

## 19. Winching Nox from a poison world

O2.21. GAME_BOOK §§3,8,22,24,27, DESIGN_GUIDE §§2.1,3.3,8.8.
A poison planet is an orbital resource, never an industrial tile.
The workshop's existing harvest rig can also lower a shielded
condenser through the clouds. A hull must be freely hovering over the
actual planet with a live crew and working tank. Travelling through
space, riding a carrier or standing on an unrelated world grants no
access. Only the owner may operate that hull. Respect any exclusion
at the body. There is no landing, new claim, hidden-stock reading,
new concession, invented Nox balance or equipment grant.

Select a quantity subject to actual available hold space. Include
articles and special containers, any claim to that space and the
passengers that count against capacity under existing rules. The
first tuning is one tonne per six game hours, paid out after each
complete pull. A final short pull still takes six hours. The last
fraction left in a deposit is recoverable. Stop once the order is
filled, the deposit is exhausted, operating authority or capacity is
lost, the body burns, the crew perishes or the vessel leaves. A
manual stop abandons the current uncompleted pull. A restart is
new work. Keep what has actually arrived in the hold. Recheck
exposure and eligibility on the server before paying any output.

The winch does not generate fuel. Hovering, cargo mass, survival,
combat and star fields continue to apply. During active extraction
the poison adds the normal five percent maximum hull per game day
unless the radio chemistry is present. Simply visiting a poison
world has no such cost. Stop the pull before a voluntary course
change, a morph, another operation or a flight programme. Involuntary
movement and changes of allegiance always outrank the winch. Process
completed deadlines on their effective game clock. Do not fast-forward
an interruption to a free payout.

Show the named source, remaining order, mass received, wear, deadline
and a reachable stop while active, including after a reconnect.
Announce only confirmed outcomes. Officers can take the Nox home,
trade it or supply the existing Nox-to-cells recipe. Compare a stop,
an unshielded and a radio-adapted visit, a late worker, a full hold,
a shared last seam, an unqualified order and an ownership change.
Use a real fitted flight from the normal home screen.

### 19.1. Return limit on the winch

O2.22. A hauler that can lift a mass might still lack fuel to
bring it home. Give the winch a reachable first estimate based on
the actual nearest owned, stationary, surviving world other than
the source, excluding poison worlds, artificial platforms, and
any contact for which the captain cannot establish ownership.
A captain remains free to fly to an ally, arrange a tanker or use
a different payload. Do not prohibit a pull for the sake of this
estimate or assume that a dock is available.

Use entirely ordinary thrust and the current engine, accessories,
cargo, containers and crew reserves. A fraction in a partly filled
Nox container must not add another slot. A new container counts
against mass just as it does in the normal departure estimate.
Charge the remaining pull time and all later cycles against the
idle tank and the shortest supply. Show both margins and warn if
either is exhausted. For a shortcut include one additional lift
interval of fuel and stores for manoeuvring. Pick the largest whole
kilogram that fits. Do not let a computed limit change a confirmed
order, auto-stop the winch, promise an actual landing, guarantee
undiscovered hazards, promise remaining deposit stock or include
a speculative acceleration. If a ship is returning to an owned world,
distinguish the fuel left on arrival there from the separate cost
of a second leg back to the departure point.

Use the actual attachment's view over the planet. Show the chemical
limb on that view as a curved, moving atmosphere lit by the sun.
Physical orders stay in the standard controls. Test a reduced
motion view and a disarmed ship, the large cargo, missing refuge,
clock changes, marginal mass, fuel, stores and stale contact.

### 19.2. A visitor's remaining stay

O2.23. A player with a ship in another player's dock needs to
know when to expect its return to hover. Show the real departure
deadline on the guest's own fleet telemetry with the port name
and remaining duration. Use the actual pending eviction for this
particular landing, including stored ships newly brought onto the
quay. Resolve the generation from body, ship and landing time.
Ignore former visits, own worlds and completed departures. A
deferral can postpone the deadline. It must not be presented as
a guaranteed exit. Include the two-hour case at normal and
accelerated speed and revisit the two guest haulers at Velix.

## 20. A new course in flight

O2.25. DESIGN_GUIDE §9.1. A crewed ship or a probe under way can take a new
course from the point it has reached. The control is the same course review
as at rest (§8), opened from the ship's instrument, and shows the position
of the turn. It applies to an ordinary leg. An engaged ship, a hull inside a
gate crossing, a sealed hull and a vessel serving a siege keep their usual
refusals.

- **Fuel (O2.52).** A trip burns its fuel along the way. At any moment the
  tank holds what it held at the launch, less the burn of the distance flown,
  plus what a ram scoop has really collected. The grades burn in the order
  written at the launch. The distance follows the recorded speeds of the leg,
  before and after the end of a primer boost. At the arrival the tank holds
  exactly the figure of the review. The new leg starts from the tank as it is at the turn, and is
  priced and refused as any departure. A refused course changes nothing.
- **Fuel promised to the trip (O2.52).** The launch is refused when the tank
  does not cover the trip. From there on, the part that the trip will still
  burn is promised to it. An order takes only the rest: what the tank will
  hold at the arrival, less what a scoop has not collected yet. A gift of
  fuel needs two ships at rest, so it is always refused in flight, with this
  reason. A system that burns fuel starts only when something is free, and
  stops when that part is used. So no order leaves a ship dry between two
  points.
- **Out of fuel for another reason (O2.52).** An escort that runs dry beside
  its convoy (§23), or a ship on station, is adrift where it is, under the
  rules of a stranded ship (DG §3.5).
- **What a lost ship leaves (O2.52).** A wreck keeps the real quantity of each
  grade at the instant of the loss. A hull destroyed in battle leaves debris
  and no tank.
- **Time and exposure.** Air, food and water keep their continuous clock.
  Hull tolls of the flown part (§21) are settled at the turn, and the new
  leg starts with none.
- **Events.** The old arrival, interception and alarm plans disappear and
  the new ones are written in the same transaction. An old event delivered
  late does nothing, because it names a leg that is over.
- **Instructions.** A manual course suspends a running programme as it does
  at rest. A programme never turns a ship by itself in mid-leg.
- **Expeditions.** A hull that sails alone in an expedition or a vengeance
  leaves that mission when it turns. The mission ends as stopped, its muster
  does nothing, and the new leg starts from the real tank like any other. A
  member of a formation of several hulls keeps the refusal of §27 until it is
  released.
- **Knowledge.** Observers follow the new heading only while they see the
  ship. The turn sends no message.

## 21. What a course crosses

O2.26. GAME_BOOK §22, DESIGN_GUIDE §§8.8, 10.4. A moving hull pays for each
hazard on its segment, like a hull stopped in it.

- A debris field strikes once per crossing, at its mass when the ship passes.
  DESIGN_GUIDE §10.4 fixes the hit, its ceiling and the plating.
- A field over a world strikes once when the ship lands and once when it takes
  off, at the instant the ship changes state, whatever the order that moved it
  (DAT §14.193 lists the paths). The two ends of a leg are no crossing. Leaving
  the ground through a gate is a take-off. A gate opens into free space, so an
  exit is no landing.
- A ship that stays in the cell, in orbit or stopped, wears a little each day.
  A ship on the ground takes nothing.
- The 5 pc zone of a black hole or of a flaring star charges the radio wear
  for the time spent inside, in addition to the climate field of the star.
- All sources add up. No fitting replaces the damage of another source.
- A star that starts to flare exposes the hulls already stopped nearby from
  that instant.
- Every hit and every toll leaves one hull point. Only the daily wear of a
  debris field can finish a hull, after at least 60 days at its last point.
- The course review names the known hazards on the way and the expected
  damage. The take-off from under a field belongs to the trip. The landing and
  the days in orbit at the other end stand apart, because they come after it.
  The review never reveals a field or a star outside the player's sight.
- Entry, exit and exposure times follow the recorded speeds of the leg. A hull
  boosted by its primer spends less time in a field before the boost ends and
  more after it.
- The engine changes only the climate field of a star. The radio zone of a
  black hole or of a flaring star and debris ignore it. The course review
  prices both rules with the same shared function as the server.

## 22. Who harvests, who claims

O2.27. GAME_BOOK §§4, 22, DESIGN_GUIDE §§9.2, 10.4.

- A debris field names nobody. It comes from a battle, and the battle has its
  own reports.
- A level 3 telescope covering a star names the ships working on it, even
  when the hull stands outside the scope. It never states the reserve.
- A star flares strictly below its own secret share of its stock (DAT §14.95).
- A claim that ends for any reason, including a claimant that runs dry,
  frees the claimant and the wreck at once. Completion checks the identity,
  the rig, the owner and the status again.

## 23. Formations and reinforcements

Owner decision, 2026-12-24. Formations follow FLEET_INSTRUCTIONS §9: one-member fleets, leader succession, speed of the slowest, per-ship supply and all-or-nothing dispatch. A fleet can be ordered to an ongoing fight, and both formations fight together if it arrives in time. Keep every unit physical. Solitary dispatch stays direct. A fleet may have a name, stable membership and leader with deterministic succession. Unassigned independent vessels act as single-member formations. Stowed guests remain bound to their host. Never count them again as autonomous escort vessels.

Authorize a private formation only for its owner. Validate convergence at the departure point, path, navigability, service, crew, range, legal orders and uncommitted fuel and provisions per independent hull. A failed member blocks dispatch with its reason. Changing a review requires a new review. A user can explicitly split off a member without invalidating existing flight commitments. No pooled cargo, healing, free transfer, free withdrawal, teleportation or interception immunity. Respect normal transfer, landing and gate constraints. If a safe common leg cannot be guaranteed show the obstacle before dispatch. Preserve the paid leg, what the ship actually carries and the observed location when the flagship dies or a ship is captured.

Offer a known battle as the destination of a reinforcement expedition. Give the captain a departure and arrival estimate and, while meaningful, the first possible firing boundary. This is a forecast, never a promise that an engagement lasts. Record only the reviewed point, authorized engagement and existing friendly side, never a tracking beacon. On arrival recheck the same engagement, remaining membership authority, survival, allegiance, distance, attack permissions and legal posture under lock. Join without renewing a deadline or adding a firing slot. If a boundary coincides, shots at that timestamp see only participants already present before that instant. An arrival exactly then belongs to a later volley, independent of event ordering. Preserve separate formations, supplies, policies and withdrawal rights. If the engagement is over or no longer reachable, finish at the reviewed point under ordinary flight rules. Give a private report, without inventing combat, pursuing an invisible vessel or spending an unapproved return leg. A normal lawful interception can still occur en route.

## 24. Chasing a marked formation

Vengeance is a selectable destination of an owned fleet, including a late relief formation. Offer only a witnessed hostile target currently within combined detection. Show a conditional intercept, flight costs and reserve, and require an explicit order. Follow paid physical legs toward observed positions. Do not extrapolate a hidden final destination or acquire a secret navigation vector. If all fleet and planetary coverage drops, end tracking. Finish only the existing paid movement to the last approved known point or interrupt under the existing movement rules. Show loss of contact privately. Do not turn a renewed sighting into automatic departure. Recheck owner, protection, fuel, in-range engagement and contact at each step. No duplicate spending after a delayed event. See COMBAT §15.

## 25. One approval per fleet departure

Keep one disposable review per captain, valid for five real minutes [TUNE]. Reviewing or editing a new order invalidates the previous review. An unsigned review moves nothing and reserves nothing. Bind the release to the selected wing, membership revision, destination or observed point, crew, formation speed, flight costs and reserve commitment. Require identical pending authority at release under lock. If the slowest member changes, a berth moves, a target is protected or an expense rises, refuse and offer a fresh review. Continuous personal countdowns and stock growth alone do not revoke an affordable order. Fill the members' minimum requirements before topping up surplus fuel. Never charge for a second release.

For a moving hostile the reviewed point is the initial destination. The ship may turn toward a newer observed point only under the captain's explicit pursuit authority. Explain the extra pursuit distance cap (pc) and the minimum fuel left per ship (units), alternate course interrupted, requested stop and consequences. Do not spend distant colony stores for another leg. Re-evaluate visibility, survival, armament, treaties and fuel. Loss of contact, concluded peace or a changed target owner terminates automatic pursuit. Preserve the paid leg. A pursuit stop or a split cannot refund it. A reinforcement reaching a closed battle receives a private outcome and may review a separate pursuit if a current hostile is visible. A new review does not itself break a truce.

## 26. Release under concurrent reviews and production

A review and a release must lock resources in the same order. Look up a proposed token, lock the affected world and ships, then conditionally consume exactly the same proposal. If a replacement wins first it invalidates the older proposal. A refusal rolls the command back. Under concurrent release and re-review there must be at most one launch, no database deadlock and no duplicate debit.

Honor the fuel ceiling that was actually shown for each vessel. When more fuel is produced after review, keep unapproved surplus at the port. Apply the per-ship ceiling as well as later ships' minimum during both planning and withdrawal. Reject a release that requires a larger amount for any ship even if the group total has fallen.

## 27. Unambiguous travel orders

The captain's command to launch a member of a multi-hull formation from the map should lead to the selected formation's expedition. Do not silently dispatch a single craft while its group remains behind. Provide a clear way to change the roster and explicitly release a member before an independent flight. Unassigned vessels and named one-member fleets, including probes, retain direct controls. Dispersed groups can still be edited and split. Opening the desk or changing the roster should never spend fuel or undo an existing paid leg. A concurrent change of membership must be honored by the authority at commitment.

This applies to conventional, player-directed flights in §23. Keep the existing rules for urgent survival, point defense, local maneuvers and emergency withdrawal, berthing, arrival and non-flight actions. No exemption creates free movement. A ship's private flight programme cannot override its multi-hull formation. See FLEET_INSTRUCTIONS §11.

### 27.1. A course always has a way out

In an ordinary course the personal craft may only visit owned and allied
worlds (GAME_BOOK §21). The round trip to a meeting is a separate order in
the agreed channel (EXCHANGE §13.1). It names a single fixed point. While
away, use the channel to turn home from the actual position.
While no such world exists besides its current position, lock the send
command and give the reason beside it. Otherwise list only the permitted
worlds, without rendezvous points. A forbidden world picked on the chart
still opens the review, with its reason. Every course review offers three
actions: cancel the course, adjust it, launch it. The server keeps the
authority on all these refusals.

## 28. Reading a one-way passage

O2.24, O2.36 and O6.36. Follow GAME_BOOK §6 and DESIGN_GUIDE §9.3. After the loss of one endpoint, represent only the surviving portal. A missing receiver has no mesh, receiving light, entry, targeting hit or return action. Preserve any other working routes at a shared berth. Do not track a lost world or reveal unobserved data. Retain the single seeded dispersion and the actual traversal decision on the server. An ordinary endpoint with a temporarily inactive host is distinct from a destroyed one.

## 29. A world on the line

O2.47. A flight already under way keeps its course and dates.

**Which worlds.** A leg meets a world when its straight line passes within
1 pc of it [TUNE], the smallest distance between two bodies. The world at
each end of the leg does not count. Every world counts: owned, foreign, wild,
known or unknown. Stars and black holes keep §21. A passage through a gate
crosses nothing.

**Which hulls.** Every hull that flies, probes included. A formation stops as
one. The personal ship passes without stopping: it cannot be attacked, carries
no cargo and visits only owned and allied worlds.

**Before departure.** The review lists the stops at worlds the player already
sees, with their day of hover, their toll and the later arrival. It says that
an unknown world may add others. It never says that one exists: no figure, date,
delay or refusal may differ because of a world outside the player's sight. The
same holds for a direct request.

**On the way.** When the sight of the ship reaches the world, the world joins
the chart, the stop is announced and the arrival date moves. A probe
keeps this discovery in its own journal. Its stop orders stay aboard
and leave no message that could outlive the probe.

**The stop.** The hull hovers for one day of game time at the very least
[TUNE]. The usual rules of a hover apply: consumption, automatic trades,
contacts, attack. The player may prolong the stop. After the day a ship with
passage can leave this mission to choose a new course. An exposed escort
stops with the carrier. Its own toll applies. A ship docked aboard pays none.

**The toll.** The owner of a world may ask one toll per hull that stops on its
way, with the same exemptions as a gate (DIPLOMACY §4). Off by default. The
ship pays from its hold, then in fuel under the shared automatic rule
(EXCHANGE §11). It keeps fuel for the onward flight or the way back and
protects the cargo and reserves of a signed delivery. The payment and
the right to go on are one transaction. One payment covers the stop,
whatever its length. An unpaid bill follows the current price of the
same owner. A change of owner, loss of the world or departure of the
world from the ship clears the bill. A world moving into the line can
only stop the part of the trip still ahead.

**Going on.** After the day, the ship leaves by itself when the toll is paid, no
battle holds it, and its fuel and provisions still cover the rest of the
trip. Otherwise the mission waits, with a notice that names the reason and
the possible actions. Bring the good, sign the balance in a fuel, refuel
or turn back. An unpaid toll closes every course but the way back to the
start of the leg. The order can be given during the day. The ship leaves
when the day ends and it can fly. There is no toll anywhere on this
return. Its hover days and fuel still count. A scheduled return in a
programme is a separate leg with ordinary tolls.

**One stop per world and per leg.** A new course that leaves from the world does
not stop there again. Several worlds on one line make several stops.

**What else moves.** The arrival of a delivery, of reinforcements and of
settlers includes the stops known at that time. Provisions advised at
departure keep one spare day.

**Frequency.** On fresh galaxies of 1,000 players, 1 pc gives a stop on about
1 % of the trips inside a pocket, 4 to 5 % of the trips to one of the five
nearest players and a third of the trips to the player's own far world
(BALANCE_LOG Round 32). A leg of 1,000 pc meets about 0.2 world. The radius
stays at 1 pc: at 2 pc, half of the trips to a far world would stop. A probe at
the range of the best telescope comes back with fuel for eleven days of stops.
A stop is not a new passenger journey. Assess the settlers only at the
final destination. A crew with one spare day can run out precisely at
arrival after a surprise. The compulsory first day at each world unseen
at launch therefore uses no crew stores. No stores are added. Fuel and
other hover effects continue. Any further wait uses ordinary stores.
Advise one spare day of hover fuel too. BALANCE_LOG Rounds 74–76 measure
the risk and the effect on generated galaxies.

Proof: geometry at both limits, a stop at a known and an unknown world, a
review and a direct request that reveal nothing, two worlds on one line, a
formation, an attack during the stop, toll paid in a good, in fuel, refused,
the way back, a battle at the end of the day, both clocks, played journeys in
both languages.
