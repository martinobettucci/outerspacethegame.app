<!-- @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/SCHEMA.md §162 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 -->
# World charters and custodial deeds

## 1. Scope and development boundary

O5, P6. GAME_BOOK §§16,19, DESIGN_GUIDE §§2.2,14,16,18–19.
Both services are opt-in. The ordinary settlement remains fully
playable without either one. In development use an isolated fictional
checkout and local custody receipts. They cannot accept live customer
data, a card number, a signing key, a destination wallet, a charge
or a chain broadcast. Keep the simulation unmistakably labelled at
every step. Do not initialize a remote service when none is required.
A development receipt grants nothing on another universe or account.

## 2. Charter

Quote the selected planet count and floor, basic offer, supplement
and total in integer euro cents. A single random planet costs 299 and
five cost 999. Interpret each supplement per planet, also in a pack.
Choose no floor or minimum E, D or C for 200, 500 or 1,000 per planet.
Present grade probabilities and explain the clamp before submission.
Never offer A or B. Reuse the universe generator, applying the floor
after the normal grade draw and before computing the deposits and
tile geometry. Do not reroll for quality, climate, distance or a region
with a higher budget. Compute the current centroid of the buyer's worlds, draw a
uniform bearing and a radius of 50 times a lognormal variate with
parameters 0 and 0.6 pc. Check placement and spacing on every attempt.
Bound attempts, fail the whole pack cleanly if no position is possible.

Calculate and persist terms on the server. An unpaid, expired, wrong
currency, wrong amount, wrong account or already consumed receipt cannot
add a second planet. Revoke a cancelled checkout before fulfilment.
The same confirmed receipt must recover the same list of new planets
after a refresh or concurrent replay. Put the full pack and its economic
observations in one transaction. No extra fleet, knowledge, starting
grant, hostile override or artificial gate comes with a world. Keep the
distribution of injected deposits in M1 under OBSERVATORY. The new
world is exposed to the ordinary hazards of the universe.

## 3. Custody

Use a typed entitlement to a single non-fungible holding. A claim
may cover a non-starter planet, a ship, a vehicle, a ground unit, a
character, a crafted individual article or a building card. Follow each
item's effective binding, warehouse and crew rules before removing it
from active use. Forbid starter planets, money, stocks and other
fungibles. No claim may duplicate collateral in escrow or a listing.
Do not mint a ship and its contents separately. Ships as vehicles and
units require an owned warehouse with available capacity. Require an
account age of at least 45 real days. Carry longer individual binding
restrictions forward. No instantaneous removal upon ordering.

Packaging takes 48 game hours at the global rate. Damage actually
suffered interrupts it. A flyby or a shot that inflicted zero damage
cannot cancel it. A loss, changed owner, auction or expiry of a required
right must still invalidate stale commands at settlement. After the
packing window lock the subject and confirm custody under a single
durable receipt. Keep the subject at its physical location, unavailable
for ordinary commands or transfers. Frozen worlds have no production,
growth or ordinary upkeep. They can still be attacked, conquered or
destroyed. A destroyed subject is gone. Conquest transfers the real
deed and voids the former claim. Do not expose hidden positions or
military data through the registry.

A valid burn returns the live asset immediately at its recorded
location. Interpret the 60-day minter restriction from the original
mint, in real account time. During that period credit only the minting
account. An intact planet requires continued control by that account.
After the period preserve the destination, binding and ownership
checks, including any stricter restriction on an embedded item.
A stale certificate must never clone a ship, reset damage or resurrect
a dead world. A unique event identity, recorded disposition and subject
revision make retransmissions idempotent and allow reconciliation.
The existing game simulation owns the world and conflict resolution.

## 4. Player checks

Use a registry with an inspectable statement, a separate confirmation
and an archive of actual outcomes. Show the difference between
packaging, sealed, released and lost. Check a cancelled order, every
grade floor, a pack, invalid and repeated receipts, a genuine wait
with reconnect, an interrupted packing, conquest, physical hazard,
release and an unavailable asset. Validate older and younger accounts
and the 60-day boundary at independent game clock rates. Play all
supported flows from the local front door with ordinary inputs.

## 5. The local charter counter

O5.5. Sections 1–2 and 4, GAME_BOOK §§3,10,19 and 22,
DESIGN_GUIDE §§2.1,2.2,3.2-v2,16,19, OBSERVATORY §§1–4.

### 5.1. Settlement of a title

Development only. Register no route outside a verified local game
environment. The in-game terminal uses the current fictional account.
It has three distinct actions. Quote issues a short-lived unpaid
docket. Cancel invalidates an unpaid docket. Confirm explicitly sends
the simulated payment acknowledgement for the reviewed docket.
Use the simulation clock for flight and planetary events, but give
the player 15 real minutes to read a quote at any speed [TUNE].
Keep the full outcome on the issuing account. An ended client, a
double-click, a lost response and opening the same terminal in another
tab cannot create another settlement. A new docket has to be deliberate.
A balance mutation is possible only from a reviewed, unexpired, open
docket under the expected terms. Show and check the exact price,
currency, count and minimum. No account number, wallet, contact or
payment detail enters this interface.

New worlds use the ordinary planet stream once for size, climate,
drawn quality and tiles and roll the resources at the effective
grade. The stream starts after the confirmation, from a seed that the
server takes at random then and stores with each world. No request,
docket number or clock reading known before the payment forecasts
the world. Every abandoned, cancelled or expired docket writes no world.
A delivered world cannot be refused, exchanged or drawn again. Keep the ordinary raw roll even when applying a minimum.
A higher minimum cannot improve the chance of A or B. Do not retry
a hostile climate, small radius, shortfall or grade. Reject geometry
outside the universe or closer than five pc to another body, including
earlier worlds of the same pack [TUNE]. Rejection only repeats the
location draw. If the bounded search fails, nothing is issued. Include
the new bodies, registration deposits and durable receipt together in
one transaction. A charter has no special protection against stellar
death, conquest or loss. There is no guarantee of a safe loading berth
or even of a landable planet.

### 5.2. First residents and climate

The texts specify admission by title but do not grant the population,
knowledge or the starter kit of a new account. Use a surveyed holding
with a known proprietor and no industrial shift before first settlement
[INTERPRETATION]. Ownership begins with the receipt. Show its coordinates
and title immediately. It needs no occupation race or portable colony
module. Deliver supplies by real freighter. Land a Civil with a full
founding complement. Disembark at least the standard colonization
minimum at once, with enough oxygen for at least one full game day
on a hostile climate. Preserve the three age groups and transport risk
exactly. Emergency first disembarkation at the new holding does not
require an existing spaceport. The ship stays with the owner. Every
later journey follows the normal port rules.

Before settlement there is no population clock, food bill, industrial
production, research, manufacture or service paid by non-existent
colonists. Mark this pre-occupation state explicitly. Once settled the
normal resident and extinction rules apply, including the loss of
title when the last resident departs. A new owner never inherits a
free second settlement, an account grant or a way to revive a lost
deed by replay. A poison draw remains permanently orbital. It offers
the ordinary accessible Nox seam, no exclusive resource guarantee,
no tiles, berth or settlers. Present that exception before confirmation.
Distinguish a holding from an inhabited world in the tactical display,
crew return, economy and estimates.

### 5.3. Limits and proofs

Explain that a second title can end sole-world protection. Ordinary
account, starter and occupation restrictions continue to apply.
Count ownership of titles separately from the inhabited-world floor
for voluntary sales. Never authorise the loss of the last inhabited
planet at the counter because of a bare title. No unopened holding
can serve as an automatic shelter. Stop every poison landing at
the shared admission check, including automatic approaches.
Only the surviving passengers that disembark count. At this
first landing the commander may join the complete manifests of
other docked Civil transports at the same berth [INTERPRETATION].
Select them explicitly, see the three age totals and the combined
requirement, and confirm as one operation. Recheck the participating
hulls, owners, location, active orders and exact manifests under
lock. A change to any manifest voids the combined request. A single
survivor can thus reinforce a stranded party without a silent transfer
from another ship. Do not retain the exception after occupation.
Test the actual
oxygen at the surface after elapsed consumption and other ships.
Start the normal population and colony grace clocks upon first
occupation, never upon delivery of an empty title.
One unexpired unpaid docket at a time per account and universe.
Limit the office to an explicitly local development build and local
database. No remote acknowledgement path is introduced. Use the same
fundamental price and grant checks on a client retry, and never
expose an actual account's payment methods. The only history is local
simulation data. Do not retain client payloads as receipts.

TEST. Verify all eight prices, complete clamped distributions, location
calibration, pack rejection, real expiry, ownership, replay and privacy.
Check injection against the M1 tally in the same simulated day.
Exercise hostile and toxic landfall rules, insufficient or lost
passengers, real delivery, first habitation and subsequent ordinary
transfers at both clock settings. Use a fresh game and ordinary input
to cancel an order, change a minimum, inspect a statement, recover it
after a new login and find a world in the chart. Demonstrate a first
settlement with a real crew, population transport and supply voyage.
No requirement to roll a particular grade on any single purchase.

### 5.4. The first workshop after settlement

O5.5b. In the first inhabited colony the pilot must be able to
understand a hand with no actionable construction. When the surface
has tiles and the hand is empty, offer a compact supply readout in
the empty rack. Respect the owner’s filter on construction cards.
It stays a material forecast. Show a short list of valid objectives
whose only unresolved condition is stock. Resolve technology DNA,
political masks, paid knowledge, current prerequisites and artificial
restrictions using the same eligibility as the normal hand. Deduct
current stock once from the sum of discounted research and local
placement cost. Expose both parts. Resolve climate-specific crystals.
Never offer a blocked card for purchase or bypass the technology tree.
The technology and fleet controls must remain accessible. Supply and
research remain explicit orders. An empty newly settled world can
wait for a convoy. The colony clock keeps running.

TEST. No tiles, no permitted research, technology missing prerequisite,
climate, partial stock, discounts, no second grant on re-entry. Revisit
an inhabited world with no technology in actual play. Check the
forecast and accessible controls, deliver the requested ore by normal
shipping, research and place the first building. A new shipment can
make the ordinary hand usable immediately. The simulation owns the
cost, warehouse, workforce and clock. Do not create a building or
change stock to illustrate a presentation.

### 5.5. A draw, and the share of the deposits

O5.20, GAME_BOOK §19, DESIGN_GUIDE §16. A purchase is a draw, never a
choice. The offer and the docket give the price, the number of worlds,
the minimum grade and the odds of each grade, read from the weights that
the draw uses. They give no world, size, deposit, tonne or range, on the
screen or in any answer of the server, before delivery.

The server reads M1 when it lists the offers and when it opens a docket,
and writes the share of the deposits, `depositPercent`, in the terms of
that docket. Confirmation applies the written share. It reads no new
measure, so a census between the quote and the payment changes nothing,
up or down. The buyer sends back the share that was read, like the price:
any other value is refused. A docket filed before this rule has no share
and reads as 100.

When the share is under 100, one sentence gives it, on the offer and
again beside the switch that arms the docket. At 100 there is no
sentence. The receipt keeps the share. The journal of registrations
records the tonnes delivered, after reduction, so M1 stays a measure of
what entered the universe.

TEST. The threshold, the return to normal, a census between quote and
payment, a delivered world after a later reading, a share altered by a
direct request, an older docket, a young universe, no sale, two clock
speeds. No world fact in an answer before delivery, a forecast from the
docket number, one draw per docket under concurrent confirmations, an
abandoned docket, and no route that refuses or redraws a world.

## 6. Transportable building plans

O5.6a. GAME_BOOK §§9,16,18. [INTERPRETATION] A building card
is a single-use physical copy of an existing local design. The
origin retains permanent knowledge. Importing the copy pays the
destination's research bill once, by consuming the copy instead
of charging the same knowledge twice. There is no free placement.
This gives construction cards the same custody and trade routes
as an individual article without ever putting a whole planet's
permanent tech node in a warehouse.

* A commissioned, inhabited world with the knowledge and an active
  spaceport may print a plan for an ordinary building. Use the
  port's manufacturing controls and reserved capacity. [TUNE] Each
  copy costs the full undiscounted research materials of its design
  at the source climate and takes six game hours before normal
  industrial adjustments. Keep staged production on applicable
  worlds. Projects with separate funded research, habitat and
  terraforming projects, units, upgrades and colony programmes
  cannot use this route. Keep political and artificial restrictions.
  A carrier is not a planet and cannot certify a local tech record.
* The printed copy has a durable item identity in the ordinary
  surface magazine. It can be stored, transported, sold, returned
  or claimed like an article. A card costs one hold space, cannot
  be fitted, and cannot be dismantled for a different climate's
  resources. No charges for handing it to the next owner beyond
  the ordinary commercial terms. A pending listing removes it
  from use. All transfer and settlement rules remain in force.
* The copy carries the level limit of the world that printed it (O5.40,
  DESIGN_GUIDE §6.4). A world whose DNA lacks the design can read it and
  then builds it on artificial land only, never above that limit. A
  Crusader prints copies of level 1.
* On the destination's technology screen, make the standard
  materials and the physical copy two distinct commands. Explicitly
  offer an in-stock copy even when the local research bill could
  not be paid. Say first where the design can go there and what the
  copy teaches. Check ownership, inhabited surface,
  prerequisite nodes, the level of the copy, location and stock again at use. The normal
  research path never consumes a plan. The card path never falls
  back to local stock. Roll back item use on every failure, including
  parallel attempts, and preserve the original item on refusal.
  Research stays permanent. No free tech from reopening a view.
* Include acquisition, first delivery, use, refusal, resale, duplicate
  command and persistence proofs. Exercise a first workshop with a
  printed plan and enough cargo only for placement. A separate
  controls-only sale must deliver the corresponding physical design.
  Keep receipts local. No on-chain transaction or real payment.

## 7. Local custody workflow

### 7.1. Records, scheduling and privacy

O5.6b. Apply §§1,3–4 in the same explicitly enabled local universe
as the charter counter. The service records one physical subject
and one original actor. A player may only see the content and
history of their own receipts. A receipt can retain the original
name of its subject. Never consult another player's live inventory
to enrich that history. Do not send event payloads, other players'
stocks, hidden positions or intended fleet orders to a browser.

Record the original subject type, identity and physical host,
order, game deadline and a monotonically increasing revision.
An owner intent may be retried only for the same subject and
host. Keep one current receipt per subject across all active
phases. Check overlapping physical contents separately. The holder
who made the order keeps their private receipt after a loss,
release or transfer. The world, hull, unit, character or object
keeps its existing identity. The receipt is never an inventory
object and possession of a receipt alone cannot establish title.

Start in packing. On an eligible subject at its due instant,
seal it at that timestamp even if catch-up runs later. The order
uses 48 game hours on the global clock. Record first eligibility for
an alternate recipient exactly 60 real days after the seal.
Repairs, time to print, orbital travel and the packing interval
use the simulation clock. Account age and the initial exclusive
right to reclaim a holding stay in real time. Expose both dates.
Never unlock on a countdown alone. A first owner may recover a
valid sealed subject immediately. A release to an eligible second
player after the lock is also local and in place. Ownership of
a planet still takes precedence over any private receipt.

An actual damaging hit interrupts packing. Treat loss, destruction
and hostile transfer as terminal events. A harmless approach, a
blocked shot and the ban on a later recipient do not interrupt
packing. A recorded action that has ended cannot fire again.
Keep an ordered list of revisions with their effective times and
disposition. Each active subject and each possible command that
moves it must agree on this one history. Restoration resumes from
where the object stopped. No catch-up on frozen production,
population or consumption. World work that was specifically paused
resumes with its own remaining duration. New orders, attackers
and events outside the record remain in the active universe.

### 7.2. One shared record

Receipts, clocks, history, incident selection, strict input shapes
and storage for paused jobs are common to every subject: individual
items and plans (§7.3), mobile assets and crew (§7.4) and worlds
(§§7.5–7.6). A command is published only with all its applicable
physical checks and controls. Everything runs locally with no
outside connection. The simulated title counter and the fleet
workflows are independent of it.

### 7.3. Physical articles and plans

O5.6c. A deposited article or a printed building plan has a
physical id. Select that id at its current inhabited world. This
includes the small private surface magazine. It does not include
stock, permanent knowledge, half-built gear, a displayed article
offered as public merchandise, goods in a hold, a listed lot, or
an uncollected parcel. Have the player take a displayed article
off sale before packing. No material is ever exchanged for a seal.
The starter world cannot be sealed, but ordinary loose property
on that world remains eligible. Check real account age before
ordering. Show the earliest date to someone who is too young.
No use, auction, consumption, display, fitting or loading while
a copy is reserved. The physical object continues to take space
and attract the hazards of its actual world. No arbitrary player
cancellation after acceptance.

[INTERPRETATION] Individual articles have no independent HP.
A damaging hit on the actual warehouse that holds a packing
article interrupts its preparation. A hit on another structure
and a harmless approach do not. Interruption releases that article
to the existing inventory. If the warehouse disappears without
destroying its contents, its articles remain at the same world's
surface under ordinary storage rules. Projection, market terms
and crew behavior do not replace physical checks. A conquest
ends the prior receipt before the ordinary plunder allocation.
A supernova voids the receipt and destroys the underlying articles.
Do not sell a planet with live receipts or admit new orders on a
listed planet. Voluntary abandonment requires resolving active
holdings first. Extinction still follows its own rules and ends
any former claim. Refuse a stale action after an ownership change.

The ordinary owner can release a sealed article here immediately.
After the real-time restriction a recipient physically present
at the world can be selected. Show only players already visible
as docked visitors, recheck location and account at confirmation.
Credit a single normal pickup in Claims at the same port for
that player, preserving the original article id. Keep ordinary
recovery and capacity rules on pickup. Never create an extra copy.
During packing and after sealing keep an explicit count, identity,
effective time and physical location visible to the owner.

Proof includes two identical goods in storage, failed withdrawal,
a genuine wait and reconnect at an accelerated rate, self-release,
a simulated separate recipient at the time boundary, an ineligible
account at normal speed and physical hazards with or without
damage. Verify exact receipts and the handling of outstanding
orders after transfer. Use only a development universe.

### 7.4. Mobile reserves and unposted personnel

O5.6d. Keep the same private development receipt, request identity,
48 game hours and 60 real days. Model three more subjects. Preserve
their live ids, equipment, health, age and inherited restrictions.
A pack is a reservation, never a command to buy back the goods or
eject passengers. Reject stale, listed, moving or otherwise committed
property, including pending launch and active transfer orders.
Recheck at settlement. A mercenary, colonist, visiting owner or
stranger has no rights over the keeper's inventory.

A civilian, freight or combat vessel must be fully warehoused in
a real, active private warehouse on its owner's world. Exclude
personal craft, probes, orbital installations, moving craft and
operational carriers. No crew, settlers, carried units, freight,
carried gear, guests, work in progress or attached programmes.
Fitted parts, upgrades, integral fuel and life support stay with the
hull and do not become independent property. No transfer of bulk
stock. A ground vehicle must be stored under the same warehouse
conditions, alive, neither installed nor assigned to any task.
Respect real mixed size capacities. The surface buffer is not
a warehouse. A packing or sealed vehicle still occupies its berth.
Refuse listing, relocation, fitting, boarding, freight, assignment,
deployment, or destruction of the store by the depositor while
held. A hostile hit on the actual warehouse interrupts packing.
A surviving vehicle already sealed retains its physical place and
may be recovered there after loss of the building. A destroyed
vehicle cannot return. Hostile transfer, stellar catastrophe and
extinction take precedence over a local receipt as for articles.

An unposted member of personnel lives in the owner's personal
reserve. Its location is the account, independent of any shipyard.
Preserve role, people, rarity and exact rolls. Reject personnel
assigned to any host or still under the pod's account lock.
An active personal receipt excludes posting to a ship or planet
and sale. The loss of an unrelated planet or warehouse does not
affect it. Show the real eligibility date. A post, hire, reassignment
or auction cannot duplicate the person by racing the register.

At release an eligible owner recovers the subject at its current
location. A different recipient after the real deadline requires
an actual docked visitor at this port for vehicles. A personal
reserve can be handed to an actual visitor at one of the issuing
owner's ports. The identities of other players remain private.
A transferred vehicle changes hand in place, retaining its
warehouse slot. Keep the ordinary launch and cargo pickup routes
for the new owner, without granting garrison rights or access
to other ships or stores. A free person joins the recipient's
personal reserve without being automatically posted.
Exercise each subject through the front door, normal and accelerated
time, including a refusal, a reconnect and a later handover.
Cover direct hazards and conflicting service calls separately.

### 7.5. A stopped colony

O5.6e and O5.6f. Apply the same age restriction and 48 game
hours to a settled non-starter body. Include an artificial
world. The receipt is bound to the named world. A world
always goes back to the same owner. The 60-day rule cannot
override control, a hostile capture or a physical loss. A
world purchase is a separate market transaction. The gate
remains local and explicitly enabled in development.

Refuse the home world even after its normal bind expires.
Also refuse a world awaiting settlers, a dead world, an
existing deed in preparation, active private holds, listings
or an unresolved outside commitment requiring the port to
perform an exchange or release a pledged asset. No paid
contract is erased by dormancy. A visitor already docked keeps
the right to leave and the remaining stay. Permit retrieval
of a visitor's own warehoused ship subject to crew and ordinary
berth rules. Keep through traffic at an open free stargate.
A paid crossing cannot debit or pay a stopped port. Ships
already in flight, their fuel and their own provisions,
encounters, eviction, shared contact, combat and the aging of
stars remain on their normal clocks. Impound is a legal
withdrawal clock and remains live. An unfinished shared gate
belongs to both signatories. Its external timetable continues.

During packing continue the economy, exposure and paid
domestic work. Prevent competing claims, irreversible departure
of the population and new transactions that can obstruct
settlement. A harmful hit to the world, a building or a resident
defence interrupts packing. A zero-damage volley or contact
cannot. Resolve and recheck title, location, restrictions and
permanent losses at the queue deadline. Revoke a stale order
with a recorded reason. Once sealed, forbid ordinary economic
commands, fresh civilian admission and any new supply order
from this world. No market fill, stock transfer, fresh crew
posting from the planet, installation, port refuel or automatic
receipt of proceeds. Keep observations and exits working.

At the instant of sealing, evaluate the resource and deposit
amounts at their old rates exactly once. Record zero new rates.
Pause births, aging, illness, hunger clocks, production,
civilian construction, demolition, repairs, retooling, the
ground defence production queues, deployment and service,
stationary shipyard and fabrication work, orbital construction,
a funded climate change and an artificial world's travel steps.
The local clock does not consume any part of these delays while
sealed. Shipboard industry and global census are independent.
A hovering craft loses any ordinary service it had been
receiving from the world. The usual ship tank and life support
rules apply immediately. Dock privileges still expire, docked
hulls retain their existing shelter and workshop repair stops.
Do not reset colonization date or extend diplomatic grace.

On release or conquest resume surviving domestic work with
its remaining duration. An interrupted repair or destroyed
building cannot be revived by the old appointment. Keep service,
deployment and construction clocks in phase with their own
stored deadline including an existing retry. Preserve prior
losses, active fuel consumption, military damage and current
ownership. Resume civilian rates from the actual current
stock. Destruction or extinction discards the paused schedule.
A lost or conquered receipt never produces another world.

Proof covers
a same-instant queue tie, a mid-phase production line, paused
illness or shortage, damaged facilities, a hostile takeover and
a star explosion in development, at normal and accelerated time.
Require ordinary keyboard and mouse controls for playable
checks. An instrumented database test alone cannot complete
the player's journey.

### 7.6. Closing the counter

O5.6f. Use the same signed-in development desk and the same
two-day preparation clock as for other holdings. Place the
world itself in its own drawer. A security cover or an explicit
second confirmation protects preparation. Closing the cover,
changing the selected world, signing out or leaving the desk
withdraws the confirmation. Each decision belongs to the shown
world, receipt and revision. Duplicate submissions cannot
produce a second world or consume a second fee. No money changes
hands. Refuse an ordinary gift of a planet even after the
personal holding interval.

Before accepting the order, show the first reason the title
is unavailable. Include home status, colonisation, listings,
deposits, reserve orders, dues and existing local deals.
Protect the counter and the other channels of trade together.
Existing open liquidity and unpaid deliveries must be cleared
first. Prohibit new debits of a stopped economy, including a
guest drawing supplies or a programme collecting cargo. Recheck
current authority and the exact deadline before sealing. During
the preparation the colony can still run, supply ships, feed
its people and start ordinary work. An actual local injury
during preparation interrupts the order. The archive distinguishes
interruption from the destruction or capture of the planet.

When sealed, explain that the colony is still vulnerable. Keep
the duration held, residents and suspended jobs visible. The
outside clock, evacuation of visiting ships and armed threats
continue. Keep the economy at the time of sealing, including
the presentation of work remaining. A valid return by the
controller restores operations in place. If the title has
changed, a visit to the former receipt cannot return anything.

### 7.7. Repeated export and the maker's share

O5.24. GAME_BOOK §16, DESIGN_GUIDE §14. Local register only: no chain, no
key, no payment. A receipt is the local claim.

**Repeatable.** A subject whose receipt has ended may be packed again under
the ordinary conditions of §§7.1–7.5. The new order has its own packing time,
its own receipt and its own 60 days. There is no limit on the number of
exports. One subject has at most one current receipt, so two orders sent
together give one claim.

**The former claim is void for ever.** Once its owner has opened a newer
receipt for the same subject, a release sent with the former one is refused
by name and changes nothing. Before that, repeating the release that ended a
receipt returns the same answer, so a lost reply can be asked again. If the
subject now belongs to someone else, the former holder is not told whether it
was exported again.

**Maker.** The account that owned the workshop, the yard or the ship at the
instant of delivery. The same rule serves articles, building plans, hulls,
ground units and artificial worlds. A conquered yard therefore signs for its
new owner, as its production already goes to them. The maker never changes
with a sale, a conquest or an export.

Three answers exist, and the counter names them:

| Answer | Subjects |
|---|---|
| An account | Built, printed or assembled since migration 123, or proved by the records |
| Nobody made it | Natural worlds, recruited characters, starter ships, the first colonization module given by the game |
| Not recorded | Made before migration 123 and not proved |

Two records prove a maker for the time before: the report « Reserve ready »
that a delivered ground unit sent to a single account, and the founding of an
artificial world, dated at the instant of its creation. Hulls, articles and
plans keep no such trace. An order names who asked, not who held the yard at
the delivery, so it proves nothing.

**Share.** 5 % [TUNE] of each resale, one shared constant in basis points.
The receipt keeps the maker and the share read when it was ordered: a later
tuning never rewrites a claim. Without a maker the share is zero.

**What the counter says.** Before the order: who receives the share, or why
nobody does and, when there is a share, that an outside marketplace may
ignore it and that this local register pays nothing. It also says that a
former receipt stays void. The receipt
repeats the maker and the share.

**Shown to the maker.** A maker who still holds the article reads their own
name. One who sold it reads, on the receipts page, how many claims under seal
name them. Only the count leaves the server: neither the article, nor its
holder, nor its place (§7.1).
