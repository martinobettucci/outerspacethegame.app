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
