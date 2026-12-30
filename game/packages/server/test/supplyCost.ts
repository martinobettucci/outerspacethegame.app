/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** From packages/server, run `node --import tsx test/supplyCost.ts`.
 * Time the owner's in-memory readings without a connection or a wall clock. */
import { populationLimit } from '@atg/shared';
import { config } from '../src/config.js';
import { colonyPeoples } from '../src/services/mixedColony.js';
import { readAgeForecast } from '../src/sim/ageForecast.js';
import { populationIndicators, schoolReading, supplyCalendar, survivalForecasts, worldOutlook } from '../src/sim/population.js';
import { fullWorld, start } from './supplyWorld.js';

const world = fullWorld();
const cap = populationLimit(world.size, world.quality, world.artificial);
const speed = config.TIME_SCALE;
function read() {
  const school = schoolReading(world, start);
  const calendar = supplyCalendar(world, start, speed, 1);
  const outlook = worldOutlook(world, school, calendar);
  const survival = survivalForecasts(world, start, speed, school, outlook);
  const demographics = populationIndicators(world);
  const ages = readAgeForecast(world, start, speed, 1, demographics);
  const residents = colonyPeoples(world, survival, cap, start, school, outlook);
  return { survival, ages, residents };
}

for (const fresh of [false, true]) {
  const samples: number[] = [];
  for (let i = -150; i < 501; i++) {
    world.bodyId = fresh ? String(i) : 'same';
    const before = performance.now();
    const result = read();
    const elapsed = performance.now() - before;
    if (!result.ages.points.length || !result.survival.water) throw new Error('incomplete reading');
    if (i >= 0) samples.push(elapsed);
  }
  samples.sort((a, b) => a - b);
  console.log({ plots: world.buildings.length, ageCache: fresh ? 'miss' : 'hit', n: samples.length,
    medianMs: samples[250]!.toFixed(4), p95Ms: samples[475]!.toFixed(4) });
}
