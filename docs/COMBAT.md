# Defense and conquest · O4

This chapter fixes the implementation contract for [O4](BACKLOG.md#O4),
including the starter gate in P1 and P4. See [GAME_BOOK](GAME_BOOK.md)
§§4, 6, 9, 11–15 and 19–25, [DESIGN_GUIDE](DESIGN_GUIDE.md) §§1, 2.2,
4, 6–10, 11.3–5 and 18, [BALANCE_LOG](BALANCE_LOG.md) rounds 2–6, 8
and 10, and [MASTER_PLAN](MASTER_PLAN.md) W3, W6 and W8. Balance numbers
and the interpretations below are [TUNE]. This is a specification.
Verification belongs to the project log.

## 1. Ownership and protection

Every starter, including a lucky additional starter, remembers its original
owner and original 45-day binding. Extinction and a nova leave that
provenance intact. During the bind, only the founder can resettle a surviving
wild starter. Sale and conquest refuse a bound world. Evaluate the rule
both at order time and at settlement. A starter cannot be conquered when
it is its owner's only world, even after the bind. Starter provenance
permanently excludes minting. Damage alone never moves title.

For 14 real days after registration a new account's assets have a shield
within 100 pc of the founding pocket's primary starter, boundary included.
Primary means the starter at the original spawn position. Distance uses
the current asset position, including flight interpolation. Leaving the
radius exposes that asset. First hostile fire, initiating a boarding or
an occupation, or an inter-account transfer permanently voids the
account's shield. Changes of posture alone have no effect. Any transfer
between players, including a non-fungible, affects both parties. The gross
fungible amount received from other players may reach 100 T per UTC day
until the account turns 14 days old, independent of losing its shield.
Serialize receipts on the account and book both directions inside the
trade transaction. A refused transfer consumes neither quota nor shield.
Account age, binding and the UTC day use wall time, consistent with pods.
All flight, combat, industry, impound and colony timers use TIME_SCALE.

An unexpired colony grace blocks occupation and ground bombardment.
A blockade remains possible. An earned sanctuary needs all permanent
seats filled with diplomats on a medium or large planet, plus an active
level-three diplomatic district. A parked Sovereign cannot earn it.
Sanctuary forbids initiating hostilities on the ground and at authorized
docks. Visiting combat hulls, including light craft, require an explicit
grant. Hover stays ordinary space. A personal ship is always invulnerable.
Warehoused ships stay in their balances until physically deployed.

## 2. Contact and fire control

The server projects exactly the visible ship contacts. A local scan can
identify a hull, its position and owner. Telescope L1 adds heading, L2
the destination estimate and L3 the manifested fit and cargo. L3 also
attributes active star harvesting and junk dumping in scope. Omitted
fields never travel over the wire. Personal ships, derelicts and stored
vehicles are excluded from hostile contacts. A hail uses the same
visibility rule. Planet L3 reports count powered, installed defenses.

Orders operate on real ships. A combat hull can fire manually in range at
a ship or the ground under it. A policy can hold, return fire, screen
friends, intercept unknowns or intercept all visiting ships. A response
can include a friend who fires first. Unarmed ships can request escape.
Work out contacts from interpolated data at the crossing or arrival.
Intersect free-flight segments with watch circles, including tangencies
and segments starting inside one. A new posture must also cover approaching
ships already in flight. A stale event, changed course, expired sighting
or target that no longer qualifies is harmless. Instant gate traversal
has no flight segment.

The attack radius is 3 pc multiplied by the fitted OBS range factor.
Base OBS gives ×1 accuracy and range. The two improvements give
×1.2/1.4 accuracy and ×1.25/1.5 range. A small fighter needs friendly
external OBS to avoid a ×0.6 damage penalty. Active planetary OBS covers
5/8/12 pc by level and a Crusader covers 5 pc. A fitted armor tier adds
0.15 mitigation up to 0.30. Use actual hull HP, engine, load, damage,
fuel, crew and fit at the round boundary. Probes can die, never board or
be boarded. Both parties to an anchored transfer have zero attack.

The hull's stock battery and its two upgraded marks span the guide's
published weapon endpoints. The middle mark interpolates them to keep
both upgrades meaningful without exceeding the tested maximum.

| Battery per weapon slot | Stock | First upgrade | Second upgrade |
|---|---:|---:|---:|
| Small against ships | 12 | 16 | 20 |
| Small against ground | 10 | 13 | 16 |
| Medium | 30 | 39 | 48 |
| Large | 55 | 70 | 85 |

Use the physical hull's battery count. Heavy weapons stay exclusive to
large combat hulls. One battery group focuses on one legal target per
round. Air-to-air fire hits ships, air-to-ground fire hits units or
buildings. A Crusader remains in flight at all times, as fixed by W8.
While hovering over an owned world it can refit directly from its local
inventory, paying the same installation price and time as a stored hull.
The operation prevents travel and cannot begin under siege.

## 3. Rounds, escape and destruction

An engagement persists the first hostile side, location, participants,
focus and next deadline. Each 60 game seconds, read the living combatants
once, choose targets stably, sum incoming shots, then apply every outcome.
Damage is attack × (1 − target mitigation). Zero destroys. A lethal hit
never cancels the victim's same-round shot. Retain all damage on survivors.
Policies may focus fire or prioritize a dangerous or vulnerable contact.
Deterministic ties use stable IDs. Automatic defense does not make the
responder an initiator. Joining an existing fight cannot grant an extra
shot or reset its clock. Reports show rounds, damage, losses, withdrawal,
capture and cancellation only to the involved players.

Leaving a fight requires a surviving hull with propulsion. A defender
escapes after taking ceil(3 × aggressor effective speed / own effective
speed) rounds, capped at 8. The aggressor must endure 20. Structures
never disengage. No automatic escape against structures. Disengagement
breaks the lock so the ship can leave, without teleportation or free fuel.
Movement, refuge in a warehouse and voluntary docking cannot defeat the
lock. Pending automatic responses stop when there is no legal target.

Death consumes the ship and its bound crew. Kill linked fabrication,
terminate anchors and harvest links, and return any surviving followers
to independent flight. Building death kills its own occupants. Preserve
the independent recruitment receipt when its NPC dies. A kill contributes
15% of build mass and 15% of cargo mass to the existing junk cell at the
actual site. One cell, decay, shielding, scoop limits and the recycling
recipes remain common to dumped and combat debris. A path crossing a live
field takes its hazard once per intersection, reduced by ballast shielding.
Exposure to ordinary climate wear retains the existing nonlethal floor.

## 4. Ground operations

All six unit cards and fifteen variants come from the shared unit catalogue.
Unlock each card once on a militarist world. Each active military district
has a single production line. Its own level caps unit level. Apply the
district's 48/24/12 game-hour interval divided by effective production,
then the military interval factor ×1/0.85/0.75. Pay on order. Multiply
base cost, attack and HP by 1/1.4/1.9 by level, rounding material costs
up. A completed full line waits for space. Production never discards
a unit or gives its owner a second queue.

Stored vehicles use the same S/M/L balances as ships, with a free 2/2/0
ground buffer. A heavy needs a warehouse from the outset. Installation
is independent of production politics. A base installation or removal
takes 6 game hours. A prepared warehouse reserve deploys directly in
10/60/120 minutes by size. At most three transitions run concurrently.
Reserve capacity before a timer begins. An active siege blocks install,
uninstall, warehouse in/out, dock deployment and dwell eviction, and
holds pending deployments until hostilities end. A nearby patrol alone
cannot lock a world.

The host provides 2 slots per tile plus 50% per active military district
level. Level consumes 1/2/3 slots. Ground positions decorate the surface
without occupying a tile. Installed units draw 0.2 cells per game day
from their host, with daily service paid up front. An unfunded unit
goes offline, keeps its slots and cannot screen a building. Recheck
service at the next daily edge. Held reserves and freight consume nothing.
Any active screen protects every building. Building HP by level is
1,500/3,000/6,000. Only the heavy turret mitigates 30%.

| Unit | Legal atmospheric targets | Multiplier |
|---|---|---:|
| Light and heavy turret | Hover | 1 |
| Cannon | Hover within 1 pc | 1 |
| Ground tank | Landed and force-landing | 1.5 |
| Anti-air tank | Hover, landed and force-landing | 1.5 |
| Combined tank | Hover, landed and force-landing | 1 |

Vehicles travel as individually identified freight. Their sizes cost
1/2/4 containers, resolving the generic single-item example in DG §7
with the explicit vehicle rule in §6. All capacity checks include
fungibles, gear and weighted vehicles. Unload only to an available
matching balance. A purchased unit can be picked up by its own pilot.
Permission to reinforce another world comes from that planet's alliance
and installation policies. Only the guest controls its own unit. The
host supplies slots and cells. Revoked access or a permitted eviction
impounds an installed guest unit, which holds fire and keeps its upkeep
and slots until automatic removal after 72 game hours off siege. Return
it to available storage or dockside custody for local collection.

## 5. Boarding and occupation

A fueled, operational combat ship can seize a defenseless owned hull
within 0.5 pc after 2 uninterrupted game hours. A crewed and fueled hull
is immune. A target able to respond is ineligible. Losing proximity,
ownership or eligibility during the hold prevents transfer. The survivor
keeps cargo, fit, damage and bound occupants. Reset inherited hostile
orders. The separate salvage procedure remains for derelicts.

Conquest requires military authority through a governed active district,
cleared garrison and orbital defenders, a forced landing and 24 game
hours of control. The medium combat hull lands without a dock. The
Crusader can provide covering fire but cannot land, by the later W8
decision. Check protection and control again at settlement. Loss of
the occupier, defense of the site or change of title cancels the hold.

Before division, void outbound listings and restore offered goods to
the site. System escrow, bid refunds, claims and liquidity liens survive.
The occupier keeps 25% of each material balance in place. Move the
remainder to the prior owner's local collection rights. For stored
ground units and derived items, spend at most floor(25% of combined
census value), in stable value and ID order. Keep the chosen articles
intact and put the rest in local custody for their owners. Use the same
census valuation as listing bonds. Installed units and warehoused
spacecraft, including allied ones, pass intact. Population, buildings,
deposits, historical counters and the single-use colony grant stay.
Governors and living bound hosts transfer together with existing binds.
Recompute rates and clear stale permissions after transfer.

## 6. Persistence and rollout

Apply additive migrations in numeric order before the worker or API.

* **042** adds starter origin, persistent shield loss and per-day receipt
  totals. Backfill extant known starters and preserve origin on later
  updates. A world whose starter evidence was already erased before
  migration cannot be reliably reconstructed from an ownerless row.
  Update pod history to retain receipts across host death.
* **060** adds unit cards, district queues, ground units with one
  physical location, warehouse linkage, service and transition deadlines,
  and weighted cargo occupancy. Existing inventories start with zero
  ground freight.
* **061** adds persistent orders, engagements, participants, operations,
  report history, damage on buildings and attribution data. Delayed
  events carry their relevant operation, generation or deadline. Replays
  cannot award a second capture. Cleared engagements do not hold locks.
* **062** projects unit cards from the existing permanent tech unlocks.
  The district and the research tree must recognize the same unlock,
  including its planet DNA and prerequisites. Replace the empty
  `unit_cards` table with a read-only view, refusing a populated table.

Deploy the shared formulas, API, worker and client together. No new
external service or secret. Revert by restoring the pre-update backup
with matching binaries. Dropping populated gameplay tables would lose
captive assets, damage and ownership evidence.

## 7. Player controls and acceptance

The cockpit gives direct access to contacts, engagement orders, active
operations, garrison and after-action reports. Use the existing dark
palette, keyboard controls, clock readouts, recognizable object art,
physical cells and text status. Always name the target, explain locked
actions, confirm destructive orders, preserve selection across refresh
and display the server's actual refusal. The Player Codex teaches the
visible controls and renders its numbers from shared formulas.

| Proof | Coverage |
|---|---|
| Pure rules | Every hull and ground variant, contact geometry, fitted attack, OBS, atmospheric targets, simultaneous kills, speed and escape boundaries, capacity, census split, shield and sanctuary edges |
| Development database | Original and lucky starter binding through extinction, competing transfers and refusals, protected contacts, stale events, in-flight interception, anchor immunity limits, siege, production and allied impound, crew and host fate, boarding and occupation, physical stock conservation |
| Player journey | From the home screen with mouse and keyboard, inspect protection and scoped contacts, select a ship, issue and change policy, launch a real engagement, inspect reports, review ground reserves and costs, and open the relevant Codex. Exercise error, empty and loaded states, long labels, keyboard focus, reduced motion and both desktop sizes |

Technical fixtures and direct refusal tests prove authority separately
from the visual journey. A passing build alone supplies no gameplay proof.

## 8. Encounter view and balance proof

The range scope is a measured chart. An adjacent encounter view stages
the selected pair in an orthographic three.js scene. The separation on
that stage is illustrative. The distance label and Scope retain real
parsecs. Use the same multipart meshes, fittings, surface materials and
lighting as the fleet and colony. Show actual fittings on owned ships
and known fittings on strategic sightings only. Unknown probe grades
use a common silhouette. At rest an available ship or unit can be
inspected without a foreign contact. When a contact is present, offer
its encounter view directly and retain a manual Scope selection.

Honor the common camera convention. Use vertical Y, a horizontal X/Z
plane and a +X bow, with bounded orbit, tilt, zoom, planar panning and
reset. Provide pointer and keyboard controls, readable labels, a pause
control, reduced motion and a static alternative. Polling and temporary
loss of visibility preserve the player's angle. Hide the scene and stop
animation work outside the visible panel. No visual effect can place an
order, substitute for a range check or advance a timer.

Animate a salvo only from an actual participant report. Store optional
coarse appearance with the existing JSON hit record. Never include a
foreign inventory, crew, fuel, player identifier, destination or precise
position in a replay. Restrict recognition to the involved hull class
and size, broad ground target, or the owner's own model. Use neutral
markers for unknown silhouettes. Older reports without a visual record
remain readable. Each replay labels the round and damage and renders
travel, impact and recorded losses. A replay is illustrative and cannot
alter the incident. Ground unit inspection distinguishes storage,
deployment, operational and offline states. An idle weapon never fires
for decoration.

Use the development timing and history proof in [OVERHAUL](OVERHAUL.md)
§§O6.1–O6.2. Battalion on Velix starts with an ordinary militarist career.
Register a fictional neighbor as Vanguard at `combat-watch@atg.local`
using the same local-only roster password as [DIPLOMACY](DIPLOMACY.md)
§7. Reach the host by ordinary travel. Keep setup distinct from actions
performed visibly from the home screen. Exercise orders, refusal, the
confirmed engagement, inspection and actual rounds under the deployment
clock. No extra player command, no privileged stock and no client timer
override are needed.

For balance, compare weak and strong equipment, observation support,
crew, defenders and retreat over the same cohort at ordinary and
accelerated speed. Use the shared simultaneous damage and escape
functions. Record conditions and outcomes, including mutual losses.
Small tactical comparisons cannot establish economy-wide piracy returns,
population retention or a universal win-share. Compare only what those
measurements support against [DESIGN_GUIDE](DESIGN_GUIDE.md) §19.

## 9. Persistent contacts and orders

Evaluate an occupation against all qualifying defenders arriving within
one parsec, including a flight to open coordinates, through the instant
of resolution. The first loss of control interrupts it irrevocably.
A forced landing uses no civilian berth. An authorized ordinary landing
rechecks the garrison on contact. It can expose a ground target that
was ineligible while aloft. Neither procedure repairs fractional armour.

In a ground engagement keep one current manual target per commanded
unit. Retargeting one battery leaves other orders, round number and
scheduled time alone. Discard invalid weapon-target pairs before each
volley. Recheck identification before an automatic unknown-only shot.
A deliberate shot does not instruct a second battery to attack a known
guest. Apply crew, range, presence and sanctuary tests at execution.

Derive transit position and speed from the recorded route and actual
flight duration, including launch assist. Use the same coordinates for
sighting, range checks, disengagement and contact on arrival. A berthed
hull cannot act as an independent flying patrol. An exterior escort
can observe and respond from the moving formation as permitted by its
posture, never from a stale position at departure. A new owner receives
the default defensive policy and none of the previous owner's delegated
purchases. Preserve access to older private reports after the first page.

### 9.1. Order lifetime

Use a durable per-unit focus for each manually tasked defending battery
and a separate flag for automatic ship attacks. Repeating a manual
order replaces its former target without a new timer. A policy change
to Hold clears outstanding ground orders for that battery. A deliberate
order issued after Hold is an explicit exception for its own target
only. A stale focus does not authorize reassignment. Apply the current
rules of engagement to any alternative. An automatic opening against
unknowns must still exclude newly identified contacts at the volley.
An armed exterior escort can respond with its carrier under way. Keep a
stowed guest out of independent fire and detection.

## 10. Building condition and emergency work

Keep military damage, loss of a site's workforce and depopulation
distinct. Positive remaining integrity persists through transfer and
resettlement. An upgrade adds the new armour but preserves every missing
hit point. Fire is visual and never causes an unreported second hit.
Show fresh flames, sparks and smoke for up to six game hours after the
latest hit, fading into a scorched, derelict exterior. Preserve a mark
on a depopulated or generated ruin even if it is undamaged. Present its
history and actual worker count separately. Only an unowned settlement
is inert as a whole. A surviving asset retains the services and capacity
of its level under DESIGN_GUIDE §3.4. Never evict stored goods, interrupt
a paid order or erase title from the end of a fire animation. At zero HP
retain the current destruction and salvage rules.

On the surface the owner can inspect damage, the remaining fire and the
quote. Emergency repair is an explicit order on an active surviving
installation outside a siege or occupation. The yard spends one tonne of
ore per started 200 missing HP, plus one tonne per level to reclaim an
abandoned installation, and takes two game hours [TUNE]. Show exact
remaining time. Recheck the observed condition and stock at payment and
reserve the work against duplicate spending. A new hit interrupts it
without a refund. Never apply an old completion to a replacement, a
deserted site, a new owner or a different incident. A valid completion
restores the full current rating and clears scars. A paid repair never
increases demolition salvage or grants free workers. Treat employment,
production and repair as separate readings.

Test a fresh hit, natural cooldown, inheritance after extinction or sale,
loss of a repair, reload, insufficient stock, stale confirmation, a
completed repair and zero HP. Compare the same boundaries at ordinary
and accelerated speed. Keep gameplay evidence separate from SQL fixtures.

### 10.1 Armour at handover

During an in-place upgrade keep the existing level and armour until the
completion event. Display the target grade separately. A stopped line
with zero paid instalments cannot add a single HP. Resolve damage at
the old rating through construction, then add only the difference in
armour after the full bill and assembly. Never chain a second promotion
while constructing. Keep pre-existing jobs without a target marker at
their recorded level. Preserve the existing rules for newly placed L1
buildings. Production remains suspended during upgrades.

Read ownership and all owner-only site details under the same consistent
database snapshot, including conditions, supplies and order queues. Record
abandonment at the simulated extinction edge even in a late catch-up.

## 11. Fleet action study

The owner describes a tactical space engagement in two formation displays with a small battlefield between them. The viewer can follow individual exchanges in sequence. While present a captain can choose actions according to a vessel, its people and its fittings. In their absence each vessel follows its standing strategy. See O4.2. This is a design consultation. The combat rules and the database remain as in §§1–10 until a rules decision.

### 11.1. Existing resolution

A round currently lasts 60 game seconds. At the boundary the server checks each actor from the same state, chooses legal targets, sums damage, then updates the survivors. The last shot of a vessel destroyed in that round still lands. A group's existing focus can change without scheduling another shot. There are already rules for holding fire, responding, escort, unknown-only or general interception, targeting priority and withdrawal. Readiness uses the actual crew threshold and equipment. An absent player does not stop the engagement. Today's encounter camera displays a pair. It cannot alone reconstruct a complete opposing roster or undisclosed loadouts.

### 11.2. Proposed experience

Give each side the same planning period. Allow changing a legal intent for the next open round until its server deadline. No pause, initiative bonus, extra volley or earlier shot for an open browser. Standalone orders lapse after one round and standing instructions fill any absence. A late submission must never silently become an order for a different round. A returning commander reads a short account of the last decisive changes and can go straight to current command. Playback may group simultaneous exchanges in an intelligible order without changing their result.

Show the two formations and a bounded tactical view of this particular contact. Select a unit to see its existing instruction, visible target, readiness and what would change next round. Keep hostile details unknown unless sight or the private report disclosed them. Distinguish a remembered hit from a current lock. Keep game distance on the chart, tactical spacing illustrative, and avoid implied shielding or collision effects from decorative placement. Avoid a separate game lobby or full-screen takeover. Preserve the surrounding universe.

### 11.3. Questions for comparison

Compare alternating fire that removes a casualty immediately with simultaneous resolution and sequential playback. Include a mutually lethal duel, concentrated fire, a freighter trying to leave, an unarmed ship, a lost sighting and two absent captains. Measure dependence on side and connection order. Examine how many decisions are possible under short real waits, without choosing a production clock. The read-only study can use labelled illustrative formations and aggregate facts from real anonymized development volleys. Keep them distinct.

Possible later decisions include simple conditional orders, protective interposition, targeting propulsion with a damage cost, capability-specific manoeuvres and scenario objectives such as disengagement, delay and capture. Such proposals require a separate cost, balance, privacy and handling decision. They grant no new abilities in the study.
