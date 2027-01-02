/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @verifies docs/BACKLOG.md#O2-57 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 | docs/ANIMATION.md §18 */
import { HOME_CREW, HOME_RESIDENTS } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { household } from './homesCrew';
import {
  bedsAt, BUNK, CRADLES, ENDS, flightsAt, FLOORS, homesRoom, HOUSE, KITCHEN, LANE, LIFT_AT, LINEN, PLANTERS, roofAt, RUN, SEATS, seatsAt, SLABS, STEP, STOREY, TABLE, type Group,
} from './homesPlan';
import { PERSON } from './people';
import { sampleHomes } from './sampleRoom';
import { Traffic } from './traffic';

const levels = [1, 2, 3] as const, parts = ['morning', 'work', 'evening', 'night'] as const, groups = Object.keys(SEATS) as Group[];
/** Is there a floor under this point? */
const floored = (x: number, z: number, floor: number, level: number) => floor === 0 ? x > 0 && x < ENDS[level - 1]! : SLABS.some((s) => s.floor === floor && s.level <= level && x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1);

describe('the house in metres', () => {
  it('grows by one body at each level and keeps the rest where it was', () => {
    for (const level of [2, 3] as const) {
      const was = level - 1;
      expect(homesRoom(level).length).toBeGreaterThan(homesRoom(was).length);
      for (const g of groups) expect(seatsAt(g, level).slice(0, seatsAt(g, was).length), g).toEqual(seatsAt(g, was));
      for (const b of bedsAt(was)) expect(bedsAt(level)).toContainEqual(b);
      for (const f of flightsAt(was)) expect(flightsAt(level)).toContainEqual(f);
      expect(bedsAt(level).length).toBeGreaterThan(bedsAt(was).length);
    }
  });
  it('has one height for every storey, and steps that a person climbs', () => {
    expect(STEP.count * STEP.rise).toBeCloseTo(STOREY);
    expect(STEP.rise).toBeLessThan(0.2);
    expect(STEP.run).toBeGreaterThan(0.24);
    expect(FLOORS[1] - HOUSE.slab).toBeGreaterThan(PERSON * 1.4);
  });
  it('leaves the height of a seated person between the two beds of a bunk', () => {
    const [low, high] = BUNK.beds;
    expect(high - low).toBeGreaterThan(1);
    expect(BUNK.post).toBeGreaterThan(high);
  });
  it.each(levels)('level %i: every seat, bed, cradle and planter stands on a floor, under the roof', (level) => {
    for (const s of groups.flatMap((g) => seatsAt(g, level))) {
      expect(floored(s.x, s.z, s.floor, level), JSON.stringify(s)).toBe(true);
      if (s.x < ENDS[1]) expect(roofAt(s.x) - FLOORS[s.floor]).toBeGreaterThan(1.75);
    }
    for (const b of bedsAt(level)) { expect(floored(b.x, b.z, 1, level)).toBe(true); expect(roofAt(b.x) - b.y).toBeGreaterThan(0.75); }
    for (const x of CRADLES.x) { expect(floored(x, CRADLES.stand, 2, level)).toBe(true); expect(roofAt(x) - FLOORS[2]).toBeGreaterThan(1.8); }
    for (const p of PLANTERS) if (p.level <= level) expect(floored(p.x, p.z, p.floor, level)).toBe(true);
  });
  it.each(levels)('level %i: each flight leaves one floor and lands on the next one', (level) => {
    for (const f of flightsAt(level)) {
      expect(floored(f.x + 0.4, LANE.z, f.floor, level), f.id).toBe(true);
      expect(floored(f.x - RUN - 0.3, LANE.z, f.floor + 1, level), f.id).toBe(true);
      // Nothing but air over the steps.
      expect(floored(f.x - RUN / 2, LANE.z, f.floor + 1, level), f.id).toBe(false);
    }
    expect(floored(LIFT_AT.x, LIFT_AT.z, 1, level)).toBe(false);
    expect(floored(LIFT_AT.x, LIFT_AT.wait, 1, level)).toBe(true);
  });
  it('leaves room between two seats, between the table and the stove, and behind the chairs', () => {
    const all = groups.flatMap((g) => seatsAt(g, 3));
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => { if (a.floor === b.floor) expect(Math.hypot(a.x - b.x, a.z - b.z), JSON.stringify([a, b])).toBeGreaterThan(0.6); }));
    expect(TABLE.z0 - TABLE.reach - KITCHEN.stand).toBeGreaterThan(2);
  });
});

const mixes: [string, Parameters<typeof sampleHomes>[2]][] = [
  ['everybody', {}], ['only children', { human: [90, 0, 0], forged: [0, 0], vess: [0, 0, 0] }], ['only seniors', { human: [0, 0, 60], forged: [0, 0], vess: [0, 0, 40] }],
  ['only adults', { human: [0, 80, 0], forged: [0, 0], vess: [0, 30, 0] }], ['only the Forged', { human: [0, 0, 0], forged: [90, 0], vess: [0, 0, 0] }], ['one person', { human: [0, 1, 0], forged: [0, 0], vess: [0, 0, 0] }],
];
const live = (level: (typeof levels)[number], part: (typeof parts)[number], options: Parameters<typeof sampleHomes>[2] = {}) => { const plan = sampleHomes(level, part, options), facts = plan.homes!; return { plan, facts, house: household(plan.id, level, facts, plan.folk) }; };

it('leaves the cradles empty and tends the linen when only the Forged remain', () => {
  const visits = (humanAdults: number) => {
    const { house, facts } = live(3, 'work', { human: [0, humanAdults, 0], forged: [90, 0], vess: [0, 0, 0], births: 2, water: 0, food: 0 });
    const upstairs = house.shift.walkers.flatMap(w => w.stops).filter(s => s.y === FLOORS[2] && s.deed === 'work');
    expect(upstairs.some(s => s.x === LINEN.x)).toBe(true);
    return { taken: facts.cradles, visits: upstairs.filter(s => s.z === CRADLES.stand).length, short: facts.short };
  };
  expect(visits(0)).toEqual({ taken: 0, visits: 0, short: [] });
  // The head count decides even if a lone human is too small to appear in the sample.
  expect(visits(0.001)).toEqual({ taken: 2, visits: 2, short: ['food', 'water'] });
});

describe.each(mixes)('the household: %s', (_, options) => {
  it.each(levels.flatMap((level) => parts.map((part) => [level, part] as const)))('level %i, %s: everybody of the sample has one place of their own', (level, part) => {
    const { facts, house } = live(level, part, options), { shift, roles, sitters, sleepers } = house;
    // Nobody is left out, nobody is there twice.
    const home = roles.filter((r) => r.dress === 'home').length + sleepers.length;
    expect(home).toBe(facts.residents.length - facts.out);
    expect(roles).toHaveLength(shift.walkers.length);
    expect(roles.filter((r) => r.dress === 'apron')).toHaveLength(facts.staff);
    for (const age of ['children', 'seniors'] as const) expect([...roles, ...sleepers.map((s) => s.role)].filter((r) => r.age === age)).toHaveLength(facts.residents.filter((r) => r.age === age).length);
    expect(new Set(sitters.map((s) => s.seat)).size).toBe(sitters.length);
    expect(new Set(sleepers.map((s) => s.bed)).size).toBe(sleepers.length);
    // The Forged neither eat nor lie in a bed.
    expect(sitters.filter((s) => s.does === 'eats' && s.role.people === 'forged')).toEqual([]);
    expect(sleepers.filter((s) => s.role.people === 'forged')).toEqual([]);
    if (part === 'night') expect(sitters.filter((s) => s.role.people !== 'forged').length).toBe(Math.max(0, facts.residents.filter((r) => r.people !== 'forged').length - bedsAt(level).length));
    else expect(sleepers).toEqual([]);
    // Only children sit on the small stools.
    expect(sitters.filter((s) => s.seat.kind === 'stool' && s.role.age !== 'children')).toEqual([]);
    // Every tool has an owner, and every owner their tool.
    const used = shift.walkers.flatMap((w) => w.stops.flatMap((s) => s.uses ?? []));
    for (const t of house.tools.slice(0, facts.staff ? undefined : 0)) expect(new Set(house.tools.map((o) => o.id)).size, t.id).toBe(house.tools.length);
    for (const id of new Set(used)) expect([...house.tools.map((t) => t.id), ...sitters.map((s) => s.uses)]).toContain(id);
  });
});

describe('what the hour does to the household', () => {
  it('puts the family at the table in the evening, and the adults out at work by day', () => {
    for (const level of levels) {
      const eats = (part: (typeof parts)[number]) => live(level, part).house.sitters.filter((s) => s.does === 'eats').length;
      expect(eats('evening')).toBeGreaterThan(2);
      expect(eats('night')).toBe(0);
      expect(live(level, 'work').facts.out).toBeGreaterThan(0);
      expect(live(level, 'evening').facts.out).toBe(0);
    }
  });
  it('is the same household for the same hour, and has no crew without hands', () => {
    expect(live(2, 'evening').house).toEqual(live(2, 'evening').house);
    const alone = live(2, 'evening', { workforce: 0 });
    expect(alone.house.roles.some((r) => r.dress === 'apron')).toBe(false);
    expect(alone.house.sitters).toHaveLength(live(2, 'evening').house.sitters.length);
    expect(live(3, 'work').house.roles.filter((r) => r.dress === 'apron')).toHaveLength(HOME_CREW[2]);
    expect(live(3, 'work').facts.residents).toHaveLength(HOME_RESIDENTS[2]);
  });
});

describe('ways of their own', () => {
  it.each(levels.flatMap((level) => (['morning', 'work', 'evening', 'night'] as const).map((part) => [level, part] as const)))('level %i, %s: nobody ever comes near somebody else on the same floor, and nobody waits', (level, part) => {
    const { house } = live(level, part), yard = new Traffic(house.shift, house.shift.walkers.length), close: string[] = [];
    let waited = 0;
    for (let t = 0; t < 600; t += 0.1) {
      yard.tick(0.1);
      yard.people.forEach((p, i) => {
        waited = Math.max(waited, p.waited);
        yard.people.slice(i + 1).forEach((q, k) => { if (Math.abs(p.y - q.y) < 1.6 && (p.beat.moving || q.beat.moving) && Math.hypot(p.x - q.x, p.z - q.z) < 0.5) close.push(`${i} and ${i + 1 + k} at ${t.toFixed(1)} s, ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)}`); });
      });
    }
    expect(close.slice(0, 5)).toEqual([]);
    expect(waited).toBe(0);
  });
});
