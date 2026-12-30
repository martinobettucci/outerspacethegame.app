/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @verifies docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 */
import { describe, expect, it } from 'vitest';
import { settleDay, starterWorld, DAY_MS } from './balance/starterWorld.js';
import { portWith } from '../test/home.js';
import { foundingSupplies, homeAfterLaunch } from './founding.js';
import { habitatManifest } from './orbitals.js';
import { clockDeaths, CLOCK_DAYS, type Pyramid } from './popv2.js';
import {
  bury, buryClock, clockPeoples, emptyResidents, hasLivingResidents, headcount, LIVING,
  residentTotals, settleResidents, type Residents,
} from './residents.js';
import { refusalText, refusals } from './refusals/index.js';
import { advanceSchool, schoolWork, tradesForResidents } from './school.js';
import { tradeCounts, tradeTotal } from './trades.js';

const ages = (children: number, actives: number, seniors: number): Pyramid => ({ children, actives, seniors });
const company = (): Residents => ({
  human: ages(12, 36, 6), vess: ages(4, 12, 2), forged: ages(0, 40, 4),
});

describe('Hunger and thirst', () => {
  it('takes one share of all exposed children and seniors, regardless of people', () => {
    const before = company();
    const { left, lost } = buryClock(before, 6, LIVING);
    expect(left).toEqual({ human: ages(9, 36, 4.5), vess: ages(3, 12, 1.5), forged: before.forged });
    expect(lost).toEqual(ages(4, 0, 2));
    expect(before).toEqual(company());
    // Illness, crowding and lack of work still take all ages.
    expect(bury(before, 36, LIVING).lost).toEqual(ages(8, 24, 4));
  });

  it('takes the exact excess from the two adult groups only after the combined pool is empty', () => {
    const r = company();
    expect(buryClock(r, 24, LIVING).lost).toEqual(ages(16, 0, 8));
    expect(buryClock(r, 36, LIVING)).toEqual({
      left: { human: ages(0, 27, 0), vess: ages(0, 9, 0), forged: r.forged }, lost: ages(16, 12, 8),
    });
    const adults = { ...emptyResidents(), human: ages(0, 1.125, 0) };
    expect(buryClock(adults, 0.125, LIVING).left.human).toEqual(ages(0, 1, 0));
    for (const n of [0, -1]) expect(buryClock(r, n, LIVING).left).toEqual(r);
    expect(buryClock(r, Infinity, []).left).toEqual(r);
    expect(buryClock(r, Infinity, [...LIVING, 'forged']).left).toEqual({ ...emptyResidents(), forged: r.forged });
  });

  it('spares even the children of a fed people when the hungry people lose adults', () => {
    const r = company();
    const among = clockPeoples('food', { meals: { human: 2, vess: 1 } }, { meals: { human: 2, vess: 0.8 } });
    expect(buryClock(r, 10, among)).toEqual({
      left: { ...r, vess: ages(0, 8, 0) }, lost: ages(4, 4, 2),
    });
  });

  it.each([1, 3600])('preserves the fractional first day, every daily toll and the last day at ×%i', speed => {
    for (const days of Object.values(CLOCK_DAYS)) {
      let r = company();
      const at = (day: number) => day * DAY_MS / speed;
      const end = days + 0.75;
      for (let day = 1; day <= days + 1; day++) {
        const now = Math.min(end, day);
        const exposed = headcount(r.human) + headcount(r.vess);
        const due = clockDeaths(exposed, at(now), at(end), days, speed);
        const { left, lost } = buryClock(r, due, LIVING);
        expect(headcount(lost)).toBeCloseTo(due, 11);
        expect(headcount(residentTotals(left))).toBeCloseTo(headcount(residentTotals(bury(r, due, LIVING).left)), 11);
        expect(left.forged).toEqual(r.forged);
        if (day === 1) {
          expect(due).toBeCloseTo(72 / days / 4, 12);
          expect(lost.actives).toBe(0);
        }
        if (lost.actives > 1e-10) expect(left.human.children + left.vess.children + left.human.seniors + left.vess.seniors).toBe(0);
        if (now < end) expect(hasLivingResidents(left)).toBe(true);
        r = settleResidents(left).residents;
      }
      expect(r).toEqual({ ...emptyResidents(), forged: company().forged });
    }
  });

  it('leaves no fractional Vess at the exact deadline to keep a mixed class alive', () => {
    const r = { ...emptyResidents(), vess: ages(0.1, 0.1, 0.3), forged: company().forged };
    const { left } = buryClock(r, headcount(r.vess), LIVING);
    expect(left).toEqual({ ...emptyResidents(), forged: r.forged });
    expect(hasLivingResidents(left)).toBe(false);
  });

  it('uses the same order in the single-people starter study', () => {
    const world = starterWorld(0);
    world.pyramid = ages(20, 60, 30);
    world.stock = { food_2: 1000 };
    const tally = settleDay(world, [], {}, 1, 1, { illness: 0, over: 0, deadlines: { water: 3 * DAY_MS } });
    expect(tally.famine).toBeCloseTo(109 / 3, 9);
    expect(world.pyramid.actives).toBe(60);
  });
});

const target = { civilian: 20, engineer: 35, medic: 20, official: 20, soldier: 5 };
const roll = { target, training: { medic: 4 }, active: { soldier: 9 }, senior: { medic: 2 } };
const chassis = (): Residents => ({ ...emptyResidents(), forged: ages(0, 100, 4) });

describe('Changing the trades of the Forged', () => {
  it('reads the actual census even below a single seat and at either end of life', () => {
    expect(hasLivingResidents(emptyResidents())).toBe(false);
    expect(hasLivingResidents(chassis())).toBe(false);
    for (const who of ['human', 'vess'] as const) for (const age of ['children', 'actives', 'seniors'] as const) {
      const mixed = chassis();
      mixed[who][age] = 0.001;
      expect(hasLivingResidents(mixed)).toBe(true);
      expect(tradesForResidents(roll, mixed)).toEqual(roll);
    }
  });

  it('fills only whole specialist seats now, preserves worn skills and keeps the surplus civilian', () => {
    const r = chassis();
    r.forged.actives = 102.5;
    const applied = tradesForResidents(roll, r);
    expect(tradeCounts(applied.active, r.forged.actives)).toEqual({
      civilian: 22, engineer: 36, medic: 20, official: 20, soldier: 5,
    });
    expect(tradeTotal(applied.training)).toBe(0);
    expect(applied.senior).toEqual(roll.senior);
    expect(applied.target).toEqual(target);
    expect(roll.training).toEqual({ medic: 4 });
    expect(tradesForResidents(applied, r)).toEqual(applied);
    const skills = { active: { medic: 1 }, senior: { soldier: 1 } };
    expect(tradesForResidents(skills, r)).toEqual(skills);
  });

  it.each([true, false])('closes the old class and fits new chassis at the count, housing %s', housed => {
    const stale = schoolWork(company(), 4, DAY_MS);
    const day = advanceSchool(roll, chassis(), housed, DAY_MS, stale);
    expect(day.work).toBeUndefined();
    expect(day.continuing).toBe(false);
    expect(day.trades.active).toEqual({ engineer: 35, medic: 20, official: 20, soldier: 5 });
    expect(tradeTotal(day.trades.training)).toBe(0);
    const more = chassis();
    more.forged.actives += 20;
    const next = advanceSchool(day.trades, more, housed, DAY_MS);
    expect(next.work).toBeUndefined();
    expect(next.trades.active).toEqual({ engineer: 42, medic: 24, official: 24, soldier: 6 });
  });

  it.each(['human', 'vess'] as const)('restores a paid class on return of a single %s child', who => {
    const applied = tradesForResidents(roll, chassis());
    const mixed = chassis();
    mixed[who].children = 1;
    const change = { ...applied, target: { ...target, civilian: 0, medic: 40 } };
    const first = advanceSchool(change, mixed, true, DAY_MS);
    expect(first.trades.active?.medic).toBe(20);
    expect(first.trades.training).toEqual({ medic: 5 });
    expect(first.work).toMatchObject({ totalMs: DAY_MS, doneMs: 0 });
    expect(first.work!.price.fuel_cells).toBeGreaterThan(0);
    const waiting = advanceSchool(change, mixed, false, DAY_MS);
    expect(waiting.work).toBeUndefined();
    expect(waiting.trades.active?.medic).toBe(20);
  });
});

describe('First supplies', () => {
  it('names the coolant alone when it holds a Forged departure', () => {
    const short = refusals.notices.foundingCoolantShort(2.5);
    expect(refusalText(short, 'en')).toMatch(/2.5 T of coolant water/);
    expect(refusalText(short, 'fr')).toMatch(/2,5 T d’eau de refroidissement/);
  });

  it('asks only for the supplies of the Forged on arrival and when preparing a habitat', () => {
    const home = { ...emptyResidents(), forged: ages(0, 500, 0) };
    const refusal = habitatManifest(home.forged, { fuel_cells: 500 }, 'hot', home).refusal;
    for (const reason of [refusal, refusals.notices.foundingCoolantAbsent]) {
      const en = refusalText(reason, 'en'), fr = refusalText(reason, 'fr');
      expect(en).toMatch(/coolant water.+standby/);
      expect(fr).toMatch(/eau de refroidissement.+veille/);
      expect(en).not.toMatch(/food|oxygen|meals/i);
      expect(fr).not.toMatch(/nourriture|oxygène|repas/i);
    }
    const mixed = { ...home, vess: ages(0, 10, 0) };
    const plan = habitatManifest(residentTotals(mixed), { fuel_cells: 500 }, 'hot', mixed);
    expect(plan.refusal).toEqual(refusals.checks.food);
  });

  it('never invents human passengers from worn chassis', () => {
    const worn = { ...emptyResidents(), forged: ages(0, 0, 80) };
    expect(foundingSupplies({}, [worn]).lines).toEqual([]);
    expect(foundingSupplies({}, [chassis()]).lines.map(l => l.key)).toEqual(['cells', 'water']);
    expect(foundingSupplies({}, 1).lines.map(l => l.key)).toEqual(['food', 'water', 'oxygen']);
  });

  it('warns only about coolant at a Forged home even when human travellers take the last air and food', () => {
    const stores = { food_2: 12, oxygen: 8, water: 12 };
    expect(homeAfterLaunch(portWith(stores, chassis()), { expeditions: 1 }))
      .toEqual([{ key: 'water', left: 0, days: 0, forgedOnly: true }]);
    expect(homeAfterLaunch(portWith(stores, emptyResidents()), { expeditions: 1 })).toEqual([]);
    const launch = { expeditions: [chassis()] };
    const stock = { fuel_cells: 0.5, water: 100 };
    expect(homeAfterLaunch(portWith(stock, chassis()), launch)).toEqual([{ key: 'cells', left: 0, days: 0, forgedOnly: true }]);
    expect(homeAfterLaunch(portWith(stock, company()), launch)).toEqual([{ key: 'cells', left: 0, days: 0 }]);
  });
});
