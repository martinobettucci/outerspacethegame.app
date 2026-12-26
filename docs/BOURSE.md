# O3.2 · The Galactic Exchange and its convoys

Execution contract for [O3.2](BACKLOG.md#O3-2), from the owner's rules of
24 December 2026. See [Game Book](GAME_BOOK.md) §§9, 11, 13–15,
[Design Guide](DESIGN_GUIDE.md) §11, [Exchange](EXCHANGE.md) and
[Broadcast](BROADCAST.md). Values marked [TUNE] await a balance round.
The local barter of EXCHANGE §§1–10 coexists with it.

## 1. Places and access

- A **place** is one planet's own order book. Its owner opens it with an
  explicit command while a Merchant governs there, by the existing rule of
  governing archetypes: a permanent governor, or the Merchant's own personal
  ship on site. No market building or slot is consumed. The owner may close it.
- A Sovereign may read and use a place they own or have **visited**. A visit is
  one of their crewed ships docked at or hovering over the planet. It is
  recorded once and never expires. A probe does not count. Search, comparison
  and refusals never reveal an unvisited place: it answers `not_found`.
- After a visit everything is done by correspondence. War, a ban or exclusion
  from trade (EXCHANGE §1) refuses new orders. It never blocks a delivery, a
  withdrawal or the release of what is already owed.
- Losing the Merchant, or closing, **suspends** the place. Resting orders are
  cancelled and their goods released. Positions, titles and freight stay
  honourable. A new owner inherits the place suspended.

## 2. Quantities, prices and the book

- Amounts are integers in **milli-tonnes** (mT) inside the exchange, 100 mT at
  least and 1 000 000 T at most per order. The price is an integer number of
  micro-units of quote per unit of base. No floating point decides a match.
- A pair is two different exchangeable resources, stored once in lexicographic
  order (base, quote). A player states "I give, I get". There is no universal
  currency and no cross-pair matching.
- An order is a limit order, good for 24, 72 or 168 game hours, or immediate:
  the part that cannot execute at once is cancelled. A limit is always required.
- Matching runs inside the placing transaction under the place's lock. Best
  price first, then oldest, then id. The trade executes at the **resting**
  price. The quote amount is rounded half up to 1 mT. A fill whose quote
  rounds to zero does not happen. An order never matches its author's own. It
  is refused with the conflicting order named.
- Only an executed trade changes the **last price**, shown with its age and
  apart from the best bid and ask. The board shows depth per price level,
  never the author of an order.
- The house keeps 25 bp [TUNE] of what each side receives, rounded up to the next mT,
  credited to the place's owner as titles. An owner trading at home pays none.

## 3. Cover, always complete

- Placing an order locks all it could owe, plus the delivery bond, in **one
  depot the player names**: a world they own, or a title they hold at this
  place. Locked goods leave the usable stock at once. They cannot be bartered,
  eaten, fabricated or pledged twice. The unexecuted part returns on
  cancellation or expiry, even above the storage cap.
- **Vital minimum.** A lock on water, any food or oxygen must leave three game
  days [TUNE] of the population's present consumption on that world. For the
  Vess, those three days must be of a diet they can really eat: cultured meals,
  ordinary food (`food_1` or `food_2`) with its silicon, or both together,
  beside the food of the humans. A lock on silicon on a world with Vess follows
  the same rule. A freight reward does too.
- **Share.** For each world and resource the owner sets the part of the stock
  open to the exchange, from 0 to 100 % (owner, 2026-12-24), 50 % until another
  is chosen. It binds remote depots only: goods at the place itself have no trip
  to make. The cap compares everything locked there with that total plus the
  free stock. The vital minimum applies at every share.
- **Bond.** 10 % [TUNE] of the quantity to deliver, same resource, same depot.
  It is zero when the depot is the place itself or a title, since nothing has
  to travel.
- **Fuel.** An immediate order, the premium of an option, its exercise and a
  freight reward may be completed in one star-fuel from the same depot, within
  the same share and vital minimum, bond included (EXCHANGE §11.7). A resting
  order and a written option are covered in their goods.
- No uncovered position can exist. An order that cannot be covered is refused
  with the missing quantity. There is no margin call.
- A lock behind a resting order returns to stock before plunder. A lock behind
  an executed trade is a lien that survives sale and conquest.

## 4. Titles, netting and settlement

- Every obligation of a place is due **at that place**. For each player,
  place, resource and maturity one signed **position** exists: positive is a
  title to withdraw, negative is a quantity to deliver. Opposite obligations
  net at once, which releases the matching lock and its bond.
- Goods physically present for settlement form the place's **vault**. At every
  commit, the sum of positions for a resource and maturity equals the vault
  quantity allotted to it. A test asserts this after every operation.
- A sale covered on the place itself, or by a title, settles into the vault
  at the trade. Nothing travels.
- A title can be resold in whole or in part before withdrawal. Titles held at
  two places never net. The manifest keeps both trips.
- **Withdrawal** takes at most the lesser of the title and the vault. It
  becomes an ordinary claim (EXCHANGE §5) at the place, or a sealed parcel (§5).
  First served. The board shows how much is on site and how much is on its way.
- **Worked example, a required test.** At Ornev, buy 10 T of ore for 20 T of
  water, then resell 7 T of that ore for 17.5 T of water. Without the house
  fee: 3 T of ore to withdraw and 2.5 T of water to deliver.
- **Deadline.** A spot delivery is due 10 game days [TUNE] after the trade. At
  the deadline the undelivered part closes by itself: the locked goods and
  their bond go to the title holders, oldest title first, as claims at the
  depot where they lie, and both positions fall by the same quantity. The
  holder receives 10 % more and has to fetch it.
- Protection and the receive allowance (EXCHANGE §9) apply at the trade, in
  both directions, once. Netting, withdrawal and delivery are not new receipts.

## 5. Manifest and convoys

- The **manifest** lists each remaining trip: resource, quantity, origin,
  destination, deadline, containers, and whether the goods are on site.
- A trip loads a **sealed parcel** aboard a ship on site at the origin. It uses
  containers like any goods, cannot be sold, eaten, dumped or opened, and
  leaves the hold only at its destination, docked or hovering. A partial load
  is a separate parcel. Delivery enters the vault and returns the bond to its
  depot. A withdrawn title may be sealed towards any world its owner owns.
- **Find a carrier** publishes a trip with a reward: a resource and a quantity
  locked in the shipper's depot at publication. Pilots who have visited both
  ends see the route, deadline, containers and reward, not the shipper's
  accounts. Acceptance reserves the trip for one ship for 24 game hours
  [TUNE] to load. Delivery pays the reward as a claim at the destination. A
  late load frees the trip. An unloaded trip can be withdrawn.
- **Loss.** A parcel burns with its ship and is never loot. A captured ship's
  parcels burn too. The shipper's position is covered again from the bond,
  then from free stock in the same depot. What still cannot be covered is
  written off against the titles waiting for that resource, oldest last. The
  loading and buying screens state this risk first. The reward returns.
- A carrier does not guarantee the cargo [TUNE]. A parcel still aboard 7 game
  days after its deadline may be delivered, but the position has already
  closed. It first pays the titles written off because of it, up to the exact
  quantity they lost. The remainder is a claim of its shipper. A late seller
  never gains from having waited.

## 6. Comparing places

For a pair and a quantity, list every accessible open place with the average
executable price for that quantity, the part that can execute, the last price
and its age, the house fee, and for a chosen ship the distance, fuel, days and
gate tolls of the round trip. Fuel and tolls stay in their own resources. They
are never converted into a fictional net price. Sort by executable price or by
distance.

## 7. Terms and covered options · second stage

- **Forward.** The same book with a maturity of 7, 14 or 28 game days. Both
  sides lock everything at opening, so nothing can become negative. A forward
  nets only with the same maturity. At maturity it becomes a spot position and
  receives the ordinary delivery period.
- **Covered option.** The writer locks the base for a call, or the quote for a
  put. A buyer pays the premium at once in the resource the writer named. Until
  expiry the holder may exercise by locking the other leg, which creates a spot
  trade at the strike. An unexercised option ends at expiry and releases the
  lock. A holder may resell the option whole. Every position therefore has a
  maturity and an automatic outcome that needs no counterparty.

## 8. Service boundaries

- `packages/shared/src/bourse.ts` owns every pure rule: amounts, crossing,
  matching, netting, fee, bond, vital minimum, share, comparison, loss
  allocation. The server and the screen use the same functions.
- One database lock per place, taken after the world locks of EXCHANGE and in
  body order. One worker event per deadline: order expiry, delivery deadline,
  load window, maturity. Handlers are idempotent. All dates are game time.
- Routes under `/bourse`, authenticated, `Cache-Control: private, no-store`.
  Census counts locks, vaults and parcels once each. Hibernation (OPTIONAL
  SERVICES §7) refuses new orders from a sealed world and keeps deadlines.
- An annihilated place or depot follows EXCHANGE §5: vault and liens become
  claims recoverable on an owned world.

## 9. On screen

The Exchange is a station of the bridge, below the Market in the left rail and
in the command palette, opened with its button or **X**. It fills the main view
like the Market. The television carries news only. Search places, choose a pair and quantity, compare,
read the depth, sign an order after a receipt that states what is locked,
where, the bond, the fee, the deadline and the convoy risk. Then positions,
manifest, carriers. Keyboard and pointer are equivalent. Prices are text first,
with the depth curve as an illustration. The station never opens by itself.

## 10. Proof

- Pure: price-time priority, resting price, rounding, self-trade, immediate,
  the Ornev example, two places not netting, bond, vital minimum, share, loss
  allocation, conservation under thousands of seeded random operations.
- Development PostgreSQL: refused reads of unvisited places, two simultaneous
  orders on one stock, double spend by barter and by fabrication, cancellation,
  expiry, deadline closure, conquest, loss of the Merchant, a destroyed convoy,
  worker replay, census conservation, both clock scales.
- Played from the home page with keyboard and mouse by two Sovereigns: visit,
  open, sell, buy, resell part, read the manifest, haul it, hire a carrier,
  withdraw, reconnect, and read a refusal.

## 11. Share limit, dates and fees per fill

The owner's share (§3) covers new pledges of a remote depot, including its
bonds. Carrier rewards count against the same budget. An order drawn at the place
itself, or against an existing title, needs no shipping allowance. This does not
exempt physical stores at the place from the vital minimum. A depot may choose
any allowance from zero to the whole stock. State which rule applies before
asking for a signature, and say what a conquest can no longer take: goods locked
for a concluded trade, a carrier reward that a pilot has accepted and
the cover of a sold right are out of the plunder. A resting order and a reward
nobody has accepted return to stock before it, and the shipment stays due. The
share only restricts new commitments: every existing order and shipment keeps its
promised price, original quantity, deadline and cover. The date on an existing
trip never moves. The ten-day period begins when the new obligation arises.
Restitution on late freight also applies when part was already netted
([SCHEMA](SCHEMA.md) §086).

House fees apply to each fill of each visiting recipient. Round up once
per fill in milli-tonnes, keeping zero when the rate or receipt is zero
or the recipient owns the place. If that absorbs a one milli-tonne
receipt, post zero net to that party without creating empty title rows.
Display the fee and net amount before confirmation. Use the same rule for
the comparison, preview, trade history and settlement. Check fragmented
and minimum orders, home and away, with conservation across both legs.

## 12. Arrival without tracking a carrier

On the Exchange station both parties may acknowledge delivery. Offer this command
only when the sealed parcel is aboard and its assigned ship is docked at
the named destination or hovering above it. Otherwise show the wait for
arrival. A fresh manifest must pick up a ship that leaves again. Never
reveal a private hull, course, current location, ETA or pilot identity
just because someone hired a carrier. Failed delivery leaves custody,
reward, bond, titles and ship unchanged. Test a stale receipt, both
players' views, and the two different legs after a partial resale.

## 13. Dates and the price of a right

**Forward.** The first order left on a place's book opens its series
for that duration across all pairs. An unfilled immediate order opens
nothing. Sign the actual date shown at review, including the absence of a
series. If the date changed, refuse and ask for a new preview. The order
may end earlier than the series. Two series with the same exact date
share the positions and deadline. Offset positions at that place and date
only. A dated title can back a resale at that date. Keep the goods in
custody until maturity. Then combine with spot once, at the original date,
so even a late worker cannot postpone the ordinary delivery window.

**Covered option.** The writer chooses a call or a put, the strike, total
premium and a duration from the same three lengths. Expiry counts from
writing. Lock the full payment from a single depot or from titles already
backed by goods in the local vault. Include the normal shipping bond for
a remote depot. A buyer pays the premium immediately to acquire the
whole right. The premium is a spot transfer with fees, never a price
quotation for the pair. A holder can offer the entire right to someone
else at a new total premium in the same resource. Withdrawing that offer
keeps the right. Every transfer requires a fresh revision and independent
payment. The writer cannot buy the right back through an alias of the
same account.

Exercise is possible strictly before expiry, even if the exchange closed
after purchase. Take and verify the holder's full payment at signature.
Post one spot trade at the strike. Expiry releases the writer's unexercised
cover once. The premium stays paid. Closing the place cancels unsold offers
and resale notices. Respect purchased rights, including on conquest.
Destruction follows the ordinary recovery rules. No unsecured short, credit
or margin. Preserve the protections against replay, self-trading and
overlapping claims and the limits on actual receipts.
