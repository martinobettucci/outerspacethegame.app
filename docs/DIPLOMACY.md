<!-- @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 | docs/SCHEMA.md §160 -->
<!-- @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/SCHEMA.md §153 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 -->
# Diplomacy · the Silence and the people beyond it

O3 design contract. See [the backlog](BACKLOG.md#O3),
[the canon](GAME_BOOK.md) §§4–6, 9, 11–14, 20–23 and
[the mechanics guide](DESIGN_GUIDE.md) §§4, 5.1, 6, 8.6–8.7, 9, 15.
Numbers marked [TUNE] require play verification. The game clock drives
flight, maintenance, deployment and combat. Real time drives social limits
and banner grace. Every change uses the authenticated Sovereign and the
current state on the server. An open conversation confers no command rights.

## 1. First contact

A visible owned planet, a foreign hull under observation or a visible
affiliation can receive a hail. A faction hail addresses the minter through
a member's visible world. The server verifies visibility again at send
time. It never issues a galaxy-wide player directory or reveals the
minter's location. The target label records what was hailed. Only the
recipient may answer or dismiss. One unanswered hail per sender and
recipient keeps the signal usable. On answer the original canonical pair
channel opens or reopens. Later answers reuse it. Silence, dismissal and
membership in a group never create that pair. The channel survives political
changes. Plain text messages have a 2,000-character limit and the latest
100 appear in chronological order. A notice in the cockpit reports pending
hails, including outside Comms.

A live public announcement (EXCHANGE §13) also accepts a hail. Its ID
addresses only its author. A ban on either side or hostilities prevent
both sending and opening this contact. The ordinary allowance, pending
pair and reply rules apply. The ping carries a copy of the announcement,
quoted in the pair channel on reply, with no free message before consent.

Each account gets 20 free hails per rolling real day and 2 standing
shares [TUNE]. One planet view and one instrument can thus be shared on
first contact. Each active diplomatic district level adds 10 hails and
2 shares. Each extra Diplomat on a world adds the same, up to three
governors on that world. The writer locks the sender to serialize quota
checks. A reduction in capacity preserves existing agreements and blocks
new ones until enough slots become free. Revocation is always possible.
Each named guest pass on a private gate uses one of those same slots
(DG §5.1). Opening a route releases the private passes for reuse.

Neutral ground hosts independent mediation rooms. A Sovereign with
Diplomatic governance opens a named room and invites contacts. A
non-contact docked at the neutral world can also join a local table.
Guests choose to join or leave. Only participants see the transcript.
The host can remove a guest or close the table. The server rechecks the
world's owner, diplomacy and exclusion policy on each use. A room cannot
be used to create pair channels. A change of owner closes the old rooms.

## 2. Banners and charters

A proposed charter has an owner, an owned seat with active faction HQ,
a name (3–40 characters), a short insignia (2–5 letters or digits), a
crest and a plain-text charter up to 2,000 characters [TUNE]. The HQ
assembles the founders while the existing ping-back network establishes
their identities. The proposer invites contacts. Each participant consents
personally and can withdraw. The owner ratifies after **at least three**
distinct free founders have consented, counting the minter. Recheck the
seat, funds, consents, membership and unique name and insignia while
locked. Charge 500 fuel cells from the HQ world exactly once, or star-fuel for
the missing cells (EXCHANGE §11.7), and establish
one permanent, non-fungible database identity. No currency, external mint
or remote debit is involved. Support for large groups must not dilute the
minimum founding quorum.

Only the minter names or removes moderators and edits the public charter.
The owner and moderators can invite contacts, cancel invitations and
exclude or readmit ordinary members. A moderator cannot demote, replace or
ban the owner or a peer. A member can resign. The minter stays with their
charter. A player belongs to at most one active faction. Invitations never
override refusal, a ban or another membership. Losing the founding world
does not transfer the faction to its buyer. The charter remains player lore
with no parser for tribute, punishment or commands.

Current membership appears alongside known players and planets. A
departing or banned member leaves a visibly retired banner for 24 real hours
[TUNE], replaced by any new membership. Grace is display only. All rights
are recalculated on departure. A faction's internal channel permits only
current members to post and read. Join, ban, leave and role transitions
are atomic. Foreign observers can inspect the insignia and charter through
visible worlds without receiving a private roster or a historical feed.

## 3. Shared charts and reports

Only a pair channel permits a standing grant. It belongs to its sender,
recipient, world and kind. **Planet** adds that one world to the recipient's
chart and exposes read-only strategic intel (tier 3 [TUNE]). **Telescope**
adds just that active instrument's circle, including the source's
scientific bonus. Use the same distances, cap, target filtering and
projection as ordinary observations. Shared sources cannot be republished
as the recipient's own equipment. Remove the authority on revocation,
sale, extinction or conquest. A disconnected telescope stops contributing
until active. Neither share discloses a private inventory, operational
settings or owner controls. The recipient retains any separately earned
knowledge. A planet grant plus active alliance permits a hovering visitor
to browse public warehouse stock [DG §6]. A telescope alone does not.

A Sovereign who has personally obtained deep sight can send a dated copy
of the projected scan to a contact, or offer it for a positive quantity of
one fungible resource at an owned world. A free copy needs no cargo.
Offers reveal the target label, berth, time and price before payment. Only
the recipient may buy. Lock and recheck the offer, port, seller, buyer,
trade permission, docked buyer hull, local stock and payment before moving
buyer cargo into seller stock. Star-fuel may pay the missing part at the
rates of that port (EXCHANGE §11.7). Deliveries may overfill storage, which
brakes production under DG §3.3b. Record any protected-asset transfer,
then deliver the stored report once. Cancel or decline an unaccepted offer.
No live rights attach to a delivered copy. Reopening a report shows what
was known at that moment even after the sky changes. Record the original
projection, never raw world rows, seeds or an unearned live tier.

## 4. Gates, landing and allied facilities

An ally is a current faction peer or an explicit whitelist entry for this
world. The owner's blacklist or bilateral hostilities take precedence.
The owner can name a contact, visitor or observed neighbour without
exposing a global directory. Personal ships can fly or traverse to owned
or allied planets. Only the owner's docked avatar lends a governing voice.
The gate owner can make a route private to named contacts. Empty private
lists are closed. Both current endpoint owners retain access. For every
other ship the route checks admission before charging the posted toll
from local cargo. No permit waives a toll.

A stop on a free flight (FLIGHT §29) gives no right to land. Each planet
owner can post a separate toll in a good, or remove it. It starts off.
The owner's ships are exempt. Each visiting hull in flight pays once per
stop, even in a formation. The right follows the ship for that stay.
An unpaid toll lapses if the world disappears, changes hands or withdraws
its price. A new price after withdrawal or a new ruler applies only to later stops. A captain can always
refuse and return to the start of the leg free of tolls. Fuel, compulsory
stops on the way back and the risks of flight still apply.

The owner chooses **self**, **friends** (allies), **neighbours** or
**everyone** per spaceport. Existing explicit public ports remain open.
Neighbour means a direct flight from a nearby planet, up to 260 pc
[TUNE, the first telescope's reach]. Record the actual origin on launch.
A waypoint, an interrupted course or a gate exit cannot invent a home.
Several active ports contribute their most permissive rule. Neutral ground
admits Cargo and Civil visitors without prior contact unless blacklisted.
Personal craft retain their own/ally limit. Combat-S can land outside
ports, subject to the sanctuary rule. Every visiting combat hull needs
explicit owner clearance inside a sanctuary. Normal hull size, dwell and
eviction apply. Owner reservations protect the smallest docks first.
Additional allied reservations exclude ordinary visitors. Project
availability for a prospective visitor using the same feasibility checks
as admission, including pending outbound warehouse deployments.

The owner configures repair service, guest parking and allied garrison
access on each world. Posted prices (EXCHANGE §12) never grant access.
A visitor pays for the points ordered, including when a new crew takes
out a bought hull. A stored hull can buy its crew supplies before launch.
A priced berth is optional on departure from storage. The hull can launch
straight into orbit after the usual checks and delay. Guest parking also requires an active opted-in
warehouse and a free slot of the exact size there. It never consumes the
free planetary buffer. Ground and space vehicles count against the same
balances. Entry releases crew to its owner. Only a ship's owner can crew
or retrieve it. Departure remains possible after losing ally status, or
after a local purchase, subject to a free dock, installation, escrow and
siege guards. Complete the crew while in the foreign warehouse before
requesting deployment (see [flight](FLIGHT.md)). A seller's crew stays
with the seller. A buyer can assign their own free operators on site
even after a ban or war. At home the dock can also receive an uncrewed
craft. A parked craft cannot confer access to the host's other
depot contents. Ship and ground ownership changes on conquest follow
the separate plunder contract.

War declared by either party or first hostile fire suspends mutual rights.
Both parties must agree to restore peace. The right to negotiate survives.
Any loss of alliance rechecks foreign installed units immediately. Ground
combat owns the 72 game-hour impound, siege pause, return capacity and
dockside escrow. A declination, truce or appeal cannot bypass those locks.

A beacon transponder that its captain has turned on shows the ship, its
position and its route to the captains who share an open channel with them,
and with the enhanced model to their faction. Hostilities or a ban between
the two close the view. It grants no right to land and no command
(GEAR_CATALOG §1, DAT §14.135).

## 5. Governance

Use the effective governor list and the canonical intersection for unlocks.
Count the owner's parked avatar as the existing temporary voice. Cap each
archetype at three for stat benefits. Permanent-only sanctuary eligibility
remains separate. These [TUNE] factors apply at one, two and three voices.
Never multiply them by a character's stat roll.

| Branch | Effect |
|---|---|
| Industrialist | Durations ×0.75 / 0.60 / 0.50. Instant retool once per 24 game hours. No increase to continuous batches. |
| Civic | Illness decay ×2 / 2.5 / 3. Settler risk ×1/2 / 1/3 / 1/4 at each qualifying endpoint. Landing wear waived. |
| Scientific | Intel at most one tier higher. Extra voices give 5% each off unlocks inside the 50% research cap. |
| Diplomatic | Neutral ground and local tables, then +10 hails and +2 shares per extra voice. |
| Mercantile | Innate hospitality subject to its mask. Daily market limit ×1 / 1.5 / 2. |
| Militarist | Unit interval ×1 / 0.85 / 0.75. Production and conquest authority retain the military mask. |

Landing wear is 1% of hull maximum per landing [TUNE] with a floor of
one HP for this toll. The civic waiver is boolean. Gyro stabilizers halve
the toll, the enhanced model leaves a quarter of it (GEAR_CATALOG §1).
Personal craft remain invulnerable. Landing, repair and departure reconcile lazy rates at the
event boundary.

Research applies the strongest active centre (10% per level) and the
best scientist at work, governing or aboard a docked ship of the owner
(the percentage of their draw), multiplying their remaining
prices by the extra Scientific governor factor. Cap the total reduction
at 50% and round the resource cost up once to the stock ledger's 0.01 T.
Use that same bundle for affordability, preview and payment. Placement
and operating costs remain unchanged.

## 6. Interface, migration and evidence

Comms keeps the two-pane hail and conversation flow. Keyboard tabs expose
tables, banners, chart sharing and access policies. Use named gestures,
visible consequences, readable seals, dated records and a local action
to resolve each empty state. Edit one subject at a time. Confirm sensitive
changes in context. A refusal keeps the draft intact. New controls on
the chart and in the colony lead back to the same authority. The matching
Player Codex uses live shared constants and reveals no hidden affiliation.

The tables are in [SCHEMA](SCHEMA.md) §§043–044 and the order of application
in [PROD_MIGRATIONS](PROD_MIGRATIONS.md). Both migrations are additive and
preserve pair messages, stock and vehicle ownership. Ownership changes
invalidate earlier local permissions at the database boundary. The API and the
worker start together. There is no new secret or network service. Back up
before rollout. Roll back the binaries together and preserve social data for
recovery. Never drop live records to undo an application change.

Use unit tests for quota arithmetic, governance stacks, neighbour and port
eligibility, reservations, banner status and live Codex bindings. Use real
development database tests for direct refusals, founding quorum, double
ratification, role changes, revocation, stale ownership, visibility limits,
locality, escrow, conservation, war and eviction. Use the real seed and
home-screen login for keyboard and mouse journeys through first contact,
message reply, invitations, sharing, rejection and withdrawal, policy
edits, grants and a revisit after refresh. Inspect desktop and 1280 × 800
captures with long names, no data, errors, focus and reduced motion.
Technical fixtures do not qualify as a played journey.

## 7. Local career demonstrations

These are fictional accounts in **separate, newly migrated localhost
development databases**, one per career, under [O6.1](OVERHAUL.md#o61-local-career-demonstrations).
Use the standard development universe seed. The local sign-in password
for this roster is `OrbitStage-47`. Keep the test endpoints disabled.
Prepare one host first so the next ordinary starter is within the natural
neighbour band. Reject a populated database, a non-loopback connection
or any database without the `atg_dev_proof_` prefix.

| Career | Display name | Fictional sign-in | Host | Required facilities |
|---|---|---|---|---|
| Diplomacy | Meridian | `embassy-1123@atg.local` | Kaxa | Telescope, port, warehouse, workshop, diplomatic district and faction HQ |
| Diplomacy | Northwatch | `embassy-north@atg.local` | Nulath | New starter |
| Diplomacy | Southwatch | `embassy-south@atg.local` | Vexam | New starter |
| Combat | Battalion | `combat-1288@atg.local` | Velix | Telescope, port, warehouse, shipyard and military district |
| Commerce | Portmaster | `exchange-176@atg.local` | Zemi | Port, warehouse, upgraded market and workshop |
| Flight | Wayfinder | `flight-2628@atg.local` | Ornev | Port, shipyard, farm, waterworks and refinery |
| Diplomacy, `court` stage | Eastwatch | `embassy-east@atg.local` | Rykes | New starter outside the future faction |
| Sanctuary | Harbourmaster | `haven-27847@atg.local` | Umliv, Karir | Diplomatic district level 3 with a seated Diplomat, port, warehouse, market, shipyard |
| Sanctuary | Longreach | `voyager-8482@atg.local` | Dravos | New starter with a docked freighter, two tonnes of ore and a bought fighter |

Select ordinary twelve-tile starters whose generated technology supports
the intended careers. The preparation uses the registration clock from
[Flight §5](FLIGHT.md#5-starter-viability), ordinary colony commands and
the same scheduled events as live development play. Record the start and
end of the simulated career. Keep the game clock monotonic. Mines pay for
industry including trace resources, the smelter makes steel, the refinery
makes cells and actual labour, food, water and storage constrain output.
Unlock and build the facilities through the normal queues. Check final
stocks and facilities through the owner view. Missing resources or
failed commands must fail preparation visibly. There are no artificial
stock, technology, role, access or crew grants. The preparation service
has no public route.

For the embassy start with a paid headquarters and enough saved fuel
cells to ratify. Both other Sovereigns start without a channel, faction
or special privileges. Start the played journey from home on each screen.
Hail both worlds, answer, converse, convene a table, use the invitation
and refusal controls, share and revoke charts, set a port policy, then
sign and pay for a charter through the interface. Check moderation,
membership loss, negotiation during war and consent to peace. Revisit
after a refresh. Preserve screenshots and video separately from technical
tests of the database and simulation.

The `sanctuary` career covers 360 days and needs `TIME_SCALE=1`: recruits stay bound to an account for sixty real days and the founding world for forty-five. The owner keeps a second world, which pays for recruits in oxygen, hydrogen, silicon and carbon until a governor-grade Diplomat and three other recruits have joined. One pod in forty-three holds such a Diplomat. The world can pay for more than three hundred before the last useful day. The visitor flies in, buys the fighter and a crew member at a fixed price, then takes the fighter to the hover band. Play it within two days: the fighters carry two days of supplies. At `TIME_SCALE=1440`, play the `commerce` career within thirty minutes, because a visitor leaves the dock after thirty game days.

## 8. Solo opening benchmark

Under [O6.2](OVERHAUL.md#o62-global-development-clock-and-balance)
measure a fresh Civic start against [DG §19](DESIGN_GUIDE.md#19-balance-targets).
Use the same isolated development safeguards as §7, with one fresh database
per run. The opening programme uses one ordinary Civic Sovereign and one
ordinary Mercantile neighbour. Use `opening-N@atg.local` and
`outpost-N@atg.local` with the fictional local password in §7. N is
`ATG_OPENING_INDEX`, a non-negative integer, zero when absent. Compare
consecutive indices at `TIME_SCALE=1` and `TIME_SCALE=3600`. Keep every
result, including unfavourable pocket geometry, natural bonus worlds,
an unsuitable destination or a blocked launch. Demonstration accounts
from §7 play no part here.

Start the historical service clock equally far back in game time at both
speeds. Advance it only through the usual event dispatcher. Keep the
registration, anti-abuse and human communications rules. Issue a normal
hail from the first paid telescope. Assume the neighbour answers as soon
as it arrives. Send a starter hauler with a real cargo to the actual
neighbour. Pay for available supplies at their posted hospitality price,
using only an observed destination and a physically present ship. Record
any obstacle and elapsed game time to first channel and exchange. Separate
the elapsed simulation time from the actual wall-clock time of the
database benchmark. A nearby sale with an instant reply is a lower bound
on a live human encounter.

Independently, use local resources to work towards the first settlement.
The neighbour cannot fund construction, supply crew or move stock to the
home world. Use lawful extraction, staffing, research, manufacture and
construction. Try the free colonizer and Civil M route, using only
available crew and settlers. Include the earliest lawful alternative if
a required condition is absent. Measure readiness, actual service
refusals and any unattempted steps separately. Record the observed gap
against the 45–60 game day target, including the account-age rule on pod
recruitment. Continue through useful industrial milestones beyond the
target if necessary. Track stock, people, survival and job coverage during
the journey. Any balance change requires a separate proposal, followed by
a replay of the same scenarios. This is technical service evidence. The
keyboard and mouse campaign runs separately.

## 9. Ratification and revocation

An invitation, a charter signature and entry into a ratified faction
have different effects. Require the phase seen by the signer for consent
and withdrawal. A charter ratified during that review requires a fresh
decision. Never turn a withdrawn signature into a resignation, even if a
stale request is replayed. UUID spelling cannot distinguish contacts.
Only a retired invitation can be replaced by an invitation. Banned,
pending, signed and active relationships need their own transitions.

Serialize room access with admission, bans, departure, embargoes and
war. For a paid report serialize buyer and seller with declarations and
the first hostile action, rechecking after any wait for its ship and
before payment. If revocation completed first, return no message or
paid reading, write no message, take no cargo and pay no one. If the
sale completed first, the authorized copy remains the buyer’s.

Keep each outstanding chart offer reachable regardless of the volume of
newer messages or reports. Support stepping back through the signed-in
observer’s archived copies and decisions, without duplicates on timestamp
ties. Refresh the latest receipts separately from older history. Revoking
a share still prevents future readings.
