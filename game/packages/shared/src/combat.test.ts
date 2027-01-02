/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§5/§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10/§18 | docs/MANUAL_PLAN.md §6 */
import { describe, expect, it } from 'vitest';
import {
  COMBAT, canBoardTarget, combatStats, contactFraction, earnsSanctuary, escapeRound,
  fieldFraction, plunderSelection, protectedAt, shieldDeadlineMs, simultaneousVolley, groundFire,
  type AtmosphericTarget, type BattleFit, type Combatant, type FireOrder,
} from './combat.js';
import { GEAR, canFitGear } from './items.js';
import { HULLS, MIN_CREW, containersUsedTotal } from './ships.js';
import { ALL_UNIT_KEYS, UNITS, unitBuildCost, unitStats, type UnitKey } from './units.js';
import { vehicleCapacity } from './docks.js';

const fit: BattleFit = {
  category: 'combat', size: 'm', crew: 3, fuel: 20, anchored: false, externalObs: false, upgrades: {},
};

describe('O4 · account and sanctuary boundaries', () => {
  it('uses the founder radius, a wall-clock deadline, and permanent loss', () => {
    const start = Date.UTC(2026, 9, 15, 23, 55);
    const end = shieldDeadlineMs(start);
    expect(end - start).toBe(14 * 86_400_000);
    expect(protectedAt(start, false, 100, end - 1)).toBe(true);
    expect(protectedAt(start, false, 100.0001, end - 1)).toBe(false);
    expect(protectedAt(start, false, 0, end)).toBe(false);
    expect(protectedAt(start, true, 0, start)).toBe(false);
  });

  it('requires a level-three district and every permanent seat on eligible bodies', () => {
    expect(earnsSanctuary('s', [], 3)).toBe(false);
    expect(earnsSanctuary('m', ['diplomat'], 2)).toBe(false);
    expect(earnsSanctuary('m', ['diplomat'], 3)).toBe(true);
    expect(earnsSanctuary('l', ['diplomat','diplomat'], 3)).toBe(false);
    expect(earnsSanctuary('l', ['diplomat','soldier','diplomat'], 3)).toBe(false);
    expect(earnsSanctuary('l', ['diplomat','diplomat','diplomat'], 3)).toBe(true);
  });
});

describe('O4 · physical interception', () => {
  const p = (x: number, y = 0) => ({ x, y });
  it('detects earliest hit including endpoints, tangents, and starting within a field', () => {
    expect(contactFraction(p(0), p(10), p(7), 3)).toBeCloseTo(0.4);
    expect(contactFraction(p(10), p(0), p(4), 2)).toBeCloseTo(0.4);
    expect(contactFraction(p(1), p(5), p(8), 3)).toBe(1);
    expect(contactFraction(p(0), p(10), p(5, 3), 3)).toBe(0.5);
    expect(contactFraction(p(0), p(10), p(5, 3.00001), 3)).toBeNull();
    expect(contactFraction(p(0), p(0), p(0), 0)).toBe(0);
    expect(contactFraction(p(0), p(0), p(5), 3)).toBeNull();
    expect(contactFraction(p(0), p(10), p(-4), 3)).toBeNull();
    expect(contactFraction(p(0), p(10), p(14), 3)).toBeNull();
    expect(contactFraction(p(500_000), p(500_038), p(500_023), 3)).toBeCloseTo(20 / 38);
  });
  it('clips square junk cells on both axes with half-open edges', () => {
    expect(fieldFraction(p(-1), p(1), p(0), 0.5)).toBeCloseTo(0.375);
    expect(fieldFraction(p(1), p(-1), p(0), 0.5)).toBeCloseTo(0.375);
    expect(fieldFraction(p(-1, -0.25), p(1, -0.25), p(0), 0.5)).toBeCloseTo(0.375);
    expect(fieldFraction(p(-1, 0.25), p(1, 0.25), p(0), 0.5)).toBeNull();
    expect(fieldFraction(p(0), p(1), p(0), 0.5)).toBe(0);
    expect(fieldFraction(p(0,-1), p(0,1), p(0), 0.5)).toBeCloseTo(0.375);
    expect(fieldFraction(p(-0.75,0.25), p(0.25,-0.75), p(0), 0.5)).toBeNull();
  });
});

describe('O4 · live armament', () => {
  it('applies physical slot counts, both upgrade marks and OBS multipliers', () => {
    expect(combatStats(fit)).toMatchObject({ air: 30, ground: 30, mitigation: 0, rangePc: 3, canFire: true });
    const first = combatStats({ ...fit, upgrades: { weapon: 2, armor: 2, obs: 2 } });
    expect(first.air).toBeCloseTo(39 * 1.2);
    expect(first.mitigation).toBeCloseTo(0.15);
    expect(first.rangePc).toBeCloseTo(3.75);
    const second = combatStats({ ...fit, size: 'l', crew: 8, upgrades: { weapon: 3, armor: 3, obs: 3 } });
    expect(second.air).toBeCloseTo(85 * 4 * 1.4);
    expect(second.ground).toBeCloseTo(second.air);
    expect(second.mitigation).toBeCloseTo(0.30);
    expect(second.rangePc).toBeCloseTo(4.5);
    expect(combatStats({ ...fit, size: 's' }).air).toBeCloseTo(12 * 0.6);
    expect(combatStats({ ...fit, size: 's', externalObs: true }).air).toBe(12);
    expect(combatStats({ ...fit, size: 's', externalObs: true, upgrades: { weapon: 3 } }).ground).toBe(16);
  });

  it('checks every hull class at minimum crew and applies actual movement load', () => {
    for (const hull of Object.values(HULLS)) {
      const staffed = { ...fit, category: hull.category, size: hull.size, crew: MIN_CREW[hull.size] };
      expect(combatStats(staffed).canFire).toBe(hull.category === 'combat');
      expect(combatStats({ ...staffed, crew: staffed.crew - 1 }).canFire).toBe(false);
      expect(combatStats({ ...staffed, fuel: 0 }).air).toBe(0);
      expect(combatStats({ ...staffed, occupied: true }).ground).toBe(0);
      expect(combatStats({ ...staffed, anchored: true }).air).toBe(0);
    }
    const ship = { ...fit, category: 'cargo' as const, size: 'l' as const, cargoCapacity: 24 };
    expect(combatStats({ ...ship, cargoUsed: 24 }).speed).toBeLessThan(combatStats(ship).speed);
    expect(combatStats({ ...ship, flightSpeed: 43 }).speed).toBe(43);
    expect(combatStats({ ...ship, upgrades: { engine: 3 } }).speed).toBeGreaterThan(combatStats(ship).speed);
    expect(canFitGear(GEAR.colonizer!, [], {}, { accessory: 1, cargo: 1 }).ok).toBe(false);
  });

  it('separates boarding eligibility from a temporary loss of fire control', () => {
    expect(canBoardTarget({ ...fit, category: 'cargo', crew: 1 })).toBe(false);
    expect(canBoardTarget({ ...fit, category: 'cargo', crew: 0 })).toBe(true);
    expect(canBoardTarget({ ...fit, fuel: 0 })).toBe(true);
    expect(canBoardTarget({ ...fit, crew: 0 })).toBe(true);
    expect(canBoardTarget({ ...fit, anchored: true })).toBe(false);
    expect(canBoardTarget({ ...fit, category: 'probe', crew: 0, fuel: 0 })).toBe(false);
    expect(canBoardTarget({ ...fit, category: 'personal', crew: 0, fuel: 0 })).toBe(false);
  });
});

describe('O4 · simultaneous rounds and escape', () => {
  const member = (id: string, hp: number, threat = 30, mitigation = 0): Combatant =>
    ({ id, name: id, hp, threat, mitigation });
  const a = member('a', 30);
  const b = member('b', 30);
  const c = member('c', 60, 99, 0.3);
  const shot = (source: Combatant, targets: Combatant[]): FireOrder => ({
    source, candidates: targets.map((target) => ({ target, power: 30 })), priority: 'focus',
  });

  it('retains both lethal shots and groups converging fire before subtraction', () => {
    const events = [shot(a,[b]), shot(b,[a])];
    expect(simultaneousVolley(events).impacts.map((r) => r.hp)).toEqual([0,0]);
    expect(simultaneousVolley([...events].reverse())).toEqual(simultaneousVolley(events));
    expect(simultaneousVolley([shot(a,[c]), shot(b,[c])]).impacts).toEqual([{ id: c.id, damage: 42, hp: 18 }]);
    expect(a.hp).toBe(30);
    expect(c.hp).toBe(60);
  });
  it('selects one legal contact per battery and breaks ties by id', () => {
    const order = shot(member('d', 200), [c,b,a]);
    expect(simultaneousVolley([order]).hits[0]?.target).toBe('a');
    expect(simultaneousVolley([{ ...order, priority: 'strongest' }]).hits[0]?.target).toBe('c');
    expect(simultaneousVolley([{ ...order, focusId: 'b' }]).hits[0]?.target).toBe('b');
    expect(simultaneousVolley([shot(a, [a,member('x',0)])]).hits).toEqual([]);
  });
  it('applies the distinct initiator and defender windows and propulsion gate', () => {
    expect(escapeRound(true, 1, 100)).toBe(20);
    expect(escapeRound(false, 10, 10)).toBe(3);
    expect(escapeRound(false, 9, 8)).toBe(4);
    expect(escapeRound(false, 999, 1)).toBe(8);
    expect(escapeRound(false, 1, 100)).toBe(1);
    expect(escapeRound(false, 1, 0)).toBe(Infinity);
  });
});

describe('O4 · atmospheric batteries and balances', () => {
  const attacks: Record<UnitKey, [number, number, number]> = {
    turret_light: [40,0,0], turret_heavy: [160,0,0], cannon: [120,0,0],
    tank_ground: [0,60,60], tank_antiair: [90,90,90], tank_combined: [70,70,70],
  };
  it('covers every legal target and all fifteen variants', () => {
    let count = 0;
    const bands: AtmosphericTarget[] = ['hover','landed','landing'];
    for (const key of ALL_UNIT_KEYS) {
      expect(() => unitBuildCost(key, 0)).toThrow(RangeError);
      expect(() => unitStats(key, UNITS[key].levels + 1)).toThrow(RangeError);
      expect(groundFire(key, 1, 'space', 0)).toBe(0);
      for (let level = 1; level <= UNITS[key].levels; level++) {
        const unit = unitStats(key, level);
        expect(unit.slots).toBe(level);
        expect(unit.hp).toBe(Math.round(UNITS[key].hpL1 * unit.scale));
        expect(unit.mitigation).toBe(key === 'turret_heavy' ? 0.3 : 0);
        for (const [i, state] of bands.entries()) {
          expect(groundFire(key, level, state, COMBAT.bandPc)).toBeCloseTo(attacks[key][i]! * unit.scale);
        }
        count++;
      }
    }
    expect(count).toBe(15);
    expect(groundFire('cannon', 2, 'hover', 1.001)).toBe(0);
    expect(unitBuildCost('tank_ground', 3)).toEqual({ steel_l: 29 });
    expect(unitBuildCost('tank_antiair', 2)).toEqual({ steel_l: 28 });
  });
  it('counts exact-size homes, cargo and the indivisible census allowance', () => {
    expect(vehicleCapacity([])).toEqual({ s: 2, m: 2, l: 0 });
    expect(vehicleCapacity([1, 2])).toEqual({ s: 20, m: 14, l: 6 });
    expect(containersUsedTotal({ steel_l: 1 }, ['weapon_l2'], unitStats('cannon', 2).containers)).toBe(6);
    const articles = [{ id: 'b', value: 3 }, { id: 'a', value: 3 }, { id: 'x', value: 9 }, { id: 'c', value: 1 }];
    expect([...plunderSelection(articles)]).toEqual(['a','c']);
    expect([...plunderSelection([...articles].reverse())]).toEqual(['a','c']);
    expect([...plunderSelection([{ id: 'z', value: 1 }])]).toEqual([]);
  });
});
