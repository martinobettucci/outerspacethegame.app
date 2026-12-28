/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BALANCE_LOG.md Round 59 | docs/DESIGN_GUIDE.md §3.3/§3.4 */
import { BUILDINGS } from '../buildings.js';
import { GAME_DAY_SECONDS } from '../constants.js';
import { EFFICIENCY_MU } from '../formulas.js';
import { jobsOptimal } from '../popv2.js';
import { computeRates } from '../production.js';
import { averagePower, powerDay, SOLAR_HOURS } from '../skyPower.js';
import { UNIT_UPKEEP_CELLS_PER_DAY } from '../units.js';
import { daylight, SKY_DAY, SKY_WEATHERS, skyCharacter, type SkySource } from '../worldSky.js';

const DAYS = 30;
const DAY_MS = GAME_DAY_SECONDS * 1000;
const START = Date.UTC(2027, 0, 1);
const LEVELS = [1, 2, 3] as const;
const BANDS = [SKY_DAY.minPercent, SOLAR_HOURS * 100 / SKY_DAY.hours, SKY_DAY.maxPercent];

function sample() {
  const full: SkySource[] = [], bands = [];
  for (const climate of Object.keys(SKY_WEATHERS) as SkySource['climate'][]) {
    const groups = BANDS.map((percent) => ({ climate, percent, worlds: [] as SkySource[] }));
    let ordinary = 0;
    for (let i = 0; ordinary < 300 || groups.some((g) => g.worlds.length < 100); i++) {
      const seed = 'round-59/' + climate + '/' + i;
      const minutes = daylight(seed).sunMinutes;
      const world = { seed, climate, artificial: false, id: seed };
      if (ordinary < 300 && minutes >= SOLAR_HOURS * 60) {
        full.push(world);
        ordinary++;
      }
      for (const g of groups)
        if (minutes * 100 === SKY_DAY.minutes * g.percent && g.worlds.length < 100) g.worlds.push(world);
    }
    bands.push(...groups);
  }
  return { full, bands };
}

function measure(worlds: SkySource[], start = START) {
  const series = () => ({ mean: 0, low: Infinity, worstWorld: Infinity, bestWorld: 0 });
  const result = () => ({ solar: series(), wind: series(), pair: series() });
  const totals = [result(), result(), result()] as const;
  const bestSeed = ['', '', ''];
  const aboveThree = [0, 0, 0];
  const keys = ['solar', 'wind', 'pair'] as const;
  for (const world of worlds) {
    const sums = LEVELS.map(() => ({ solar: 0, wind: 0, pair: 0 }));
    for (let d = 0; d < DAYS; d++) {
      const day = powerDay(world, start + d * DAY_MS, 1);
      for (const level of LEVELS) {
        const solar = averagePower('solar_field', level, day);
        const wind = averagePower('wind_turbine', level, day);
        const values = { solar, wind, pair: solar + wind };
        for (const key of keys) {
          sums[level - 1]![key] += values[key];
          const s = totals[level - 1]![key];
          s.low = Math.min(s.low, values[key]);
        }
      }
    }
    for (const level of LEVELS) for (const key of keys) {
      const s = totals[level - 1]![key], mean = sums[level - 1]![key] / DAYS;
      s.mean += mean / worlds.length;
      s.worstWorld = Math.min(s.worstWorld, mean);
      if (key === 'pair') {
        if (mean > s.bestWorld) bestSeed[level - 1] = world.seed;
        if (mean > 3 * UNIT_UPKEEP_CELLS_PER_DAY) aboveThree[level - 1]!++;
      }
      s.bestWorld = Math.max(s.bestWorld, mean);
    }
  }
  const row = (level: typeof LEVELS[number]) => {
    const values = totals[level - 1]!;
    return { level, worlds: worlds.length, ...values, units: values.pair.mean / UNIT_UPKEEP_CELLS_PER_DAY,
      bestPairSeed: bestSeed[level - 1]!, aboveThree: aboveThree[level - 1]! };
  };
  return [row(1), row(2), row(3)] as const;
}

export function energyRound() {
  const { full, bands } = sample();
  const crew = jobsOptimal('refinery', 1, 350) * EFFICIENCY_MU;
  const { stockRates } = computeRates({
    planetMultiplier: 1, population: 350, storageCapT: 800, deposits: {},
    stocks: { crystal_temperate: 100, silicon: 100 },
    industries: [
      { buildingId: 'refinery', key: 'refinery', level: 1, recipe: 'cells_from_temperate',
        workforce: crew, baseBatchesPerDay: BUILDINGS.refinery.batchesPerDayByLevel![0], runPct: 100 },
      { buildingId: 'mine', key: 'mine', level: 1, recipe: 'extract:ore',
        // Compare with a working trace mine: its first hand restores the flat rate.
        workforce: 1, baseBatchesPerDay: BUILDINGS.mine.batchesPerDayByLevel![0], runPct: 100 },
    ],
  });
  return { days: DAYS, crew, refinery: stockRates.fuel_cells!, trace: stockRates.ore!,
    upkeep: [UNIT_UPKEEP_CELLS_PER_DAY, 2 * UNIT_UPKEEP_CELLS_PER_DAY, 3 * UNIT_UPKEEP_CELLS_PER_DAY] as const,
    full: measure(full), bands: bands.map(({ climate, percent, worlds }) => ({ climate, percent, levels: measure(worlds) })) };
}

/** Two independent starting dates and seed families. The second sample
 * deliberately selects the windy tail, where the three-unit bound bites. */
export function energyChecks() {
  const checks = [];
  for (const windy of [false, true]) {
    const start = Date.UTC(2027, windy ? 4 : 2, 1);
    const sample = windy ? 'wind-59' : 'check-59';
    for (const climate of Object.keys(SKY_WEATHERS) as SkySource['climate'][]) {
      const worlds: SkySource[] = [];
      for (let i = 0; worlds.length < (windy ? 5000 : 3000); i++) {
        const seed = [sample, climate, i].join('/');
        if (daylight(seed).sunMinutes < SOLAR_HOURS * 60 || windy && skyCharacter(seed) !== 'windy') continue;
        worlds.push({ id: seed, seed, climate, artificial: false });
      }
      checks.push({ sample, climate, start: new Date(start).toISOString(), ...measure(worlds, start)[2] });
    }
  }
  return { days: DAYS, checks };
}
