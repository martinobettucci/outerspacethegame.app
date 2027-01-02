/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
import { readFileSync } from 'node:fs';
import {
  BASE_STORAGE_ALLOWANCE_T, BUILDINGS, GEAR, type IndustryState, jobsOptimal, planetTechAvailability,
  ROOM_CREW_STEPS, roomCrewSize, SeededStream, settleShift, starterResidents,
  STABLE_PYRAMID, STARTER_POP, STARTER_PRE_UNLOCKED, TECH_NODES,
} from '@atg/shared';
import { expect, it } from 'vitest';
import { rollStarterPlanet } from '../../src/gen/rolls.js';

const sql = readFileSync(new URL('../../../e2e/proof/refineryRoom.sql', import.meta.url), 'utf8');
const children = Math.round(STARTER_POP * STABLE_PYRAMID.children), seniors = Math.round(STARTER_POP * STABLE_PYRAMID.seniors);
const actives = STARTER_POP - children - seniors;
const lines: IndustryState[] = Array.from(sql.matchAll(/\(([123]), ([012]), (\d+), '(cells_from_\w+)'\)/g), (row) => {
  const level = Number(row[1]) as 1 | 2 | 3;
  return { buildingId: row[2]!, key: 'refinery', level, workforce: Number(row[3]), recipe: row[4]!,
    baseBatchesPerDay: BUILDINGS.refinery.batchesPerDayByLevel![level - 1]!, runPct: 100, staffedDays: 400 };
});
const assigned = lines.reduce((sum, line) => sum + line.workforce, 0);

it('allows every level, the level plate and both accessory plans on the world of the refinery visit', () => {
  const seed = sql.match(/UPDATE bodies SET seed = '([^']+)'/)?.[1];
  expect(seed).toBeTruthy();
  const { maxLevel, available } = planetTechAvailability(seed!);
  expect(maxLevel.get('refinery')).toBe(3);
  for (const key of ['crystal_extractor', 'refinery', 'gear_ram_scoop', 'gear_heat_recycler'] as const) {
    expect(available.has(key), key).toBe(true);
    expect(sql).toContain("'" + key + "'");
    for (const host of TECH_NODES[key].prerequisites) {
      if (!STARTER_PRE_UNLOCKED.includes(host)) expect(sql).toContain("'" + host + "'");
    }
  }
  const starter = rollStarterPlanet('atg-dev-universe-0001:starter:demo@atg.local');
  const ground = (s: typeof starter) => [s.size, s.quality, s.climate, s.tiles, s.deposits.map(d => d.resource).sort()];
  const world = rollStarterPlanet(seed!);
  expect(ground(world)).toEqual(ground(starter));
  for (const { resource, initialT } of world.deposits) expect(sql).toContain(`('${resource}', ${initialT})`);
});

it('has enough adults for the three shifts and shows the stair inspector even with the bench at work', () => {
  expect(lines.map(line => [line.level, line.buildingId])).toEqual([[1, '0'], [2, '1'], [3, '2']]);
  expect(assigned).toBeLessThan(actives);
  for (const { level, workforce } of lines) {
    const steps = Math.round(ROOM_CREW_STEPS * workforce / jobsOptimal('refinery', level, STARTER_POP));
    expect(roomCrewSize(steps, level)).toBeGreaterThanOrEqual(level === 1 ? 6 : 5);
  }
});

it('can pay for the scoop and runs out of silicon first during the refit', () => {
  const stocks: Record<string, number> = Object.fromEntries(Array.from(
    sql.matchAll(/\(home, '(\w+)', (\d+), 0, now\(\)\)/g), row => [row[1], Number(row[2])]));
  const mix = new SeededStream('atg-dev-universe-0001', 'starter-peoples:demo@atg.local:0');
  const residents = starterResidents({ children, actives, seniors }, (min, max) => mix.uniform(min, max));
  const rates = (posts: IndustryState[]) => settleShift({
    world: { residents, population: STARTER_POP, planetMultiplier: 1, stocks, deposits: {}, breathesOxygen: false },
    posts, services: [], repairs: [], storageBaseT: BASE_STORAGE_ALLOWANCE_T.s, depotBonusT: 0, actives, assigned, attending: 0,
  }).rates;
  for (const line of rates(lines).industries) expect(line.effBatchesPerDay).toBeGreaterThan(0);
  for (const [good, cost] of Object.entries(GEAR.ram_scoop!.fabricationCost)) {
    expect(stocks[good], good).toBeGreaterThanOrEqual(cost!);
    stocks[good] = stocks[good]! - cost!;
  }
  // With the first line out of service only the other two can consume silicon.
  const working = lines.slice(1), { stockRates } = rates(working);
  const days = (good: 'silicon' | 'crystal_cold' | 'crystal_nox') => stocks[good]! / -stockRates[good]!;
  expect(days('silicon')).toBeGreaterThan(0);
  expect(days('silicon')).toBeLessThan(Math.min(days('crystal_cold'), days('crystal_nox')));
  stocks.silicon = 0;
  expect(rates(working).industries.map(line => line.limiting)).toEqual(['input:silicon', 'input:silicon']);
});
