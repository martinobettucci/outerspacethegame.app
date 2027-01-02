/** @spec docs/BACKLOG.md#O5-27 | docs/BALANCE_LOG.md Round 56 | docs/DESIGN_GUIDE.md §2.1/§4.2/§5.1 */
// Optional, after the shared build. The server modules only import pure rules.
// The foods that generated worlds can make from their own deposits, and the farm
// of the server against the farm of the round. No database, no disk write.
import assert from 'node:assert/strict';
import { rollPlanet } from '../../../server/src/gen/rolls.ts';
import { computeRates } from '../../../server/src/sim/production.ts';
import { BUILDINGS, DINERS, FOODS, TRACE_MINING_T_PER_DAY, jobsOptimal } from '../../dist/index.js';
import { bestValue, FARM_SOURCE, foodsFrom } from '../../dist/balance/foodRound.js';

const samples = Number(process.argv[2] ?? 50_000);
assert.ok(Number.isInteger(samples) && samples > 0 && samples <= 1_000_000);

// A world without a surface has no farm.
const worlds = Array.from({ length: samples }, (_, i) => rollPlanet('food-round-v1:' + i));
const ground = worlds.filter((w) => w.tiles > 0);
const share = (n) => Number(((100 * n) / ground.length).toFixed(2));
const tally = (keyOf) => {
  const counts = {};
  for (const world of ground) { const key = keyOf(world); counts[key] = (counts[key] ?? 0) + 1; }
  return Object.fromEntries(Object.entries(counts).sort().map(([key, n]) => [key, share(n)]));
};
const foods = (world) => foodsFrom(world.deposits.map((d) => d.resource));
const has = (world, id) => world.deposits.some((d) => d.resource === id);

const values = Object.fromEntries(DINERS.map((diner) => [diner, tally((w) => bestValue(foods(w), diner))]));
const both = tally((w) => DINERS.map((diner) => diner + ' ' + bestValue(foods(w), diner)).join(', '));
const kinds = tally((w) => foods(w).length);
const deposits = Object.fromEntries(FOODS.map((food) => [FARM_SOURCE[food], share(ground.filter((w) => has(w, FARM_SOURCE[food])).length)]));

// The server shares the batches of a farm as the round does.
let checks = 0;
const jobs = { 1: jobsOptimal('farm', 1, 1e6), 2: jobsOptimal('farm', 2, 1e6), 3: jobsOptimal('farm', 3, 1e6) };
for (const level of [1, 2, 3]) for (let lines = 1; lines <= level; lines++) {
  const chosen = FOODS.slice(0, lines);
  const rates = computeRates({ planetMultiplier: 1, population: 1_000_000, weightedHeadsCount: 0, storageCapT: 1e9, deposits: {},
    stocks: { carbon: 1e6, water: 1e6, phosphor: 1e6, sulfur: 1e6, silicon: 1e6 },
    industries: [{ buildingId: 'farm', key: 'farm', level, runPct: 100, workforce: Math.round(jobs[level] * 0.7), recipe: chosen[0],
      lines: chosen.map((recipe) => ({ recipe, on: true })), baseBatchesPerDay: BUILDINGS.farm.batchesPerDayByLevel[level - 1] }] });
  for (const food of chosen) {
    const made = rates.flows.filter((f) => f.made && f.resource === food).reduce((sum, f) => sum + f.tPerDay, 0), expected = BUILDINGS.farm.batchesPerDayByLevel[level - 1] / lines;
    assert.ok(Math.abs(made - expected) < expected * 0.01, food + ' at level ' + level + ': ' + made + ' against ' + expected);
    checks++;
  }
}
console.log(JSON.stringify({ samples, withoutSurface: worlds.length - ground.length, deposits, kinds, values, both,
  traceMine: TRACE_MINING_T_PER_DAY, checks }, null, 2));
