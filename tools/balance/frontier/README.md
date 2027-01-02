# Frontier and engine study [TUNE]

P0.4 decision support for GAME_BOOK §§19, 22 and 27, DESIGN_GUIDE §§2.2b
and 8.3 and MASTER_PLAN programme D. All scenario values, measurements and
thresholds are **[TUNE]**. This directory has no application entry point.

**Decision summary.** Keep generation tied to admissions. A full year of
intensive play still leaves at least one free world per player globally
in every sampled universe. In small universes a single reachable world can
be the only option for several pilots. The paired tests below separate
that problem from deposits and discoveries.

For the matched engines, prefer **economy** with unchanged signature.
It preserves the empty starter routes. At the same replacement fuel rate,
changing hull and load can make each grade optimal. The final section
derives the switching points from the actual speed and burn.

* [Reproduce the results](#reproduction-tune)
* [Compare populations and access](#frontier-results-tune)
* [Isolate settlement, cargo and scout pressure](#paired-diagnostics-at-day-365-tune)
* [Compare all seven alternatives](#fuel-results-tune)
* [Derive the two fuel thresholds](#why-the-preferred-grade-changes-tune)

## Questions fixed before the campaign

* Is depletion global or local? Hold the founding rolls constant between
  a closed universe and one adding an equal cohort uniformly over a game
  year. Also compare at equal final populations. Use actual participants
  at each observation. Count buildings with no prior strategic observation,
  separately from sites whose coordinates have never been seen.
* Compare the ordinary policy to slow and intensive consumption. Distinguish
  mineable geology, the stock beyond direct settlement range and shortfalls
  at the home. Test the sensitivity of the answer to coordinated probes.
  Preserve finite stocks, birth visibility and the cost of travel.
* Can three small chemistry tables give a real choice without breaking a
  starter's reach? Compare equal supply, natal supply and reachable
  alternatives. Report one-way and return feasibility before comparing time,
  fuel, field wear and a hypothetical signature. Keep the dormant engine
  matrix off and probe and personal controls unchanged. Test dominance both
  with and without a signature effect.
* Use a seeded policy study. Leave paid careers out of the model. Separate
  measurements from recommendations. No live rule changes are made here.

## Reproduction [TUNE]

Run in development from the repository root with Node 24 and the existing
built `@atg/shared` workspace. No package install, application, database,
network, signing secret or real account is used. Point `D` at this directory.
The commands below verify the supplied results without rewriting them.

```bash
D=tools/balance/frontier
set -o pipefail
node --experimental-strip-types "$D/study.test.mjs"
node --experimental-strip-types "$D/frontier.mjs" | cmp - "$D/frontier.json"
node --experimental-strip-types "$D/sensitivity.mjs" | cmp - "$D/sensitivity.json"
node --experimental-strip-types "$D/chemistry.mjs" | cmp - "$D/chemistry.json"
node --experimental-strip-types "$D/results.test.mjs"
```

Each study writes JSON to stdout. The sensitivity run reads the adjacent
`frontier.json`. Both main commands accept an optional positive integer
seed count, e.g. `frontier.mjs 1` for a smoke run. Result assertions use the
full default sample. The first test checks the local compiler output for the
shared rules in use. Revisit any failed guard before interpreting a new run.

## Part A · what the counters mean [TUNE]

**Design.** The seed at zero-based index `i` is `P0.4-frontier-{N}-{i}`.
Each size has 64 distinct draws. Each draw is reused across policies,
dates and admission schedules. The three founding sizes use distinct
streams. The study generates 3,456 histories and 6,912 readings. Dates
within a history and counterfactuals sharing a seed are correlated.

* Closed starts all N on day zero. Steady starts the same N and requests
  another N at a constant rate over 365 days. The cumulative request count
  is rounded to the nearest integer, halves up.
* Matched starts N/2, requests N/2 uniformly by the observation date, then
  stops. This is a separate run per horizon, useful to compare the same
  target population with different account ages. The final arrival counts.
* A failed centre after 512 draws leaves no player or assets. There is one
  request per identity, without automatic retries. `planned` counts requests
  including founders. `present` describes successful admissions. Every
  per-player value divides by actual players **within** the realization,
  then takes the arithmetic mean across seeds. P10 and P90 are nearest-rank
  seed outcomes. These bands describe model dispersion, never player survey
  confidence. The raw integer index follows `columns` in each file.
* The four headline measures are free eligible planets (including any in
  the establishment queue), remaining deposit tonnes on every natural
  planet, positive-stock fuel stars of any type, and individual abandoned
  buildings unseen at strategic detail by **any** Sovereign so far.
  `ruinSites` counts their worlds. `neverLocated` counts buildings on worlds
  whose coordinates have never even been sighted. An observed ruin can be
  unknown to most players. An inspected site is never made new again.
* `virginT` covers only still-free colonizable worlds. `usableT` removes
  every non-Nox seam on poison from global geology, before tech, distance
  or diplomacy restrictions. `dryOre` is a fraction of starter **worlds**.
  Fuel units, cargo, ruins' leftover supplies, trace production, artificial
  platforms, dumps and wrecks are outside the deposit balance. The junk
  service handles transfers, destruction and recycling, so counting that
  material a second time as unmined would create fictitious geology.
  Black holes have no harvest and no nova. No stock gauge is proposed.

### Generator and actions [TUNE]

`rules.mjs` imports the built shared rules, pure server rolls and production
rates. The two service files provide numeric constants as text only.
`pockets.mjs` ports the position loop of `gen/spawn.ts` with insertion order
as the deterministic order of owned anchors, synthetic pilot IDs and an
independent study input for pocket luck. This cannot reproduce SQL ordering
or private account rolls. Each new player gets the actual starter/wild
draw, a natal S star, and the actual bonus lottery including the live
pre-admission centroid, small-universe fallback, eight attempts, companion
star chance, richness, deposits and ruins. The ship isolation, old-star and
future-star exclusions and chart footprint follow O6.26. At admission
the simulated L2 probes have completed their previous daily move. Rig and
winch positions are interpolated, as are colony transports. Only stopped
ordinary hulls project sight. There are no signal mirrors in this fleet.

| Assumed activity | Late | Mixed | Intensive |
| --- | ---: | ---: | ---: |
| First order, game age | 225 | 49 with probability 5/12, else 225 | 49 |
| Repeat, days | 225 | 180 | 60 |
| Civil M tank upgrade | none | none | L3 from age 120 |
| Telescope L1 / L2 / L3 at local ages | 7 / 90 / 240 | 3 / 30 / 90 | 2 / 14 / 30 |
| First L2 scout / interval | 90 / 120 | 45 / 60 | 20 / 20 |
| Staffed lines at ages 2 / 14 / 60 / 120 | 1 / 1 / 2 / 2 | 1 / 2 / 3 / 3 | 1 / 3 / 4 / 5 |
| Run percentage | 25 | 50 | 100 |
| Natal rigs / first use / interval | 1 / 60 / 30 | 1 / 30 / 14 | 4 / 15 / 8 |
| Separate Nox shuttle interval | 120 | 60 | 30 |

The early order and slower alternative bracket the earned openings and
delayed expansion in Balance Rounds 12–15. The small returning sample
motivates a scenario. It does not estimate a launch probability or remove
real account-age gates. Each day settles due events, upgrades telescopes,
admits arrivals, flies scouts, then issues new orders. The nearest eligible,
in-sight, unreserved world is sought from a base at least 14 days old.
Priority is seeded. A laden Civil M carries one colonizer and one tonne of
water, with room for at least 211 passengers. Ownership changes on the day
boundary after the quoted flight and 72 hours of establishment. Reservation
is an optimistic coordination assumption. A miss means there was no target
for that order. The ship, crew, reserve stocks and staffing are assumed
available. No decision uses private resource totals to route an expedition.

The reach diagnostic is deliberately more generous. It grants perfect
charts and a full ship at every base regardless of age. Exclude reserved
destinations. Count unique targets, players without any target, and a
maximum one-to-one assignment for three direct flights. The Civil M reaches
148.15 pc with both slots occupied. The Civil L with L3 fuel reaches
509.09 pc, or 718.72 pc with enhanced plotting, trim and netting. These
are single-leg tests. No gate, carrier, ally, chain of refills or future
colonization is credited. The far lottery starts at 800 pc **from its own
pocket**. A different pocket may be much nearer.

The extraction envelope uses real rates for one active line per seam at
most. It assumes ready offtake, an empty store, suitable staff and
population 350 / 600 / 1,100 / 1,800 across the four stages. Building levels
are 1 / 1 / 2 / 3, with the local crystal tech ceiling, governance, available
tiles and exact fractional exhaustion enforced. Output priority is ore,
carbon, silicon, local crystal, hydrogen, oxygen, then catalogue order.
This is pressure on seams. It omits construction financing, labor competition
and full population simulation. A dedicated Cargo S may lift up to three
tonnes of Nox in six-hour pulls within its loaded return budget.

An empty matching Cargo S with a rig takes 35 pc to the 5 pc working
offset. Gross withdrawal is 16.875 u/day, net tank gain 16.675. A 25%
launch fill leaves 6.25 u on arrival. The tank fills in 3.223 days, the
sortie takes 6.140 days. Demand or transfers take the 36.25 u surplus
between trips. Repairs and provisioning are assumed between cycles. At
5 pc the rig itself causes zero proximity damage. An unshielded hull still
takes field wear. Gross debit ends at full tank. Stars outside the scheduled
natal routes keep their full stock. The separate probe scoop follows
`scoopProbeFuel`, which has no rig stock debit. A simulated stellar
exhaustion would halt this model before creating unsupported nova outcomes.

The smallest S stock is 2,500,000 u. Even without travel, tank stops,
maintenance or damage, exhausting it by rig alone in a year would need
at least 58 continuously operating rigs at the 120 u/day contact rate,
or 406 at the 16.875 u/day working offset. These are optimistic lower
bounds on the labor needed for coordinated depletion. The contact rate
also costs 80 HP/day of proximity damage. This study prices neither
deliberate sabotage nor a fleet concentrated on one vulnerable star.

L2 scouts start with the actual birth fraction, fly to the natal star,
scoop, then sweep on successive seeded bearings. They fly at most one leg
per day, detour to nearby visible free worlds beyond the home telescope
limit and park at a 10% reserve until idle drain consumes it. Intensive
scouts can also detour to unused visible stars below 60% fuel while HP
permits. Only their own prior visits guide the detours. The 260 pc moving
footprint locates bodies. A stop within 60 pc, L3 telescope coverage or
ownership resolves buildings. No scientific bonus, trade in charts, raid,
extinction or paid world supply is simulated. The sensitivity file varies
the order schedule, optional cargo and probe launches one at a time.

### Frontier results [TUNE]

**At the same population.** Each entry is closed / steady admissions to
the same final N, under the mixed schedule. Start half of the second
cohort at day zero. Admit the other half evenly by each date in an
independent run. Use the same seed index in both columns. This panel
conditions on successful admission of the full roster. The two missing
pairs at N = 200, day 365, are indices 13 and 49. All observations,
including those failures, remain in `frontier.json`.

| N | Day | Pairs | Free worlds | Unmined T | Stars | Unseen buildings |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 30 | 64 | 3.605 / 3.605 | 714,081 / 714,264 | 2.127 / 2.125 | 2.258 / 2.259 |
| 10 | 90 | 64 | 3.186 / 3.314 | 712,794 / 716,270 | 2.127 / 2.131 | 2.163 / 2.211 |
| 10 | 180 | 64 | 3.186 / 3.255 | 707,688 / 729,775 | 2.127 / 2.148 | 2.086 / 2.184 |
| 10 | 365 | 64 | 2.248 / 2.578 | 693,412 / 721,437 | 2.127 / 2.145 | 2.042 / 2.203 |
| 50 | 30 | 64 | 3.591 / 3.591 | 724,513 / 730,013 | 2.118 / 2.124 | 2.166 / 2.181 |
| 50 | 90 | 64 | 3.181 / 3.308 | 723,221 / 697,218 | 2.118 / 2.089 | 1.863 / 1.930 |
| 50 | 180 | 64 | 3.181 / 3.243 | 718,096 / 685,374 | 2.118 / 2.082 | 1.773 / 1.850 |
| 50 | 365 | 64 | 2.246 / 2.577 | 703,847 / 676,152 | 2.118 / 2.086 | 1.718 / 1.833 |
| 200 | 30 | 64 | 3.605 / 3.605 | 591,477 / 595,062 | 1.996 / 2.011 | 1.811 / 1.828 |
| 200 | 90 | 64 | 3.192 / 3.317 | 590,189 / 596,323 | 1.996 / 2.013 | 1.096 / 1.451 |
| 200 | 180 | 64 | 3.192 / 3.255 | 585,088 / 595,154 | 1.996 / 2.009 | 1.003 / 1.348 |
| 200 | 365 | 62 | 2.227 / 2.570 | 570,456 / 586,676 | 1.997 / 2.015 | 0.944 / 1.307 |

**With the same founders.** Here and below steady means adding up to N
more pilots during the year. Values are per player at day 365 except
for present headcount, dry starter ore fraction, total mass fraction
remaining, and missed order fraction. “Free T” is geology on unowned
colonizable worlds only. N denotes the founding population.

| N | Activity | Admissions | Present | Free worlds | Unmined T | Free T | Stars | Unseen buildings | Dry ore | T left | Missed |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | late | closed | 10.00 | 2.608 | 708,001 | 563,674 | 2.127 | 2.086 | 32.2% | 99.1% | 0.3% |
| 10 | late | steady | 20.00 | 2.921 | 723,639 | 585,836 | 2.115 | 2.137 | 20.4% | 99.4% | 0.6% |
| 10 | mixed | closed | 10.00 | 2.248 | 693,412 | 545,679 | 2.127 | 2.042 | 58.8% | 96.9% | 4.4% |
| 10 | mixed | steady | 20.00 | 2.566 | 731,327 | 583,777 | 2.138 | 2.186 | 40.9% | 98.0% | 3.7% |
| 10 | intensive | closed | 10.00 | 1.764 | 656,057 | 523,984 | 2.127 | 1.861 | 94.0% | 91.5% | 69.3% |
| 10 | intensive | steady | 20.00 | 1.867 | 696,756 | 546,944 | 2.132 | 1.971 | 67.9% | 94.2% | 58.5% |
| 50 | late | closed | 50.00 | 2.598 | 718,395 | 571,821 | 2.118 | 1.773 | 32.1% | 99.1% | 0.7% |
| 50 | late | steady | 100.00 | 2.918 | 631,777 | 505,559 | 2.026 | 1.591 | 19.6% | 99.3% | 0.6% |
| 50 | mixed | closed | 50.00 | 2.246 | 703,847 | 555,584 | 2.118 | 1.718 | 59.2% | 97.1% | 4.8% |
| 50 | mixed | steady | 100.00 | 2.572 | 623,221 | 490,809 | 2.038 | 1.563 | 41.4% | 97.7% | 3.7% |
| 50 | intensive | closed | 50.00 | 1.616 | 665,563 | 506,652 | 2.118 | 1.009 | 94.6% | 91.7% | 67.1% |
| 50 | intensive | steady | 100.00 | 1.729 | 593,106 | 434,957 | 2.015 | 0.954 | 69.1% | 93.3% | 56.8% |
| 200 | late | closed | 200.00 | 2.608 | 585,384 | 450,327 | 1.996 | 1.003 | 33.3% | 98.9% | 0.3% |
| 200 | late | steady | 400.00 | 2.926 | 575,519 | 454,410 | 1.991 | 1.147 | 19.9% | 99.3% | 0.3% |
| 200 | mixed | closed | 200.00 | 2.225 | 570,851 | 426,848 | 1.996 | 0.943 | 60.5% | 96.5% | 2.4% |
| 200 | mixed | steady | 399.16 | 2.564 | 568,237 | 436,088 | 1.998 | 1.051 | 41.6% | 97.5% | 2.0% |
| 200 | intensive | closed | 200.00 | 1.246 | 529,241 | 310,373 | 1.996 | 0.165 | 94.0% | 89.4% | 60.6% |
| 200 | intensive | steady | 311.66 | 1.279 | 523,953 | 303,099 | 1.975 | 0.289 | 84.1% | 90.6% | 55.8% |

Mixed, day 365, P10–P90 across universes. Per-player tonnes can fall as
new players arrive even when aggregate mass rises. Older and newer
pockets draw different enrichment distributions at the owned-world
centroid threshold. The closed comparison holds geology fixed.

| N | Admissions | Free worlds | Unmined T | Stars | Unseen buildings |
| ---: | --- | ---: | ---: | ---: | ---: |
| 10 | closed | 1.800–2.600 | 516,302–888,187 | 1.800–2.500 | 1.500–2.600 |
| 10 | steady | 2.350–2.850 | 579,345–893,048 | 1.950–2.350 | 1.600–2.600 |
| 50 | closed | 2.060–2.500 | 611,876–798,588 | 1.960–2.240 | 1.380–2.040 |
| 50 | steady | 2.440–2.720 | 557,424–694,047 | 1.940–2.140 | 1.380–1.770 |
| 200 | closed | 2.145–2.305 | 530,645–618,496 | 1.935–2.070 | 0.835–1.060 |
| 200 | steady | 2.510–2.624 | 539,024–597,124 | 1.945–2.055 | 0.973–1.135 |

To separate undiscovered structures from location and local geology,
the next table retains near wild planets, all usable tonnes as defined
above, tonnes on all starters, unseen buildings on never-located planets
and uninspected ruin sites, each per Sovereign. The last two columns
are the shares of buildings identified and starter geology remaining.

| N | Admissions | Near | Usable T | Starter T | Never located | Sites | Inspected | Starter T left |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | closed | 0.470 | 638,367 | 22,665 | 1.917 | 1.205 | 9.7% | 57.9% |
| 10 | steady | 0.770 | 668,545 | 26,817 | 2.089 | 1.280 | 7.8% | 70.1% |
| 50 | closed | 0.473 | 647,046 | 22,248 | 1.579 | 0.975 | 20.8% | 58.0% |
| 50 | steady | 0.797 | 573,038 | 26,847 | 1.442 | 1.024 | 19.6% | 70.4% |
| 200 | closed | 0.489 | 524,944 | 21,758 | 0.808 | 0.637 | 48.0% | 57.8% |
| 200 | steady | 0.813 | 523,162 | 26,551 | 0.920 | 0.750 | 42.1% | 70.3% |

**Can every Sovereign reach another distinct world now?** “None” is
the fraction of pilots without even one unreserved target at that
range. “Match” is the maximum share who could each have a separate
destination. “Zero” counts complete universes out of 64 with no matched
destination even at the fitted range. These are geometric ceilings.

| N | Activity | Admissions | Present | M none | M match | L none | L match | Fitted none | Fitted match | Zero |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | mixed | closed | 10.00 | 41.3% | 46.9% | 0.6% | 52.3% | 0.2% | 58.6% | 0 |
| 10 | mixed | steady | 20.00 | 29.8% | 61.7% | 0.1% | 82.0% | 0.0% | 87.1% | 0 |
| 10 | intensive | closed | 10.00 | 100.0% | 0.0% | 95.2% | 4.1% | 75.0% | 10.6% | 25 |
| 10 | intensive | steady | 20.00 | 96.0% | 2.7% | 74.5% | 8.1% | 48.4% | 14.5% | 3 |
| 50 | mixed | closed | 50.00 | 34.2% | 51.7% | 0.0% | 69.6% | 0.0% | 80.5% | 0 |
| 50 | mixed | steady | 100.00 | 22.3% | 67.7% | 0.0% | 96.7% | 0.0% | 99.4% | 0 |
| 50 | intensive | closed | 50.00 | 100.0% | 0.0% | 84.4% | 9.3% | 55.7% | 20.3% | 0 |
| 50 | intensive | steady | 100.00 | 93.1% | 5.6% | 54.7% | 17.0% | 29.1% | 25.2% | 0 |
| 200 | mixed | closed | 200.00 | 20.5% | 67.6% | 0.0% | 97.8% | 0.0% | 100.0% | 0 |
| 200 | mixed | steady | 399.16 | 13.8% | 78.2% | 0.0% | 100.0% | 0.0% | 100.0% | 0 |
| 200 | intensive | closed | 200.00 | 99.4% | 0.6% | 84.2% | 12.5% | 67.2% | 22.1% | 0 |
| 200 | intensive | steady | 311.66 | 97.3% | 2.5% | 76.7% | 16.4% | 61.9% | 25.9% | 0 |

Even the worst observed per-player stock among all 6,912 primary readings
was 1.095 free worlds. In the intensive 10-founder closed cases there
were 25 universes without a single fitted destination. Counting visible
targets twice would overstate what those fleets could do. A new distant
region would not put a planet inside the reach of a stranded colony.

### Paired diagnostics at day 365 [TUNE]

Each cell shows base / changed at fixed seeds across 768 additional
histories. `frequentOrders` starts every mixed pilot at 49 days and tries
again every 60. `colonizerOnly` changes the mixed Civil M manifest by
leaving the optional tonne of water at home. The regular sealed seed
stock, crew supplies, settlers and colonizer remain. Its direct range
becomes 177.78 pc. Both the orders and the M matching use that load.
More successful earlier departures can leave fewer places a year later.
`noProbes` suppresses the intensive scout launches, with every other
schedule unchanged. Failures are cumulative rejected requests per universe.

| Change | N | Admissions | Worlds | Buildings | M match | Fitted match | Missed | Failures |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| frequentOrders | 10 | closed | 2.248 / 1.778 | 2.042 / 2.042 | 46.9% / 0.0% | 58.6% / 11.9% | 4.4% / 69.6% | 0.000 / 0.000 |
| frequentOrders | 50 | closed | 2.246 / 1.699 | 1.718 / 1.718 | 51.7% / 0.0% | 80.5% / 26.7% | 4.8% / 68.5% | 0.000 / 0.000 |
| frequentOrders | 200 | closed | 2.225 / 1.433 | 0.943 / 0.943 | 67.6% / 0.1% | 100.0% / 36.1% | 2.4% / 63.8% | 0.000 / 0.000 |
| colonizerOnly | 10 | closed | 2.248 / 2.233 | 2.042 / 2.042 | 46.9% / 45.3% | 58.6% / 57.0% | 4.4% / 3.4% | 0.000 / 0.000 |
| colonizerOnly | 50 | closed | 2.246 / 2.219 | 1.718 / 1.718 | 51.7% / 51.2% | 80.5% / 77.9% | 4.8% / 2.9% | 0.000 / 0.000 |
| colonizerOnly | 200 | closed | 2.225 / 2.209 | 0.943 / 0.943 | 67.6% / 71.4% | 100.0% / 100.0% | 2.4% / 1.2% | 0.000 / 0.000 |
| noProbes | 10 | closed | 1.764 / 1.764 | 1.861 / 2.195 | 0.0% / 0.0% | 10.6% / 10.6% | 69.3% / 69.3% | 0.000 / 0.000 |
| noProbes | 10 | steady | 1.867 / 1.871 | 1.971 / 2.189 | 2.7% / 2.4% | 14.5% / 17.2% | 58.5% / 58.5% | 0.000 / 0.000 |
| noProbes | 50 | closed | 1.616 / 1.616 | 1.009 / 1.912 | 0.0% / 0.0% | 20.3% / 20.3% | 67.1% / 67.1% | 0.000 / 0.000 |
| noProbes | 50 | steady | 1.729 / 1.756 | 0.954 / 1.656 | 5.6% / 5.5% | 25.2% / 32.0% | 56.8% / 56.8% | 0.000 / 0.000 |
| noProbes | 200 | closed | 1.246 / 1.246 | 0.165 / 1.048 | 0.6% / 0.6% | 22.1% / 22.1% | 60.6% / 60.6% | 0.000 / 0.000 |
| noProbes | 200 | steady | 1.279 / 1.556 | 0.289 / 1.132 | 2.5% / 9.7% | 25.9% / 45.2% | 55.8% / 51.8% | 88.344 / 0.000 |

In the mixed 200-founder steady cohorts, 54 of 12,800 arrivals fail
(0.42%, 28 of 64 histories). The intensive schedule loses 5,654
(44.17%, all 64 histories). The latter has 300–323 total players at
P10–P90. Restoring every admission in the no-probe case isolates the
impact of scout traffic **in this model**. It does not estimate a live
registration failure rate. A separate count of bonus skips in the mixed
case gives 91 out of 51,097 candidates including founders. This is a
different event from a failed pocket centre. Every existing world and
star remains subject to the same finite-stock and position rules.

## Part B · interpreting a quote [TUNE]

`chemistry.json` contains all fit inputs and the coefficient tables. The
four numbers per fuel multiply speed on both legs, propulsion units per
parsec, unshielded stellar transit HP loss per day and the observer's scan
radius against this target. Each row is a proposed typed-engine choice.
An installed engine is fixed. Cross-grade loading stays forbidden. Probes
and personal ships keep their own rules. The personal control measures
kinematics only, with destination permissions assumed.

The 15 courses include a natal trip, the 54.41 and 178.65 pc balance-log
legs, the 150–240 pc neighbour band, a crew exhaustion edge, and the
660 / 800 / 1,400 / 4,000 pc exploration limits. Fits cover empty, birth
fill, armor L2, one tonne and full holds when distinct, combined L3 refits,
and a powered gravity sling at a star. Minimum crews take full ordinary
provisions. The starter neighbour check instead uses the original 2 T
reserves. `flightDrive`, `fuelAndStores` and `returnPassage` price each leg.
Fuel may reach zero at arrival. A crew must have positive time remaining.
A standard return has the same load, ordinary speed, and no pickup. Star
field time uses the exact segment chord in one S field, the HP floor and
fixed sling charge. Clear space also represents effective shielding. Hover,
launch wear, landings, combat, junk and hazards receive no chemistry change.

Grid row `j`, fuel index `f` maps to `results[set].raw[3*j+f]`. Use `fields`
to decode it. Display values round to six decimals after all feasibility and
dominance tests. A null crew margin means no crew bill. Infeasible quotes
are retained for diagnosis. One-way Pareto comparisons require at least
two available grades and one viable leg. A sole feasible grade wins by
feasibility. Otherwise strict dominance needs no worse time, burn or HP
and a strict gain on at least one. The signature sensitivity adds time
inside an ordinary 20 pc scanner on a central and a grazing pass, with
lateral offsets 0 and 19.8 pc. These are geometric exposure proxies.
Visibility rules, lock chances and combat events are outside this study.

A home begins with one natal chemistry. Local availability is an optimistic
ceiling for a fleet with the right engines, launch stock, tooling and
staff. Add each grade seen by a home L1 telescope that a 25%-filled L3
probe can scoop and bring back with a positive balance. Foreign residue
is preserved at the scoop. A receiving ship must be idle in open space
within 1 pc of the tanker. At 260 pc, up to 57 u of the desired fuel reach
the home vicinity before the 20 u/hour transfer and idle consumption.
Buying or building a matching engine, stocking a yard, docking and getting
a clear transfer are separate costs. Local scores apply each observed
supply mask to the same grid. They are conditional comparisons, never a
prediction of traffic. Neighbour cases instead use actual paired distances
to the nearest other Sovereign's starter, one natal grade, a full initial
tank from the natal grant, an empty return and a hypothetical matching
seller able to refill. Neither friendship nor trade is guaranteed.

For a second ranking, one day of matching Cargo S rig production is valued
as one day underway. Minimize outbound days plus burn divided by net yield
at 5, 5.5 or 6 pc. Compare only choices with multiple feasible grades.
This sensitivity omits transport, prices, repairing and parallel activity.
`economy` is a follow-up to `diagonal` after observing how seldom gas won
on elapsed time plus rig time. The difference is 0.2 percentage points of
gas burn. The estimate gives no evidence about actual player preferences.

### Fuel results [TUNE]

Each coefficient cell gives **speed · burn · field wear rate · signature**. Each slash
triple elsewhere is **cold / hot / gas**.

| Table | Cold | Hot | Gas |
| --- | --- | --- | --- |
| current | 1 · 1 · 1 · 1 | 1 · 1 · 1 · 1 | 1 · 1 · 1 · 1 |
| split | 0.98 · 0.96 · 0.97 · 0.97 | 1.04 · 1.04 · 1.05 · 1.04 | 1 · 1 · 1 · 1 |
| roles | 1 · 1 · 0.97 · 0.96 | 1.03 · 1.02 · 1.02 · 1.03 | 1 · 0.97 · 1.03 · 1.01 |
| reserve | 1 · 0.98 · 1.02 · 1.01 | 1.02 · 1 · 1.02 · 1.02 | 1.01 · 0.99 · 0.97 · 0.98 |
| diagonal | 1 · 0.98 · 1.02 · 1 | 1.02 · 1 · 1.02 · 1 | 1.01 · 0.99 · 0.97 · 1 |
| economy | 1 · 0.98 · 1.02 · 1 | 1.02 · 1 · 1.02 · 1 | 1.01 · 0.988 · 0.97 · 1 |
| redline | 1 · 1 · 0.99 · 0.98 | 1.03 · 0.99 · 1.01 · 1.02 | 1.01 · 1 · 0.99 · 1 |
| flat | 1 · 1 · 0.99 · 0.98 | 1.03 · 0.99 · 1.01 · 1.02 | 1.01 · 1 · 1 · 1 |

The grid has 1,605 typed cases and 120 neutral controls, each priced for
three grades in eight tables, or 41,400 quotes. The following comparison
separates the equal-supply grid from actual paired starter geometry.
“Strict” counts wins against **another feasible** grade on all ordinary
axes together. “+ sight” adds both exposure axes. The last four columns
are trips among 16,640 home ports, independent of the grid. A return
requires prior delivery plus enough fuel and survival to get home.

| Table | ≥2 feasible | Sole feasible | Strict | + sight | Empty lost | 1 T lost | 1 T gained | Back |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| current | 884 | 0/0/0 | 0/0/0 | 0/0/0 | 0 | 0 | 0 | 5263 |
| split | 884 | 8/4/0 | 0/0/0 | 0/0/0 | 42 | 216 | 154 | 5236 |
| roles | 884 | 0/4/4 | 0/0/7 | 0/0/0 | 22 | 78 | 103 | 5267 |
| reserve | 888 | 2/2/0 | 0/0/0 | 0/0/0 | 0 | 0 | 122 | 5301 |
| diagonal | 888 | 2/2/0 | 0/0/0 | 0/0/0 | 0 | 0 | 122 | 5301 |
| economy | 888 | 2/2/0 | 0/0/0 | 0/0/0 | 0 | 0 | 131 | 5304 |
| redline | 886 | 0/4/0 | 0/401/0 | 0/0/0 | 0 | 0 | 31 | 5272 |
| flat | 886 | 0/4/0 | 0/886/0 | 0/0/0 | 0 | 0 | 31 | 5272 |

**Supply.** At birth the pilot has no competing fuel in the grant. Across
the three sizes, natal star counts are 5,614 / 5,620 / 5,406. Including
bonus stars gives 11,418 / 11,248 / 11,023. The local tanker ceiling offers
each grade at 14,552 / 14,518 / 14,310 homes. “Same peer” counts nearest
foreign starter routes whose natal grades match. The pooled result weights
homes, so the largest universes contribute most.

| N | Homes | Natal | One grade | Two grades | All three | All share | Same peer |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 640 | 215/201/224 | 79 | 335 | 226 | 35.3% | 205 |
| 50 | 3200 | 1063/1080/1057 | 174 | 1353 | 1673 | 52.3% | 1096 |
| 200 | 12800 | 4336/4339/4125 | 263 | 3820 | 8717 | 68.1% | 4320 |

**Recommended table `economy`.** No grade wins every viable comparison.
Even with local masks, all 32,678 / 32,586 / 7,088 strict one-way wins
among 14,375,520 comparable home–case pairs come from being the only
feasible choice. In contrast, without signature weighting `flat` gives hot
12,752,810 wins in as many local opportunities. Its 1.01 wear rate divided
by 1.03 speed beats even nominally gentler 0.99 cold over the same field.
The signature sensitivity suppresses that verdict by changing information
exposure. Keeping the sensor footprint fixed avoids relying on that change.

| Hull | Cases | Current out | Current back | Economy out | Economy back |
| --- | ---: | ---: | ---: | ---: | ---: |
| combat_s | 135 | 28 | 9 | 28/32/30 | 9/9/9 |
| combat_m | 135 | 73 | 45 | 73/73/73 | 45/45/45 |
| combat_l | 195 | 129 | 93 | 129/129/129 | 97/93/95 |
| cargo_s | 195 | 110 | 62 | 110/110/110 | 62/62/62 |
| cargo_m | 195 | 110 | 62 | 110/110/110 | 62/62/62 |
| cargo_l | 195 | 125 | 81 | 125/125/125 | 81/81/81 |
| civil_s | 165 | 87 | 49 | 87/87/87 | 49/49/49 |
| civil_m | 195 | 99 | 57 | 103/99/101 | 57/57/57 |
| civil_l | 195 | 123 | 77 | 123/123/123 | 79/77/79 |

A 178.65 pc laden Cargo S with one tonne costs 52.106 u and 7.836 days
today. The proposed costs are 51.064 / 52.106 / 51.481 u and
7.836 / 7.682 / 7.758 days. Crossing one complete unshielded S diameter on
that leg costs 7.158 / 7.018 / 6.740 HP. None of these loads can return
unchanged without a refill. At 60 pc the empty Combat S currently arrives
exactly at its crew limit and fails. Hot and gas cross in time. Fuel
alone would miss this change.

**Time plus procurement.** Equal-supply counts use 888 cases. Local shares
use 14,303,168 home–case pairs with at least two feasible choices. Both
margin columns give median game minutes between the two best grades.

| Rig pc | Net u/day | Equal wins | Gap | Local win shares | Gap |
| --- | ---: | ---: | ---: | ---: | ---: |
| 5 | 16.675 | 0/668/220 | 12.43 | 1.4% / 68.5% / 30.1% | 15.50 |
| 5.5 | 11.51875 | 155/357/376 | 7.97 | 20.0% / 36.5% / 43.5% | 10.91 |
| 6 | 7.3 | 607/42/239 | 14.04 | 63.1% / 5.3% / 31.6% | 22.75 |

At 5 / 5.5 / 6 pc, gas won only 2 / 2 / 0 of the same 888 cases under
`diagonal`. Reducing its burn multiplier from 0.990 to 0.988 gives gas
a use on ordinary lanes. No single margin in either supply model exceeds
a normal 24-hour yard change. Existing stocks, parallel production, the
Industrialist exception and repeated journeys can all outweigh it.
Treat chemistry as a fleet-planning choice when ordering new ships.

### Why the preferred grade changes [TUNE]

There is a check independent of the number of short and long cases in
the grid. Take the pre-chemistry speed `v` in pc/day, burn `b` in u/pc,
and net production `q` in u/day. For a fixed distance `d`, a speed
multiplier `s` and burn multiplier `m`, divide travel plus replacement
time by the original travel time.

```text
(d / (v × s) + d × b × m / q) / (d / v) = 1/s + m × x
x = v × b / q
```

With all three grades feasible at the same net production rate, `economy`
selects hot below x = 0.80890, gas from there to 1.23762 and cold above
that, with ties at equality before rounding. For `diagonal` the gas
interval is only 0.97069–0.99010. The extra 0.2 percentage points of gas
economy widen the interval. These boundaries predict every one of the
884 fully viable triples at each of the three yields in both tables.
Distance still matters for fuel and crew eligibility.

At 100 pc on a clear route with replacement fuel from a 5.5 pc rig,
the scores below are in game days. All three empty or full manifests
also permit an unassisted same-load return.

| Fit | Baseline v × b, u/day | Cold | Hot | Gas | Minimum |
| --- | ---: | ---: | ---: | ---: | --- |
| Cargo S empty | 6.0000 | 6.2936 | 6.2553 | 6.2697 | Hot |
| Cargo L empty | 12.5000 | 20.6348 | 20.6558 | 20.6226 | Gas |
| Cargo L full | 15.9375 | 27.7170 | 27.8118 | 27.7307 | Cold |

The score values only travel and replacement time. A different local
price, an unavailable fuel, an interception or a repair budget can
change the practical choice.
