/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/BALANCE_LOG.md Round 56 */
/** @spec docs/BACKLOG.md#O1-39 | docs/BALANCE_LOG.md Round 26 | docs/DESIGN_GUIDE.md §17 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §§O6.2–O6.5 | docs/FLIGHT.md §5 | docs/DESIGN_GUIDE.md §§2–3/6 */
// Optional, after the shared build. These server modules only import pure rules.
// Keep them outside the shared library and the normal Vitest discovery path.
import assert from 'node:assert/strict';
import { rollStarterPlanet, rollStar, rollPlanet } from '../../../server/src/gen/rolls.ts';
import { computeRates } from '../../../server/src/sim/production.ts';
import { BUILDINGS, FOOD_VALUE, POP_NEEDS_PER_1000_PER_DAY, residentsOf, STAPLE_FOOD, weightedHeads } from '../../dist/index.js';
import { starterWorld, STUDY_SEED, count } from '../../dist/balance/starterWorld.js';
import { opening, OPENINGS } from '../../dist/balance/starterRound.js';

const samples = Number(process.argv[2] ?? 1024);
assert.ok(Number.isInteger(samples) && samples > 0 && samples <= 10000);
let shifts = 0, rateChecks = 0, largest = 0;
function near(actual, expected, what) {
  const err = Math.abs(actual - expected);
  largest = Math.max(largest, err);
  if (!(err < 1e-8)) throw new Error(what + ' differs, ' + actual + ' vs ' + expected);
}

function observe({ world, sites, rates }) {
  const { pyramid, stock: stocks, deposits, g, cap } = world;
  const population = count(pyramid);
  const industries = sites.filter(b => b.active && b.output).map((b, i) => ({
    ...b, buildingId: String(i), recipe: b.recipe ?? 'extract:' + b.output,
    baseBatchesPerDay: BUILDINGS[b.key].batchesPerDayByLevel[b.level - 1],
  }));
  const heads = weightedHeads(pyramid);
  const server = computeRates({ planetMultiplier: g, population, residents: residentsOf(pyramid, {}), weightedHeadsCount: heads,
    stocks, deposits, storageCapT: cap, industries });
  const expected = { ...rates };
  // No famine in the reference shifts. Check the precondition, not just the net.
  // The food is counted in real meals: more tonnes of staple rations leave.
  for (const id of ['water', 'food']) {
    const gross = heads * POP_NEEDS_PER_1000_PER_DAY[id] / 1000;
    near(gross, server.popConsumption[id], id + ' consumption');
    const key = id === 'food' ? STAPLE_FOOD : id;
    expected[key] = (expected[key] ?? 0) - (id === 'food' ? gross / FOOD_VALUE[STAPLE_FOOD].human : gross);
  }
  for (const id of new Set([...Object.keys(expected), ...Object.keys(server.stockRates)])) {
    near(expected[id] ?? 0, server.stockRates[id] ?? 0, world.seed + ' ' + id);
    rateChecks++;
  }
  shifts++;
}

for (let index = 0; index < samples; index++) {
  const w = starterWorld(index), roll = rollStarterPlanet(w.seed);
  const player = 'captain-' + index;
  assert.deepEqual([w.size, w.quality, w.tiles], [roll.size, roll.quality, roll.tiles]);
  assert.deepEqual(w.deposits, Object.fromEntries(roll.deposits.map(d => [d.resource, d.initialT])));
  assert.equal(w.engine, rollStar(STUDY_SEED + ':star:' + player, 's').fuelType);
  w.wild.forEach((v, i) => assert.equal(v.climate, rollPlanet(STUDY_SEED + ':wild:' + player + ':' + i).climate));
  for (const policy of OPENINGS) opening(index, { policy, observe });
}
console.log({ samples, openings: samples * OPENINGS.length, shifts, rateChecks, largest });
