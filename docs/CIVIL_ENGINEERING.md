# Civil engineering · O5 and O6

GB §§3, 10, 12, 18, 19.3 and 25, DESIGN_GUIDE §§3.2, 3.3b, 4,
5.1, 6, 13 and 19. Local development only.

## 1. Paying for advanced research

Apply the existing DNA, predecessor and effective government masks on
every payment, including after a change of government. An existing
unlock remains unlocked. Two expensive nodes allow a sequence of deliberate
deliveries. A colony need not have room for the whole bill in its
ready stock. Ordinary unlocks retain their existing one-step semantics.

| Research | Required government | Heavy steel | Fuel cells | Local crystal | Colonizers |
| --- | --- | ---: | ---: | ---: | ---: |
| Terraformer | Civic | 2,000 | 1,500 | 500 | 5 |
| Artificial planet yard | Industrialist | 5,000 | 3,000 | 1,000 | 0 |

The five cores of DG §5.1 are five unencumbered physical colonizers in
that world's store. There is no separate core item and no workshop
requirement (GB §19.3). A colonizer on a ship, sold, committed elsewhere or still on the
line is unavailable. The founding gift counts if still stored. Only
fungible materials receive the current research discount. Use the
existing climate substitution and rounding.

The player can elect to pay the whole remaining cost through the
ordinary unlock or approve a specific delivery. Propose at most the
whole tonnes currently available toward each due line and the whole
items actually present. Never collect additional goods on the strength
of an earlier review. The first accepted delivery fixes the discounted
bill. Reject a changed first quote and a repeated payment against an
obsolete revision. Allow a smaller explicit contribution. All four
counts, including zeroes, must be nonnegative safe integers. A payment
must reduce at least one outstanding line and cannot overpay any line.
Do not start a subscription, reserve a future output, charge shipping,
or transfer goods from another store.

Resolve a delivery in one transaction on the world. The server checks
the actual goods and the remaining balance at the moment of collection.
An incomplete payment confers no technology. The last payment unlocks
the node once. Reject stale, unauthorized, blocked, simultaneous or
duplicate requests without partial debits. Production sees the space
released by a payment immediately. These goods are consumed in place
and cannot be refunded or plundered as stock. Research follows the
world through sale, capture, abandonment and resettlement, exactly as
its technology does. Show that fact at approval and in the manual.
No additional cores for placement, level changes or activation.
Use the normal building bills and paid stages after research.

## 2. One grade of improvement

An active planetary terraformer can initiate a single environmental
cycle on an owned, occupied natural world, from grades F through B.
Require its protocol and a Civic government at launch. Show the next
grade and the change to the actual population cap before consent. A
world already at A, an artificial world or a world that previously
benefited cannot buy an unusable protocol or start another cycle.
A completed protocol and structure still belong to their owners.

[TUNE] Commissioning takes one game day. This duration is independent
of yard construction and worker tick frequency. The cycle costs no
further resources. On the promised date, check the exact world, order,
owner, unchanged starting grade and active machine. Do not apply a
step early. Ignore stale deliveries. Destruction, dismantling, a level
change that puts the site out of service, or loss of the world during
the cycle ends the order. The new owner may start again on a suitable
site if the benefit was never applied. A change of cabinet alone does
not undo authorized work.

On success the permanent marker and new grade appear together.
The order F, E, D, C, B, A matches the existing population table.
Recompute the colony's capacity and rates at the event date. Do not
create residents, refill a deposit, change climate, refresh DNA, change
the founding date or mint another colonizer. Demolition, a subsequent
level, sale, conquest, extinction, or settlement can never reset that
marker. This action never affects other planets.

## 3. Verification

Test prices at each grade, discounts, core identity and the final
bill against the common rules. In development PostgreSQL check two
connections competing for a payment and a launch, refusal after a
masked change, retention after sale, cancellation, destruction, early
and repeated completion, and cap continuity at ×1 and accelerated.
Test a paid world through the player interface including reviewing and
cancelling, approving a specific payment, finishing research, building
or using the terraformer, reading the flight of the gauge, reloading
and inspecting the new grade and capacity. Distinguish career preparation
from play at the controls and keep all fixture changes out of that play.

## 4. Competing deadlines

Under the planet lock, an interruption strictly before the due instant
cancels the order. At or after that instant settle the due cycle on its
own date first, in the same transaction. Enforce this boundary at a
transfer, destruction, upgrade or demolition even if the worker has
not reached the due order yet. A replay of that order then has no
effect. A subsequent nova still removes the world. The activation and
completion clocks are independent of SQL connection wait time.
Sample the live time after taking the required locks. Historical
decisions and simulation events use their explicit effective time.

Validate immediate and partial payments with a declining stock while
one connection waits for another. Both check the amount available at
collection. Show the base bill, discount and agreed total in each
discounted review. After commissioning, refresh near the due instant
and keep the simulation event authoritative. Keep the final reading
visible through reconnection.
