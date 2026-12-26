# Economic and campaign observations

## 1. Collection

O6, P7. DESIGN_GUIDE §19. The question and units of each monitor are
defined in BALANCE_LOG. Count only successful world events, at their
effective game time, once under retries. A rejection or rollback
carries no economic effect. Keep evidence scoped to its universe.
Observe distinct transactions at settlement. Preserve the difference
between destruction, transfer and movement into escrow. Supply and
population observations are coherent snapshots, including holds and
escrows whenever the census includes them. Do not invent historical
stocks during catch-up. Keep private details on the server. No player
can infer an unseen world, co-ordinate, battle, cargo or appointment
from the observatory.

## 2. Measures

* M1. Deposits from paid-world registrations by resource and change in
  the ratio of circulating cells to residents. A missing baseline or a
  zero denominator leaves the change unknown. The regulator of
  purchased worlds reads this measure over its own thirty game days
  (O5.20, DAT §14.108).
* M2. Report the ratio of observed piracy and hauling returns per day
  for comparable exposures. Use equivalent prices and declared costs.
  Exclude unmatched episodes from the comparison, reporting their count.
* M3. First delivery to orbital deployment in game days and active
  refinery-days. Separate the three-to-five-world cohort.
* M4. Among settled auctions with one distinct bidder, count sales at
  the reserve.
* M5. Record time under escrow and returns before plunder. Avoid
  counting the same interval twice.
* M6. Count foundry output and destruction by class. A moved article
  is still in circulation.
* M7. Report committed attack value against fortified defense once per
  engagement. Separate report recipients from the engagement itself.
* M8. Compare the cost of six heavy turrets with hub income per day,
  separating commissions and margins. House fees of the Exchange are
  commissions.
* M9. Count pod openings, deaths and governor appointments by period.
* M10. Measure time stored at allied warehouses over total hull storage
  time, including open intervals clipped to the observation period.
* M11. Attribute hospitality by trading pair and fuel kind, retaining
  the distinctions between innate, posted, manual and pooled volume.
* M12. Show appointment shares and flag a dominant type above half
  of the recorded appointments.

## 3. Reproducibility

Use half-open windows and explicit denominators, distinguish missing
observations from measured zero, deterministic ties and additive counts
from ratios. Include sample sizes, time bounds, open cases, unknown
amounts, missing start times and exclusions. Compare ordinary and
accelerated histories, duplicate events, partial periods and missing
series. Respect development isolation. No real purchases or live
chain interactions. Publish conclusions and any tuning separately in
BALANCE_LOG.

## 4. Authoritative economic journal

O6.17. Capture facts in the existing command or event transaction. One
database is one universe. Use a private database identifier and retain
the effective wall-clock millisecond and global speed on each fact.
Within a constant-speed campaign convert differences from the observation
origin to game milliseconds before computing any durations. Refuse to
splice periods taken at different speeds into a single campaign. For
like-for-like comparisons use two independent databases with matched
seeds. Use a single read-only, repeatable snapshot to prepare a report.
No player API, customer identifiers, locations, raw event bodies or
universe seed in the report. Keep private server references for grouping
only. A report names its window, clock speed and revision.

Create append-only facts for paid settlements, material deliveries,
equipment production and losses, service starts and stops, cargo sales,
payouts on tolls and completed transfers. Use domain identifiers where
available. A repeated event with the same effect must not add another
receipt. Do not lose evidence when a market, store or party disappears.
A reserved item leaving a listing through a sale is neither newly
minted nor destroyed. Separate an actual plunder return from expiration,
cancellation and settlement.

For intervals track a single explicit current state per subject from
the observation boundary. Emit a transition when effective activity,
ownership or host changes. Start clocks for previously existing assets
only when first observed. Distinguish the census instant from the date
of a pending worker event. Report missing exposure rather than
reconstructing a former berth from today's diplomacy. Mark historical
coverage that began after a requested window as partial.

### 4.1. Comparability

The M1 denominator is the sum of residents on active worlds for the
same stock census. Include the pools, warehouses, holds and escrow
already included by the global census. A missing census at either
boundary is unknown. Show register injections independently. M2 needs
net profit and a time exposure for each role in a comparable trade
corridor. Do not substitute booty tonnage, headline sale volumes or
the duration of an attack for net daily profit. Keep trips with costs
or price bases missing visible as excluded. M3 counts working
refineries in the actual empire during assembly, not planned levels.
M4 distinguishes auction outcomes from fixed prices. M5 includes
ineligible and open time separately.

For M6 a single destroyed item leaves circulation once, even when it
was first ejected as loot. For M7 use the actual forces committed at
the start of the engagement and one declared cost basis on both sides.
Missing price components remain visible. For M8 keep the costs of
building six turrets separate from the owner’s receipts. Fees to a
sink are not owner income. Record each house fee of the Exchange
(BOURSE §2) once, with the trade, premium or exercise that credits its
title. A later default on that title does not erase the receipt. These
fees are neither bargains nor reference prices, and M11 ignores them.
Report missing conversion prices instead of
equating different commodities. M9/M12 appointments are per successful
assignment. M10 payments and ship movements are distinct. M11 records
both legs of a completed bargain, with their own resource identifiers,
irrespective of whether the visitor or a standing order signed it.

Provide a reproducible local report in development. Preserve missing
rates, numerators, denominators, counts and exclusions as data. Separate
opening-cohort experiments from the universe's historical observations.
Exercise the intake, privacy constraints and output through an actual
trade, production, storage interval, combat and government events as
well as service-level tests.

## 5. Reading a development report

Revision 079.2 uses game milliseconds and a half-open observation
window. Only the closing census may occupy the upper bound. The
private command is described in README. In a historical demonstration
the first recorded game date can precede the installation time. The
duration and raw counts describe the available sample. Whole-window
personnel and equipment estimates then explicitly have a coverage gap.
A window beginning at installation can include a settling event even
if it refers to an asset created earlier.

1. M1 uses pools, escrow, warehouses, planetary and ship stores, with
   residents from the same census query. Never interpolate a missing
   count or divide by a zero starting ratio.
2. M2 compares directed approaches with observed settlements. Use the
   latest independent, direct exchange against fuel cells strictly
   before departure. Use median rates for simultaneous prints. The
   survival locker pools food types, so use the last observed direct
   food rate for mixed rations. Costs include the amounts given in
   trade, each tank actually drawn, transit rations and witnessed
   loitering through the last receipt. Exclude an interruption to the
   waiting clocks, an unpriced article, a mixed role, a change of
   control, a missing destination or the absence of a comparable route.
   A gate breaks the approach. A confirmed sole aggressor collecting
   its own single-source wreck may count the recovery. Mixing wrecks
   cannot assign all the junk to that aggressor. A confirmed attack
   without a recovery can count as zero on the next departure. A
   boarding with an unpriced captured ship is not a measured profit.
   This is the observed contribution from an approach, before fixed
   costs. It cannot establish the return on a fleet without observations
   of both roles in the same corridors.
3. M3 sums concurrent refinery time only during actual work on a
   habitat. Distinguish that sum from elapsed construction time and
   from the union of active periods. The cohort uses empire size at
   launch. Earlier instalments establish the origin of a project, but
   do not count as deliveries made in a later window.
4. M4 keeps prices from fixed settlements separately. Count only sold
   timed lots with one distinct bidder in the reserve-rate denominator.
5. M5 uses eligible article-time on display or held for a sale. Record
   time outside the observed eligible interval and the disposition at
   closure. Distinguish restitution before a plunder draw from a refund.
6. M6 distinguishes all fittings, weapon-foundry output, voluntary
   dismantling and physical losses. M7 takes the first committed force
   at an engagement, including fitted equipment with known build costs
   and actual defending units. The basis on both sides is replacement
   value at known exchange rates in millionths of a fuel-cell tonne.
   Keep raids without a fortified line separate.
7. M8 values commissions, margins and the materials of six heavy
   turrets separately. The owner’s receipts require exchange rates
   available before that transaction. Never expose a port identifier.
   Revision 079.2 carries the house fees of the Exchange and their count.
   A fee credited while no Sovereign was observed on the place is
   counted apart and is not hub income. Fees settled before this
   revision were not observed and are not reconstructed.
8. M9 counts openings, deaths and appointments separately. M10
   integrates allied custody over physically occupied ship-time.
   M11 groups both sides of actual trades and removes individual
   identifiers before grouping articles. M12 uses appointments, not
   the current set of governors. A majority of one appointment is
   observable and provides no evidence of a stable preference.
