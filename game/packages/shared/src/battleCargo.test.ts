/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
import { describe, expect, it } from 'vitest';
import { COMBAT } from './combat.js';
import { ALL_RESOURCE_IDS } from './resources.js';
import { JUNK_DECAY_KEEP_PER_DAY, JUNK_FIELD_EPSILON_T } from './junk.js';
import { afterCargoPick, battleFragments, cargoIntake, evalFloating, splitBattleCargo } from './battleCargo.js';

describe('the loose hold at a battle loss', () => {
  it('separates intact goods before the fragment share, including loose junk', () => {
    const hold = Object.freeze({ ore: 10, water: 4, junk: 1, fuel: 80, hp_pct: 100, fish: 42 });
    const { floating, separatedT } = splitBattleCargo(hold);
    expect(floating).toEqual({ ore: 1.5, water: 0.6, junk: 0.15 });
    expect(separatedT).toBeCloseTo(2.25);
    expect(battleFragments(15, separatedT)).toBeCloseTo(1.9125);
    expect(battleFragments(15)).toBe(15 * COMBAT.salvageFraction);
    expect(splitBattleCargo({})).toEqual({ floating: {}, separatedT: 0 });
  });

  it('disperses a tiny share without turning it into extra debris', () => {
    const lost = splitBattleCargo({ steel_l: 0.5, gold: 0, water: -1, ore: Infinity });
    expect(lost.floating).toEqual({});
    expect(lost.separatedT).toBeCloseTo(0.5 * COMBAT.cargoSurvival);
  });

  it.each([1, 3600])('thins each material once, with the same boundary at speed %s', scale => {
    const day = 86_400_000 / scale;
    const field = { water: 1, gold: JUNK_FIELD_EPSILON_T, ore: 0.101 };
    expect(evalFloating(field, 200, 100, scale)).toEqual({ water: 1, ore: 0.101 });
    expect(evalFloating(field, 200, 200 + day, scale)).toEqual({ water: JUNK_DECAY_KEEP_PER_DAY });
    expect(evalFloating(field, 200, 200 + 200 * day, scale)).toEqual({});
    expect(field.ore).toBe(0.101);
  });

  it.each([1, 3600])('keeps untouched piles on their own exact clock at speed %s', scale => {
    const day = 86_400_000 / scale;
    const stored = Object.freeze({ ore: 3, gold: 0.747, water: 0.101 });
    const live = evalFloating(stored, 0, 3 * day, scale);
    const remaining = afterCargoPick(stored, live, 'ore', 0.04);
    expect(remaining.gold).toBe(stored.gold);
    expect(remaining.water).toBeUndefined();
    const later = evalFloating(remaining, 0, 4 * day, scale);
    expect(later.ore).toBeCloseTo((live.ore! - 0.04) * JUNK_DECAY_KEEP_PER_DAY, 12);
    expect(later.gold).toBe(evalFloating(stored, 0, 4 * day, scale).gold);
    expect(afterCargoPick(stored, live, 'ore', live.ore! - 0.05)).toEqual({ gold: stored.gold });
    expect(afterCargoPick(stored, live, 'ore', live.ore!)).toEqual({ gold: stored.gold });
  });

  it('leaves no extra turn at exactly a tenth of a tonne after a decimal withdrawal', () => {
    for (const [stock, take] of [[0.4, 0.3], [0.55, 0.45], [0.8, 0.7], [1.1, 1]] as const) {
      const field = { ore: stock };
      expect(afterCargoPick(field, field, 'ore', take)).toEqual({});
      const left = afterCargoPick(field, field, 'ore', take - 0.000001);
      expect(left.ore).toBeCloseTo(JUNK_FIELD_EPSILON_T + 0.000001, 12);
    }
  });

  it.each([1, 3600])('conserves every loose material through successive partial loads at speed %s', scale => {
    const day = 86_400_000 / scale;
    const loose = Object.fromEntries(ALL_RESOURCE_IDS.map((id, i) => [id, 1 + i]));
    const { floating, separatedT } = splitBattleCargo(loose);
    expect(Object.keys(floating)).toHaveLength(ALL_RESOURCE_IDS.length);
    const total = Object.values(loose).reduce((a, b) => a + b);
    expect(separatedT).toBeCloseTo(total * COMBAT.cargoSurvival, 12);
    expect(separatedT + battleFragments(total, separatedT)).toBeLessThan(total);
    let balances = floating;
    for (const t of [day, 1.5 * day, 2 * day]) {
      for (const key of ALL_RESOURCE_IDS) {
        const live = evalFloating(balances, 0, t, scale);
        const available = live[key]!;
        const load = cargoIntake(key, available, { cargo: {}, containers: 1 }, available / 10);
        const next = afterCargoPick(balances, live, key, load);
        const rest = evalFloating(next, 0, t, scale)[key] ?? 0;
        expect(rest + load).toBeCloseTo(available, 12);
        balances = next;
      }
    }
    const final = evalFloating(balances, 0, 3 * day, scale);
    for (const key of ALL_RESOURCE_IDS)
      expect(final[key]).toBeCloseTo(floating[key]! * (0.9 * JUNK_DECAY_KEEP_PER_DAY) ** 3, 12);
  });

  it('tops up only the right box and respects freight, stock and the requested maximum', () => {
    const hold = { containers: 4, vehicleContainers: 2, itemCargo: ['gear'], cargo: { ore: 0.4 } };
    expect(cargoIntake('ore', 2, hold)).toBeCloseTo(0.6);
    expect(cargoIntake('ore', 0.3, hold)).toBe(0.3);
    expect(cargoIntake('ore', 2, hold, 0.25)).toBe(0.25);
    expect(cargoIntake('water', 1, hold)).toBe(0);
    expect(cargoIntake('ore', 0.1, hold)).toBe(0);
    for (const invalid of [-1, 0, Infinity, NaN]) expect(cargoIntake('ore', 1, hold, invalid)).toBe(0);
  });
});
