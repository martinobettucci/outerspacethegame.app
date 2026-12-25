# Population & Employment v2 · detail of application

The rules and numbers are in [DESIGN_GUIDE §3.2-v2](DESIGN_GUIDE.md), the canon
in [GAME_BOOK](GAME_BOOK.md) §10, the measures in
[BALANCE_LOG](BALANCE_LOG.md) Rounds 9 and 14. This document holds only what
those chapters leave to the implementation. All of it is served. Chapters BA,
BB, BC, BD and BD.1 are cited by the code.

## BA. Demographics core

DESIGN_GUIDE §3.2-v2 a, b, c, d, h and i. `bodies.population` is the total.
Children and seniors are stored, actives are derived.

## BB. Universal employment

DESIGN_GUIDE §3.2-v2 e, f, g and l. Outside industry the function of a building
is binary, active or inactive. There is no staffing threshold (decided on
2026-12-24).

## BC. Clinic, statistics and alarms

DESIGN_GUIDE §3.2-v2 h and i, §5.1 for the clinic, GAME_BOOK §10 for the
statistics page. The page shows the pyramid with the people who consume without
working, employment, illness, the factors of natality and the net production
of each resource per day, positive and negative. It gives the projected date
of each death clock.

## BD. Settlers by category, extinction and intel

DESIGN_GUIDE §3.2-v2 b, j, k and l.

- **Embarkation.** The total of settlers aboard equals the sum of the three
  categories. Embarking actives may empty the workforce. Assigned jobs then
  fall pro rata to the remaining actives, and the order is not refused.
  Children and seniors do not alter staffing.
- **Route deaths** [TUNE]. The whole deaths of a trip are apportioned over
  the embarked mix by largest remainder (ties: children, actives, seniors).
  The total and each non-negative cohort are conserved, without randomness.
- **Counters.** `demo_counters.exodus` of the origin records the cohorts at
  embarkation. Route deaths are recorded by category against that origin when
  the trip resolves. Disembarkation erases nothing.
- **Extinction.** One central transition serves every path to zero. It clears
  the owner, the account binding (a starter keeps its own, COMBAT §1), innate
  offers, population clocks, staffing and live population
  fields, and cancels pending population events. It preserves buildings,
  unlocked tech, stocks and deposits. An ownerless planet has a production
  multiplier of 0 even with inherited staffing data. Recolonization resets
  `demo_counters` and starts from the ship's mix with a fresh grace.
- **Intel.** Below telescope tier 3 [TUNE] the counters are absent from the
  answer, not merely redacted.

## BD.1. Last resident (Round 14)

DESIGN_GUIDE §3.2-v2 k defines P at the last resident. Test the 0.999 and 1.000
aggregate limits across three cohorts, total departure, residual after
a partial departure, lost governor, trace mining and the first tick of
a recolonized world. Keep the central transition usable for
a demise, a last sailing and both kinds of world. Never let a sub-person
own an industrial line indefinitely. Keep the accelerated test at the
same logical time as the ordinary test. The age histogram and the
census proofs must distinguish modeled people from employable adults.

### BD.1.1. Conserving one daily total

Round the modeled aggregate once to a milliperson. Distribute this
integer number of thousandths by largest remainders among the
three non-negative cohorts (children, actives, seniors in a tie).
Class floors + residuals must equal the aggregate. Before precision
reduction, decide loss of the last whole resident using BD.1. Expose
whole seats by class for an embark offer separately from the age
histogram. A last sailing needs an explicit confirmation for the
specific world. A change to whether this is the last sailing voids
the approval under lock.
