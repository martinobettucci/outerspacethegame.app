/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
import { expect, it } from 'vitest';
import {
  BUILDINGS, PREFABRICATION, TECH_NODES, WORK_CREWS, advanceTrades, emptyResidents, planetTechAvailability,
  schoolRation, starterProvisions, STAPLE_FOOD, tradeTotal, type ResourceId, type Trades,
} from '@atg/shared';
import { WORKS_CAREER } from '../../src/db/crewsProof.js';
import { careers } from '../../src/db/proofIndustry.js';

it('funds the visits from the ordinary local career, including the school and the next study', () => {
  const { profile, workers, target, days } = WORKS_CAREER;
  const { email, reserve } = careers[profile];
  const dna = planetTechAvailability('atg-dev-universe-0001:starter:' + email);
  expect(dna.maxLevel.get('warehouse')).toBeGreaterThanOrEqual(2);
  for (const key of PREFABRICATION) expect(dna.available.has(key)).toBe(true);
  expect(workers).toBeGreaterThan(0);
  expect(workers).toBeLessThan(WORK_CREWS[0]);
  // The count opens the class, the next one gives its gain: food only.
  const adults = 250, residents = { ...emptyResidents(), human: { children: 0, actives: adults, seniors: 0 } };
  let roll: Trades = { target }, rations = 0;
  for (let count = 1; count < days; count++) {
    roll = advanceTrades(roll, adults, true, true).trades;
    rations += schoolRation(residents, tradeTotal(roll.training)).meals.human;
  }
  expect(roll.active?.engineer).toBeGreaterThan(0);
  expect(rations).toBeGreaterThan(0);
  // Paid from the rations of a starting world, so the reserve of the
  // career is left whole for the building sites.
  const provisions = starterProvisions(residents, { food: 32, water: 32, oxygen: 20 });
  expect(rations).toBeLessThan(provisions[STAPLE_FOOD]! / 100);
  const left = { ...reserve };
  for (const price of [BUILDINGS.depot.placementCost, BUILDINGS.depot.placementCost,
    BUILDINGS.warehouse.levelUpCost[0], ...PREFABRICATION.slice(0, 2).map(key => TECH_NODES[key].unlockCost)]) {
    for (const [good, cost] of Object.entries(price)) {
      const key = good as ResourceId;
      left[key] = (left[key] ?? 0) - cost;
      expect(left[key], key).toBeGreaterThanOrEqual(0);
    }
  }
});
