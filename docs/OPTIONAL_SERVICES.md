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
