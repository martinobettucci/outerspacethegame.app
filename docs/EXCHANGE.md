<!-- @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/SCHEMA.md §173 | docs/BALANCE_LOG.md Round 92 -->
<!-- @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 -->
<!-- @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/SCHEMA.md §166 | docs/BALANCE_LOG.md Round 85 -->
<!-- @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/SCHEMA.md §165 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 -->
<!-- @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 -->
<!-- @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 | docs/SCHEMA.md §160 -->
<!-- @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 -->
<!-- @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/SCHEMA.md §153 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 -->
<!-- @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 -->
<!-- @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/MANUAL_PLAN.md §10.139 -->
# O3 · The planetary exchange

Execution contract for [O3](BACKLOG.md#O3) and P4. See [Game Book](GAME_BOOK.md)
§§9, 11–14, 19, [Design Guide](DESIGN_GUIDE.md) §§1, 3.3b, 3.5, 4.1, 5–7,
11, 12, 18. The screen contract also uses [Player Codex](MANUAL_PLAN.md)
§§2, 5–6 and [the cockpit](DESIGN_SYSTEM_APP.md) §§5, 5.1, 7–9, 14.

## 1. Scope and authority

A Sovereign manages owned worlds remotely. Foreign port business requires an
owned vessel on site. The port board projects only owned, visited and claim-linked
worlds. A former visitor with a claim sees its pickup point and their own
property. The public announcements in §13 carry no port, inventory or order book. Planet access, permission, cargo space, ownership and quantities
are rechecked together in each server transaction. A ban or war stops new
business. A guest with both ally status and a share may browse public
warehouses from orbit. Actual barter needs the named ship still at the dock.
The system honours existing obligations independently of later landing bans.

Every transfer between players calls the shared protection authority in both
directions. Positive tonnes count toward the new-account receive limit and
title transfers also void the initial shield. Own transactions, refunds and
collection of existing property do not create another receipt. A refused
trade rolls back the payment, goods and protection change together. No sale
can skip the original starter bind, inherited NPC bind, siege or ownership
guards. The shield and receive rules are in [Design Guide](DESIGN_GUIDE.md) §18.

## 2. A public warehouse is a choice

The public fungible view shows the physical planetary stock
without production rates. Saleable gear, vehicles and ground units must be
explicitly assigned to a particular active public warehouse. An owner moves
individual objects between active warehouses and the private reserve, subject
to the existing size and item balances. Loose gear stays private until
the owner puts it on display. A stored guest vehicle always belongs to its
owner. Its host cannot advertise, sell or release it. Changing a warehouse to
private hides its unlisted contents immediately. An owner can close or move
offers before withdrawing the displayed inventory. Siege blocks physical
warehouse movements.

Manual purchase proposals pin a ship, a world and an exact pair of parcels.
Either side can be a positive quantity of a resource or one portable piece of
gear. A buyer may also request a visible stored vehicle or ground unit. A
cargo item may be tendered for a different item or for goods. The world owner
can accept, decline or return revised terms. A counter keeps the original
expiry and awaits the other party. No automatic matcher, exchange rate, market
slot, fee or custody applies. One open proposal per buyer, world and requested
object, 20 creations per rolling 24 real hours and 48 real hours before expiry
apply across every entry point. Acceptance rechecks the exact
offer, both parcels, dock, visibility, item capacity, vehicle slots and cargo
including upgraded containers, partial tonnes and carried units. A refusal
preserves the open offer for correction or withdrawal. The trade history
identifies the resulting parcels without exposing the private inventory.

**Automatic entries stay private (O3.3).** A unit leaving a production line,
a returned hull or any other automatic entry goes to a private active room,
then to the free buffer. It never enters a public room by itself, since that
room is a display. When only public rooms have space, the line waits and the
message says to move a unit or make a room private. The owner alone puts a
unit on display. The buffer belongs to the world owner. Guest parking needs
both permission on the world and an opted-in private room. Existing guest
property remains hidden even if the host opens that room later. Recheck
visibility and balances at delivery. A paid job keeps its place in line
and retries when blocked. The item that finished first takes the first free
place. A finished item survives the loss of its factory. New item orders and deliveries need unreserved
private space. The return rules for removals are in §8.1.

An unsold or void parcel also returns privately. If no private place
remains, gear waits in the seller’s Claims. A vehicle already on the ground
stays there in private overflow and counts against further arrivals. When
a world changes hands or is lost, its physical goods stay on site for the
usual transfer, plunder or destruction rules (§5). Withdrawing an unbid
listing at the seller’s own port restores the chosen display. Gear held for
another seller goes back to that seller’s Claims (§4).

## 3. Market terms and liquidity

A market has one slot per active level. A slot can hold a directional fixed
pair, a pool or a single sale. A fixed price is output tonnes per input tonne.
A direct trade, best route or hover order uses the same direction, permission
and volume rules. A fixed slot can be repriced once per real minute. The
owner can stop a fixed pair, choose a slot, cap input over the last game day
and over the life of the slot, and limit customers to specific known Sovereigns. Zero
means uncapped. An empty customer list admits everyone with trade access.
The recorded input is charged once per leg. Only daily limits benefit from
the Mercantile multiplier times 1 + 0.5 per active commerce district level.
The owner's casino increases the house leg by 5% relative per level. Pool
fees and both legs of a route stay visible. An unattended order can pay up to
**3 × the latest census conversion** [TUNE] for the named pair. Divide the
latest global pod price in the payment resource by the pod price in the
requested resource. Use parity before the first snapshot. Compare the gross
tonnes spent per net tonne received, including price impact and both pool
fees. Equality passes. Skip a dearer pair and try the next eligible one.
Without a fill the ship keeps drawing from its tank. Pool spot never prices
another system.

The swap form plots actual net output at the chosen quantities against
the starting marginal rate after fees. Both curves use the same path.
For a route, the intermediate resource is fed directly to the second pool.
Price impact is the percentage shortfall from that marginal-rate estimate,
so price impact and the two explicit fees remain distinct. Show the values
in text as well as on the graph. Suppress the chart for a missing quote.

The vessel panel offers a signed editor for automatic orders. Only the
vessel owner sees its rules. Each order names a resource, destination,
threshold and target quantity. Explain which hold will pay, the price
bound and protection consequence before arming a rule. The existing hover
worker remains the sole executor. The owner can clear all rules. Auction
durations and market throughput windows show their real duration at the
deployment’s current simulation speed. Human deadlines and anti-abuse locks
stay in wall time under [Overhaul](OVERHAUL.md) §O6.2.

Pool shares measure proportional entitlement to both current reserves,
including accumulated LP fees. A pool begins with one
owner share. Adding x creates totalShares × x / reserveX shares and requires
the matching amount of y. A withdrawal burns the indicated fraction of the
caller's shares only. The final withdrawal frees the slot. The owner can
enable or stop new visitor deposits. A deposit requires trade permission,
a matching whitelist, a docked ship and both resources in the hold. A guest
can withdraw into protected pickup at the same world even after losing
landing rights. A pool survives conquest or sale with all its existing liens.
Demolition distributes all residual reserves in proportion to the recorded
owners. Entitlement follows its holder, independently of market ownership.

## 4. Buy now and sealed bids

Buy-now takes an available market slot. A sealed sale requires market level 2
or higher and closes after 24, 48 or 72 game hours. A seller chooses the
payment resource and a positive stop price or reserve. The listing consumes
a non-refundable bond of 1% of the asset's census value, paid in local fuel
cells, or in star-fuel for the missing cells (§11.7). The bond uses the latest global pod-price ratios applied to the
replacement recipe, with unmatched inputs at cell parity. A character is
valued at one recruitment pod multiplied by rarity tier. Planetary appraisal
uses its tiles, buildings and local stocks. These valuation conventions are
[TUNE]. Buyers see the lot and price, never a private stock breakdown.
A quoted bond must still match when submitted. Relisting the same asset
requires 72 game hours after closure, including a withdrawal.

Only the owner can post through a market and pay the bond from its stock.
A listing can cover one gear item, stored hull, stored ground unit, unassigned
character or owned planet. Listing a hull requires empty cargo and passenger
spaces, no pending installation or departure, and releases its crew before
custody. Character binding is checked before releasing crew. A sale transfers
the hull and its equipment in place. The buyer can deploy their purchase at
that dock. Ground units likewise remain available locally to their owner.
Gear leaves ordinary inventory under its original identifier. Unassigned
characters cannot be hired out or installed while in custody. A closed sale
either restores the asset to the seller or delivers it to the buyer once.

Only another Sovereign may bid. The selected ship deposits the entire maximum
into neutral escrow at the listing world. A bidder has one sealed maximum per
sale. Raising it locks only the difference and cannot lower the amount.
Neither the seller nor competing visitors see a maximum or the bidder list.
A seller may withdraw an unbid listing. At expiry the highest qualifying
maximum wins. Ties go to the earlier bid and then stable identifier. A sole
bidder pays the reserve. Otherwise payment is the larger of reserve and
105% of the runner-up, capped at the winner's maximum [TUNE] so the system
can never debit an uncommitted quantity. The remaining escrow automatically
becomes each bidder's personal refund at that port. Funds, refunds and any
undelivered gear appear under Claims. An unfilled sale returns the parcel.
Gear held for a different seller returns to that seller’s Claims, including
on withdrawal or loss of the port. It never joins the host’s inventory.
A stale or prohibited settlement voids the sale and releases every deposit.
Repeated settlement events are harmless.

### 4.1. Portable gear keeps its identity

The relisting interval belongs to one physical object. Transferring title,
carrying an object as freight, fitting and removing an accessory, passing it
through a Crusader store or founding a colony with it leaves the interval
intact. Repeated copies of the same model remain distinct. Loading and
unloading use the first matching copy in manifest order. A proposal tenders
the first matching item in the ship’s hold. The warehouse parcel remains
pinned by its own identifier. A captured ship retains its manifest. A
protected object recovered after plunder travels with its original
identifier through Claims. The founding colonizer, a consumed non-removable
upgrade, disassembled objects and hardware converted into wreck mass cease
to be individual assets. Ordinary salvage yields materials.

## 5. Planets and recovery

A seller can list an eligible owned world through an owned market. A listing
discloses tile count, surveyed deposits, installed governors and effective
governance mask, including the effect of a parked personal ship. The list
names the host for dependent studies and accessories. It discloses no
local ranks. The market checks governance again before transfer so the
seller cannot slip a permanent change into a sealed sale. A listed world remains inhabited, operational and attackable.
A change of owner or loss of the market voids affected listings. Movable
seller assets are returned before plunder is evaluated. Governors and bound
building personnel transfer with the world. Population, stock, infrastructure,
installed defenses, open works with their crews or suspensions, studies
and the spent first-colonizer flag stay with it. Personal ships and visiting
ships retain their owners. Prior permissions and manual
offers lapse. A sale does not remove a pending restriction or renew a grant.
The seller's proceeds remain theirs even when the market world itself sells.

Claims are owner-only parcels, physically pinned to their originating world.
An owned world can receive them into stock or item reserve. An owned vessel
can collect at the dock or from orbit without a new landing grant. A
fungible parcel can be collected in parts. After a successful pickup the
remaining quantity is authoritative. Capacity failure loses nothing. If
the world is annihilated, neutral escrow may be recovered on an owned world
[TUNE] because no local pickup is then possible. Global census counts
outstanding bids, uncollected fungible claims and physical pools once each.

## 6. Implementation boundaries and rollout

1. Planet items carry a nullable display assignment. Durable records hold
   manual terms, sale slots, sealed bids, claims, LP units and price
   timestamps. A pool has its opening owner liens before any change of title.
   Ships have three server-only JSONB sidecars. The item_cargo_ids array
   follows the order of item_cargo, crusader_item_ids holds one FIFO queue per
   gear key and accessory_ids maps removable mounted accessories to their
   original item IDs. An empty sidecar is valid: an onboard item without an
   identifier receives one on its first delivery to a planetary warehouse. The
   server updates quantities and identities under the same row locks. The wire
   formats of cargo and inventory carry no identifier sidecar. Tables and order
   of application: [SCHEMA](SCHEMA.md) §§050 and 071,
   [PROD_MIGRATIONS](PROD_MIGRATIONS.md).
2. Ship the API and worker together. The authenticated exchange routes use
   the current session, body and asset row locks and the same production
   rebasing as other transfers. The worker handles the auction close event.
   Conquest, extinction, building loss and owner changes call the custody
   routines inside their existing transactions. Settlements that lose
   authority roll back their effects before refunding.
3. The Market rail includes Census, Recruitment and Announcements (§13).
   Trading presents a port,
   actual ships, displayed inventory, direct swaps, pool depth, market terms
   and proposals. Auctions presents owned and available lots, time, bond,
   seller disclosures and acquisition. Claims presents property awaiting
   pickup and receipts. Forms name both assets, direction, capacity and
   charges. Irreversible actions require explicit confirmation. Planet sales
   require ticking a confirmation box (O1.117). The Player Codex explains the
   current controls with shared constants.
4. To roll back, stop orders and the worker, reconcile active bids, listings,
   liens and uncollected property, restore a verified matching backup or
   explicitly unwind the records, then revert code and migration together.
   Never discard an escrow table to close a position.

## 7. Proof matrix

- Pure rules cover price ties, reserve, bid cap, fee rounding, finite amounts,
  proportional shares, day multipliers, warehouse and cargo boundaries.
  Compare the quote plot with actual direct and two-step trades, including
  a single charged leg per pool, zero quantity and a change of direction.
- Development PostgreSQL exercises authenticated denials, private inventory,
  offer expiry, counters, physical settlement, simultaneous purchases,
  escrow conservation, participant privacy, stale authority, replays,
  withdrawal after access loss, conquest and transfer of a governed world.
  Check the same gear identifier after pickup, repeated-model freight,
  barter, Crusader transfers and refit. Verify the original relisting clock
  survives a round trip, while a separate copy can sell independently.
- The player proof begins at home. Enter with the keyboard and pointer,
  build or visit a port, inspect prices, post terms, trade, bid, collect,
  refresh and verify visible holdings. Check the Codex, declined actions,
  empty inventories, focus return, automatic order settings, their removal,
  reduced motion and both desktop sizes.
  Record technical fixture cases separately from that player journey.
- For O3.3 run `privateEntries` and `hoverPool` at both server time scales.
  Recheck a paid delivery after the room opens and ensure that a docked
  observer sees only the owner’s selection. On a non-parity census check
  a pool either side of the all-in limit, continued tank drain after
  refusal and an unassisted retry. Run the separate technical browser
  case `tests/privateEntries.spec.ts`. On a fresh `commerce` career, set
  `ATG_PRIVATE_ENTRIES=1` for `proof/commerce.play.ts`. Check visible
  census prices, the signed terms, cargo and both pool balances.

## 8. Inventory capacity on the ground

Apply the existing DG §6 free ground reserve once per world, as in the
vehicle ledger. Ten uninstalled items fit before constructing a warehouse.
Each operational warehouse adds its own item capacity of 50 times its level.
Orders awaiting manufacture or disassembly space, deliveries and
market receipts must use the same accounting. Keep crew, vehicle and
fungible stores separate. A Crusader uses only its onboard stores.
If a warehouse closes, retain the inventory and block further arrivals
until space is available. The limit applies to receipts at the destination,
including manual offers and auction pickup.

### 8.1. Returned hardware

An uninstall order records its owner, ship and origin. Reserve a place
when one is still free in the world's private storage or at the carrier.
Include this reservation in incoming deliveries and manufacturing checks,
including the time an operation spends waiting for the end of a siege.
If the ship or host changes hands, or the refit location ceases to be
valid, release the lock and leave the accessory mounted. The new owner
cannot collect someone else's property or salvage by changing the host.

At the deadline check effective room again, excluding the operation's
own reservation. A closed warehouse can remove room and a full host may
gain space before the deadline. With no room left, dismantle the part with the
usual material return. Freight delivery never melts anything. A portable
colonizer has no generic recovery basis because new worlds receive one
and replacement costs vary. It cannot be dismantled for a fixed refund.

## 9. Receipt before signature

Whenever a player is about to confirm an immediate transfer to another
Sovereign, show the consequences for any remaining initial protection.
Consult only the signed-in player's current protection, receipt allowance
and real UTC day. If that player has already traded, describe the
remaining daily allowance instead of predicting a second loss. Do not
disclose the other player's age, stock or remaining allowance. If the
check fails, keep the general conditional warning. The transaction
rechecks both accounts under lock. A displayed receipt is advisory.

Both the chart and the trading port name the destination and units.
Distinguish a projected balance from the confirmed quantity. Use two
decimal places on ordinary fuel gauges, retain enough precision for tiny
amounts, and keep the exact order, limit, payment and ledger unaffected.
Exercise two successive fills on one trip, including the first warning,
an aborted order and the actual allowance after the first delivery.

## 10. Handovers and delegated orders

A vessel's instructions belong to its current owner. On purchase, boarding,
claim or conquest clear automatic purchases and all standing missions,
including their pending checks. Keep cargo, fittings, crew and reserve
settlement under the applicable capture or sale rule. The combat defaults
of COMBAT §9 apply independently. On sale, the seller’s craft still
in orbit switch to their own stores at the instant of transfer. Recompute
the new owner's port rates for that instant. An authorized buyer can see
the output stock of an accessible fixed pair. A restricted customer
gets no stock reading from that pair. Listing the terms alone gives no
entitlement to that amount.

Use the same automatic order editor on the chart and at the trading port.
Bind it to the inspected vessel. A signature always shows the ship, each
delivery location, threshold, lot size, payment source, protection and
price bound. Show a separate signature for clearing the last instruction.
Back returns to the intact draft. Close discards the draft. Reloading
returns only signed instructions. Keep a direct route from the chart for
a vessel outside any trading port. No purchase takes place merely by
opening or saving the editor. Verify addition, cancellation, persistence,
removal and switching ships in a keyboard and mouse journey.

### 10.1. A private port on return from Fleet

O1.35. When a visitor selects Command ship at a foreign berth, request
the current exchange board for the berth. Project a public list for the
manual goods panel only on a matching selection with docking trade
permission, public visibility and inventory access. Retain the same
positive tenth-tonne ordering as the manual route. Never probe a private
warehouse on entry. Clear stale results when a ship or planet changes
and discard earlier refreshes arriving late. Keep the existing server
refusals on direct access, and all checks for manual offers. Test a
private foreign berth through the ship command, a public one through
the ordinary trade panel and the version that has changed while open.

## 11. Fuel is always accepted

O3.8 and O3.9. Owner decision, 2026-12-25. Served surface by surface: the
table of §11.7 gives the state of each payment. The ship and order limits are in §11.4.

### 11.1. The rates of a world

Each inhabited world has a rate for each good against each of the three
star-fuels, cold, hot and gas. Its owner edits them. No rate may be empty, zero
or without limit, and no type can be refused. A rate that the owner has not set
follows the fair value. Items and services follow the same rule: the asked price
is converted good by good, or the owner names a price in fuel. A change of
rate never touches an order already signed.

### 11.2. What can be paid in fuel

Every payment in goods that the game asks of a player:

- on a market: fixed pairs, pools and routes, in person, by automatic purchase
  in hover or by a signed trade flight;
- between players: hospitality of a mercantile world, accepted manual offers,
  buy-now sales, sealed bids, scan reports;
- on the Exchange: orders, option premiums and exercises, haulage pay;
- on the way: gate tolls and the tolls of FLIGHT §29;
- at a port: the services of §12;
- to the game: recruitment pods, the bond of a sale, the fee of a faction
  charter and people for a world that has died (§14), at the fair value
  since no owner sets their rate.

Services of a port join this list with their prices (§12). Refuelling and
provisioning at one's own world are not purchases. Construction, research and fuel burnt are costs, not
purchases: they keep their goods. A bid funded in fuel is converted at the rate
of the sale on the day it opened, and bids are compared by their
maximum in the asked good (§11.7). A pool keeps its two goods: the fuel
goes to the stock of the world, which delivers the asked good at the pool's
price, impact and fees included, or refuses if its free stock is short. What
is not for sale does not become so.

The fuel leaves the hold first, then the tank. At a sale it goes to the
seller’s Claims after settlement. For a payment to the world it enters the
world’s stock in the same transaction. A full depot never refuses it. The surplus
counts in the stock and slows production like any other.

### 11.3. Buying fuel

Fuel is never created by a payment or a conversion. A market can offer it in
a pair. A mercantile world may offer it through hospitality (DESIGN_GUIDE
§11.2). A posted pump (§12) is also an offer from the owner's free stock.
It supplies a compatible tank directly.

### 11.4. The last resort

Each ship, hover purchase and trade circuit has two limits.

* **Most in fuel.** The default ship accepts 30 T [TUNE, BALANCE_LOG
  Rounds 71–73] per missing tonne of the asked good. For a service
  (one gate crossing, one report or one line at the port), the same
  ceiling covers the fuel for the whole service. Count fuel from the
  hold and the tank together. Zero rules out any substitution.
* **Keep in the tank.** A number of units to keep in addition to the
  protection of the route, taking the larger of the two. Zero or an
  empty field leaves the route protected. Fuel in the hold stays cargo.

An empty order field follows the ship. A number can only tighten the
ship's terms. Take the smaller ceiling and the larger reserve, reading
the ship again at each payment. Equality passes. The officer spends
the asked good first. Only the missing part may cost fuel (§11.7).

At rest, keep the direct way to the nearest stationary surviving world
of the owner with usable fuel in range. Allow for the incoming cargo,
the boxes freed, the actual fit and one day of hover. A load that would
put that return out of reach cannot release the reserve. Count a supply
only while the world can serve and has compatible fuel. A dry stop
nearer than the supply does not shorten the way. Ignore traces too
small to pump. If the new load would lose the last supply by slowing
the ship, ask for a decision on the reserve even when the tank is
full. Protect a newly longer return even if the fuel payment comes
entirely from the hold. If no such supply is in full range, keep the
way to the nearest reachable owned refuge and the day, or just the day
when even that is out of range. A probe cannot
fill from a world. Protect the approach within scooping distance of a
visible fuel star while the hull can survive the scoop. Count all slots
for the reserve. Only the active type can pay from the tank. No forecast
reserves the stock itself. A flight keeps the rest of the signed trip
at full load, every remaining gate's longest exit, then the day and
the onward way to fuel if the home berth is dry. Never rely on a
pickup, boost or public pump. For a hand crossing, protect the longest
exit approach and, where the exit is on the chart, the onward flight to
fuel from there. An unseen exit can change no figure. Keep at least
the entrance reserve and the longest approach in that case, taking the
larger. The bill never certifies a hidden destination.

**The captain present.** Section 11.7 gives the captain the decision
at the time of payment. An immediate signature may cross a limit only
after the bill names it and the captain accepts that exception for
this payment. The engine checks each crossed limit and the signed
maximum. A new crossing needs another decision. The exception changes
no setting. There is no exception for an absent captain, even for an
offer that a captain proposes in person and the host settles later.
A captain at a free port can, for example, deliberately spend return
fuel to obtain food while waiting for another ship.

### 11.5. The fair value

The game proposes a fair value to the owner who sets a rate. The same
rules and global reading (DESIGN_GUIDE §11.5) give the same rounded
proposal on every world. The owner sees it marked as a proposal. The
screen, manual, messages and replies keep the calculation private. A buyer
sees the asked price only.

**Weighed by the balance** (O3.13). Take the weighted geometric mean of
the last census value and the cost of extracting, refining and carrying the
good. The cost weighs 90 % [TUNE, BALANCE_LOG Rounds 64–66]. A single
world emptying or hoarding a good cannot double or halve the rounded
proposal. One proposal serves fuel rates, sales, port services and rescue. Its origin stays secret as above.

### 11.6. Proof

Conservation of every tonne, refusal below the reserve, competing payments,
rate changed between review and signature, full depot, conquest between two
payments, each surface of §11.2 paid in each fuel, direct requests that find
no formula and no private stock, both clocks, both languages, played journeys.
Balance round on fuel: share spent as payment, hulls out of fuel, price
extortion, hoarding by worlds close to a star.

### 11.7. How a payment is settled

Every surface calls the same function and the same screen part. These points
are settled on 2026-12-26.

**The split.** The hold gives what it has of the asked good. Only the missing
part is converted into fuel, at the applicable rate below. One payment uses one
type of fuel. It leaves the hold first, then the tank, whose units count as
tonnes one for one. The tank gives its own type only. A price already asked in
a star-fuel and paid in the same type costs one for one, so the tank can pay
it. Rejected: the whole price in fuel as soon as one tonne is missing, which
costs more and strands more ships.

**The signature.** A captain who pays by hand names the type and the most
that may be taken. The server computes the cost again. Above that amount it
refuses and takes nothing, below it charges the lower cost. Without a named
type only the good is taken, and the refusal is the one of today. Rejected: a
silent switch to fuel, which could empty a tank nobody meant to spend.

**The choice on the screen.** The part that shows a payment in fuel appears
only when the hold is short of the asked good. It names the missing amount and
the cost in each of the three types. No type is chosen in advance: the captain
picks one, then reads what leaves the hold, what leaves the tank and what stays
in it. The same part serves the market, hospitality, sales and gates. Rejected:
a type already chosen, one click shorter, which would make fuel leave a tank by
habit.

**The rates on the screen.** A tab of the trading desk lists the three rates of
a chosen good. The owner edits them there. A visitor in the dock or in orbit
reads the same tab without the controls.

**The reserve.** By hand the screen shows what remains in the tank and the
captain decides. An unattended payment (automatic purchase, signed flight)
never draws the tank below the reserve of §11.4. Carried fuel is
cargo. A payment with cargo alone remains possible below the reserve
unless the incoming load puts the return at risk. On a circuit, an
extra occupied box still requires the remaining flight reserve, even
if the payment touches no tank. An unchanged or lighter hold need not
restore an already low tank.

**The most an unattended payment accepts.** The bound of DESIGN_GUIDE
§3.5 covers the whole ask in the named good, including the part that
fuel replaces. A flight compares a toll with its signed toll cap.
Section 11.4 also limits the fuel actually paid. Until the captain
reviews and signs the new limits, a standing order also keeps its
original ceiling on the sum of the goods and raw fuel in the basket.
For these orders and offers settled later keep at least the previous
return allowance as well, even if a world no longer qualifies as a supply.
No migration starts or enlarges a payment.

**Which fuel, unattended.** A type of the hold that covers the missing part
alone and fits the fuel ceiling, the smallest quantity first. Otherwise
the type of the tank. An earlier order keeps its original choice. A
new ceiling can block it but cannot switch it to the tank.

**Two passes.** An automatic purchase first tries the pairs that the hold can
pay in the asked good, then the same pairs with fuel. When it buys nothing,
its order says why and when, to the owner of the ship only.

**Fuel does not buy itself.** A payment cannot use the type that it buys.
Otherwise a pair could be turned into a pump for one type.

**Pools and routes.** The world takes the fuel and puts the missing good of
its own free stock into the pool. The pool then settles as for any trade:
same impact, same fees, same shares of the depositors. Without enough free
stock the order is refused. The limits of a slot count the asked good, in
whatever way it was paid.

**Initial protection.** The tonnes that really change hands count: the good
given plus the fuel given.

**Sale at a fixed price.** The rates apply at purchase, within the signed maximum. The
seller finds the good and the fuel as two parcels in Claims.

**Rates of the owner.** Tonnes of fuel for one tonne of the good, between
0.001 and 1,000 [TUNE]. The asked type against itself is always one for one
and is not edited. The owner may return a rate to the proposal. A change of
owner erases the rates of the former one. No delay separates two changes: the
signature already protects a captain from a rise.

**The proposal.** Two significant digits [TUNE]. The server alone computes
the proposal (§11.5). A captain reads the rates of a world from its dock
or its orbit, and never learns whether the owner set them.

**Paid by the stock of a world.** The bond of a sale and the fee of a charter
leave the stock of the owner's world and go to the game. The same split
applies, without a tank: fuel cells first, then one type of star-fuel of that
stock. No owner sets the rate of the game, so the proposal applies, and the
owner signs the type and the most it may take. The world keeps consuming its
stock meanwhile, so that most is 2 % above the cost shown [TUNE], within what
the stock holds. The exact cost is charged. Rejected: the rate that the
payer sets for visitors, which would let anyone lower their own bond.

**What an unattended refusal says.** The order or the flight keeps the reason
that its owner can act on. Distinguish the maximum in fuel, the
price of the bargain and the protected tank. Say whether to load the
asked good, change the order, find a cheaper offer or refuel. If the
tank price is already over the limit and the tank is also short, name
the price limit first. An automatic order keeps one reason per resource,
with its date, until it buys or changes.

**At a stop along the way.** The ship offers the good, then fuel, under
the limits of the ship and of its circuit. No captain has seen this price,
so the fuel taken must also stay within three times the census value of the
toll. It keeps at least the rest of the compulsory hover and the greater of
the needs for the onward flight and the way back. A signed shipment, its
proceeds, its gate allowance and the rest of its trip stay covered. An
unsuccessful attempt takes nothing. The captain can sign the current price
and the maximum fuel for the shortfall or return without a
toll. No second charge for staying longer. See DIPLOMACY §4.

**Fuel promised to a toll.** A signed flight that carries fuel for a coming
toll does not spend it on a purchase before that gate.

**Accepted manual offers.** The one who proposes pays, so fuel replaces only
what he gives in goods. Portable gear stays a piece of gear. When the hold is
short, he names a type and signs the most that may be taken. A proposal keeps
the rate of the day of its signature: a change of rate never touches an order
already signed (§11.1). The owner answers while the captain is away, so the
debit keeps the reserve of a ship at rest (§11.4), and a proposal that the tank
cannot pay above that reserve is refused at once. A counter voids the
signature: the proposer signs again when he accepts the new terms, by hand, at
the rate of that moment. Nothing is held in custody (§2). The owner reads which
fuel may pay the missing part and at which rate, never its quantity, which
would tell what the ship holds. A refused acceptance says only that the ship
can no longer pay as signed. The history shows what was really handed over.
Rejected: the rate of the day of acceptance, since the owner could raise it
after the signature and let the proposal fail without a word; showing the
owner the most that was signed, which gives away the hold of the visitor.

**Sealed bids.** A bid is a maximum in the asked good. Fuel only funds it. The
sale keeps its rates at opening (§11.2), and every bidder reads
them. The value of a bid is the maximum that its author signs, fixed at that
moment: two bids compare without any conversion, and equal bids go to the
earlier one as before. A first deposit and a raise are each one payment, the
asked good first, then one type of fuel at the rate of the sale, hold then
tank. A raise may use another type. At settlement the price is taken from the
winner's deposit, the asked good first, then each fuel in the order in which it
was deposited, at the rate of the sale. The seller receives those parcels and
the winner recovers the rest. Every other bidder, and every bidder of a sale
that is withdrawn, unsold or void, recovers exactly what he deposited, good by
good and fuel by fuel. A sale opened before the rates were kept takes those of
the first deposit that needs them. Rejected: comparing at the close with the
rates of that day, since the seller could then change the winner and a signed
bid would change value; a bid typed in fuel, which puts two units in one
auction; refunding the value in the asked good, which the port would have to
exchange.

**A sale by somebody else than the owner of the port (O3.12).** Only a
seller who owns the port uses its rates. For any other seller the game applies
its fair value, as for the bond. Otherwise a host could buy another captain’s
goods at a rate of 0.001 (BALANCE_LOG Round 47). Before signing, both parties
read the source, the reason and the rates per tonne. A fixed price uses the
current rates. A sealed sale keeps the opening rates through every raise and
settlement. No buyer can supply a rate.

The port owner at opening is recorded separately from the seller. A transfer
of the port voids its open sales and returns deposits in kind (§5), so a new
owner cannot change a signed deal. Existing listings opened through the
owner’s own market keep that owner and every signed deposit. Fixed sales use
the rule immediately. Sealed sales keep their snapshot or, if absent, take
the first rate needed for a fuel deposit. Repricing a deposit could make it
too small to cover a signed bid. The right to post a listing and spend the
port’s stock remains with its owner. A seller named in custody has no right
to spend the host’s stock or take another slot.

**The Exchange.** A deal by correspondence between two Sovereigns has no owner
who sets its rate, so the fair value applies (§11.2, last line). It is the same
for orders, premiums, exercises and haulage pay. Rejected: the rates of the
place, whose owner would set the price of his own orders and premiums and
could pay almost nothing to sellers who are elsewhere; the rates of the paying
depot, which the payer sets himself.

Fuel pays for the one who answers a standing offer, or whose own offer is read
before it is taken:

- an **immediate** order, which takes resting offers and leaves nothing behind.
  A resting order is itself an offer, matched without the other side reading
  anything: it is covered in its good. So is the cover of a written option;
- the premium of an option, at its first sale and at a resale;
- the exercise of an option;
- the haulage reward, which a pilot reads before accepting.

One depot pays. It gives what it may of the asked good, under the vital minimum
and the share of BOURSE §3, then one type of star-fuel for the rest, under the
same two limits. A title depot pays with the titles held at that place. Good
and fuel are then two goods like any other: each has its bond, its house fee,
its delivery and its deadline. Fuel is counted in whole milli-tonnes, rounded
up. The review shows the missing quantity and the cost in each type, the payer
names one and signs the most. A haulage reward in two goods is shared between
partial loads, returned and claimed in both.

**Scan reports.** The buyer pays at the port named by the offer, so the rates
of that port apply. The giver finds the good and the fuel in its stock.

**Recruitment.** A pod is already priced in every good, the three star-fuels
included, from the stock of a world of the player. Nothing is converted there.

**Civilian rescue.** The ship takes the three star-fuels like any other
good of the world at the proposal. The captain can mix them on the table
with any other goods (§14). Payment comes directly from the world.
No order to a ship draws fuel from a tank or replaces a missing good.

| # | Payment of §11.2 | State |
|---|---|---|
| 1 | Fixed pair, in person | served |
| 2 | Pool, in person | served |
| 3 | Route through two pools, in person | served |
| 4 | Automatic purchase in hover | served |
| 5 | Purchase of a signed trade flight | served |
| 6 | Hospitality of a mercantile world | served |
| 7 | Accepted manual offer | served |
| 8 | Sale at a fixed price | served |
| 9 | Sealed bid | served |
| 10 | Scan report | served |
| 11 | Order on the Exchange | served |
| 12 | Option premium | served |
| 13 | Exercise of an option | served |
| 14 | Haulage pay | served |
| 15 | Gate toll, by hand and in a signed flight | served |
| 16 | Stop toll on a free flight (FLIGHT §29) | served |
| 17 | Services of a port (§12) | served |
| 18 | Recruitment pod | served |
| 19 | Bond of a sale | served |
| 20 | Fee of a faction charter | served |
| 21 | A civilian rescue (§14), all three star-fuels taken directly | served |

## 12. Services of a port

O3.10. Services are a trade.
A world without ore can live on its position, its workshop and its berths.

**What can be sold.** Landing, a berth per day, guest parking per day, repair
per hull point, fuel for the tank, provisions and the crew's oxygen. Each
service has its own price.

**Who sets it.** The owner, for each service: a price in goods or in fuel, and
one of three prices for allies, namely the same, reduced or free. The rules on
whom to serve do not change (DIPLOMACY §4). The owner's own ships never pay.

**Default.** Landing, berth and parking are free, so that a new port attracts
visitors. What uses the stock of the host is never given away by default:
repair, fuel and provisions follow the fair value of what they use (§11.5),
plus a margin of 19 % for the host [TUNE, Round 66]. An owner may choose to give a
service, never by accident.

**In kilograms** (O3.13). Owners enter prices and reserves in kilograms.
Visitors choose provisions in kilograms. Either a comma or a point marks
the decimal, down to a gram. Read masses in kilograms below 1 T and in
tonnes from 1 T. A price covers 100 kg of provisions, a unit of the tank,
a hull point, one landing or a day begun at the quay or in guest parking.
Anyone buying part of 100 kg pays the same fraction of the price.
A posted price keeps its value, even when the new reading is below a gram.

**The sale.** The visitor sees the prices before landing, then signs an amount:
hull points, units of fuel, kilograms of supplies or days. The payment follows §11: the good asked for,
then fuel within the limits of the ship. An immediate delivery earns its
price at once. For repairs the counter holds the price ceiling and releases
only what the workshop earns. Steel leaves the store as the points are
repaired (DESIGN_GUIDE §6.0). If steel runs short the job waits. A
berth is paid per day begun. A ship that no longer pays follows the ordinary
eviction, with its delay. No debt ever holds a ship.

**Stock of the host.** The owner sets the reserve that services never touch.
The fuel sold at the pump comes from this stock. It is an offer of the owner,
like a pair of the market (§11.3).

**Reading.** The port shows what each service earned and used over the last 30
days. The visitor keeps a receipt. Other players see the posted prices only.

**Terms of the counter.** The reduced price is half [TUNE]. One line per
fuel and provision keeps the prices of different goods independent. A gift
requires an explicit choice. The three days of supplies kept for the people
by the rule of works also apply here. A visitor can sign for up to 30 game
days [TUNE] within the dwell limit. Only days begun and work performed are
earned. The port holds the unearned payment on the receipt (DAT §14.152).
The host and the captain may suspend or resume work. Giving up returns
half the steel used to the host. Departure closes the service.
Unused payment comes back to the buyer in Claims. Normal
eviction follows the paid stay with up to one game hour to go [TUNE].
A parked hull out of time waits for collection outside the private room.
A captain can supply a purchased hull before deployment. Another ship of
that captain on site may pay. A pilot who owes nothing and wants no paid
berth can leave directly into orbit.

Proof: conservation of every tonne, host without steel in the middle of a
repair, early departure, price changed between review and signature, ally that
stops being one, war, conquest, sanctuary, payment in a good and in each fuel,
direct request without payment, both clocks, Codex, played journey with two
accounts, both languages. Balance round: can a world live on its services, and
does a poor newcomer still find a way home.

## 13. Announcements and trade in person (O3.14)

Approved on 2026-12-28 (OWNER_DIRECTIVES). O3.14 serves the board and first contact.

**Announcement.** Every captain can read and write in Market → Announcements
without a port, market or ship. Choose « looking for » or « offering », one
resource, freight item, accessory, ship part, printed schema or packed ground
vehicle, its amount and a lifetime of 1, 3 or 7 real days [TUNE]. At most
five can be open at once [TUNE]. The author may withdraw at any time. At
expiry the notice leaves immediately, even during a game pause. No free
text, stock check, reservation, deposit or obligation. No whole ships.

**Reading.** The public entry gives the author, faction, pictured good,
quantity and remaining time. It never gives a location, even roughly.
Use kg below a tonne, T from a tonne and whole counts for objects.
Combine direction of trade, family or exact good, own notices, Known and
Reachable. Known needs a world or visible hull in the reader's radar now.
A contact record or a shared planet alone does not count. The two sight
and range filters act on each page, so an empty page can have a next page.

**Reachable.** Between two different captains, one fleet each must be able
to fly to the same point in deep space and back on the fuel and supplies
aboard. The weakest member limits the fleet. The point must be in at least
one captain's radar. The server keeps one yes or no for the pair for the
game day, with a small secret error fixed for that pair. The filter only
selects rows. There is no bearing, distance, proposed point or reason for
a miss. It is an estimate, never permission to fly.

**First contact.** The reader hails the author from a live notice. A reply
opens or reuses the ordinary conversation with a copy of the notice as
sent, even after expiry or withdrawal. A ban on either side or hostilities
block that contact. The limits and silence of DIPLOMACY §1 apply.

### 13.1 Meeting in deep space (O3.15)

**Agreeing.** Either captain in an open channel can offer a point, a date and
a number of berths per side. One live offer or agreement per pair, at most
three per captain [TUNE]. Reply with agreement or change the terms and pass the
decision back. A ban on either side or hostilities bars the meeting. Keep
the earlier terms in the conversation. Either captain can end it. An order
to leave after setting out is a return flight from the actual position.

**Place and date.** At offer and agreement the point must be in the universe,
at least 0.5 pc from every body and in sight of a world, hull or probe of
the current proposer. A loan grants no right. The other captain learns the
point, never how it is seen. Pick a date on the saved calendar that both
fleets can reach at their slowest pace. Each reads only their own estimate.
Docking opens one game day before the date and closes one game day after
it [TUNE]. Time lists the appointment.

**Going.** Muster the commander and available independent ships together
at one of your worlds. Each captain reviews and confirms departure separately.
The ship list belongs to that captain. Passengers may come along, a ground
party may not. Read fuel and supplies aboard for
the outward flight, wait and return. A shortage is a warning. A fleet
unable to pay for departure waits for supplies. Ordinary ships still pay
for their passage and take line stops. The commander enters open space
only on this round trip. Its long sight and its help on the world stop
until it returns. It remains hidden from foreign instruments and invulnerable.

**Meeting.** Inside the window the commander takes the first berth. Present
escorts take their reserved berths in the order chosen. An absent ship's
berth stays empty. Ships beyond the signed limit always stay nearby.
Only the two captains see who has docked. Either can turn home. At closure
the commander comes home even without an escort, without the other captain
or while its owner is away. An escort can change course as usual.

### 13.2 The table of exchange (O3.16)

**Opening.** The table opens while both fleets are docked at their agreed
meeting, inside its window. Each captain sits down at it. A captain who
closes the window or stops answering for 30 real seconds [TUNE] has left:
agreements fall and neither sees the other's offer. A lost connection
inside that time changes nothing. Offers come back without agreement when
both sit again. The end of the docking ends the table. Nothing is held,
before or after: goods stay in use until the exchange itself.

**What can change hands.** From the docked ships of each captain:

| Goods | Limits |
|---|---|
| Every resource | Up to the hold of one ship, in kg or T |
| Freight items, accessories, ship parts, schemas with their level | Whole pieces, never a mounted one |
| Packed ground units and packed vehicles, with their condition | In the hold, never those stored in a Crusader |
| Passengers, by people and age | Their trades follow by the share of the group. Not those who leave to found a world, nor a ground party |
| Characters without a post | Not under account lock, seal or sale |

A ship, a governor, a character at a post, a crew, a mounted part, sealed
freight and the stores of a Crusader stay aboard. The owner alone reads how
many things stay; the Player Codex says why. The crew of a hull is its exact
minimum, so nobody in it is ever spare.

**Agreeing.** Each captain fills only their own side and sees both. One
large key gives agreement. The two agreements bear on the same revision.
Any change to an offer cancels both. What leaves a hold, or the ship that
carries it, leaves the table on its own and cancels both. A ship that
arrives or goes does too. The screen says which of these happened. The
second agreement checks everything again and moves all goods at once, or
nothing.

**Fitting.** Goods given first free their places. The server then looks for
places in the docked ships of the captain who receives: one container for
each started tonne of a resource, for each piece, and one, two or four for a
vehicle. Passengers need seats on a civil hull that is empty or already carries
people from the same world, without founding supplies. The fleet that takes
them must also hold, in any of its docked ships, water, food and air for all
its passengers until home, the goods received included. These supplies are
checked, not taken, since passengers draw nothing in flight. Each captain reads for either side only « fits », or what
is missing: « short by 12 T », « short of 3 berths ». A captain left without
the fuel or crew supplies to go home is warned and may still agree.

**Value.** Both sides show their reference value from the census in one unit,
T of fuel cells, as advice. Passengers have none. An unequal exchange is allowed, without fee.
The limits of §1 apply: a new account cannot receive more than its daily
tonnage, and the first exchange ends the initial protection of both.

**Trace.** The conversation keeps for each captain what was given and
received, with the date and the two values. Nothing is public.

### 13.3 Attack at the meeting (O3.17)

**The order.** While both fleets are docked, either captain can attack from
the meeting window. The server reads the attack first and says what it does:
the meeting and its table end, both fleets fight at this point, both
commanders go home, and only the other captain is told who struck. Refusals
come with that reading, before any confirmation. The order signs what was
read: the attacker's own ships, the berths taken opposite and the last
exchange. If one of them changed, the attack asks for a new reading. The
reading never tells of a ship of the other captain beyond the docked count.

**What it needs.** At least one armed ship of the attacker at the point,
crewed, fuelled and free. At least one docked ship of the other captain
besides the commander, free of any other battle. A commander alone cannot be
attacked. Hostilities or a ban already end the docking, so neither meets an
attack here. A shared faction does not refuse the order, as everywhere: the
hostilities end the help between the two, and the reading says so.

**Who fights.** One ordinary space battle opens at the point, with its
rounds, its single shot per side, withdrawal and reports (COMBAT §§2–12, 31).

| Ship at the point | In the battle |
|---|---|
| Docked, armed or not | Always, on its captain's side |
| Beyond the signed berths, or come by another order, armed and ready | On its captain's side. A ship of the captain attacked that still has its shield stays out, since the shield would stop its fire too |
| Beyond the signed berths, unarmed | No. It goes home with the escorts of §13.1 |
| Already in another battle | No. It stays in its own |
| Elsewhere, with a standing order to escort and in range | Joins the captain attacked at once, as in any attack (COMBAT §2) |
| Elsewhere, any other | By the ordinary orders of attack or relief (FLIGHT §23) |

Every ship keeps its standing orders. One told to hold its fire holds it. An
unarmed ship tries to escape by the usual rule: sooner on the side attacked,
after a long wait on the side that struck.

**All at once.** The offers and agreements fall, nothing changes hands, the
meeting closes with its reason and the battle opens, or nothing of it
happens. An exchange and an attack at the same instant follow one another:
the exchange completes and the attack asks for a new reading, or the attack
opens and the table is closed. Two attacks follow the same rule: the first
one opens the battle, the second finds the meeting ended.

**The commanders.** Both go home at once by the return of §13.1, invulnerable
and never a target. The attacker's follows the same rule for one reason: a
personal ship is unarmed and invulnerable, so on the field it would only be a
witness that nobody can chase away. Characters aboard travel with it and its
world regains its help on landing.

**The stake.** Cargo, and the escorts themselves. A destroyed hull is lost
with its fit and passengers. Of each loose good 15% floats intact for
the first ship with room (COMBAT §32). Debris keeps 15% of the build
mass and of the rest of the hold. A hull without fuel or crew can be boarded after
the battle and keeps its cargo for whoever takes it (COMBAT §5). A ship that
gets away loses nothing. Survivors stay at the point and wait for orders.

**New accounts.** A ship docked at a meeting loses the initial shield from
docking until it leaves the point, whoever strikes, even after the meeting
has ended. Worlds and every other ship keep it. The review of the departure
says so before the order, and the meeting card says it again until the fleet
docks. An attack by a new account is its own hostile act and ends its shield
for good (COMBAT §1). Its reading says so.

**Who knows.** Only the captain attacked learns the name: in the
conversation, with the date, and in its battle report. The attacker keeps
its own report. No news, market, score or announcement carries a trace.
Debris is seen by the ordinary rule and names no one. A third captain whose
own ship joins the fight sees what a combatant sees, the names of ships, and
nothing of the meeting. The hostilities then bar meetings and hails between
the two, by the existing rule.

**Absence.** A captain who is away finds the reports that any attack
leaves, and the message. Its ships act on their standing orders.

**Is it worth the risk?** A short ambush on an unescorted hauler full of
scarce goods can pay. On average hauling the same distance pays better.
A medium warship needs help to carry the prize. A pilot in an escort of
the attacker's class, ordered to protect cargo, saves the load in the
study. For ordinary goods with a stranger the port is safer. Figures in
BALANCE_LOG Rounds 85 and 92 [TUNE].

## 14. People for a world that has died

Owner decisions, 2026-12-30 and 2026-12-31 (BACKLOG O3.18).

**When.** The last Human or Vess dies on an owned world. Even a fraction
of a living resident rules out a call. Forged keep the world, even on
standby. A colony founded with Forged alone, an evacuation and the loss
of travellers give no such right. The arrival of living residents ends
it. If everybody dies, including the Forged, the world becomes free as
usual (GAME_BOOK §10). An empty settlement still awaits its founders.

**The call.** The owner calls from the count of residents. On any such
world, even an artificial one, a neutral civilian ship lands and opens
the table of §13.2. It needs no port, fuel, crew or ship of the captain.
It belongs to nobody and cannot be attacked or robbed. A closed colony
must reopen. During a siege, battle or occupation the ship waits away
from the world. The owner can try again when the fighting ends. A change
of hands ends the visit. The new owner calls in person.

**The party.** From 4 to 200 units of population, a quarter Vess rounded
to the nearest unit, the rest Human. Divide each people into children,
adults and seniors by largest remainders at 12, 80 and 8 %. Bring five
days of water, oxygen and meals for their ages, preserved food for Humans
and cultured food for Vess. The same cargo lands on breathable worlds.

**The fare.** Each seat costs the fair value of 120 days of preserved
food, water and oxygen for one adult Human. The proposal of §11.5 applies
to both sides. Take any combination of goods from the world, in the order
offered, up to the price of the largest whole group it buys. Round the
last payment up to a gram. Leave the excess. Less than four buys nothing.
All figures [TUNE], BALANCE_LOG Round 93.

**Before agreement.** Count the colony after payment and delivery. Show
how long its water, meals and air will hold under present orders. A world
without breathable air uses the delivered oxygen. Warn of a deadly
shortage and of missing housing. A captain may still land the party and
bring help. The usual clocks, housing, jobs and population limit apply.
No grace, new buildings, trade, crew or founding grant comes with them.

**One agreement.** Goods, people and supplies pass together or nothing
does. A changed bill, an earlier shortage or a new danger calls for a
fresh reading. Closing, calling again or waiting ten real minutes ends
that visit without charge.
Only agreement spends the day. The captain can buy again after 24 real
hours at any game speed, across all worlds. If the last living residents
die again in the meantime, their world shows the same date and waits.
