/** @spec docs/BACKLOG.md#O4-25 | docs/DESIGN_GUIDE.md §10.1.1 | docs/COMBAT.md §30 */
/** @verifies docs/BACKLOG.md#O4-25 | docs/DESIGN_GUIDE.md §10.1.1 | docs/COMBAT.md §30 */
import { describe, expect, it } from 'vitest';
import { ammunition, AMMUNITION, AMMO_GOODS, shotCost } from './ammunition.js';
import { ALL_UNIT_KEYS, UNITS, type UnitKey } from './units.js';

/** The table of DESIGN_GUIDE §10.1.1, as written by the owner and the proposal. */
const TABLE: Array<[UnitKey, string, string, number, number]> = [
  ['turret_light', 'carbon', 'steel_l', 0.4, 0.1],
  ['turret_heavy', 'steel_l', 'steel_h', 1.6, 0.4],
  ['cannon', 'steel_l', 'steel_h', 1.2, 0.3],
  ['tank_ground', 'carbon', 'steel_h', 0.4, 0.1],
  ['tank_antiair', 'silicon', 'steel_l', 0.6, 0.15],
  ['tank_combined', 'silicon', 'steel_h', 0.7, 0.175],
];

describe('the ammunition of the garrison (DESIGN_GUIDE §10.1.1)', () => {
  it('has one row for each of the six units, with the figures of the guide', () => {
    expect(Object.keys(AMMUNITION).sort()).toEqual([...ALL_UNIT_KEYS].sort());
    for (const [key, mid, full, ore, other] of TABLE) {
      expect(AMMUNITION[key]).toEqual({ mid, full, oreT: ore, otherT: other });
      // Ore follows the attack, the other material is a quarter of the ore.
      expect(ore).toBeCloseTo(UNITS[key].atkL1 / 100, 9);
      expect(other).toBeCloseTo(ore / 4, 9);
    }
  });

  it('scales the quantities with the level like the attack', () => {
    expect(shotCost('turret_heavy', 1)).toEqual({ ore: 1.6, other: 0.4 });
    expect(shotCost('turret_heavy', 2)).toEqual({ ore: 2.24, other: 0.56 });
    expect(shotCost('tank_combined', 2)).toEqual({ ore: 0.98, other: 0.245 });
    expect(shotCost('tank_combined', 3)).toEqual({ ore: 1.33, other: 0.3325 });
    expect(() => shotCost('cannon', 3)).toThrow(RangeError);
  });

  it('names the five goods a shot can take', () => {
    expect([...AMMO_GOODS].sort()).toEqual(['carbon', 'ore', 'silicon', 'steel_h', 'steel_l']);
  });

  for (const [key, mid, full, ore, other] of TABLE) {
    describe(key, () => {
      it('does not fire just under one shot of ore', () => {
        const load = ammunition({ ore: ore - 0.001, [mid]: 100, [full]: 100 }, key, 1);
        expect(load).toMatchObject({ power: 0, spent: {}, shots: 0, atPower: 0 });
        expect(load.missing?.resource).toBe('ore');
        expect(load.missing?.tons).toBeCloseTo(0.001, 6);
        expect(load.missing?.power).toBe(0.5);
      });

      it('fires at 50 % with exactly one shot of ore and nothing else', () => {
        const load = ammunition({ ore }, key, 1);
        expect(load).toMatchObject({ power: 0.5, spent: { ore }, shots: 1, atPower: 1 });
        expect(load.missing).toEqual({ resource: mid, tons: other, power: 0.75 });
      });

      it('fires at 75 % with exactly one shot of the middle material', () => {
        const load = ammunition({ ore, [mid]: other }, key, 1);
        expect(load).toMatchObject({ power: 0.75, spent: { ore, [mid]: other }, shots: 1, atPower: 1 });
        expect(load.missing).toEqual({ resource: full, tons: other, power: 1 });
      });

      it('drops to 50 % just under one shot of the middle material', () => {
        const load = ammunition({ ore, [mid]: other - 0.001 }, key, 1);
        expect(load.power).toBe(0.5);
        expect(load.spent).toEqual({ ore });
        expect(load.missing?.tons).toBeCloseTo(0.001, 6);
      });

      it('fires at 100 % with the best material only, never both', () => {
        const load = ammunition({ ore: ore * 3, [mid]: 100, [full]: other }, key, 1);
        expect(load).toMatchObject({ power: 1, spent: { ore, [full]: other }, shots: 3, atPower: 1 });
        expect(load.spent).not.toHaveProperty(mid);
        expect(load.missing).toBeNull();
      });

      it('falls back to the middle material just under one shot of the best', () => {
        expect(ammunition({ ore, [mid]: other, [full]: other - 0.001 }, key, 1).power).toBe(0.75);
        expect(ammunition({ ore, [full]: other - 0.001 }, key, 1).power).toBe(0.5);
      });
    });
  }

  it('counts whole shots left, ore first, and those still at this power', () => {
    // 4.9 T of ore: three whole shots of a heavy turret. Steel for two of them only.
    expect(ammunition({ ore: 4.9, steel_h: 0.9 }, 'turret_heavy', 1))
      .toMatchObject({ power: 1, shots: 3, atPower: 2 });
  });

  it('is not fooled by a store that binary fractions leave a hair short', () => {
    const left = 1.2 - 0.4 - 0.4; // 0.39999999999999997
    expect(ammunition({ ore: left }, 'turret_light', 1)).toMatchObject({ power: 0.5, shots: 1 });
    expect(ammunition({ ore: 1.2 }, 'turret_light', 1).shots).toBe(3);
  });

  it('reads an empty store and refuses an unknown level', () => {
    expect(ammunition({}, 'cannon', 1)).toMatchObject({ power: 0, shots: 0, missing: { resource: 'ore', tons: 1.2 } });
    expect(() => ammunition({ ore: 10 }, 'cannon', 3)).toThrow(RangeError);
  });
});
