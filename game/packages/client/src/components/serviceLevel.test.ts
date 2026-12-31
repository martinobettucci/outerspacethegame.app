/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** The service level checked against the simulation itself, then its first cause. */
import {
  BUILDINGS, computeRates, GENERATOR_CELLS, GENERIC_MINE, industryEfficiency, jobsOptimal, recommendedCrew, teamMix, TRACE_MINING_T_PER_DAY, type ShiftInput,
} from '@atg/shared';
import { describe, expect, it } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { statsWorld } from '../testkit/statsWorld';
import { bestCrew, EMPLOYER_OF, handsAtWork, isSite, missingInputs, serviceLevel } from './serviceLevel';

const world = statsWorld();
const change = (id: string, more: object, planet: PlanetDetail = world) =>
  serviceLevel({ ...world.buildings.find((b) => b.id === id)!, ...more } as PlanetBuilding, planet);

/** What the server would serve for a smelter with this crew. */
function smelter(workforce: number, more: { runPct?: number; carbon?: number; postBonus?: number; staffedDays?: number } = {}) {
  const { runPct = 100, carbon = 200, postBonus = 0, staffedDays = 40 } = more;
  const posts = jobsOptimal('smelter', 1, world.population), residents = world.peoples.counts;
  const post = { buildingId: 'smelter', key: 'smelter', level: 1 as const, recipe: 'steel_l',
    baseBatchesPerDay: BUILDINGS.smelter.batchesPerDayByLevel![0], postBonus, workforce, runPct, staffedDays };
  const rate = computeRates({ planetMultiplier: 0.9, population: world.population, residents, team: teamMix(residents, 1),
    storageCapT: 1000, stocks: { ore: 200, carbon }, deposits: {}, industries: [post] } as unknown as Parameters<typeof computeRates>[0]).industries[0]!;
  const shift = { world: { planetMultiplier: 0.9 }, posts: [post] } as unknown as ShiftInput;
  return change('smelter', { workforce, runPct, workforceOptimal: Math.round(posts * 10) / 10, workforceU: rate.workforceU,
    effBatchesPerDay: Math.round(rate.effBatchesPerDay * 100) / 100, limiting: rate.limiting },
  { ...world, shift, peoples: { ...world.peoples, forged: { ...world.peoples.forged, awakeShare: 1 } } });
}
const best = recommendedCrew(jobsOptimal('smelter', 1, world.population));

describe('the service level of a building', () => {
  it('is whole with the best crew at full rate, whatever the world and the person in charge add', () => {
    expect(smelter(best)).toEqual({ share: 1, hold: null });
    expect(smelter(best, { postBonus: 0.2 })).toEqual({ share: 1, hold: null });
    expect(bestCrew(world.buildings.find((b) => b.id === 'smelter')!, world.population)).toBe(best);
  });

  it('follows the rate, the crew and the missing goods of the simulation', () => {
    expect(smelter(best, { runPct: 50 }).hold).toBe('rate');
    expect(smelter(best, { runPct: 50 }).share).toBeCloseTo(0.5, 2);
    const half = smelter(best / 2);
    expect(half.hold).toBe('crew');
    expect(half.share).toBeCloseTo(industryEfficiency(best / 2 / jobsOptimal('smelter', 1, world.population)), 2);
    // Several peoples learn to work together on the first day.
    expect(smelter(best, { staffedDays: 0 })).toMatchObject({ hold: 'crew' });
    expect(smelter(best, { carbon: 0 })).toEqual({ share: 0, hold: 'input:carbon' });
    expect(change('smelter', { runPct: 50 })).toMatchObject({ hold: 'rate' });
    expect(change('smelter', { runPct: 100, workforceU: 0.2, limiting: 'understaffed' })).toMatchObject({ hold: 'crew' });
    // Too many hands slow the work too.
    expect(change('smelter', { runPct: 100, workforceU: 1.6 })).toMatchObject({ hold: 'crew' });
  });

  it('names what stops it', () => {
    const none = { effBatchesPerDay: 0 };
    expect(change('smelter', { ...none, limiting: 'no_team' })).toEqual({ share: 0, hold: 'crew' });
    expect(change('smelter', { ...none, limiting: 'paused', runPct: 0 })).toEqual({ share: 0, hold: 'paused' });
    expect(change('smelter', { ...none, limiting: 'storage_full' })).toEqual({ share: 0, hold: 'full' });
    expect(change('smelter', { limiting: 'storage_brake' })).toMatchObject({ hold: 'slowing' });
    expect(change('mine', { ...none, recipe: 'extract:ore', limiting: 'deposit_dry' })).toEqual({ share: 0, hold: 'deposit' });
    expect(change('ruin', {})).toEqual({ share: 0, hold: 'damage' });
    // Its state says it already.
    expect(change('study', {})).toEqual({ share: 0, hold: null });
  });

  it('counts a generic mine and a mine without a seam against their own ceilings', () => {
    const mine = world.buildings.find(b => b.id === 'mine')!;
    expect(bestCrew(mine, world.population)).toBeNull();
    expect(change('mine', {})).toEqual({ share: 1, hold: null });
    expect(change('mine', { runPct: 50, effBatchesPerDay: GENERIC_MINE.totalPerDay / 2 })).toEqual({ share: 0.5, hold: 'rate' });
    expect(change('mine', { runPct: 0, effBatchesPerDay: 0, limiting: 'paused' })).toEqual({ share: 0, hold: 'paused' });
    expect(change('mine', { effBatchesPerDay: 0, limiting: 'storage_full' })).toEqual({ share: 0, hold: 'full' });
    expect(change('mine', { recipe: 'extract:ore', effBatchesPerDay: TRACE_MINING_T_PER_DAY / 4 }).share).toBeCloseTo(0.25, 9);
  });

  it('takes the coverage of a service as the server counts it', () => {
    expect(change('port', {})).toEqual({ share: 0.31, hold: 'crew' });
    const asleep = { service: { rate: 0.6, present: 30, needed: 50, standby: 4, lacks: ['fuel_cells'] } };
    expect(change('port', asleep)).toEqual({ share: 0.6, hold: 'input:fuel_cells' });
    expect(change('port', { service: { ...asleep.service, rate: 1 } })).toEqual({ share: 1, hold: null });
  });

  it('compares a generator with its full power', () => {
    expect(change('solar', {})).toEqual({ share: 0.19 / GENERATOR_CELLS[0], hold: 'weather' });
    const power = structuredClone(world.power!);
    Object.assign(power.sites[0]!.reading, { now: 0, reasons: { ...power.sites[0]!.reading.reasons, stop: 'storage_full' } });
    expect(change('solar', {}, { ...world, power })).toEqual({ share: 0, hold: 'full' });
  });

  it('needs energy for the artificial land', () => {
    const land = (powered: boolean) => ({ ...world, land: { buildingId: 'land', powered } }) as unknown as PlanetDetail;
    expect(change('solar', { key: 'artificial_land' }, land(false))).toEqual({ share: 0, hold: 'energy' });
    expect(change('solar', { key: 'artificial_land' }, land(true))).toEqual({ share: 1, hold: null });
  });
});

describe('the crews of the buildings', () => {
  it('knows a kind for every building of the game', () => {
    expect(Object.keys(EMPLOYER_OF).sort()).toEqual(Object.keys(BUILDINGS).sort());
  });
  it('leaves out only a first construction', () => {
    expect(world.buildings.filter(isSite).map((b) => b.id)).toEqual(['depot']);
  });
  it('counts the hands really at work', () => {
    expect(handsAtWork(world)).toBeCloseTo(98 / 102, 9);
    expect(handsAtWork({ ...world, buildings: [] })).toBe(1);
  });
  it('lists each missing good once, those of the lines of a farm too', () => {
    const lines = [{ limiting: 'input:water' }, { limiting: 'input:phosphor' }, { limiting: 'ok' }] as unknown as PlanetBuilding['lines'];
    expect(missingInputs({ limiting: 'input:water', lines })).toEqual(['water', 'phosphor']);
    expect(missingInputs({ limiting: 'ok', lines: null })).toEqual([]);
  });
});
