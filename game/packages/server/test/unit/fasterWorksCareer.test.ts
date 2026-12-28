/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
import { expect, it } from 'vitest';
import {
  BUILDINGS, PREFABRICATION, TECH_NODES, WORK_CREWS, advanceTrades, planetTechAvailability,
  type ResourceId,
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
  const school = advanceTrades({ target }, 250, (reserve.steel_l ?? 0) * 1000, true, days - 1);
  expect(school.state.active?.engineer).toBeGreaterThan(0);
  const left = { ...reserve, steel_l: reserve.steel_l! - school.kg / 1000 };
  for (const price of [BUILDINGS.depot.placementCost, BUILDINGS.depot.placementCost,
    BUILDINGS.warehouse.levelUpCost[0], ...PREFABRICATION.slice(0, 2).map(key => TECH_NODES[key].unlockCost)]) {
    for (const [good, cost] of Object.entries(price)) {
      const key = good as ResourceId;
      left[key] = (left[key] ?? 0) - cost;
      expect(left[key], key).toBeGreaterThanOrEqual(0);
    }
  }
});
