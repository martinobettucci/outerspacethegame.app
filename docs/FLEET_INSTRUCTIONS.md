<!-- @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 -->
# Flight instructions

## 1. Manual bridge

O2, O3, O4. GAME_BOOK §§6, 9, 14–15. DESIGN_GUIDE §§8–10, 17,
19. FLIGHT §§12–14.5. Trade limits, hospitality, landings, tether
rights, crew and tolls remain those of the corresponding manual
commands. The captain can always operate without instructions.

Offer predefined strategies. A supply shuttle moves one named resource
from a home to an owned receiving port, optionally with a different
return load. A trade circuit can sell a named outward cargo at an
identified port, purchase a named return cargo with the proceeds and
unload at home. Respect the signed terms, inventory floors, exchange
minimums, cargo capacity, fuel reserves, toll ceilings, landing rights
and access policies. No credit, borrowing, hidden privilege, gift or
virtual movement. A circuit can require a named gate with an approach
flight after dispersion. A gate is never a shortcut to docking.
A posted patrol visits two or more approved locations and applies its
current rules of engagement. It can hold fire. Escort and support
use actual relationships and accepted transfers, with explicit
limits. Retaliation, target filters and direct orders remain the
defense console's responsibility. An operator can stop a circuit
without converting a signed, paid flight into a teleport.

## 2. Timing and authority

A plan belongs to one ship and one owner. Validate each field, use
canonical subject and target identifiers and the positions approved at
review. Check ownership, visibility of the relevant contact, current
position, attachments and crew under the command's locks. Conditions
are conjunctive within a rule. The order of rules and their priority
are fixed at signing. A manual command takes precedence when accepted.
Stop on destructive loss or change of ownership. Avoid duplicate
purchases by independent auto-trade rules on a reserved hold.

Use server time and the global clock. An absolute departure anchor and
period in game days determine departures on the original timetable.
Record actual arrivals even after long offline intervals. A missed slot
cannot manufacture several trips at one instant. The next eligible slot
is at or after completion, strictly after the last departure. An accepted
leg either follows its existing mission to a terminal state or encounters
the same interruption as an ordinary flight. The simulation owns
movement, storage, drift and effects. The route engine requests at most
one next action per transition. Every attempt checks the current
revision, phase, ownership and expected time. A stale event has no
effect. On refusal retain the last committed result and expose the
precise cause and a way to resume or stop.

## 3. Readout and proofs

Offer a clear card with origin, target, quantities, rhythm, authorized
legs, condition checks and next departure. A forecast may count
possible round trips at current stocks. Label the assumptions. Staff,
production and future orders can change. Display missing inputs
alongside the first blocked action. Confirmation is separate from
editing. Save no server order on an abandoned review.

Test determinism under wake-up delays, clock multipliers, repeated
events and competing manual orders. Cover mistakes in a middle leg,
depletion, revocation of a berth, a change of position and hostile
interception. Compare an automated flight with an ordinary order on the
same ship state. Play through the command surfaces with a keyboard and
mouse. Verify that progress continues during an absence and transfers
survive reconnection exactly once.

## 4. Signing and cancelling a flight programme

O2.17. FLEET_INSTRUCTIONS §§1–3, GAME_BOOK §15, DESIGN_GUIDE §17.
The single authoritative slot belongs to a physical hull. A request to
sign contains a reviewed order, a known origin, reviewed endpoints,
an optional set of checks and a period. Before committing the signature
the server re-reads those bodies under lock, verifies that they are still
known and match the accepted positions, checks the current pilot,
craft and ports and refuses a second programme on the ship. A bare
identifier cannot locate an unknown planet. The signed route records
coordinates already known to its author. A new review is required to
redirect it. An exit at a mobile world must be at the reviewed position.

At each step apply the shared simulation clock at the event time.
Check a unique programme identity and the expected step number, even
after a stop and re-sign on the same hull. A first departure can be
due now. Thereafter use the period from the original anchor. Never
schedule the next full circuit before the last one ended and never
grant two departures at one instant. A late worker processes earlier
flights on their historical dates under the ordinary timeline order.

Advance one service action under a savepoint. If an ordinary command
refuses, roll back that attempt and keep the last committed load, sale,
payment or transit. Block visibly, with the current step, reason and
completed count. When the problem is solved the captain can resume the
same step with fresh checks. Do not retry destructive or paid actions
on a timeout without reconciling their receipt. A stale action or a
stale resume does nothing. Stop remains available on every status,
including transit. An already paid flight still reaches its accepted
destination subject to ordinary losses and interruptions. A successful
manual change to course, landing, gate passage or reserved cargo takes
priority. A refused manual order leaves the automatic one in place.
No equipment or cargo is recovered by stopping an order. Loss, change
of owner and storage clear the slot. A recovered ship never resumes the
former captain’s instructions.

## 5. Service boundaries

1. **Supply.** At an owned port load one designated cargo from real
   stock, preserving a signed floor. Fly to a different owned world,
   land and unload the amount taken. Optionally load the return
   cargo under the same constraints. Fly, land, release only the
   return amount. Existing unrelated goods stay aboard. A refusal to
   unload leaves the cargo in the ship’s hold. Plan a repeat from the
   original clock. Recheck guest status, hostility, siege, storage,
   capacity, fuel, crew, damage, survival and the actual location at
   the service that depends on each.
2. **Trade.** Use a reviewed port and optional named gate. A gate
   order verifies both ends, its current owner and admission terms, the
   approved toll denomination and cap, and the actual cargo to pay with.
   The signed load and the toll allowance are distinct. A dispersed
   arrival requires an ordinary approach. A visitor needs the right to
   land. At the exchange the outward commodity pays for fuel cells,
   then the realised proceeds pay for a different return load. Only
   star-fuel may complete those proceeds, within the limits of
   EXCHANGE §11.4. The same limits protect a gate toll. Never use
   unrelated cells in the hold.
   Prices are net cells per tonne. Confirm a minimum outward price and
   maximum return price. Count fees, round conservatively and enforce
   limits under lock. A blocked purchase must never sell again.
   Return residual receipts with the new cargo. The refilling threshold
   defaults to 30 percent at home. Preserve the ordinary departure
   top-up rules. Never spend the rest of the hold through an independent
   automatic purchase during a programme.
3. **Patrol.** Review an ordered loop of two to six different visible
   bodies. Transit and approach obey ordinary costs and survival.
   Holding fire, responding to an attack, intercepting unknowns and
   engaging hostiles use existing defence policies. No free damage.
   Observe the signed cadence between completed circuits.
4. **Escort and support.** The escort can protect an eligible friendly
   leader under the existing combat policy. Attached flight is available
   only through a permitted physical attachment. An independent wing
   must pay for its own intercepts with ordinary flights. Do not tow,
   reveal invisible targets or teleport a follower. Fleet support
   transfers compatible fuel from an owned donor to an owned receiver
   in range, bounded by the signed amount and retained reserve and the
   recipient’s available capacity. Use the existing transfer service.
   Never substitute the cargo hold for a ship's active fuel circuit.

## 6. Review and closure

Stacked departure checks may require reserves, stock, price, admission,
toll, hull condition or a quiet approach. Show the unit and the actual
reading when available. Missing or stale information cannot authorise
an action. Do not close the escape route by requiring an outward
condition to be true in order to stop. Use the actor’s own sight for
contact checks. Keep policy effects subject to ordinary countermeasures.

Exercise a return cargo, full store, price fallback, mid-order block,
resume, manual takeover, interception, new ownership, missed mobile
port, signed toll, stale target, overlapping wake, simultaneous edits
and emergency diversion. Replay late deliveries at ordinary and accelerated
scale. Test each family through the bridge from login, including cancelling
an unsigned draft and a confirmed stop. Check that the independent
survival alarm remains active with a programme.

## 7. Intermediate gates and final approach

O2.17. FLEET_INSTRUCTIONS §5, FLIGHT §14, GAME_BOOK §§9 and 15.
A circuit may select a gate on the direct pair, or an intermediate
pair with explicit entry and exit, independent of the two ports.
The captain reviews all distinct positions and the direction, as well
as the denomination and maximum paid at each crossing. Return uses the
same pair in reverse. The ship must fly to the entry, traverse, then
approach the exit body from the actual dispersed position. Continue
under ordinary power to the trading port if different. A captain who
hosts either end pays nothing under ordinary gate policy. A foreign
crossing uses the uncommitted cargo first. Protect the outward
consignment, the actual return purchase and its remaining receipts.
Fuel can cover the missing toll within the ship and circuit limits of
EXCHANGE §11.4. Stop before passage when the payment would exceed the
price or draw on the reserve. Name the obstacle and how to resume.

Some dispersed exits are closer to a fixed endpoint than the normal
minimum distance for a free-space flight. Allow a paid approach from
an independent idle hull to a charted, active endpoint at positive
distance. Apply the same exception to a manual flight. Keep the
minimum for arbitrary positions and ordinary fixed worlds. Zero
distance never allows a duplicate launch or charge.

Check the same pair both ways, a changed price, a removed gate, a
short dispersed arrival, a change of side and a protected consignment.
A circuit can be reviewed and declined without paying a course or toll.

## 8. Shipboard service log

O2.17. A mission can complete several services within one browser refresh.
Keep the actual receipts of the last completed loop and the paid part of
the current loop. Each receipt records the step index, service time and
issued description, in order. Never project a future receipt, charge
again to rebuild one or silently fill in a missing historical step.
A failed attempt changes the interlock. It must not add a receipt.
A retry continues the same loop. Only the server writes the record.

The bridge distinguishes these service slips from the cargo and credits
available now. Make the sale, actual purchase, delivered remainder, paid
tolls and flight fuel inspectable even when the last step was a refill.
Display distances in parsecs, operating fuel in units and cargo in
tonnes. For a direct gate pair explain the exit approach without
reporting a zero fuel budget. The local reserve estimate includes the
maximum approach distance after scatter and labels it. Show the largest
commitment on ordinary drives, no speculative future supplies and no
guarantee of arrival. Crew endurance is strict beyond arrival.
A shortage is an advisory before signature. Service checks still apply.

Test a complete crossing in each direction and reconcile the visible log
with the actual settlements, including a reloaded session. Exercise
retry, truncation to one completed loop, manual cancellation and the
first new receipt on an older order.

### 8.1. Return checks and closing the book

O2.17. Price only the crossings still ahead in the currently displayed
loop. Call on the same protected-cargo rule at the gate and in the
review. Prior to sale the loaded parcel is not spare cargo. After
sale the realised cells and, after purchase, the acquired parcel stay
protected until individually delivered. On a cart waiting for a future
loop show the full two passages again. Do not promise future income.
After a return load the shuttle's landing and storage conditions apply
to the home berth. Use the actual direction, including when a previous
approach just filled the sole available berth.

When the commander stops a signed tape, keep its final receipts open
to inspection in this desk until it closes or a new order is signed.
Clearly mark the order stopped. No further service, cancellation of
the paid flight or permanent personal archive is implied. A changing
leader distance does not constitute a name change. Tab and Shift+Tab
visit the receipt controls. Escape from unsigned review returns
keyboard focus to the editor. A second Escape closes the desk.

## 9. Fleet-scale expeditions

Expeditions consist of individual units, organized, commanded and dispatched as fleets. A single probe is a valid fleet. Individual crew, supplies, inventory, damage and location remain real. The current ship roster, carrier followers, attack array and per-ship programme of §§1–8 are distinct from a persistent selectable formation. Expose all ongoing engagements to the captain under COMBAT §13.

The rules of persistent formations are in FLIGHT §23. Give an independent single hull the ordinary one-member route. Name and review groups, elect a leader, establish explicit joins, splits and succession, keep an agreed course at the slowest effective member's speed, check every range and reserve and refuse a partial launch. Make speed, time, fuel and shortages readable before the order. Include gate capacity, dispersion, legal landing, resupply, existing programme conflicts and separation at combat. Do not teleport members to a rendezvous or share protected cargo. Preserve already-paid movements when the leader is lost. Count firing authority per camp at an engagement, never per player-created formation. Arriving in several groups cannot buy more activations against the same target.

## 10. From an expedition to an exchange of fire

The player can explicitly select a named formation for a direct attack against a contact or a raid over a planet. Keep a distinct option for a single authorized shooter or an ad hoc local strike group. A formation order means every one of that formation's fighting vessels. Show those vessels and identify the remaining logistics vessels as staying out of the attack. Do not silently drop an out-of-range, unstaffed, busy or otherwise ineligible fighting member. Validate the formation's identity, owner, revision and complete fighting membership at commitment. A new review is needed after a change. Giving a local combat command neither disbands nor transfers a formation.

## 11. Independent orders and formation authority

Do not start or resume an independent ship programme for a member of a multi-ship formation. Do not silently cancel a programme when saving a multi-ship formation. Require the player to stop it first. Fail safely on an earlier conflicting programme at its next unpaid operation. A player can still stop it and free the ship. Validate under the existing hull locks. Keep a ship's observed position and existing paid leg. Do not silently mark one ship as independent if its formation is missing from an old client snapshot. See FLIGHT §27.
