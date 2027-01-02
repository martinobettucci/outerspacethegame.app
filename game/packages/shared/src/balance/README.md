# Balance rounds · opening, equipment, combat and spot delivery

24 December 2026 · Development simulation · Source baseline `5cde54e6c8ff286c7ea8eecc8dab6bf37ec0e07d`

**A late intact parcel can cost the seller just its bond.** With 1 T of ore still aboard at D7 and an empty depot, the model of the server settlement removes 0.9 T of creditors' rights. The seller still receives the payment and can recover the entire parcel at destination. Applying the recovered goods to unpaid principal first eliminates the seller's advantage in all 1,001 free-stock tests. This is a shared-rule simulation of the server branches, pending an integrated replay.

**W9f shipped in July. Its checkbox was still open at this revision.** The current rules expose three equipment problems worth a new decision. An immediate one-hour primer charge accelerates an entire 300 pc leg, both ore hopper grades add zero junk on every current hold, and a 24-space hold discards 20 T of the electrolysis batch. The proposed cargo expansion would change the last two findings if the collection service uses the enlarged capacity.

**A starter can survive ten days and still fail to expand.** All 1,024 reserve-policy homes survived, with 31.674 natural deaths and 10.662 births per home on average. All launched probes at D0.25. The granted Cargo S is present at D0. No career completed a paid hull or owned a second colony by D10. A paid Cargo S took a median 37.5 days in a separate build order. By D90, 630 owned a second temperate world. Their median of D54.83 misses the D30–45 target. A specific research-first sequence strands 152 homes before their first mine, even after a pad refund.

**The spot book conserves goods in the tested settlements. Its incentives still matter.** A trader can save on freight by defaulting, inflict losses on other holders by losing a parcel, move a last price for free through small reciprocal fills, or protect stock with a cooperating counterparty. One unequal-size round trip transfers 50 mT of water to the house owner at an unchanged displayed price. The other player pays the entire 50 mT.

[Decisions](#1-decisions-in-priority-order) · [Replay](#2-scope-and-reproducibility) · [Starters](#3-starter-colonies) · [W9f](#4-w9f-and-current-accessories) · [Combat](#5-combat-fits) · [Bourse](#6-bourse-incentives) · [Monitoring](#7-what-to-monitor-after-integration)

## 1. Decisions in priority order

These are proposals for the integrator. The ordering weighs irreversible player harm, economic exposure and confidence in the evidence. No live constant, save or order was changed. The proposed guards require a product decision. The controls marked “keep” explain which plausible numerical fixes failed.

| Rank | Current rule or value | Proposal for review | Measured effect | Cost or risk |
| ---: | --- | --- | --- | --- |
| 1 | Intact overdue freight can revert to the seller after an unfunded replacement at D7 | Track the exact principal written off per parcel and former holder. On recovery pay those claims before the seller | With 1 T and zero free stock, late advantage 900 → 0 mT. Positive gains fall from 900 to 0 across 1,001 free-stock levels | Requires explicit priority under BOURSE §5. Preserve fully funded replacements, netted goods and true losses. Replay the server path before a rule change |
| 2 | No ore earmark before the first mine. Placement costs 8 T | Reserve 8 T while there is no local mine or replacement income. Show the purchase it postpones | After the maximum pad refund, 152 → 0 local traps on 1,024 seeds and 317 → 0 on 2,048 new seeds | In the stress sequence 398 purchases would be delayed in the first cohort. Allow choosing an explicit alternative source |
| 3 | New executed remote liens can cover 100% of stock and survive conquest | Keep the siege refusal on new orders. Trial a 50% binding ceiling for threatened stock before siege | On 110 T of ore, ordinary plunder 27.5 T falls to 0 under a full lien. A 50% ceiling restores 13.75 T and a refused new order leaves 27.5 T at risk | The current owner-set share can be raised. A compulsory ceiling would constrain honest commerce. An earlier lien can outlast occupation by six days |
| 4 | 25 bp rounded down on each receipt. Last price is the maker limit | Keep 25 bp, carry fractional fees by recipient, place and resource. Show effective executed quantities alongside the price | A 10 T reciprocal cycle in 100 mT slices pays 0 → 50 mT **per resource** to an outside house. At 5,000 micros the same print can still buy 50 or 100 mT of quote for 10 T base | Persistent remainders need atomic updates. House collusion and half-up price rounding survive fee carry |
| 5 | Seven days from trade, with 24 h available for carrier loading | Show feasibility before accepting an order. Trial ten days on long direct routes, keeping seven as a comparison | For 1 T, immediately feasible lanes rise 10 → 56 of 91. For 3 T they rise 0 → 11. After the loading window the change is 0 → 56 and 0 → 11 | Longer liens extend shelter and inventory lock. Even ten days cannot remedy a fuel deficit or make default more expensive than shipping |
| 6 | Control spends any affordable non-food, non-water, non-cell resource on crew | Refill first and exclude propulsion, oxygen and hydrogen from hiring. Offer carbon as an alternative payment when ore runs out | Ownership 585 → 630, including 47 recovered departures and two lost to unpaid hiring. On new seeds 1,091 → 1,195. Separate surplus-steel and carbon policy gave 632 in cohort one | The added carbon policy costs about 0.91 median day. The experiment uses a declared census, so market composition matters |
| 7 | Primer gives ×1.5 speed at departure for a nominal 3× or 4.5× charge window | Preserve the multipliers and integrate ordinary speed after expiry | Cargo L, 300 pc and one hour charging, standard total 20.042 → 29.979 d against 30 d bare. At 160 h charging both models give 26.667 d | Requires consistent ETA, interception, rerouting and depletion edges. Do not silently change existing trips |
| 8 | Collection uses raw capacity ≤24 against a 30 T cap. Vat outputs need 44 spaces | Apply one effective hold definition with O2.28. Show clipped output before commitment. Keep 24 h cooldown pending larger holds | Existing hopper gain 0 in 51 cases. With 48 spaces, collector alone 30 T, hopper 45 T, enhanced 48 T. Vat loss 20 → 0 T on that hull | Large holds expand hauling and salvage. The separate 16 h / 12 h cooldown experiment would also raise turnover, so avoid stacking the changes |
| 9 | Natural starter ore deposit, minimum observed 1,205 T among the unpaid programme cases | If independent local expansion is required, trial a 1,375 T starter deposit floor. Keep all extraction costs and rates | Nine unpaid stops → 0 on 1,024, 23 → 0 on 2,048 new seeds. Effective ownership +5 and +16. A 1,400 T floor adds no further wins in cohort one | Adds 1,072 T and 2,566 T underground across the respective cohorts. It weakens scarcity and still misses the time target |
| 10 | Bond 10% of remote principal | Compare 20% for risky remote freight, with an explicit buyer loss preview | On the same 4,096 loss draws, impaired cases 922 → 830 and write-offs 90,251.294 → 71,443.125 T | Nearly doubles collateral. It cannot cover a total loss alone or correct the delivery incentive |
| 11 | Three days of **current** vital use | Keep the current floor and show a 1% growth cushion for the tested L1 case. Recompute before locking | In the growing temperate example, three-day water margin −2.322 → +6.678 mT. Four full days gave +283.678 mT | No universal growth guarantee. Recheck births, climate and all food grades rather than relying on one fixed uplift |

**Keep the medium air batteries at 30 / 39 / 48 for now.** A 10% rise won only two extra equal-pilot focused matches yet killed ten more freighters. **Keep the Civil M invoice of 110 T light steel for this review.** Reducing it to 90 T moves median ownership to D52.82, still seven days past the upper target. These controls do not establish an optimum.

## 2. Scope and reproducibility

The runner uses the repository's shared TypeScript rules. The production cross-check imports only the pure roll and production modules from the server. It creates no sector, database, account or worker. These results have the status of reproducible simulation. The historical played campaigns remain separately recorded in `docs/BALANCE_LOG.md`.

| Experiment | Exact input | Repetitions and clocks |
| --- | --- | --- |
| Opening | Universe `balance-round-v1`, player `captain-i`, i = 0…1,023 | Six paired policies at ×1 and ×3600. Two more fresh-account policies at both speeds. Seven sensitivities and the separate Cargo S build at ×1 |
| Holdout | Same stream construction, i = 1,024…3,071, excluded from threshold selection | Control, reserve, 1,375 T floor on affected rolls and the research-first stress, ×1 |
| Accessories | All installable items from `GEAR`, all nine hulls, every integer distance 150…240 pc | Enumerated, no random draws. Separate O2.28 preview |
| Combat | Three sizes, three equipment marks, shared observation on/off, both attack directions | Stationary contacts at ×1 and ×3600. Each order resolves on a shared simultaneous volley |
| Bourse | `SeededStream('balance-spot-v1', 'parcel-loss')` | 4,096 paired draws at each of four collateral levels. All 1,001 free balances for one intact overdue parcel. Fixed-price, deadline and cover cases are enumerated |

From the repository root **after integration**, with the existing workspace dependencies and Node 24, run the following. All simulator output goes to stdout.

```sh
(cd game && corepack pnpm --filter @atg/shared build)
(cd game && corepack pnpm --filter @atg/shared test)
node game/packages/shared/src/balance/runRounds.mjs all
node game/packages/shared/src/balance/checkStarterParity.mjs 1024
node tools/balance/gear_v1_sim.mjs
```

The complete output from Node 24.20.0 was 806,793 bytes including the final newline. Its SHA-256 was `5b5208ecfac4d02273624e101d0f2068f5a451d4f783251d50316f46f1b82fce`.

For smaller reproductions use `runRounds.mjs accessories`, `starter 256`, `holdout 2048`, `combat`, `discovery 500` or `bourse 4096`. The command below prints one full decision history including each six-hour shift. Omitted resource keys have zero stock. Orders and receipts distinguish a refused launch from a failed research or recruitment invoice.

```sh
node game/packages/shared/src/balance/runRounds.mjs trace 46 control 1 returning
node game/packages/shared/src/balance/runRounds.mjs trace 46 reserve 3600 returning
node game/packages/shared/src/balance/runRounds.mjs trace 6 reserve 3600 fresh
node game/packages/shared/src/balance/runRounds.mjs trace 53 reserve 1 returning
```

## 3. Starter colonies

### Preparation and observations

Each career models one ordinary starter with two wild planets, one existing neighbour and a first accepted pocket position. No reroll, extra starting planet, distant bonus, market subsidy or secret luck draw. The named streams are `pocket:captain-i` under the universe seed, `starter-roll` under `balance-round-v1:starter:captain-i`, `star-roll` under the corresponding `:star:` seed, and `planet-roll` under `:wild:captain-i:0` and `:1`. Production uses the actual deposits, a parked Civic Sovereign, local tech availability, construction and research bills, storage brake, staffing, daily ageing and population limits. The starting pyramid is 64 children, 191 active adults and 95 seniors. The separate Cargo S comes with a bound pilot, provisions and an empty tank.

The simulator mirrors the grant vector and spawn draw order from `server/src/gen/spawn.ts`. Fuel stock is 150 units matching the star. The other grants use one common multiplier uniformly distributed from 1 to 1.3, rounded by resource. The parity check compares each generated starter's size, quality, tiles and seven deposits, the star fuel and both wild climates against `gen/rolls.ts`. Each six-hour production decision is compared to `sim/production.ts::computeRates`, including food and water draws. It is a rate comparison at decision boundaries. Across the 6,144 openings this covered 955,398 shifts and 7,057,017 comparisons of stock rates, with a maximum absolute discrepancy of 7.106 × 10⁻¹⁵ or less. The event queue, command eligibility, fleet wear and intermediate server updates are outside that comparison.

For the active industrial opening, place telescope, pad and five mines. Build and launch the L1 probe on completion, survey wild index zero and attempt one loaded freighter departure. Advance the ore mine to L3 before the first smelter, except in the early variant. Use trace mining for absent uranium or lithium. Retire temporary mines with the paid L1 refund, open housing if available, then a crystal extractor, refinery, port and yard. Orders wait until the entire invoice is available. This conservative policy reserves working inputs at each decision and serializes construction after the initial placements. These careers pay each construction at the order, the rule in force when they were played. Round 57 measures the payment along the way.

The first paid Civil M carries the earned colonizer after the programme and port conditions are met. Pay for three recruits. Account eligibility is 45 **game** days at every clock speed, with a ten-pod daily cap. For each hire use `podPrices` on a controlled outside stock of 1,000 T **of each resource** plus the home's remaining stocks. Reprice after purchases. Each simulated NPC uses `pod:captain-i:j`, starting at j = 1, under the universe seed. Only pilots reduce travel risk. The reference keeps 100 people at home, embarks 211 for a required 200 survivors and selects the nearest temperate wild. At departure the policy knows the local destinations. The date of the first probe trip is measured independently. This home reserve and climate restriction are policy choices. Ownership occurs three days after eligible landfall.

### First ten game days

The reference is the reserve opening. Population, staffing and vacancies are per-home means. Deaths and births are cumulative per home and can be fractional under the population rules. Vacancies are the gap to rounded 70% staffing targets on active sites. The last three columns use the lowest family stocks and highest storage fraction over the whole cohort on that day.

| Day | Population | Natural deaths | Births | Staffed | Vacancies | Food min T | Water min T | Max fill |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 346.83 | 3.167 | 0.000 | 158.0 | 0.0 | 31.71 | 31.71 | 41.8% |
| 2 | 343.67 | 6.334 | 0.000 | 189.0 | 53.0 | 31.43 | 31.43 | 46.0% |
| 3 | 340.50 | 9.502 | 0.000 | 173.7 | 26.8 | 31.15 | 31.15 | 44.8% |
| 4 | 337.33 | 12.670 | 0.000 | 158.0 | 0.0 | 30.87 | 30.87 | 42.0% |
| 5 | 334.16 | 15.838 | 0.000 | 158.0 | 0.0 | 30.59 | 30.59 | 42.0% |
| 6 | 330.99 | 19.007 | 0.000 | 172.4 | 72.3 | 30.31 | 30.31 | 45.6% |
| 7 | 327.83 | 22.175 | 0.000 | 183.4 | 149.6 | 30.04 | 30.04 | 44.2% |
| 8 | 325.91 | 25.343 | 1.255 | 185.5 | 148.9 | 29.77 | 29.77 | 41.6% |
| 9 | 327.33 | 28.509 | 5.835 | 185.3 | 148.5 | 29.50 | 29.50 | 45.2% |
| 10 | 328.99 | 31.674 | 10.662 | 184.9 | 142.2 | 29.23 | 29.23 | 48.9% |

All 10,240 reference observations had zero famine, illness and unemployment deaths and zero extinction. Grace covers this interval. At D10 the median population is 328.823, spanning 318.327–333.907. Housing opened on 964 worlds. The 60 without that research explain why survival alone does not ensure the future boarding reserve.

| Opening | Residents | Births | Natural deaths | Staffed | Food min T | Water min T | First local lock | Extinct |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| idle | 318.33 | 0.000 | 31.674 | 0.0 | 29.23 | 29.23 | 0 | 0 |
| life | 411.86 | 93.559 | 31.703 | 195.6 | 49.50 | 43.40 | 0 | 0 |
| control | 328.99 | 10.662 | 31.674 | 184.9 | 29.23 | 29.23 | 0 | 0 |
| reserve | 328.99 | 10.662 | 31.674 | 184.9 | 29.23 | 29.23 | 0 | 0 |
| early | 319.05 | 0.725 | 31.674 | 184.0 | 29.23 | 29.23 | 0 | 0 |
| paired | 328.76 | 10.432 | 31.674 | 185.0 | 29.23 | 29.23 | 0 | 0 |

`idle` makes no purchases. `life` gives priority to waterworks, food and housing. Both controls stop at D10. A local lock here means no ore line and insufficient ore or tile space for a mine at a daily observation. A missing destination or a later unwillingness to spend the home reserve is recorded separately. Starter survival in these cases says nothing about harassment by another player.

**A reachable domestic soft-lock.** Try workshop, waterworks, market and residential research in order, then one pad and one L1 probe, without an income line. Respect prerequisites, availability, stocks and a 50% refund on the pad alone. Of 1,024 homes, 153 had a masked branch, 350 failed to pay for the probe and 521 completed it. A total of 398 ended below the 8 T mine invoice. Even after refund, 38 of the failed orders and 114 completed probes left no local ore path. Seed 6 starts with 116 T, spends 90 + 8 + 15 T, and has only 3 + 4 T after refund. Reserving 8 T prevents all 152 traps and delays 156 pads and 242 probes. Imports or aid could rescue such a home. This deliberately selected spending sequence has no estimated player frequency.

**Negative controls.** Emptying water at spawn on seed 0, with no relief, leaves 231.222 residents after one day, 114.555 after two and zero at D3. The food-only depletion reaches zero at D10. Delivering 5 T of water at the start of day two lifts the water clock. A completely full store stops the test mine at 0 T/day. At 70% fill it produces 10 T/day. An unskilled Civic expedition carrying exactly 200 arrives with 195 and needs five relief settlers, while 211 yields 206. Both clock multipliers reproduce these controls.

### Milestones and censoring

Times below are game days since spawn, nearest-rank percentiles among observed events only. The first ten days are always retained. Industrial careers continue up to D90 or a stated refusal or ownership. The paid Cargo S line uses a separate yard order. It never precedes the Civil M in the same career.

| Event | By D10 | Observed | Min | P10 | Median | P90 | Max |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Granted Cargo S | 1024 | 1024 | 0 | 0 | 0 | 0 | 0 |
| Probe built | 1024 | 1024 | 0.25 | 0.25 | 0.25 | 0.25 | 0.25 |
| First wild survey arrival | 1024 | 1024 | 0.4006 | 0.4372 | 0.585 | 0.7208 | 0.7492 |
| First freighter departure | 643 | 643 | 0.25 | 0.25 | 0.25 | 0.25 | 0.25 |
| Freight arrival with an offer | 643 | 643 | 6.8314 | 6.9926 | 7.9979 | 9.0483 | 9.2714 |
| Ore mine L2 | 1024 | 1024 | 1.25 | 1.25 | 1.25 | 1.25 | 1.25 |
| Ore mine L3 | 1024 | 1024 | 5.25 | 5.25 | 6 | 6.5 | 6.75 |
| First smelter | 1024 | 1024 | 6.75 | 6.75 | 7.5 | 8 | 8.25 |
| Housing | 964 | 964 | 7.5 | 7.75 | 8.25 | 8.75 | 9 |
| Refinery | 0 | 1024 | 13 | 14.5 | 15.25 | 15.75 | 16 |
| Port | 0 | 1024 | 17.5 | 18.75 | 19.5 | 20 | 20.5 |
| Yard | 0 | 1024 | 32.5 | 32.75 | 33.5 | 34.25 | 35.5 |
| First paid Cargo S, separate career | 0 | 1024 | 36.25 | 36.5 | 37.5 | 38 | 42.25 |
| First paid Civil M | 0 | 1024 | 44 | 44.5 | 45.25 | 46 | 51.75 |
| Free colony kit earned | 0 | 1017 | 48.75 | 49 | 50 | 50.75 | 60.75 |
| Refill attempt | 0 | 1017 | 48.75 | 49 | 50 | 50.75 | 60.75 |
| Crew paid | 0 | 1015 | 48.75 | 49 | 50 | 50.75 | 60.75 |
| Embarkation | 0 | 630 | 48.75 | 49 | 50 | 50.5 | 51 |
| Landfall | 0 | 630 | 49.7645 | 50.7052 | 51.8304 | 52.9272 | 53.8553 |
| Second world owned | 0 | 630 | 52.7645 | 53.7052 | 54.8304 | 55.9272 | 56.8553 |

**Trade opportunity.** Reserve 17.5 units for the probe. The Cargo S then takes 60 units and 1 T ore, at 22.8 pc/day and 0.291667 u/pc. Assume an immediate friendly offer of 1 T water at the neighbour and no admission delay. The opportunity date is arrival. No remote purchase is credited to the home. Only 643/1,024 can leave, 381 are refused by range and 323/1,024 arrive before D8. The 7.9979-day conditional median just meets the trade target. All 643 need assistance for an equally loaded return, with fuel shortage 27.53–59.98 u and median 43.05 u. Actual contact, docking and completed trades require a server scenario.

### Which expense delays a second world?

| Policy | Smelter 1 / 2 | Yard | Civil M | Kit | Owned | Median owned | No temp. | Home <100 | Fuel | Unpaid | Extra hiring shifts¹ |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| control | 7.5 / — | 33.5 | 45.25 | 50 | 585 | 54.79 | 353 | 32 | 47 | 7 | 0 |
| reserve | 7.5 / — | 33.5 | 45.25 | 50 | 630 | 54.83 | 353 | 32 | 0 | 9 | 2 |
| early | 4.5 / — | 44.5 | 54 | 59.75 | 630 | 64.609 | 353 | 32 | 0 | 9 | 2 |
| paired | 7.5 / 9 | 38.75 | 46.25 | 51.75 | 627 | 56.993 | 352 | 32 | 0 | 13 | 696 |

¹ Number of careers requiring at least one additional hiring shift. The four refusal columns partition failures by the first condition hit. Successful dates alone exclude these homes.

- **Control versus reserve.** Control buys crew before refilling. It paid for 325 pilots or crew in gas fuel, 347 in cold fuel and 345 in hot fuel. Reserve refills first, protects fuel, oxygen and hydrogen, and pays with ore (1,015 hires), silicon (1,017) and temperate crystal (1,017). Seed 46 goes from 31.39 launch units and a refusal to 72.5 and ownership at D56.1583. Across the cohort, 47 starts are recovered and two hit a hiring shortfall. 211 settlers leave on each successful expedition. Transit deaths average 3.108 and range from zero to five.
- **Production order.** An early smelter competes with the L3 ore upgrade. Its median acquisition of a second world is 9.779 days later. The second smelter variant waits for its own uranium and tile, retires silicon after making enough cells where necessary, and needs replacement hiring shifts on 696 worlds. The longer reference history encounters the storage brake on 511 worlds. No reference home reached it by D10.
- **Invoices.** Seven reference histories hit D90 owing the 100 ore, 50 light steel and 25 cells for the colony programme. Seeds 35, 53, 174, 529, 532, 751 and 817 have under 0.05 T free ore and under 0.09 T left underground. The one-percent rate step can leave a small residue. Even recovering it in full cannot pay the invoice. Seed 512 still lacks the 40.60 T ore quote and 518 cannot pay a 40.47 T carbon quote while the policy mines ore. The trace records stock at each decision, the original ore deposit, its remainder and the unpaid bill.
- **Clock and registration.** All six returning policies produced identical command receipts, daily balances and decisions at ×1 and ×3600. The largest dated difference was 3.598 game seconds, below one accelerated millisecond of rounding. At ×1, fresh control and reserve match their returning outcomes because the earliest kit was ready after D45. The runs of this study were made while the wait was counted in real days: at ×3600 both fresh policies then reached 1,017 age refusals and acquired no second world, and the output size and digest below belong to that rule. The wait is now counted in game days (BACKLOG O6.54), so a fresh account is admitted at D45 at both speeds. A pre-aged account is a separate history.

| Change to reserve | Worlds raised | Extra deposit T | Unpaid | Owned | Gained / lost | Median Civil M | Median owned |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ore ≥1,310 T | 7 | 445 | 8 | 630 | 0 / 0 | 45.25 | 54.83 |
| Ore ≥1,350 T | 10 | 809 | 1 | 634 | 4 / 0 | 45.25 | 54.833 |
| Ore ≥1,375 T | 11 | 1072 | 0 | 635 | 5 / 0 | 45.25 | 54.84 |
| Ore ≥1,400 T | 17 | 1411 | 0 | 635 | 5 / 0 | 45.25 | 54.84 |
| Trim final steel, mine carbon too | 0 | 0 | 7 | 632 | 2 / 0 | 45.25 | 55.738 |
| Civil M 90 T light steel | 0 | 0 | 7 | 632 | 2 / 0 | 43.25 | 52.823 |
| Hot/cold fallback + 1 T oxygen | 0 | 0 | 9 | 941 | 311 / 0 | 45.25 | 54.842 |

The fallback uses `canColonizeBody`, keeps temperate priority and, only if needed, pays for an extra tonne of oxygen in the remaining hold space. 311 hot or cold sites reach ownership. The other stops are 15 with no eligible target, 59 failing the home reserve and nine unpaid invoices. Ownership alone gives no evidence that oxygen, food or water production will sustain those new colonies.

**Holdout.** On indices 1,024–3,071, control owns 1,091 worlds and reserve owns 1,195. The 1,375 T floor touches 28/2,048 deposits, adds 2,566 T underground, removes all 23 horizon failures and raises ownership to 1,211, with 16 gained and none lost. The no-income research sequence strands 317 homes after refund, versus zero with the 8 T reserve. This tests the same model on previously unused seeds. It gives no frequency for unobserved player strategies.

## 4. W9f and current accessories

### Audit decision

Mark the historical **W9f simulation delivered**, retaining the following findings for a new round. At this revision, `docs/MASTER_PLAN.md:182` still has an empty W9f box. Commit `f84633a845451ffc776355a08e605c2f447cd940`, the 22 July W9f entry in `docs/JOURNAL.md`, `docs/BALANCE_LOG.md` Round 11, and the status in `docs/GEAR_CATALOG.md` agree. The seven original comparisons run successfully from `tools/balance/gear_v1_sim.mjs`. See `docs/JOURNAL.md:4802`, `docs/BALANCE_LOG.md:867` and `docs/GEAR_CATALOG.md:13`. The later “W9f-bis” at `docs/JOURNAL.md:5067` describes a separate staffing proposal. Patch 11-1 is present in `conversions.ts`. It reduced baseline scoop wear from 0.5 to 0.1 HP/pc. The IR-011 journal entry also records the simulator's traceability correction.

The 43 base families and 38 enhanced versions amount to 81 installed choices. The historical comparison did not exhaustively price every combination, model output loss in real holds or test every departure edge. `beacon_transponder` and `probe_cradle` were added after this comparison (BALANCE_LOG Rounds 49 and 52), `fermentation_vats` stays out. No second accessory DNA tree is expected under §4.1. O2.28 cargo grades and local orders remain separate work at this revision. A player-facing rule change requires its own specification, proof and Player Codex update.

### What changes the result

**O2.28 update.** The baseline above predates hold extensions. Collection and conversion now use the same fitted capacity as transport. The comparison below keeps the original unextended scoop for reference. Grades L1 and L2 take one cargo slot and multiply the bare hold by two and three respectively. See [GEAR_CATALOG §4.1](../../../../../docs/GEAR_CATALOG.md) for installed prices and flight costs against additional hulls.

**O2.31 update.** The collector, batches and continuous systems now share one settlement rule with the forecast shown before the order. A part-filled box of the same material can be topped up. The 51 bare-hull cases below use whole free boxes, so they are unchanged. The ore hopper gains 15 T on a 48-space hold and the enhanced one 18 T.

**Waste at the intake on a bare hull.** The baseline takes the minimum of available junk, the scoop rating and raw free containers. The nominal 30 T collector already exceeds the largest raw hold of 24. Across seven eligible hulls and all whole free-space counts including zero, **51/51** give the same physical result with no hopper, a 45 T hopper or a 60 T enhanced hopper. The extra part costs 35 or 60 T light steel installed, with 36 or 60 h of work. Leaving its slot empty strictly dominates it for this task. Even counting the current enhanced netting would raise 24 only to 26.

In an idealized [0,48 h) loop with fresh junk, instant unloading and a free 24-space hold, changing cooldown alone from 24 h to 16 h or 12 h yields 48, 72 or 96 T. This is a throughput ceiling. The preferred trial uses larger holds first. The route and unloading costs have not been priced.

**Waste at conversion.** `services/conversions.ts` removes the inputs and credits outputs in definition order, capped by remaining whole spaces. A 20 T water batch yields 22 oxygen and 22 hydrogen on paper. At capacity 24 it stores 22 and 2, losing 20 T. With the enhanced net it stores 22 and 4, losing 18 T. Completing a batch does not guarantee its advertised output. Smaller batches also require testing the reversible electrolyzer before any change, since 22 + 22 could be converted back to 22 water.

**O2.28 fitted holds.** Each process has its own loadout. Collection and batch results use the hold **without** extra netting. “Raw scoop” shows the historical control. A “no load” cell means the input invoice cannot fit.

| Hull | Factor | Space | With net II | Raw scoop | Plain / I / II | Vat kept | Food kept | Medicines kept |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| cargo_m | 1 | 6 | 8 | 6 | 6 / 6 / 6 | no load | no load | no load |
| cargo_m | 2 | 12 | 14 | 6 | 12 / 12 / 12 | no load | 12 | no load |
| cargo_m | 3 | 18 | 20 | 6 | 18 / 18 / 18 | no load | 18 | 11 |
| cargo_l | 1 | 24 | 26 | 24 | 24 / 24 / 24 | 24 | 22 | 11 |
| cargo_l | 2 | 48 | 50 | 24 | 30 / 45 / 48 | 44 | 22 | 11 |
| cargo_l | 3 | 72 | 74 | 24 | 30 / 45 / 60 | 44 | 22 | 11 |

**Travel.** `shared/src/flight.ts::flightDrive` checks the primer at dispatch. `server/src/services/ships.ts` schedules arrival from that speed. An expiry clears the conversion state in `services/conversions.ts`. The Round 11 arithmetic instead integrated the remaining ordinary-speed distance. On a 300 pc Cargo L leg, the ship can prepay 375 u from its 400 u tank and survive the trip. Both totals below include charging.

| Charge | Standard window | Boosted distance if bounded | Current total | Bounded total |
| ---: | ---: | ---: | ---: | ---: |
| 1 h | 3 h | 1.875 pc | 20.042 d | 29.979 d |
| 24 h | 3 d | 45 pc | 21 d | 29.5 d |
| 160 h | 20 d | 300 pc | 26.667 d | 26.667 d |
| 240 h | 30 d | 300 pc | 30 d | 30 d |

The enhanced primer extends its valid launch window to 4.5 times the charge. For an immediate dispatch of equal length, both grades currently lock the same speed. The extra cost buys timing flexibility, with no improvement on that particular leg. For a standard 1 h charge, the discrepancy between the two models is **9.9375 game days**. A server traversal with intermediate course changes and expiry remains a required confirmation before tuning.

**Scoop.** A Cargo S with a full tank and an empty hold crossing a 60 pc same-engine field burns 15 u first. At 100% the nominal 30 u gain hits the tank ceiling, crediting 15 u. The standard part costs 12 HP (15% of the hull), enhanced 9 HP. At 5% the standard part still costs 12 HP for 1.5 u. At 50% it already credits 15 u. Zero turns the stance off and costs no wear. The Cargo L can accept all 30 u. This isolates manoeuvre damage, excluding unrelated field wear. The previous wear constant would have cost the S 60 HP. Keep Patch 11-1.

### Which choices are mandatory?

The restricted comparison carries 3 T in the three original Cargo S spaces with a 60 u tank, one paid leg and no special departure. I and II mean standard and enhanced. The 91 integer lanes include both ends. The extra engine column asks if an engine upgrade still fits alongside this selection.

| Trim | Optimizer | Range pc | Speed pc/d | Routes | Engine slot spare | Range with tank II |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| — | — | 160.00 | 20.40 | 11 | yes | 240.00 |
| — | I | 177.78 | 20.40 | 28 | yes | 266.67 |
| — | II | 188.24 | 20.40 | 39 | yes | 282.35 |
| I | — | 192.00 | 22.20 | 43 | yes | 288.00 |
| I | I | 213.33 | 22.20 | 64 | no | 320.00 |
| I | II | 225.88 | 22.20 | 76 | no | 338.82 |
| II | — | 213.33 | 23.10 | 64 | yes | 320.00 |
| II | I | 237.04 | 23.10 | 88 | no | 355.56 |
| II | II | 250.98 | 23.10 | 91 | no | 376.47 |

Only the combination of both enhanced parts reaches 238–240 pc in that restricted comparison. Expanding the choices to include netting, engine and tank upgrades changes the conclusion. For each of 1 T and 3 T on Cargo S, enumerate all 243 combinations of trim, optimizer, net, engine and tank, with three states per item. Reject 72 that exceed slots. Retain the birth hull accessory. No armor, stasis, special launch, refuelling or change of cargo mid-leg. Count routes using fuel and rated crew endurance.

| Cargo | Legal | Complete | Complete at 60 u | Dominated | Required families at 60 u |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 T | 171 | 138 | 24 | 51 | course_optimizer |
| 3 T | 171 | 120 | 6 | 14 | trim_vanes, course_optimizer |

“Complete” means all 91 lanes are covered. Dominance requires every paid material component and serialized preparation time to be no higher, burn no higher, speed and route count no lower, with a strict advantage in at least one measure. No combination of different commodities into a market price is needed. The objective assigns no value to extra range beyond 240 pc, spare space beyond the specified freight, or the return trip.

For example, with 1 T the enhanced optimizer alone covers the full band. Adding a tank III for that job adds cost and work without increasing the number of reachable lanes. With 3 T at 60 u, all six complete sets require both engine-slot accessory **families**, and netting permits mixed grades. With tank II alone at 90 u, the standard hull already reaches 240 pc at 3 T. Its installation and fabrication cost 40 T light steel plus 10 T silicon and take 36 h. **No single accessory is required across the complete wider set.** At the opposite extreme, only a large hull has room for both claim rig and salvage grapnel, and a berth module consumes a cargo slot even on a hull with no passengers.

### Operating costs and breakpoints

Use the same input invoice for each standard batch and its continuous alternative. The comparison assumes enough free output space, a tank that can pay operating fuel and, for repair, sufficient hull damage. The mobile output column is gross. The batch burns no processing fuel. Enhanced mobile throughput is ×1.5 and enhanced ordinary batch duration is divided by 1.5.

| Batch / continuous | Common input T | Batch out | Batch h | Continuous out | Run h | Run fuel u |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| electrolysis_vat / electrolyzer | 20 water | 22 oxygen + 22 hydrogen | 12 | 20 oxygen + 20 hydrogen | 1 | 1 |
| hydroponic_run / vivarium | 10 oxygen | 22 food_1 | 12 | 20 food_1 | 4 | 4 |
| smelting_run / arc_furnace | 20 junk | 11 steel_l | 12 | 10 steel_l | 2 | 2 |
| apothecary_still / med_synth | 10 water + 5 phosphor | 11 med_1 | 12 | 10 med_1 | 5 | 5 |
| cell_decompressor / cell_cracker | 1 fuel_cells | 50 fuel | 24 | 40 fuel | 10 | 5 |
| hull_patch_kit / fab_bay | 1 steel_l | 25 hp_pct | 12 | 2 hp_pct | 2 | 2 |

- The cracker spends 5 u producing 40, net **35 u** per cell, or **36.667 u** enhanced. The decompressor returns 50 u after 24 h or 16 h stopped. The historical expedition sums of 720 and 1,088 pc are gross multi-leg estimates. With a full hold a single prepaid cracker leg reaches only 160 pc on Cargo S or 213.33 pc on Cargo L. A future conversion cannot pay a departure bill.
- Steel per HP for bay / batch patch / dock is 0.625 / 0.050 / 0.100 on Cargo S, 0.125 / 0.010 / 0.100 on Cargo L and 0.0714 / 0.00571 / unavailable on the never-docking Crusader. One full steel hold funds only 6%, 48% or 8% of maximum HP through the bay respectively. The 1 T, 25% patch is an explicit design choice. Keep its stopped-time tradeoff under observation.
- With a steady 20 T of junk on hand, the continuous furnace produces 10 T in two hours for 2 u while the stopped process yields 11 T in twelve hours. Repeating continuously for twelve hours requires 120 T of input. It cannot all be loaded in one current Cargo L.
- On Cargo L the sling saves four days over 120 pc within the required 8 pc star window, for 10 HP or 5 HP enhanced. On Cargo S the recycler trades a 300-day full-tank hover for 352.94 or 400 days of fuel. Those figures exclude life support.

### All currently installable accessories

Each installed invoice combines fabrication and one installation. In all enhanced rows the fabrication materials and time double, the same installation charge remains and the host must reach L3. The JSON ledger separates both invoices, records the actual host, and gives every eligible hull. I / II hours are serialized catalogue hours, excluding fabrication queues and optional removal. On a starting Cargo S, replacing the birth accessory adds six removal hours. Rebuying the birth part is priced in the table even though the starter receives it free.

B/R/P counts show bare slot fits, fits retaining the birth part and a structural prerequisite screen on the bare hull respectively. P checks batch inputs, minimum separate continuous input species, passenger capacity or companion rigs where applicable. These are counts out of nine. They do not promise retained outputs, a usable environment, political access, or a profitable trip. Passive rates without a hull label use a Cargo S reference unless the effect requires a different hull. Sensor effects assume an eligible combat hull. “—” indicates no enhanced recipe. The colonizer and printed plans are freight, and the engine, tank, armor, observation and weapon upgrades are separate entries.

#### Passive families

| Item | Slot | I installed T | II installed T | Hours I / II | Fit B/R/P | Standard benefit | Enhanced benefit |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `advanced_refueling_system` | accessory | 40 steel_l + 15 silicon + 5 gold | — | 60 | 9/3/9 | 1 → 2 anchors | — |
| `harvest_rig` | accessory | 30 steel_l + 5 crystal_temperate + 5 gold | — | 36 | 9/3/9 | 16.875 u/d at 5 pc | — |
| `junk_collector` | accessory | 25 steel_l + 5 silicon | — | 36 | 9/3/9 | 30 T cap per scoop | — |
| `claim_rig` | accessory | 35 steel_l + 5 gold | — | 36 | 9/3/9 | 2 h per claim | — |
| `metamorphic_hull` | accessory | 25 steel_l + 10 silicon | — | 36 | 9/9/9 | 24 h per morph | — |
| `heat_recycler` | fuel | 30 steel_l + 10 silicon | 50 steel_l + 20 silicon | 36 / 60 | 9/9/9 | 352.94118 tank days | 400 tank days |
| `cryo_larder` | accessory | 25 steel_l + 10 silicon + 5 phosphor | 40 steel_l + 20 silicon + 10 phosphor | 36 / 60 | 9/3/9 | 21 rated days | 28 rated days |
| `docking_clamps` | accessory | 35 steel_l + 10 aluminium | 60 steel_l + 20 aluminium | 36 / 60 | 9/3/9 | 48 h stay | 72 h stay |
| `signal_mirror` | obs | 25 silicon + 5 gold + 10 steel_l | 50 silicon + 10 gold + 10 steel_l | 36 / 60 | 2/2/2 | 60 pc scan | 100 pc scan |
| `survey_suite` | obs | 30 silicon + 10 gold + 10 steel_l | 60 silicon + 20 gold + 10 steel_l | 36 / 60 | 2/2/2 | intel cap L2 | intel cap L3 |
| `ballast_shielding` | armor | 40 steel_l | 70 steel_l | 36 / 60 | 9/9/9 | 0.75 HP a hit at 30 T | 0.375 HP a hit at 30 T |
| `flare_dampers` | armor | 30 steel_l + 15 silicon | 50 steel_l + 30 silicon | 36 / 60 | 9/9/9 | 2 HP/d in field | 1 HP/d in field |
| `trim_vanes` | engine | 35 steel_l + 10 aluminium | 60 steel_l + 20 aluminium | 36 / 60 | 9/9/9 | 0.3125 u/pc full | 0.28125 u/pc full |
| `berth_module` | cargo | 40 steel_l + 10 aluminium | 70 steel_l + 20 aluminium | 36 / 60 | 7/7/3 | 1000 seats (Civil M) | 1200 seats (Civil M) |
| `course_optimizer` | engine | 25 silicon + 10 gold + 10 steel_l | 50 silicon + 20 gold + 10 steel_l | 36 / 60 | 9/9/9 | 0.225 u/pc empty | 0.2125 u/pc empty |
| `cargo_netting` | cargo | 20 steel_l | 35 steel_l | 36 / 60 | 7/7/7 | 4 spaces | 5 spaces |
| `mooring_winch` | accessory | 30 steel_l | 50 steel_l | 36 / 60 | 9/3/9 | 0.5 h retrieval | 0.33333 h retrieval |
| `bilge_purifier` | accessory | 25 steel_l + 10 silicon | 40 steel_l + 20 silicon | 36 / 60 | 9/3/9 | 18.66667 rated days | 28 rated days |
| `stargate_caller` | accessory | 30 silicon + 15 gold + 10 steel_l | 60 silicon + 30 gold + 10 steel_l | 36 / 60 | 9/3/9 | 75 % toll | 50 % toll |
| `salvage_grapnel` | accessory | 35 steel_l + 5 gold | 60 steel_l + 10 gold | 36 / 60 | 9/3/3 | 1 h with rig | 0.5 h with rig |
| `haggler_matrix` | accessory | 20 silicon + 10 gold + 10 steel_l | 40 silicon + 20 gold + 10 steel_l | 36 / 60 | 9/3/9 | 90 % innate price | 85 % innate price |
| `ore_hopper` | cargo | 35 steel_l | 60 steel_l | 36 / 60 | 7/7/7 | 45 T nominal scoop | 60 T nominal scoop |
| `solar_sails` | fuel | 30 silicon + 15 aluminium + 10 steel_l | 60 silicon + 30 aluminium + 10 steel_l | 36 / 60 | 9/9/9 | 8 pc free hover | 15 pc free hover |
| `escape_thrusters` | engine | 35 steel_l + 10 fuel_cells | 60 steel_l + 20 fuel_cells | 36 / 60 | 9/9/9 | 40 % alarm | 50 % alarm |
| `gyro_stabilizers` | accessory | 20 steel_l + 5 silicon | 35 steel_l + 10 silicon | 36 / 60 | 9/3/9 | 0.4 HP per landing | 0.2 HP per landing |

#### Continuous families

| Item | Slot | I installed T | II installed T | Hours I / II | Fit B/R/P | Standard benefit | Enhanced benefit |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `electrolyzer` | accessory | 35 steel_l + 15 silicon + 5 gold | 60 steel_l + 30 silicon + 10 gold | 36 / 60 | 9/3/7 | 20 cycles/h, 1 u/h | 30 cycles/h, 1 u/h |
| `electrolyzer_l2` | accessory | 50 steel_l + 25 silicon + 10 gold | 90 steel_l + 50 silicon + 20 gold | 60 / 108 | 9/3/7 | 20 cycles/h, 1 u/h, reversible | 30 cycles/h, 1 u/h, reversible |
| `vivarium` | accessory | 40 steel_l + 10 phosphor + 10 water | 70 steel_l + 20 phosphor + 20 water | 60 / 108 | 9/3/7 | 5 cycles/h, 1 u/h | 7.5 cycles/h, 1 u/h |
| `cell_cracker` | fuel | 35 steel_l + 15 silicon | 60 steel_l + 30 silicon | 36 / 60 | 9/9/7 | 0.1 cycles/h, 0.5 u/h | 0.15 cycles/h, 0.5 u/h |
| `arc_furnace` | accessory | 45 steel_l + 10 silicon | 80 steel_l + 20 silicon | 36 / 60 | 9/3/7 | 5 cycles/h, 1 u/h | 7.5 cycles/h, 1 u/h |
| `med_synth` | accessory | 30 steel_l + 15 silicon + 10 phosphor | 50 steel_l + 30 silicon + 20 phosphor | 36 / 60 | 9/3/6 | 2 cycles/h, 1 u/h | 3 cycles/h, 1 u/h |
| `fab_bay` | accessory | 50 steel_l + 15 silicon + 5 gold | 90 steel_l + 30 silicon + 10 gold | 60 / 108 | 9/3/7 | 1 cycles/h, 1 u/h | 1.5 cycles/h, 1 u/h |
| `ram_scoop` | fuel | 40 steel_l + 15 silicon | 70 steel_l + 30 silicon | 36 / 60 | 9/9/9 | +30 u, −12 HP / 60 pc (L) | +30 u, −9 HP / 60 pc (L) |
| `gravity_sling` | engine | 45 steel_l + 10 fuel_cells | 80 steel_l + 20 fuel_cells | 36 / 60 | 9/9/9 | 8 d / 120 pc (L), −10 HP | 8 d / 120 pc (L), −5 HP |

#### Stopped and special families

| Item | Slot | I installed T | II installed T | Hours I / II | Fit B/R/P | Standard benefit | Enhanced benefit |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `cell_decompressor` | accessory | 35 steel_l + 10 silicon + 5 gold | 60 steel_l + 20 silicon + 10 gold | 36 / 60 | 9/3/7 | 24 h, 50 fuel | 16 h, 50 fuel |
| `electrolysis_vat` | accessory | 35 steel_l + 15 silicon | 60 steel_l + 30 silicon | 36 / 60 | 9/3/1 | 12 h, 22 oxygen + 22 hydrogen | 8 h, 22 oxygen + 22 hydrogen |
| `hydroponic_run` | accessory | 30 steel_l + 10 water + 5 phosphor | 50 steel_l + 20 water + 10 phosphor | 36 / 60 | 9/3/1 | 12 h, 22 food_1 | 8 h, 22 food_1 |
| `smelting_run` | accessory | 40 steel_l | 70 steel_l | 36 / 60 | 9/3/1 | 12 h, 11 steel_l | 8 h, 11 steel_l |
| `apothecary_still` | accessory | 30 steel_l + 10 silicon + 10 phosphor | 50 steel_l + 20 silicon + 20 phosphor | 36 / 60 | 9/3/1 | 12 h, 11 med_1 | 8 h, 11 med_1 |
| `hull_patch_kit` | accessory | 25 steel_l | 45 steel_l | 36 / 60 | 9/3/7 | 12 h, 25 hp_pct | 8 h, 25 hp_pct |
| `jump_primer` | engine | 40 steel_l + 20 silicon + 5 gold | 70 steel_l + 40 silicon + 10 gold | 60 / 108 | 9/9/9 | 3 boost days / day charged | 4.5 boost days / day charged |
| `kedge_winch` | accessory | 40 steel_l | 70 steel_l | 36 / 60 | 9/3/9 | 24 h, 5 pc or 10 pc | 16 h, 5 pc or 10 pc |
| `deep_scan_pulse` | obs | 35 silicon + 15 gold + 10 steel_l | 70 silicon + 30 gold + 10 steel_l | 60 / 108 | 2/2/2 | 12 h, snapshot L3 | 8 h, snapshot L3 |
| `cryo_stasis_pod` | accessory | 35 steel_l + 20 silicon + 10 phosphor | 60 steel_l + 40 silicon + 20 phosphor | 60 / 108 | 9/3/9 | 168 h, 10 min wake | 100 d max autopilot |

## 5. Combat fits

The study uses `combatStats`, `escapeRound`, `groundFire`, `unitStats` and `simultaneousVolley`. Ships begin stationary inside their common firing band, outside protection, fully crewed and fuelled. S has one battery and no internal observation slot. M has one battery and L has four. Fit 1 is stock, 2 and 3 install the corresponding engine, armor, weapon and observation marks wherever permitted. Direct installation pays the actual upgrade and one install per family. HP includes armor. Speed reflects its weight. Unarmed haulers receive only eligible upgrades.

- **Weak against strong.** In 18 stock-versus-mark-III committed contacts across sizes and observation states the stock side wins six, loses twelve, and has no mutual result. The reverse side wins twelve. All six same-size stock attackers lose. A larger stock hull beats a smaller top-grade hull in this stationary comparison.
- **Complete contact matrix.** 324 armed duels, including attempted defender withdrawal, give 132 attacker wins, 135 losses, 18 mutual destructions and 39 escapes in 770 rounds. In 324 encounters against empty or full fleeing haulers there are 149 kills and 175 escapes over 1,320 rounds. These **2,090 rounds** match the current `combatBalance.test.ts` rerun. Round 12 historically recorded 2,088. Keep the two measurements dated.
- **Support and gates.** Giving only the attacker the external screen changes armed outcomes to 135 / 134 / 15 / 40. An unsupported stock S leaves an unmodified fleeing Cargo S with 51.2 HP after four shots. A supported stock S leaves 32. A supported mark-III S kills it on round four, before release. All 36 one-crew-short or dry-tank gates suppress firing.
- **Defenses.** Each of the 15 legal ground variants faces nine fits with and without support at a 1 pc hover. The 270 encounters give 136 wins, 128 losses and six mutual destructions over 1,322 rounds. The stock M and a light turret I destroy each other on round five. A ground-only tank cannot retaliate against a hovering ship.
- **Clocks.** At ×1 one round lasts 60,000 ms and at ×3600 it is rounded to 17 ms. The 648 ship cases therefore represent 125,400,000 ms or 35,530 ms respectively if run sequentially. The ground sweep adds 79,320,000 or 22,474 ms. Outcomes match.

The following table uses 18 committed duels, 18 retreat requests, 36 cargo pursuits and 30 ground encounters per attacking fit. W/L/M means win, loss and mutual destruction. Air is listed with observation available. The invoice is the material appraisal in cell equivalents at equal 1,000 T census supplies. No crew, external observer, facility, elapsed work, salvage or fuel reimbursement is priced into it.

| Fit | Invoice | HP | Air | Speed | Hold W/L/M | Escape¹ | Cargo kills | Ground W/L/M |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S1 | 40 | 60 | 12 | 30.00 | 0 / 16 / 2 | 5 | 0 | 6 / 24 / 0 |
| M1 | 150 | 180 | 30 | 22.00 | 6 / 10 / 2 | 8 | 4 | 6 / 22 / 2 |
| L1 | 600 | 700 | 220 | 12.00 | 12 / 4 / 2 | 2 | 32 | 28 / 0 / 2 |
| S2 | 255 | 78 | 16 | 34.09 | 2 / 14 / 2 | 5 | 2 | 6 / 24 / 0 |
| M2 | 425 | 234 | 46.8 | 25.00 | 8 / 8 / 2 | 6 | 12 | 8 / 20 / 2 |
| L2 | 875 | 910 | 336 | 13.63 | 14 / 2 / 2 | 2 | 36 | 30 / 0 / 0 |
| S3 | 390 | 96 | 20 | 38.06 | 4 / 12 / 2 | 5 | 3 | 6 / 24 / 0 |
| M3 | 615 | 288 | 67.2 | 27.91 | 10 / 6 / 2 | 4 | 24 | 16 / 14 / 0 |
| L3 | 1065 | 1120 | 476 | 15.23 | 16 / 0 / 2 | 2 | 36 | 30 / 0 / 0 |

¹ Defenders that get away after surviving their release volley.

### Equal staffing versus equal spending

Each row covers 36 ordered comparisons formed by three equal marks, six ordered cross-size pairs and two observation states. Focus sends every ship to one surviving target. Distributed fire assigns the next survivor in rotation before the simultaneous volley. These are deliberate orders with no advantage from resolving a kill early. The crew comparison spends 24 pilots per side (24 S, 8 M or 3 L). Others buy as many whole identical fits as fit under 2,400 cell equivalents per side using `censusValue`. Keep unspent balances idle. The bulk case applies the 25% yard discount to M hulls. Scarce reduces the census supply of heavy steel from 1,000 to 300 T.

| Limit | Fire | S wins | M wins | L wins | Mutual |
| --- | ---: | ---: | ---: | ---: | ---: |
| crew | focused | 18 | 0 | 18 | 0 |
| crew | distributed | 0 | 12 | 24 | 0 |
| materials | focused | 8 | 12 | 16 | 0 |
| materials | distributed | 6 | 10 | 20 | 0 |
| bulk | focused | 8 | 12 | 16 | 0 |
| bulk | distributed | 4 | 12 | 20 | 0 |
| scarce | focused | 8 | 12 | 16 | 0 |
| scarce | distributed | 8 | 12 | 16 | 0 |

The L share reaches 24/36 in one distributed equal-crew design, exceeding the 60% monitoring threshold **in that matrix**. Each size participates in only 24 of those comparisons and both orders are represented. The statistic changes with targeting and cost. It is not a population-wide win rate. In the equal-material focused case L wins 16 and M wins 12. Increasing M air attack alone by 10% or 20% changes its focused equal-crew wins from zero to two in either case. Overall cargo losses rise from 149 to 159 or 163. Do not infer chokepoint piracy income from these kills.

## 6. Bourse incentives

The spot rules in `shared/src/bourse.ts` at this revision already implement the four proposed numbers. O3.2b and O3.2c landed during this study in `5cde54e`. Their database adapters were inspected in source only. The following uses their order matching, signed positions, lien splits, delivery, loss, priority, withdrawal and expiry. It assumes two eligible, unrelated accounts with access to a visited open place, no ban, sufficient stock and receive allowance. The shelter case adds cooperation. It does not assume access to a stranger's depot. Quantities use integer milli-tonnes (1,000 mT = 1 T), a minimum new base order of 100 mT, a price in millionths and half-up quote rounding. The real matcher refuses a direct self-match and rejects a zero quote.

| Behaviour | Advantage under the tested rules | Who pays or bears the risk? |
| --- | --- | --- |
| Never deliver | Saves up to the avoided transport expense less the forfeited bond. Cannot keep the sale principal | Title holders must collect at the origin |
| Keep a loaded parcel past maturity, then deliver intact | In the tested unfunded case the seller regains the parcel after creditors have absorbed a write-off | The holders suffer the missing principal. Unlike a crash, the parcel survives |
| Lose own convoy | No improvement in direct settlement over delivery. A total loss can destroy most of the buyer's claim without costing the seller more goods than default when free stock is zero | The seller burns its cargo and risks the ship. Later title holders take the first losses |
| Wash trade | Reciprocal small lots can set a price with zero fees. Unequal lots at a constant print can enrich one participant. Combined holdings do not increase | A cooperating trader or a consenting counterparty funds the transfer. Third-party responses to the print are unknown |
| Hide from plunder | An executed, outstanding lien can protect the coalition's claim. Posting an unfilled order cannot | The ally must supply real consideration. The proceeds may be at an inconvenient location and the creditor has to collect |

### Cover, ordinary trading and the vital minimum

At Ornev, buy 10 T of ore for 20 T of water and sell 7 T back for 17.5 T. With no fee the trader holds 3 T of ore and owes 2.5 T of water. Netting releases 17.5 T of water and 1.75 T of bond. With 25 bp the trader holds 2.975 T and owes 2.543 T. The house earns 42 mT of ore and 93 mT of water across all receipts. The release is 17.457 T principal plus 1.745 T bond. With zero fee and a second place, the original +10 / −20 and the new −7 / +17.5 positions remain separate. Opposite positions do not teleport goods across places.

For the 64 / 191 / 95 founding ages, the three-day snapshot leaves 860 mT of water, 860 mT of food and, on a hostile site, 516 mT of oxygen. A remote bid for 100 mT of ore at parity needs 100 water, 10 bond and 860 vital reserve. `checkBourseCover` accepts 970 mT and refuses 969. At the place, 960 is enough. Title and on-site depots require no shipping bond. Remote bonds round **up** on their own principal.

A second experiment lets a housed L1 population change each day at neutral efficiency with no production and zero need-coverage ratios in the growth calculation. Over three days temperate water demand is 862.322 mT. The static 860 falls 2.322 mT short. Leaving 869 covers the example by 6.678 mT. The four-day snapshot leaves 1,146 and covers it by 283.678 mT. The hostile example retains margins of 2.1116 mT water and 1.26696 mT oxygen. These are consumption margins, with no famine deaths inferred. A literal three-day rule protects **present** use only.

### Non-delivery and the deadline

For a 100 T remote sale, direct delivery releases the 10 T bond. Doing nothing until D7 gives creditors claims for 110 T at the selling depot, oldest first. Under either path the buyer has already paid for the trade. Ignoring travel, the defaulting seller spends 10 T more. Repetition consumes new principal and collateral each time.

The incentive reverses when shipping is expensive. Consider freight in the very same gas fuel that powers the Cargo S. At 150 pc, a 1 T parcel costs 43.75 units to transport one way and 6.579 days at full speed. One unit of tank refill consumes one unit of the matching planet resource. Forfeiting 0.1 T saves **43.65 units relative to direct delivery**, before a return trip. Even a 100% bond would cost only 1 T here. This is a relative saving at an unchanged trade price. A profitable market price, cheap carrier, alternative route, recovery cost or long-term willingness to trade with this shipper is not assumed. Different resources are never added into one hypothetical profit.

Each row covers 91 individual legs, one per whole pc from 150 to 240. A fully crewed stock Cargo S starts with 60 units and no cargo except this parcel. All orders start the deadline at trade time. The last column charges the full 24-hour carrier reservation as a delay before departure. Arrival exactly on the deadline is late because `tripFor` runs `settleClocks` first. The model assumes immediate unloading and no worker delay. The immediate results agree at ×1 and ×3600.

| Load T | Due days | Tank sufficient | Immediate | After 24 h |
| --- | ---: | ---: | ---: | ---: |
| 1 | 7 | 56 | 10 | 0 |
| 1 | 8 | 56 | 33 | 10 |
| 1 | 10 | 56 | 56 | 56 |
| 3 | 7 | 11 | 0 | 0 |
| 3 | 8 | 11 | 11 | 0 |
| 3 | 10 | 11 | 11 | 11 |

### Recovering an intact parcel after default

`server/src/bourse/deadlines.ts:75–92` replaces the outstanding principal in full from free stock if possible. Otherwise it calls the loss allocation, uses collateral and available stock, closes the remaining obligation and zeros `owed_mt`. The ship retains the seal. On delivery, `server/src/bourse/freight.ts:224–225` credits the shipper the difference between the parcel and what is still owed. BOURSE §5 describes a personal claim seven days after maturity. The experiment waits through D14 and assumes an intact arrival. A 150 pc Cargo S with this load can cover the distance in 6.579 days after waiting at the origin with the parcel already sealed. It does not depend on whether an earlier arrival after D7 has the same treatment.

**Reproduction.** One remote seller posts 1,000 mT of ore at parity against a buyer with 1,000 mT of water titles already backed in the vault. The seller locks 1,100 mT ore. Each side pays 2 mT in the resource received. The seller can withdraw 998 mT water immediately. Compare two otherwise identical trips.

1. With an on-time delivery the seller recovers the 100 mT bond and spends 1,000 mT ore.
2. With zero free ore left at D7 and an intact late ship, the seller spends only the bond after getting the 1,000 mT parcel back at destination. The creditor and house together get 100 mT ore at origin. Their missing 900 mT funds the entire seller advantage. No matter is created.
3. In the proposed alternative, divert up to the exact 900 mT write-off from this returned parcel to the former holders. The remaining 100 mT belongs to the seller. The net debit returns to 1,000 mT. The proposal restores principal only, without giving late traders an extra bonus.

All figures below are mT. Advantage is the difference from an on-time sale before freight, time cost and location preference. The buyer and house split uses the deterministic title IDs in the simulator. The combined amount survives a different tie-break order. The alternative still leaves settlement at origin and physical return at destination, so both delivery locations must be disclosed.

| Free at D7 | Replaced from free | Principal lost | Buyer + house at origin | Seller net debit | Advantage | Restored advantage |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | 0 | 900 | 98 + 2 | 100 | 900 | 0 |
| 500 | 500 | 400 | 598 + 2 | 600 | 400 | 0 |
| 899 | 899 | 1 | 997 + 2 | 999 | 1 | 0 |
| 900 | 900 | 0 | 998 + 2 | 1000 | 0 | 0 |
| 999 | 900 | 0 | 998 + 2 | 1000 | 0 | 0 |
| 1000 | 1000 | 0 | 1098 + 2 | 1100 | -100 | -100 |

Among **all 1,001 integer free balances** from 0 to 1,000, 900 yield a positive advantage, 100 break even and one costs another 100 mT. The proposed priority removes all positive advantages. The grid gives every possible balance equal weight. Actual player frequencies are unknown. Increasing the bond alone moves the threshold whenever a residual loss remains. An unsalvaged wreck offers no such recovery.

**Conservation control.** BOURSE §4 cannot issue a full 110 T origin claim against 100 T still at sea and 10 T collateral, then also pay 100 T to the shipper, without another 100 T of backing. The adapter protects against that double count. The concern is who recovers the surviving asset after a write-off. The existing `server/test/integration/bourseClocks.test.ts:122–146` covers the fully funded return in source. Add the empty and 899 / 900 / 999 mT cases, split titles, an intervening sale, an actual loss and repeated worker events. No PostgreSQL test was run here.

### Destroying or losing one's own cargo

A destroyed parcel yields no loot. Charge the parcel's own bond, then free stock from its depot. Write off the remaining gap against the **newest** titles first. Return the locked carrier reward. An undamaged sibling keeps its own part of the bond until delivery or expiry. In these examples the undelivered intact remainder expires.

| Initial principal | Destroyed | Free stock used | Shipper debit | Creditors at origin incl. bonus | Principal written off |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 T | 0 T | 0 T | 110 T | 110 T | 0 T |
| 100 T | 100 T | 0 T | 110 T | 10 T | 90 T |
| 100 T | 100 T | 90 T | 200 T | 100 T | 0 T |
| 10 T | 1 T | 0 T | 11 T | 10 T | 0.9 T |

In the last row the burnt parcel uses 0.1 T collateral. The undamaged 9 T still carries 0.9 T of bonus. A write-off is a loss of contractual principal, even if a different claim's bonus offsets it in the aggregate. Hull, equipment and crew loss would further penalize a deliberate crash. Sending a parcel with a third-party carrier changes the carrier's exposure.

**Paired stress draws.** For each index 0…4,095, sample uniform inclusive integers in this order. Draw principal q from 100…1,000,000 mT, delivery from 0…q, destruction from 0…(q − delivery), free stock from 0…q and first title x from 0…q. Assign the oldest lot x less its fee, the second q − x and the house the fee. Exercise withdrawals first. Allocate the loss, then close surviving liens. The same draw is used for every bond level. Alternative rates replace only the initial collateral calculation in the study.

The 10% run covers 2,062,247.446 T of principal with 508,145.954 T destroyed. In every draw the shipper's debit equals goods withdrawn plus origin claims plus destroyed goods. Lost title principal sums to the write-off. In 4,096/4,096 draws the debtor spent more goods than the original principal. This sample stresses loss allocation and gives no estimate of the probability of piracy.

| Bond | Held T | Impaired / 4,096 | Written off T | % of principal |
| --- | ---: | ---: | ---: | ---: |
| 10% | 206226.583 | 922 | 90251.294 | 4.4% |
| 20% | 412451.118 | 830 | 71443.125 | 3.5% |
| 50% | 1031124.714 | 500 | 28145.306 | 1.4% |
| 100% | 2062247.446 | 0 | 0.000 | 0.0% |

### Wash trading, fee avoidance and price rounding

At 25 bp the first nonzero fee occurs at a 400 mT receipt. A receipt of 399 pays zero. Two distinct participants cross 10 T for 10 T at parity and reverse it in equal slices. Every leg has sufficient cover. The first two fee columns show receipts for an outside owner. The last applies the 25 bp rate after carrying fractional remainders for each payer, place and resource.

| Fills | mT / fill | House ore mT | House water mT | Carried ore / water mT |
| --- | ---: | ---: | ---: | ---: |
| 2 | 10000 | 50 | 50 | 50 / 50 |
| 20 | 1000 | 40 | 40 | 50 / 50 |
| 200 | 100 | 0 | 0 | 50 / 50 |

Two hundred 100 mT fills can also set a last price of 3,900,000 micros at no fee because every quote is 390 mT. An owner trading at home already avoids its own charge. At parity with two full-size fills it receives 25 mT of each resource from the other account. The cooperating pair bears zero net cost from that transfer. Fee carry therefore addresses only one source of cheap volume. Report spread, executable depth, age and volume, and exclude circular trades from independent price evidence.

**Same price, actual transfer.** A place owner A posts one 10,000 mT ore sale for 50 mT water. B independently bids 1 mT water for 100 mT ore one hundred times. Each bid limit is 10,000 micros, the maker prints at 5,000, and a half mT rounds to one. B spends 100 mT and reserves another 100 mT of individually rounded bonds. Reverse the trade as one 10,000 mT block against the two titles at the same 5,000 print. That leg costs only 50 mT. A has zero net ore and **withdraws 50 mT of water after B delivers**. B loses 50 mT. With an outside house, A also owes 25 mT ore to that house. Using 200 mT slices removes the transfer at 5,000 but brings it back at 2,500 for 25 mT. Doubling the minimum order is insufficient. Every bid respects its signed budget. The advantage requires a counterparty willing to fund the small lots.

A single block buyer facing many small resting sells behaves differently. Cover of 50 + 5 mT cannot finance 100 individually rounded purchases. The matcher executes 50 fills for 50 mT, cancels 5,000 mT of unfilled base and never overdraws. At 4,999 micros the 100 mT quote rounds to zero. A useful receipt includes the effective total after rounding.

### Sheltering stock

Assume a raid would take 25% of 110 T of ordinary ore. The remote seller actually trades 100 T of ore against an ally's 100 T of previously funded water titles at another visited place. Each receipt pays 250 mT in its own resource. At expiry the ally can claim 109.725 T of ore at origin, the house 0.275 T. The coalition retains **27.225 T more ore** than under plunder, while losing 0.25 T water to the house. The calculation does not price recovery, title liquidity or the inconvenience of access after conquest.

| State at the draw | Ore protected by lien | Plunder T |
| --- | ---: | ---: |
| Loose, resting order returned, or completely netted | 0 T | 27.5 |
| Executed and outstanding | 110 T | 0 |
| Resell only the 99.75 T net receipt immediately | 0.549 T | 27.36275 |
| Executed with a binding 50% share | 55 T | 13.75 |
| Siege refusal with no earlier liens | 0 T | 27.5 |

At `5cde54e`, `server/src/bourse/orders.ts:146` already refuses new trade on a besieged place or named besieged depot. `places.ts::retireBourseWorld` unwinds unsold cover before conquest and preserves executed liens. The full-lien case is therefore a **pre-siege** exposure. The 50% share is currently voluntary. A lien signed just before a 24-hour occupation can protect the stock for 144 more hours. A new-order freeze alone leaves this earlier window intact. Preserve rights acquired by genuine buyers. Measure occupied stock, lien age, counterparties and repeated unwinds when testing a guard. Whether the transaction can actually be placed at a particular siege stage also depends on war, trade and depot access checks.

## 7. What to monitor after integration

These are controlled cases. No development universe was observed for a live M1–M12 measurement. Use `docs/OBSERVATORY.md` and the historical windows in `docs/BALANCE_LOG.md` to decide what additional evidence is needed.

| Monitor | What the experiment contributes | Missing observation |
| --- | --- | --- |
| M1 · cells per resident | Home consumption and manufacturing | Matched global censuses including holds, escrow, vaults and parcels. Relative growth from zero is undefined |
| M2 · piracy and hauling | Combat survival, burn and timing | Paired corridors with actual settlements, losses, rations, recovery, independent prior prices and elapsed occupation |
| M3 · habitats | First local refinery dates | Empire refinery-days during real orbital construction by starting empire size |
| M4 · auctions | No timed lot | Sold one-bidder reserves separated from fixed prices and spot fills |
| M5 · escrow | Restitution versus a surviving lien | Eligible article-time and actual plunder order, including conquest and cancellations |
| M6 · equipment | Installed bills, slot competition, combat destruction scenarios | Production, removals and unique physical losses over an observed period |
| M7 · assault | Committed forces and ground matchups under one declared appraisal | Fortified lines with real pre-engagement replacement prices on both sides |
| M8 · hub income | Fee floor and owner exemption | Owner receipts and comparable six-heavy-turret costs at independent prior rates |
| M9 · pods | Hiring invoices, age and daily limits | Actual openings and personnel deaths with matching exposure. Civilian natural deaths are separate |
| M10 · allied storage | No paid berth | Occupied allied ship-time and payments |
| M11 · exchange mix | Fixed examples with both resources preserved | Actual signed trade mix, separate from auctions and potential freight arrivals |
| M12 · appointments | Assumed Civic starter | Successful appointments by archetype and denominator |

Before changing live values, replay the highest-ranked opening and freight cases with actual development commands, isolated databases for each time scale, service prices, worker deadlines and physical inventories. Reconcile accounts after a reconnect, a conquest and a replayed event. No browser, PostgreSQL, application or worker was started for this study.
