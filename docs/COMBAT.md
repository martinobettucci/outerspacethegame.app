<!-- @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/SCHEMA.md §173 | docs/BALANCE_LOG.md Round 92 -->
<!-- @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.233 | docs/MANUAL_PLAN.md §10.211 -->
<!-- @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/SCHEMA.md §166 | docs/BALANCE_LOG.md Round 85 -->
<!-- @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 -->
<!-- @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 | docs/SCHEMA.md §155 -->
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
radius exposes that asset. So does docking at a meeting, for that ship alone
and until it leaves the point (§31). First hostile fire, initiating a boarding or
an occupation, or an inter-account transfer permanently voids the
account's shield. Changes of posture alone have no effect. Any transfer
between players, including a non-fungible, affects both parties. The gross
fungible amount received from other players may reach 100 T per UTC day
until the account turns 14 days old, independent of losing its shield.
Serialize receipts on the account and book both directions inside the
trade transaction. A refused transfer consumes neither quota nor shield.
Intact goods recovered from a battle also count towards this daily limit
without breaking a shield (§32).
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
attributes active star harvesting in scope. Omitted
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
5/8/12 pc by level and a Crusader covers 5 pc.
A Crusader covers from its current position, computed from its route or from
the host of its formation. A Crusader in a berth or with an installation
under way covers nothing.
A fitted armor tier adds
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
round, except when the maneuver of its hull says otherwise. In a fleet round
a single vessel fires per side. For fleet duels §12 wins over §§2 and 3.
Air-to-air fire hits ships, air-to-ground fire hits units or
buildings. A Crusader remains in flight at all times.
While hovering over an owned world it can refit directly from its local
inventory, paying the same installation price and time as a stored hull.
The operation prevents travel and cannot begin under siege.

## 3. Rounds, escape and destruction

An engagement persists the first hostile side, location, participants,
focus and next deadline. Each 60 game seconds, read the living combatants
once, take one activation per side (§§12 and 14), choose targets stably, sum
incoming shots, then apply every outcome.
Damage is attack × (1 − target mitigation). Zero destroys. A lethal hit
never cancels the victim's same-round shot. Retain all damage on survivors.
Policies may focus fire or prioritize a dangerous or vulnerable contact.
Deterministic ties use stable IDs. Automatic defense does not make the
responder an initiator. Joining an existing fight cannot grant an extra
shot or reset its clock. Reports show rounds, damage, losses, withdrawal,
capture and cancellation only to the involved players.

Leaving a fight requires a surviving hull with propulsion. A defender
escapes after taking ceil(3 × aggressor effective speed / own effective
speed) rounds, capped at 8. The aggressor must endure 20.
The count starts at the round in which the ship joined. A ship that asks to
retreat leaves once its own term is served, whether or not an enemy can
still reach it. A defender that no enemy can reach leaves at the next round.
Automatic evasion only breaks a real pursuit: it does not pull a safe ship
out of the line.
Structures
never disengage. No automatic escape against structures. Disengagement
breaks the lock so the ship can leave, without teleportation or free fuel.
Movement, refuge in a warehouse and voluntary docking cannot defeat the
lock. Pending automatic responses stop when there is no legal target.

Death consumes the ship and its bound crew. Kill linked fabrication,
terminate anchors and harvest links, and return any surviving followers
to independent flight. Building death kills its own occupants. Preserve
the independent recruitment receipt when its NPC dies. A kill contributes
15% of build mass and of destroyed cargo to the junk cell at the actual
site, after separating intact goods (§32). One cell, decay, shielding,
scoop limits and recycling recipes are the same for every field. A path
through live fragments takes one hit per intersection, reduced by
ballast shielding (DESIGN_GUIDE §10.4).
Exposure to ordinary climate wear retains the existing nonlethal floor.

## 4. Ground operations

All six unit cards and fifteen variants come from the shared unit catalogue.
Unlock each card once on a militarist world. A Crusader needs neither the
card nor the government: it builds every variant in its own queue, 12 game
hours each (GAME_BOOK §14). Each active military district
has a single production line. Its own level caps unit level. Apply the
district's 48/24/12 game-hour interval divided by effective production,
then the military interval factor ×1/0.85/0.75. Draw the price while the unit is built (DESIGN_GUIDE §6.0). Multiply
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
1/2/4 containers. All capacity checks include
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
within 0.5 pc after 2 uninterrupted game hours.
A hull with usable fuel and at least one person aboard is immune. During the
hold, the return of both ends the attempt, in either order. Fuel without
crew, or crew without fuel, does not.
A target able to respond is ineligible. Losing proximity,
ownership or eligibility during the hold prevents transfer. The survivor
keeps cargo, fit, damage and bound occupants. Reset inherited hostile
orders. The separate salvage procedure remains for derelicts.

Conquest requires military authority through a governed active district,
cleared garrison and orbital defenders, a forced landing and 24 game
hours of control. The medium combat hull lands without a dock; §29.2 allows a prepared descent before clearing the screen but does not waive the clearance check for transfer. The
Crusader can provide covering fire but cannot land. Check protection and control again at settlement. Loss of
the occupier, defense of the site or change of title cancels the hold.

Before division, void outbound listings and restore offered goods to
the site. System escrow, bid refunds, claims and liquidity liens survive.
The occupier keeps 25% of each material balance in place. Move the
remainder to the prior owner's local collection rights. For stored
ground units and derived items, spend at most floor(25% of combined
census value), in stable value and ID order. Keep the chosen articles
intact and put the rest in local custody for their owners. Use the same
census valuation as listing bonds. Installed units and warehoused
spacecraft, including allied ones, pass intact. A surrender preserves
one of the previous owner's stored ships under §29.5. Population, buildings,
deposits, historical counters and the single-use colony grant stay.
Governors and living bound hosts transfer together with existing binds.
Recompute rates and clear stale permissions after transfer.

## 6. Persistence and rollout

Tables: [SCHEMA](SCHEMA.md) §§042, 060, 061 and 062. Order of application and
rollback: [PROD_MIGRATIONS](PROD_MIGRATIONS.md).

* The origin of a starter is kept on every later update. A world whose starter
  evidence is erased cannot be reconstructed from an ownerless row. Pod
  history keeps its receipts across host death.
* A ground unit has one physical location. Its warehouse, service and
  transition deadlines and its weighted cargo occupancy are durable.
* Orders, engagements, participants, operations, reports, building damage and
  attribution are durable. Delayed events carry their relevant operation,
  generation or deadline. Replays cannot award a second capture. Cleared
  engagements do not hold locks.
* Unit cards are a read-only view of the permanent tech unlocks. The district
  and the research tree recognize the same unlock, including its planet DNA
  and prerequisites.

Deploy the shared formulas, API, worker and client together. There is no
external service or secret. Revert by restoring the pre-update backup with
matching binaries. Dropping populated gameplay tables would lose captive
assets, damage and ownership evidence.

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
remaining time. Recheck the observed condition and prevent duplicate work. Draw the ore over the repair time. A shortage stops the clock until delivery. A new hit interrupts it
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
completion event. Display the target grade separately. Works that
wait for a good cannot add a single HP. Resolve damage at
the old rating through construction, then add only the difference in
armour after the full bill and assembly. Never chain a second promotion
while constructing. Keep pre-existing jobs without a target marker at
their recorded level. Preserve the existing rules for newly placed L1
buildings. Production remains suspended during upgrades.

Read ownership and all owner-only site details under the same consistent
database snapshot, including conditions, supplies and order queues. Record
abandonment at the simulated extinction edge even in a late catch-up.

## 11. Fleet action study

The display of a fleet engagement and its timing. The rules of fire are in §12. The study is O4.2.

### 11.1. Existing resolution

Round, simultaneous outcome and withdrawal are in §3, the firing vessel and the orders in §12. An absent player does not stop the engagement. The camera of a single pair cannot alone reconstruct a complete opposing roster or undisclosed loadouts.

### 11.2. Proposed experience

Give each side the same planning period. Allow changing a legal intent for the open round until its server deadline. No pause, initiative bonus, extra volley or earlier shot for an open browser. Standalone orders lapse after one round and standing instructions fill any absence. A returning commander reads a short account of the last decisive changes and can go straight to current command. Playback may group simultaneous exchanges in an intelligible order without changing their result.

Show the two formations and a bounded tactical view of this particular contact. The viewer can follow individual exchanges in sequence. Select a unit to see its existing instruction, visible target, readiness and what would change next round. Keep hostile details unknown unless sight or the private report disclosed them. Distinguish a remembered hit from a current lock. Keep game distance on the chart, tactical spacing illustrative, and avoid implied shielding or collision effects from decorative placement. Avoid a separate game lobby or full-screen takeover. Preserve the surrounding universe.

### 11.3. Questions for comparison

Settled by §12: fire is simultaneous, one vessel per side. A development comparison uses labelled illustrative formations and aggregate facts from anonymized development volleys, kept distinct.

## 12. Fleet command and simultaneous fire

Owner decision, 2026-12-24. Fleet duels use two formations, a tactical field, optional live command, conditional orders, imperfect information and multiple objectives. Exactly **one eligible firing vessel per side** fires in a fleet round. Both resolve simultaneously, including the first contact and a mutually lethal exchange. A larger fleet can rotate fresh hulls and survive attrition. It cannot multiply its shots. The owner fixes pilot interposition, soldier fire split over five targets at 20% each, engineer repairs from onboard supplies while firing at 50%, deliberate targeting of engines and cargo, more tactics and new equipment. §14 applies the same single shot per side to air-ground fights.

### 12.1. Authority and rotation

Resolve every 60 game seconds, from a single server snapshot. Identify eligible sources and targets with the existing ownership, presence, identification, posture, crew, range, anchoring and sanctuary rules. No maneuver creates a permission, an extra shot or a movement order. An unarmed freighter can disengage without becoming a gun. An empty side passes. Compare the later of entry round and last actual activation, oldest first, then stable vessel ID. A new arrival cannot reset the turn. All allied captains share that slot. Let a player inspect any own hull, its next plan and previous exchange. Store a standing maneuver per hull, default regular fire. Allow the owner to override the plan for one exact open round, including an optional identified legal target. Replacement preserves the deadline. The order never slides to a later round, including if rotation changed. Re-evaluate the plan and all permissions at the boundary. An unavailable maneuver falls back to legal normal fire, an illegal target to standing targeting, never to an unauthorized contact. No cost on submission or a missed turn.

The game gives no initiative, accuracy, extra resource or extra action to a connected captain. Guard the engagement ID, turn number, participation and deadline under lock. A lost session leaves the submitted plan for its one round. New ownership restores standing defaults. Playback and closing a menu do not change a deadline.

### 12.2. Tactical choices

These are development tuning values unless explicitly attributed to the owner above. Apply fire fractions to ordinary power before mitigation. Check crew roles actually aboard in addition to the normal head count. Require one maneuver per active hull. All alternatives compete for that same activation.

| Maneuver | Requirement | Effect and answer |
|---|---|---|
| Battery | Usual readiness | Full focused fire, existing priority and armor. |
| Interpose | Pilot, mobile | Fire normally. If this ship is a legal enemy target it becomes the only target this round, including for split fire. No forced lock through protection. The pilot takes the risk. |
| Escort | Pilot, mobile | Interpose only if the opposing initial legal aim would hit an allied freighter. Check ordinary aim before either side redirects. |
| Break turn | Pilot, mobile | Half fire to halve damage received this round. The opponent can target someone else. |
| Fan fire | Soldier and salvo router | Up to five distinct legal ships in stable aim order. Each receives precisely one fifth of the battery before defenses. Unused portions lapse. Never fold the other four portions into an interposing hull. |
| Drive shot | Soldier | Half damage. Stop this target's escape at this resolution only. A hull that just lost an escape window is immune to the same delay next round. No change to a shot or plotted journey. |
| Gun shot | Soldier | Half damage. The next actual shot of the struck vessel in this battle loses half its power. A shot already committed is intact. No stacking. |
| Sensor shot | Engineer | Half damage. Force ordinary unfocused fire on the victim's next activation. Affects no sighting or scanner entitlement. |
| Hold shot | Soldier | Half damage. A surviving victim can lose up to one tonne of loose physical material into local debris. Exclude sealed, committed, non-physical and unit cargo. No inventory oracle for the enemy. A protected or empty hold loses nothing. |
| Field patch | Engineer, damaged hull, onboard parts | Half fire. Before incoming damage, restore up to 12 missing HP against one tonne of onboard light steel through a fitted fabrication bay or patch kit. Otherwise consume one installed repair cassette. No overheal, revival or charge for an unavailable repair. |
| Breach armor | Engineer and salvo router | 80% power ignoring conventional armor. Evasion still applies. Full battery fire remains preferable against lighter targets. |
| Hunt transports | Normal fire | Prefer an eligible cargo hull, then ordinary aim. Never infer contents from the class. |

Hand orders can replace a standing tactic. Interposition, conditional escort, fallback, cargo priority and repair only while damaged enable unattended strategies. Select the firing hulls, initial aims, effects and redirected aims deterministically, debit repairs once, then apply both attacks together. Do not select based on damage caused by the other side this round. A hit does not cancel the activation already chosen. Carry activation effects only within this engagement. Aim to break through, hold an escape route, keep a convoy alive or isolate a ship for boarding under §5. No free capture, new victory payment or public manifest. Test mirrored fleets, fresh entrants, late commands, replays, depleted stores and simultaneous losses. Record balance measurements separately from illustrative set pieces.

## 13. All active engagements

A single place shows every ongoing battle involving the player's fleets. Resolve membership on the server for ships, local defending authorities and participating guest gunners. Include a single scout or an unarmed victim. List each engagement once, whether the owner has one or many members. Show own engaged units, engagement type, own side, available orders, next deadline, round and latest authorized exchange where available. Allow opening, following and switching an engagement without committing an order. Keep the last known report distinct from a current sighting. Do not fetch a guessed engagement by identifier or show other fights at the same place. Opening a battle, leaving, switching or replaying does not pause it. Drop closed engagements on refresh and preserve authorized history.

For an air-ground action show a flying force facing the local defense. Keep installation, funding, range, atmospheric posture, ownership and sanctuary restrictions from §§1–5. Respect the active garrison screen. Ground fire can never target an unseen silent fleet from another battle. The host can watch its defense without commanding guest guns. A parked tank, unpowered unit or stored reserve never fires as an active anti-air mount. Show a defended objective without giving away hidden structures. One eligible airborne shooter and one eligible ground battery fire simultaneously (§14).

## 14. More than one fleet and air-ground rotations

The local engagement is the unit of firing authority. An arbitrary division of one's vessels into fleets, an additional captain, reinforcement, or the loss of a leader must never buy an extra firing slot. Resolve entry under FLIGHT §23. Preserve the side already authorized by the engagement. A newly arrived vessel starts its own withdrawal count and waits for rotation. Two fleets stay separate in the roster. A vessel cannot simultaneously participate in two battles.

Apply simultaneous turns to air-ground fights. Choose one eligible air attack against the site and one eligible installed battery against an airborne or landing target from the existing legal pairs for that theater. Keep ship-to-ship defense distinct, sharing the side's firing budget. Do not select an unpowered, impounded, disallowed, parked or incompatible unit. A tank cannot hit a hovering target simply because another battery can. Use each battery's own focus and posture. Rotate among eligible members. A shot cannot pass through an intact screen removed in the same volley. Preserve the commitment of a battery destroyed in that volley. Arrival over a defended planet does not unload troops, deploy reserves or transfer authority over a guest battery. Show attack corridors, suppression or withdrawal as outcomes of actual legal choices, never as a bypass of a siege, landing or occupation timer.

## 15. Vengeance and contact memory

A fleet seen engaging ours is marked hostile. This is a private tactical record, distinct from a declaration of war between two players. At a witnessed hostile action associate the observed attacker and the victim with their actual battle and time. Never tag an unrelated fleet of the same sovereign by inference. The mark follows the observed hulls through renames and regrouping. Do not condemn a new owner after a sale or capture. Retain the former incident in the observer's history. A stored observation is not a scanner.

On every fresh scope calculation merge planetary and authorized telescope sight with the small local radar on every flying formation including a solo craft in motion. Use actual interpolated positions. Carry over longer probe and instrument ranges without adding coverage radii together. A local radar alone reveals no route, remaining fuel, destination, crew or hidden equipment. Never infer a live point from an old report. When the last permitted scanner loses a target remove the active contact and its live aim. The history remains. On legitimate re-acquisition the hostile tag returns with the observed contact. The owner can then explicitly order another vengeance mission. The target's own uncloaked title does not entitle it to see the observer's log.

Where a reinforcement arrives after a friendly formation has been eliminated, offer pursuit and engagement if the hostile is still visible. No automatic attack on an ordinary reinforcement order. A chase needs a further explicit command. Respect all normal launch, ceasefire, treaty, range, sanctuary and combat rules, including a single firing activation per side. Test the edge crossing where ship radar takes over from the last planet and its converse. No free tracking updates from an enemy merely being in motion.

## 16. Admission order within a firing round

A newly arrived ship never takes the current turn from a firing ship already announced. Use the same rotation on the command channel, in automated combat and in the volley. Rank eligible participants by last turn served or joined, then cohort of entry, then stable identifier. Vessels added by one command enter together. Opening crews and previously installed weapons have the first cohort. Do not penalize reinforcements when no other shooter is eligible. A withdrawal, lost line of sight, protection or disability can still invalidate a shot. An earlier order is not a license to fire at an illegal target.

The first possible volley shown during review must advance with time if a firing boundary passes while the captain reads. It forecasts eligibility only. It never gives a new arrival priority over an earlier eligible shooter. Distinguish instant support from travel and keep the forecast conditional on the engagement still being open.

## 17. Playable radar handoff

The proof of Vengeance uses a local history in which a freighter was destroyed in view of its owner. A surviving warship is the last available observer. Put the point of loss beyond planetary radar and out of range of the observer's weapons. Use ordinary command paths, wait for the real fight to end, then leave the player with an actual moving marked target. Check that the player can initiate a pursuit while sighted, loses the order when outrun, sees the private archive without live targeting, and can explicitly order another pursuit only after reacquisition. A ship that has lost contact must not obtain the enemy's course or an invisible destination from a proposal or a stale button.

## 18. The captain's live contact

Indicate whether the last authorized observation comes from a planet, a ship, or overlapping ground and mobile coverage. Where an owned hull is observing the target, show its name and distance to the edge of its own radar. Use a single observing ship with the largest remaining margin. Never add radar ranges together. The margin is spatial only, not a time-to-escape prediction. A current authorized fix is the only source of a live mark. Losing the mark removes the instrument and chase controls, preserving the incident. The record of a paid approach can report the expected arrival of the owner's ship separately from a lost or cancelled chase.

Keep the command receipt current. Distinguish a chase that ends immediately from the paid leg, which remains in progress. Vengeance that starts or joins a battle should provide the same private link as a timely reinforcement while the captain participates in that engagement. Do not expose a closed engagement or create a hypothetical battle.

## 19. Enter only the reviewed fight

A Vengeance order follows the identified hostile hull. If it is already fighting, the arriving ship must still see and be able to engage that particular enemy after the arrival boundary. An ordinary reinforcement may take a sector assignment. A pursuer cannot be redirected to the first convenient enemy in the same engagement, to a ground target, or to a different war if the marked ship has fallen. Keep normal defense and targeting rules after admission. The expedition screen gets an explicit allowlist of current attributes for the mark, excluding the route, heading, destination and manifest even if a separate strategic telescope has more rights.

Direct attacks and raids adding units to an existing battle must respect the same causal boundary. Once a volley is due and has not been processed, refuse to insert a new attack group into it. If the volley already resolved, fresh orders concern only the new round. A scheduled reinforcement can still settle an exact coincidence under §14.

## 20. Named formations in tactical orders

The firing budget remains one activation per side under §§12–16. A direct strike order may contain a private formation revision in addition to the selected fighting members. Apply the same legal checks to the entire request as to the constituent commands. Keep groups under the command of their owners. A solo craft remains a valid choice. In the case of a raid each selected fighter must be above the attacked body and the nominated objective must still be legal. No added shot, boarding, unloading, withdrawal, change of standing order or extra engagement results from the formation name.

If a hull is attacked, consider its other physically present, available fighting members as local defenders under the current retaliation permissions. Respect hold-fire and retaliation-off settings, readiness, range, custody and engagement authority. Do not pull a remote ship into the action by name or mark an unrelated vessel hostile. Only the witnessed hostile participants qualify under §15. Keep the existing rules for other escort or allied assistance.

Offer withdrawal of the mobile members of one of the captain's participating formations from a named duel. List the intended members and any non-mobile members distinctly, including those already leaving. Validate the exact duel and participating group at acceptance. The order requests each eligible ship's own withdrawal and does not skip its lock, engine damage or remaining rounds. No blanket withdrawal for an ally or another formation at the same place. Keep individual withdrawal available. A known surface battery continues to hold contact under the ordinary ground rules.

## 21. Preserve the selected order while commands converge

A hand-picked raid objective that vanishes during review must prevent commitment until the player explicitly reselects an available objective or opts for no precise target. Never substitute a building. Show a sovereign's private vessel in its own formation as a non-firing support when present without making it a combatant. When an allied ship already defending in the same engagement is directly targeted, consider its own local formation according to §20. Keep ownership and hostility checks relative to the actual victim.

Take the same engagement and hull lock order for direct attacks against an engaged target across manual, automatic and named commands. Recheck the latest engagement after waiting. A second order must not create another battle for the same victim, admit the wrong side, cancel an existing turn or expose an unhandled database conflict to the captain.

## 22. Orbital fire control

In Defense, a surface order must display the orbited target rather than an unrelated selected ship. Retain the last selected ship when switching back. Match the planet's public geographic appearance on the chart, in encounter preview and at the surface position in the active formation fight. Include the moving artificial world when authorized. Preserve individual ground-unit identities for their owners. Use the existing symbolic presentation whenever there is no authorized chart identity, including historical masked reports. Display no implicit new structure position, hidden guns, tactical bonus, resources, other captain's orders or privileged surface state.

The orbital view is an illustration of the engagement. It does not change radar, range, trajectory, fire, shields, hit resolution or battle timing. A planet is never a destroyed ship. Ensure the site remains readable even with more than a full bank of contacts on that side.

## 23. Reading an attack from orbit

An overflight becomes air-to-ground combat only by an order or a legal opening of fire. Preserve the choice of clearing orbit with a duel or ordering a raid from hover despite orbital opposition. A ship cannot undertake both at once. A flight is not a request to dock, drop reserves, bomb or occupy. On a legal target a compatible powered garrison can open manually or by standing order. A visitor who fires back in this case cannot carry that retaliation into civilian targets. In a separate raid the ships may choose one surveyed building. An active ground screen intercepts first. With no specified building the raid ends when that screen falls, or destroys at most the initial exposed objective where no screen was present. A colony with no legal objective cannot be bombarded. Preserve each side’s single simultaneous activation and the shared defensive rotation in §14.

State these choices before confirming the raid. Preserve existing locks, authorization, non-disclosure and the separate occupation under §5. Explain the engagement envelope of the different weapons. Pure ground armour that guards the landing without screening buildings is a design option only, not approved. Its role and the prerequisites for conquest are those of §§4 and 5.

## 24. Reading a salvo in a live raid

The forward view of a raid and its instant replay should agree on the location of fire. When the current battle explicitly authorizes a particular public world and the same incident reports a concealed screen or a structure there, keep its planetary appearance and site designator. This is a visual anchor only. It never gives a concealed participant an address, number, name, building location or persistent link between reports. Do not equate different hidden battery identities or infer lost ships. Leave other incidents, unknown or historical sites and individually authorized unit figures on their ordinary silhouettes. The loss of a battery cannot hide, destroy or eject the planet.

## 25. Planetary battlefield

A terrestrial weapon never floats among stars. When a planetary attack opens from a ship or from a battery, captains on both sides see the ground of the planet under attack. The field uses the actual known climate or artificial platform, recognizable terrain, textures and models consistent with the builder. Ground models stay on emplacements, including at the deployment station. Vehicles retain their visible placement between views. An actual landed craft stays at surface level. Replays use the correct field with the same fog of war. The raid sight can keep its approach globe until the engagement. In §§22 and 24, G is the known site in a fight, projected onto the battlefield, live and in replay. No floating globe for a weapon. Authorized terrain conveys no new reconnaissance. Concealed batteries and structures remain non-addressable. Do not expose a concealed land unit, type, resource, exact location, quantity or order through the scene, camera, label, surface detail, replay or command.

Each range has its own field (owner, 2026-12-24):

| Field | When | What stands on it |
|---|---|---|
| Orbit | A duel between ships that hover over a world | The engaged ships, above the curve of that world |
| Hover | The server reports a hull in hover, or no hull at all | Hovering ships, turrets, the cannon, anti-air and combined tanks |
| Landing zone | The server reports a hull that is forcing a landing or is down | Landed and landing ships, ground, anti-air and combined tanks |

A duel away from any world keeps its space view. The field of a duel comes from the hulls that both captains see in hover, so both see the same world. The server attaches no world to a duel and gains no new field.

A weapon belongs to a field when `groundFire` gives it power there. A unit of another field is not drawn. It stays in the list with the name of its field, and choosing it shows that field. The emplacement of a weapon that is not drawn stays, empty. The firing area G of a world stands on both fields of the ground and says nothing more.

The field changes the view only. Only ships can engage a passing ship in space. The cannon requires hover too, within its distance band. Turrets fire on hover. Ground tanks fire on landed or force-landing targets. Anti-air and combined tanks may engage all three atmospheric states. Invasion requires clearing active defenses. Do not simulate a landing exchange or extend weapon reach in the visual layer.

Preparation and the hero aboard affect a contested descent (§29.2).
A Civil party that survives fights on the ground. A diplomat aboard
the combat M can ask for surrender under §29.5. The separate objectives
in the descent exercise belong to §28.

## 26. The colony on the battlefield

The ground under a turret shows the attacked colony. A relief without its settlements would misrepresent a developed planet. The colony owner must recognize the same buildings on the same plots, the separate service piers, the same perimeter emplacements, the same shore and climate or artificial platform, with the same model families and levels as the builder. Preserve actual damage when known. Do not scatter invented facilities or rebuild a generic landing strip over the colony. Retain the separation between economy and combat commands.

Keep exact coordinates, construction state and capacity private to the planet owner. A visiting captain with the existing precise observation of raid targets can recognize the authorized buildings in their existing survey order on an explicitly approximate relief. Reuse the list the captain already receives, including its omissions. No new land intelligence for a distant captain or an orbital pass. Without this observation, obscured sectors must look and read as unobserved, never confirmed vacant. Do not decorate them with false units, emit the count in shadows, or infer the order of battle from their visibility. Discard a survey on loss of rights, including during replay. Differentiate a confirmed empty site from a concealed one. Do not change combat results, targeting rules or reconnaissance ranges.

## 27. Magnified battle monitor

Give a captain enough room to inspect the inhabited battlefield or an exchange in space. Enlarge the live optical monitor in place. Keep the shot clock, labels, observation authority, recorded exchange and still control. Return to the command banks without changing the order, camera, selected unit, target or battle. A near view does not freeze a server turn. If the battle ends naturally, remove the viewer with its scene. No new navigation route or privileged battle state.

## 28. Descent exercise

The original ground operation of §25 is preserved as a historical exercise (§29, BACKLOG O4.21). It can be observed in a development exercise launched from the combat manual, isolated from careers and real orders. Retain all existing deployment, occupation and transfer rules. Do not present an experimental envelope as a live capability.

Place one fictional outpost on a real modelled coast and use it throughout. Provide four physical detents on the same instrument. High approach shows space and the inhabited globe, hover shows the port under anti-air fire with a hovering ship, descent moves the camera to the landing corridor and ground armour, the last frame shows the ramp and the ground team or a clear reason why it could not disembark. Labels on the instrument are illustrative altitudes, not legal firing distances. For live equipment use groundFire and its inclusive range contract. No terrestrial gun ever hangs in empty space. Distinguish a fighter contact from an extra terrestrial shooter.

Compare the career envelope with a clearly marked exercise variant. The variant alone permits a long-range cannon in high approach, then a landing under ground armour fire after clearing the anti-air umbrella. Neither preset models the live preparation rule of §29.2. Keep a single shooter per side per exchange, simultaneous even on destruction. A player can compare a direct approach with preparation or protection. Show the consequence of each choice in the shot ledger and give a useful way to recover after a failed approach. Crew on lost transports never disembark. No capture, ownership, revenue or attrition feeds back into the career. Under the original rules, explain why a defended descent is barred. Selecting a field as a diagram confers no mission success.

Make three short alternative objectives available on a viable experimental landing. Establish cover, suppress a relay or shelter residents. The group can complete each objective with or without a veteran. A soldier hero can shorten exposure. Show the trade and one bounded outcome in the exercise. Do not multiply campaign subsystems, invent a mandatory hero or introduce title changes. Programmatic checks should include a balance sweep of all proposed choices. One decision remains open: whether a distant cannon is a distinct accessory. Contested landings are specified in §29.

## 29. Taking a world by the ground

In Defense, Assaults commands the Civil party and the response on the ground.
Contacts keeps the ordinary Force landing. A ground alert opens the operation
directly. Reports lists live assaults alongside the other operations and opens
the same view from a ground receipt (DAT §§14.169 and 14.222).
The two thresholds, the trades of both populations,
the absent owner's protections and the fate of the survivors are owner rules.
All other new quantities in this section are [TUNE].

### 29.1. The landing party

A combat M holds the corridor. Its hold has no cargo space. A Civil transport
of the same captain brings the party from an owned world. Each free container
of a Civil S, M or L carries respectively 25, 60 or 150 adults [TUNE]. Count
fitted containers less goods, items and weighted vehicles. Also enforce the
fitted passenger ceiling less existing passengers. Both limits apply at once.
The first outward manifest must fill at least a small container (25 adults
[TUNE]) even on a larger transport. Only relief for an open operation can
leave with fewer. Enforce this before trip losses, on the same terms for
every target. The Civil uses the corridor in place of a berth at the
attacked world. No other visitor gains a landing right.

Choose whole adults by trade (DESIGN_GUIDE §4.4). Peoples and trades are
separate rolls. Take the peoples by largest remainder among whole available
adults of each people. Leave every fraction at home. A pupil travels as a
civilian and loses the lesson if no civilian outside class can fill the seat.
Keep the same home reserve as a habitat launch, including a working adult.
Reduce shifts on departure. Show the empty jobs and lost output. The party
uses ordinary passenger needs and the route's accumulated trip risk (§3.2 of
the guide). Apply losses once, to both rolls. A refusal moves nobody.

### 29.2. The descent

The ordinary Force landing order declares war as before. No last planet may
be taken. A pending truce cannot be swept away by a landing. The server never
checks a hidden screen for admission. Reserve the usual docked hold on every
accepted order. At the first round, orbital defenders still turn it back. No
powered screen: keep §5 exactly, including its original deadline. Otherwise
turn back without fire unless prepared. A refusal or a review is never a scan.

Preparation [TUNE]: armour II or better (the hull's own shield, ordinary HP
and mitigation), or a personal raid replay here in the last 5 combat rounds
(inclusive): destroyed screen, or screen fire drawn by another of your hulls.
That expenditure of fire or loss buys the hover interval without a shot. No
stacking or claim about the actual type or cooldown of a hidden gun. Sample
at commitment, valid for that descent only. The captain sees own HP, mitigation,
crew effect and observed cover only; unseen fire and remaining strength unknown.

One hover round then two landing rounds [TUNE], each §3. The ramp masks 20% of the last hit; armour II shields 15% of each hit unless using diversion (multiplicative) [TUNE]. Transport committed
to flight, no outbound shot. One powered installed responder at most, oldest
activation first then ID; hold fire, protected and friendly guns stay silent.
Use §4 at the real range, host bonus and normal mitigation. Best awake own
pilot saves 1% per rarity step on hover; scientist does likewise on landing
by timing the approach, never by exposing a contact (5% cap each [TUNE]).
Zero HP invokes §3 destruction including all passengers, gear and freight.
Survivors keep damage and the ordinary docked hold, no new ground action.
Touchdown does not clear the garrison: the same 24-hour hold from commitment
still fails on a defence interruption or any screen or orbital guard at transfer.
Withdrawal, changed title, siege, peace, lost authority or protection (including
sanctuary) abort before further fire at the next edge; return a surviving
still-held hull to hover, no refund or reversal of damage.

### 29.3. The occupation

O4.23 uses the reserved M and resolves §29.2 against the actual loaded Civil.
The Civil's own damage, armour, crew and cover decide its survival. A turn
back leaves the survivors aboard. A wreck loses everyone still aboard. An
additional transport runs its own descent. There is only one firing turn
per side per round, including during a raid. A gun that fires goes behind
all previous activations in the rotation.

At the first living landing, list standing, completed buildings, including
a stopped workplace. Omit works, ruins and empty plots. Also omit the
solar field and the wind turbine, which nobody runs: they follow the world.
Freeze the identities of the listed sites
and recommended crews (`crewNeeded` at the local population) for the fight.
A new construction cannot move the goal. Remove a destroyed site before
counting. A turret is a separate unit. At landing, sort the powered units and
standing sites by stable ID. Link successive units privately to successive
sites, cycling if needed. None adds a vote. An unpowered battery gives
no cover. Restoring power restores cover at the original site. Losing a site silences its
fire against this attack until recapture. A fight with no sites left
fails. A world without any eligible building at the outset uses the
cleared hold of §5.
Require a fresh confirmation of clearance at its award edge. A missing
check fails the hold. It never counts zero out of zero as a majority.

A clear sky still lets an unprepared transport land. With neither armour
II nor diversion the lead party must guard the exit in pairs. Only half
a small container, rounded down (12 adults [TUNE]), can be posted across
the whole front at once. Select these places by trade like any posting.
The rest replace losses. A hero or a later landing cannot widen the exit.
A prepared party has the whole surviving force available.

The first party must have a living soldier at touchdown. Otherwise the
attack fails before the first reinforcement can land. At each whole
game hour from touchdown, admit the arrivals of that edge. A reinforcement
that has landed waits ashore for that hour and shares the settlement if
the operation ends first.
Both sides post their surviving adults in priority order, then by stable
site ID. Each post takes up to its recommended crew **per side**, shared
by trade in proportion to the free adults. One soldier can guard a taken
site without opposing soldiers. Reassign only at an edge. A standing order
selects the defending trades, the buildings to hold first and the answer to
a leaflet. Silence leaves this order in force. With no instructions, nobody is
called, sites follow their stable order and the leaflet answer is refusal. A civilian has no attack and
can die when posted. Resolve pressure and deaths from the same opening crews.

Use the following exchange [TUNE]. Support reaches its limit at one eighth
of a full crew. An armed site screens 25% of attacking soldiers, plus 15%
per level above the first on any site. The engineers left in excess of
defending engineers remove cover in proportion to support. A held site
loses its gun cover. Subtract defending soldiers from effective attacking
soldiers. A difference of a full crew moves control by 25 percentage points
per hour, in either direction. Defending officials slow positive advances
by up to 30%. Clamp control between zero and full.

Each effective enemy soldier inflicts 0.05 losses per hour. Medics cut
losses on their side by up to 65%. Round pressure and losses to the nearest
ten-thousandth at each site. Keep fractional casualties there per side.
Apportion whole deaths among the exposed trades and then among their
peoples by largest remainder. Reopening takes six hours after title less
up to five whole hours for the officials present at capture.

A site at **51% or more** is taken and can be won back. Both threshold
tests include equality. A site with an attacking soldier or any
occupation at the opening of the hour works for neither side. A failed
assault releases the works and clears all control before the next order.
At least **51% of the eligible buildings** must be held together, rounding
the required count up. One or two buildings require all. Never round
the observed share.

The hold of §5 runs concurrently. Its deadline cannot grant a second title.
A live defence order at touchdown sets the earliest transfer to 24 game
hours after landing. Otherwise title cannot pass before **36 whole game
hours after touchdown**, even on an empty site. A later command,
reinforcement or reconnect cannot
shorten that floor. Recheck the majority at the edge that can award title.
The attack ends if it has no soldier or fails to hold a majority by hour 120
[TUNE]. At the limit check a legal win first. The siege and orbital checks
of §29.2 apply through the first descent. Once the posts are in play,
raids and relief fight on. The M must survive and stay docked.

The title and division of goods follow §5. Everybody still alive ashore
joins the local population once, on either outcome, with people and trades.
Overcrowding follows DESIGN_GUIDE §3.2-v2. It never discards arrivals.
The last residents cannot abandon the world while people are still fighting.
If the local reserve dies out, end the assault and count those ashore
under the same local survival rules. A nova leaves no survivors on the ground.

### 29.4. Heroes

Only the best awake, owned specialist of a class applies, by rarity. Pilot
and scientist use §29.2. A soldier speeds positive advances. An engineer
raises the effective count of attacking engineers before defenders offset
them. Each boost is 1% per grade up to 5% [TUNE]. No hero creates soldiers
or prepares a descent. A merchant respects the claims and division
of §5. A diplomat may send the leaflet under §29.5. No hero is required.

### 29.5. The battle leaflet

The attacker may ask for the world **once per operation**. The best
awake diplomat of that captain, by rarity then stable ID, must serve
aboard the combat M docked for this assault. The same envoy must stay.
The M is already committed and exposed. A passenger on a passing ship,
a governor or a new envoy cannot stand in.

**When.** After 36 completed hours and before 96 [TUNE], while still
fighting. Both sides use the longer floor even if
the defender answered early. This preserves the absent owner's time
without disclosing that answer. Finish any descent first. The attacker
cannot stop a local raid, duel or boarding already involving their
ships. Sending closes the attacker's corridor to further parties for
good, even on refusal. The clock stops for combat alone. The offer
expires at the end of the 24th game hour [TUNE] counting the current
hour. The assault still ends by hour 120. There is always a fighting
hour left. A delay costs the attacker those turns and cannot buy time
to land.

**Local truce.** No attack in this battle. Neither commander can open
fire on the other at this world, from or against its surface, docked
ships or ships in orbit, even automatically, through a wing or by
boarding. Batteries serving this world follow the same rule. Other
conflicts and third parties gain no protection. No call, posting,
change of priority, pressure, combat death, shot, landing or reinforcement
on this front. Keep existing crews, control, interrupted work and
orders. Flights, fuel, food, population, illness, deaths, hazards and
the rest of production continue. A ship en route can arrive in orbit.
Its passengers stay aboard. A party already ashore shares the next
posting or the final census exactly once.

**Terms.** Acceptance cedes the world without a further exchange. The
survivors of both rolls join the colony by trade. The M and diplomat
stay with their captain. Section 5 settles stocks, claims, articles,
installed garrison, governors, bindings and ships with one exception.
The old owner keeps one [TUNE] of their own non-personal reserve ships
at this port, first by stable ID at transfer, with its cargo and crew.
It goes to guest collection. Normal crew, fuel, berth, siege and exit
rules apply. No ship is supplied if none qualifies. Cancel any previous
launch. Other stored hulls pass with the world. Ships at the quay or
in flight keep their owners. No term lists or promises a particular
hull, battery, person or stock. This gives the defender a reason to
spare the colony without a new currency, an inventory check or a choice
of spoils for the attacker.

**Counter.** The defender may instead ask the attacker to withdraw.
Only the attacker can accept or refuse this counter. The deadline is
unchanged. Acceptance executes the ordinary withdrawal, including the
M's return to orbit and the census ashore. The defender keeps the
world, stores and garrison. There is no payment or treaty. Both terms
reuse a settlement the captains can already order or obtain in battle.

**Silence.** Use the defence instruction in force on signing for the
original offer, refusal by default. A counter expires refused. Give
both commanders the same result as a direct answer. Never reveal the
instruction or whether either commander is present. Refusal restores
ordinary fighting at the next scheduled posting without catching up
missed shots or calls. Loss of the envoy alone counts as refusal.
Recheck at every hour and signature. Loss of the M, rights, either
sovereign, title or the original war cancels the operation under
§§29.3 and 29.6. The operation references both accounts. Neither
can be deleted while referenced. A disconnect changes nothing. A nova
keeps its usual losses. Only the two commanders receive news of the talks.

### 29.6. What stays forbidden

No last world, bonded starter, colony in grace, sanctuary, shielded owner or
truce. Require military authority, war and a living occupier. Recheck at
settlement. Keep the two rolls, the priorities, the denominator and the
effect of hidden batteries private. See DAT §§14.141, 14.166, 14.169
and 14.222 for the order contract. Only the two commanders get ground
alerts. They name the world, a change of control, the threshold,
a request, a reply or the result. A site outside sight stays unnamed.

### 29.7. Study before serving

Round 53 in BALANCE_LOG measures titles per order, including lost carriers.
On its two samples of 2,048 equal commitments [TUNE], the basic pair of
guns stops all unprepared orders. With armour II and a personal diversion,
43.07% and 42.77% take title. On clear approaches without preparation,
3.03% and 2.10% do. These figures describe the study. They are never a
forecast for a player. The server uses the same calculation at each due edge
(DAT §14.166). Rounds 80–82 compare the two paths and the two ways of
defending. Round 91 compares the outcomes and the cost of waiting for
a reply on the same samples. The ordinary hold without passengers
retains §§3–5.

## 30. Ammunition of the garrison

Owner decision, 2026-12-27 (BACKLOG O4.25). Table and quantities:
DESIGN_GUIDE §10.1.1. Storage, visibility and locks: DAT §14.151.

The stock is read and charged in the transaction that resolves the shot. A
unit without ore is not eligible for the turn of §12. The turn passes to the
next eligible battery, in the forecast as in the resolution. Before the
battle, the garrison screen shows for each unit its current power (0, 50, 75
or 100 %), the material that would raise it and the number of shots left in
stock. During the battle, a battery that runs dry says so and names what is
missing. When a fight ends because nothing can fire, the owner of an empty
battery reads that reason; the other side reads only that no legal target
remains. The after-action report gives what each side's garrison spent.

The share of power multiplies the fire of the unit before the governor's bonus
and the armour of the target, in a round and in a descent. A dry battery keeps
the target of its manual order and fires at it again once ore is back. It opens
no engagement: a new manual order is refused with what is missing, and the
automatic fire waits. What the enemy reads of a garrison does not change with
its stock, the choice of its targets included.

The stock is private to the owner of the world. He reads, for every unit on his
world, the share of power, the missing material and the shots left. An allied
guest reads for his own unit the share of power and the missing material, never
tonnes in store nor shots left. The attacker reads nothing of the materials.
Only the owner of the world and the owner of the unit keep in their report what
a shot spent, and the report that closes a battle gives them the total.

## 31. Attack at a meeting

EXCHANGE §13.3 sets when a captain can attack at a meeting (BACKLOG O3.17).
The battle is an ordinary engagement in open space. Nothing in it is random
and it has no damage rule of its own.

**Entry.** The attacker's ships take the attacking side and wait for the
attacker's term before they withdraw (§3). The ships of the captain attacked
take the defending side. All enter in one cohort at round zero, without an
imposed target: each fires by its own priority. The first volley resolves one
round later. Escorts within range answer by §2. Reinforcements enter by
FLIGHT §23 and by the order of §16.

**Protection.** The mark of a berth removes the account shield of §1 from the
ship alone, from docking until it leaves the point or changes hands. It holds
for every attacker, for boarding, and on the chart. The world, the ships
beyond the berths and the shield of the account itself do not change.

**Reports.** The captain attacked reads the name of the attacker in the first
report. Other owners in the battle read the names of ships. A volley, a
withdrawal, a loss and the end of contact keep their ordinary reports.

## 32. Cargo that survives a battle

Owner decision, 2026-12-31 (BACKLOG O4.27). All values [TUNE], Round 92.

**Loss.** A ship destroyed in battle leaves **15 % of each loose resource**
in its cell, under the resource's own name. Use the actual hold at that
instant, after work and repairs. Only the remaining 85 % enters the debris
calculation with the hull (§3). Thus 10 T of ore leaves 1.5 T of ore and
1.275 T of fragments from the ore. Intact goods never hit a ship.

- A hold shot on a surviving hull sends the torn load straight to debris
  (§12). It is already gone at any later loss. A lethal shot uses the split
  once. A successful boarding takes the ship with its remaining hold (§5).
- Seals and commitments keep their own settlement. Crew stores, tanks,
  colony stores, fittings, passengers, characters, units and packed ships
  supply no intact goods. Items and hulls keep their ordinary fate.
- The same rule covers mutual losses, a meeting, a ship killed by a
  garrison and a transport shot down in descent. Only the lost ship's
  loose hold counts. Ground losses, a wreck on the surface and a deserted
  hull give no loose goods. A dump, wear, starvation and a nova leave none.

**One field.** Each material joins its own pile. Each pile and the fragments
separately keep 98.5 % per game day, continuously. At 0.1 T or less a pile
is gone, even at birth. A later loss cannot revive it. The field stays as
long as anything remains. The ordinary collector handles fragments alone.

**Sight.** At a distance the ordinary sight rules show debris, even
after the last fragments have been collected. Only a captain with an
independent ship stopped or hovering in the cell sees the closed
containers and their contents. A field names nobody. The readers
of the battle report also see the goods that floated at the loss, once per
ship. That receipt never tracks the field.

**Collection.** First come, first served, including a passer-by or the
former owner. A free ship stopped or hovering in the cell picks one material
and a maximum amount, up to what is left and what fits. No fitting, delay,
priority, automatic award or reservation. Two orders can never take the
same tonne. Ordinary debris keeps its collector and interval.

**New accounts.** The field has no owner. Charge every intact tonne taken,
including a captain's own and a return between two accounts, to the same
gross 100 T per real UTC day for the first 14 real days (§1). Refuse a
collection above the remaining allowance in full. Salvage alone leaves
both shields as they are. Attacking still voids the attacker's shield.
