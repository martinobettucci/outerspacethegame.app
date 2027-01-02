/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 | docs/MANUAL_PLAN.md §10.166 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 */
import { emptyResidents, FEED_DAYS, HOME_CREW, HOME_RESIDENTS, homeCrewSize, residentNeeds, type Residents } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { interiorLabels } from '../i18n/interiorLabels';
import { contentSignature } from '../scenes/three/sideview/stage';
import { partOfDay, sampleOf, skyOf, skyStep } from './homes';
import { hasInterior, roomPlan, type RoomPlan, type RoomState } from './roomPlan';
import { objectName, roomLine, signText } from './signs';

const people = (human: [number, number, number], forged = 0, vess: [number, number, number] = [0, 0, 0], worn = 0): Residents => {
  const at = ([children, actives, seniors]: [number, number, number]) => ({ children, actives, seniors });
  return { human: at(human), forged: at([0, forged, worn]), vess: at(vess) };
};
const site = { key: 'residential', id: 'home', level: 1, status: 'active', workforce: 15, workforceOptimal: 15 } as PlanetBuilding;
const flow = (amount: number) => ({ amount, ratePerDay: 0 });
const calm = { state: 'stable', amountT: 9, ratePerDay: 0, dryAt: null, deathAt: null };
function read({ patch = {}, counts = people([60, 100, 30], 20, [10, 30, 5]), world = {}, sky }: { patch?: object; counts?: Residents; world?: object; sky?: RoomState['sky'] } = {}): RoomPlan {
  const building = { ...site, ...patch } as PlanetBuilding, needs = residentNeeds(counts, false, 0);
  const population = Object.values(counts).reduce((n, p) => n + p.children + p.actives + p.seniors, 0);
  const planet = {
    buildings: [building], population, popCap: 400, clockDeadlines: {},
    peoples: { counts, needs, table: { served: needs.meals, eaten: { human: {}, vess: {} } }, forged: { awake: counts.forged.actives, standby: 0 } },
    demographics: { employmentRate: 0.9, birthsPerDay: 2 }, survivalForecasts: { water: calm, food: calm, oxygen: null },
    stock: { food_1: flow(needs.food * FEED_DAYS * 2), water: flow(needs.water * FEED_DAYS * 2) }, ...world,
  } as unknown as PlanetDetail;
  return roomPlan({ building, planet, craft: null, gear: null, vehicles: null, sky });
}
const at = (hour: number, height = 0.5) => ({ hour, height });

describe('who is drawn in the homes', () => {
  it('opens the building, and its first construction site', () => {
    expect(hasInterior(site)).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing' })).toBe(true);
  });
  it.each([1, 2, 3])('keeps the proportions of the world at level %i, within the places of the level', (level) => {
    const counts = people([600, 1000, 300], 200, [100, 300, 50]), all = sampleOf(counts, level), limit = HOME_RESIDENTS[level - 1]!;
    expect(all).toHaveLength(limit);
    const share = (f: (r: (typeof all)[number]) => boolean) => all.filter(f).length / limit;
    expect(Math.abs(share((r) => r.age === 'children') - 700 / 2550)).toBeLessThan(1.5 / limit);
    expect(Math.abs(share((r) => r.age === 'seniors') - 350 / 2550)).toBeLessThan(1.5 / limit);
    expect(Math.abs(share((r) => r.people === 'vess') - 450 / 2550)).toBeLessThan(2 / limit);
  });
  it('gives one place to an age that exists, and none to one that does not', () => {
    const some = sampleOf(people([1, 5000, 2]), 1), ages = (a: ReturnType<typeof sampleOf>) => new Set(a.map((r) => r.age));
    expect(ages(some)).toEqual(new Set(['children', 'actives', 'seniors']));
    expect(some).toHaveLength(HOME_RESIDENTS[0]);
    expect(ages(sampleOf(people([0, 5000, 2]), 3)).has('children')).toBe(false);
    expect(sampleOf(emptyResidents(), 3)).toEqual([]);
  });
  it('draws each resident of a very small world once, and no Forged child', () => {
    expect(sampleOf(people([1, 3, 1]), 3)).toHaveLength(5);
    expect(sampleOf(people([300, 100, 0], 800), 3).filter((r) => r.people === 'forged' && r.age === 'children')).toEqual([]);
  });
  it('counts the crew apart, by sixths of the best one', () => {
    for (const level of [1, 2, 3]) {
      expect(homeCrewSize(0, level)).toBe(0);
      expect(homeCrewSize(1, level)).toBeGreaterThan(0);
      expect(homeCrewSize(6, level)).toBe(HOME_CREW[level - 1]);
    }
    expect(read({ patch: { workforce: 0 } }).homes).toMatchObject({ staff: 0, state: 'lived' });
  });
});

describe('the hour of the homes', () => {
  it.each([[0, 'night'], [5, 'night'], [6, 'morning'], [9, 'work'], [16.9, 'work'], [18, 'evening'], [21.9, 'evening'], [23, 'night'], [24, 'night']] as const)('at %s h it is %s', (hour, part) => {
    expect(partOfDay(hour)).toBe(part);
  });
  it('empties a part of the adults in the work hours only', () => {
    const out = (hour: number, world = {}) => read({ sky: at(hour), world }).homes!.out;
    expect(out(10)).toBeGreaterThan(0);
    expect(out(10)).toBeLessThan(read().homes!.residents.filter((r) => r.age === 'actives').length);
    for (const hour of [2, 6, 19]) expect(out(hour)).toBe(0);
    expect(out(10, { demographics: { employmentRate: 0, birthsPerDay: 0 } })).toBe(0);
    // One adult stays, even if everybody has work.
    const busy = (adults: number) => read({ sky: at(10), counts: people([0, adults, 0]), world: { demographics: { employmentRate: 1, birthsPerDay: 0 } } }).homes!.out;
    expect(busy(1)).toBe(0);
    expect(busy(2)).toBe(1);
  });
  it('reads the light from the sun and takes its day without a sky', () => {
    expect(read({ sky: at(12, 0.9) }).homes!.daylight).toBe(1);
    expect(read({ sky: at(1, -0.9) }).homes!.daylight).toBe(0);
    expect(read().homes).toMatchObject({ part: 'work', daylight: 1 });
  });
});

describe('stores and shortages of the homes', () => {
  it('fills shelves and tank with the days that they hold', () => {
    const half = read({ world: { stock: { food_1: flow(0), water: flow(0) } } }).homes!;
    expect(half).toMatchObject({ food: 0, water: 0 });
    expect(read().homes).toMatchObject({ food: 1, water: 1, short: [] });
    const needs = residentNeeds(people([60, 100, 30], 20, [10, 30, 5]), false, 0);
    expect(read({ world: { stock: { water: flow((needs.water * FEED_DAYS) / 2) } } }).homes!.water).toBeCloseTo(0.5);
  });
  it('says a shortage that the world already reads, once, in words', () => {
    const dry = read({ world: { survivalForecasts: { water: { ...calm, state: 'countdown' }, food: calm, oxygen: null } } });
    expect(dry.homes!.short).toEqual(['water']);
    expect(dry.notes).toContainEqual({ say: 'short', goods: ['water'] });
    expect(read({ world: { clockDeadlines: { food: '2030-01-01' } } }).homes!.short).toEqual(['food']);
    const counts = people([60, 100, 30]), needs = residentNeeds(counts, false, 0);
    const poor = { peoples: { counts, needs, table: { served: { human: needs.meals.human * 0.7, vess: 0 }, eaten: {} }, forged: { awake: 0, standby: 0 } } };
    expect(read({ counts, world: poor }).homes!.short).toEqual(['food']);
    for (const lang of ['en', 'fr'] as const) expect(interiorLabels[lang].short('x')).toContain('x');
  });
  it('has nobody to feed in a world of Forged', () => {
    expect(read({ counts: people([0, 0, 0], 80), world: { stock: {} } }).homes!.short).toEqual([]);
  });
});

describe('states of the homes', () => {
  it.each([
    ['works', { status: 'constructing', upgradeTo: 2 }], ['works', { status: 'demolishing' }],
    ['repair', { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['lived', {}], ['lived', { workforce: 0 }],
  ] as const)('is %s for %o, with its residents', (state, patch) => {
    const plan = read({ patch });
    expect(plan.homes!.state).toBe(state);
    expect(plan.active).toBe(true);
    expect(plan.homes!.residents.length).toBeGreaterThan(0);
  });
  it('is empty and dark once abandoned', () => {
    const plan = read({ patch: { condition: { hp: 5, maxHp: 9, abandoned: true } } });
    expect(plan).toMatchObject({ active: false, crew: 0, homes: { state: 'closed', residents: [], staff: 0, cradles: 0 } });
    expect(plan.notes).toContainEqual({ say: 'closed' });
  });
  it('tells damage beside the life that goes on, and an absent crew', () => {
    expect(read({ patch: { condition: { hp: 5, maxHp: 9 } } })).toMatchObject({ homes: { damaged: true, state: 'lived' }, notes: [{ say: 'homesDamaged' }] });
    expect(read({ patch: { workforce: 0 } }).notes).toEqual([{ say: 'homesUnserved' }]);
    expect(read({ patch: { status: 'constructing', upgradeTo: 2 } }).notes).toEqual([{ say: 'homesWorks' }]);
    expect(read({ patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }).notes).toEqual([{ say: 'homesRepair' }]);
    expect(read().notes).toEqual([]);
  });
});

describe('objects and words of the homes', () => {
  it('opens the people, the stock, the crew and the level', () => {
    const plan = read(), of = (id: string) => plan.objects.find((o) => o.id === id)?.action;
    for (const place of ['homes', 'circle', 'children', 'seniors']) expect(of('place-' + place)).toEqual({ open: 'people' });
    expect(of('bulk-water')).toEqual({ open: 'stock', resource: 'water' });
    expect(of('bulk-food_1')).toEqual({ open: 'stock', resource: 'food_1' });
    expect(of('desk-shift')).toEqual({ open: 'desk', desk: 'shift' });
    expect(of('desk-level')).toEqual({ open: 'desk', desk: 'level' });
    expect(read({ patch: { level: 3 } }).objects.some((o) => o.id === 'desk-level')).toBe(false);
  });
  it.each(['en', 'fr'] as const)('writes the true counts in %s, never the sample', (lang) => {
    const counts = people([60, 100, 30], 20, [10, 30, 5]), plan = read({ counts }), o = (id: string) => plan.objects.find((x) => x.id === id)!;
    expect(roomLine(plan, lang)).toMatch(/255/);
    expect(objectName(o('place-children'), lang)).toMatch(/70/);
    expect(objectName(o('place-seniors'), lang)).toMatch(/35/);
    expect(signText(o('place-children'), lang)).toMatch(/70/);
    for (const x of plan.objects) expect(objectName(x, lang)).not.toMatch(/undefined|NaN/);
  });
});

describe('the sky as the room reads it', () => {
  it('moves by steps that never change the part of the day', () => {
    expect(skyStep(9.31, 0.401)).toBe(skyStep(9.38, 0.399));
    expect(skyStep(9.31, 0.4)).not.toBe(skyStep(9.41, 0.4));
    for (let hour = 0; hour < 24; hour += 0.01) expect(partOfDay(skyOf(skyStep(hour, 0))!.hour), String(hour)).toBe(partOfDay(hour));
  });
  it('has no hour while the world gives no sky', () => expect(skyOf('')).toBeUndefined());
});

describe('what builds the homes again', () => {
  const key = (a: Parameters<typeof read>[0]) => contentSignature(read(a));
  it('follows the stores and the light in place', () => {
    const was = key({ sky: at(9, 0.4) });
    expect(key({ sky: at(10, 0.6) })).toBe(was);
    expect(key({ sky: at(9, 0.4), world: { stock: {} } })).toBe(was);
    expect(key({ sky: at(9, 0.4), world: { clockDeadlines: { food: '2030-01-01' } } })).toBe(was);
  });
  it('is not disturbed by a birth that changes no figure of the sample', () => {
    expect(key({ counts: people([600, 1000, 300]) })).toBe(key({ counts: people([601, 1000, 300]) }));
  });
  it('changes with the part of the day, the crew, the sample and the works', () => {
    const was = key({ sky: at(9) });
    expect(key({ sky: at(19) })).not.toBe(was);
    expect(key({ sky: at(9), patch: { workforce: 0 } })).not.toBe(was);
    expect(key({ sky: at(9), counts: people([0, 100, 30]) })).not.toBe(was);
    expect(key({ sky: at(9), patch: { status: 'constructing', upgradeTo: 2 } })).not.toBe(was);
  });
});
