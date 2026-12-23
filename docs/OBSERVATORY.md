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
  zero denominator leaves the change unknown.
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
  separating commissions and margins.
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
sink are not owner income. Report missing conversion prices instead of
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
