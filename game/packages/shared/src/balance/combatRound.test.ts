/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §§2–4/8 | docs/DESIGN_GUIDE.md §§8–10/19 | docs/OVERHAUL.md §O6.2 */
import { describe, expect, it } from 'vitest';
import { battleHull, combatRound, defense, encounter, formations } from './combatRound.js';

describe('Matched stationary tactics', () => {
  it('pays installation once per eligible slot family and never gives a fighter its own screen', () => {
    const bee = battleHull('s', 3), bird = battleHull('m', 3);
    expect(bee.upgrades).toEqual({ engine: 3, armor: 3, weapon: 3 });
    expect(bee).toMatchObject({ hp: 96, power: 12, cost: 390, mitigation: 0.3 });
    expect(battleHull('s', 3, { support: true }).power).toBe(20);
    expect(bird.upgrades.obs).toBe(3);
    expect(bird.cost).toBe(615);
    expect(bird.power).toBeCloseTo(67.2);
    expect(battleHull('m', 1, { bulk: true }).cost).toBe(112.5);
    expect(battleHull('l', 3, { scarce: true }).cost).toBeGreaterThan(1065);
    expect(battleHull('s', 3, { freight: true }).upgrades).toEqual({ engine: 3, armor: 3 });
  });

  it('applies simultaneous destruction before release and respects the initiating lock', () => {
    const armed = battleHull('s', 3, { support: true });
    const hauler = battleHull('s', 1, { freight: true });
    expect(encounter(armed, hauler, { leave: 'defender' })).toMatchObject({ result: 'won', rounds: 4, rightHp: 0 });
    expect(encounter(battleHull('s', 1), hauler, { leave: 'defender' })).toMatchObject({ result: 'escaped', rounds: 4 });
    expect(encounter(battleHull('s', 1), hauler, { leave: 'attacker' }).result).toBe('won');
    expect(encounter(armed, armed)).toMatchObject({ result: 'mutual', leftHp: 0, rightHp: 0 });
    expect(encounter(battleHull('m', 1, { ground: true }), defense('turret_light', 1)))
      .toMatchObject({ result: 'mutual', rounds: 5 });
    expect(encounter(battleHull('l', 3, { fuel: 0 }), hauler).result).toBe('silent');
    expect(() => encounter(armed, armed, { defenders: 0 })).toThrow(RangeError);
  });

  it('compares the two clocks on all ships and every ground variant, counting mutual losses', () => {
    const regular = combatRound(1), fast = combatRound(3600);
    expect(regular.byFit).toHaveLength(9);
    expect(regular.noFire).toBe(36);
    expect(regular.weak).toMatchObject({ won: 6, lost: 12 });
    expect(regular.strong).toMatchObject({ won: 12, lost: 6 });
    expect(regular.duels).toMatchObject({ won: 132, lost: 135, mutual: 18, escaped: 39, rounds: 770 });
    expect(regular.haulers).toMatchObject({ won: 149, escaped: 175, rounds: 1320 });
    expect(regular.ground).toMatchObject({ won: 136, lost: 128, mutual: 6, rounds: 1322 });
    expect(regular.attackerOnly.won).toBe(135);
    for (const key of ['duels', 'haulers', 'ground', 'weak', 'strong', 'attackerOnly'] as const) {
      expect(fast[key]).toEqual({ ...regular[key], wallMs: regular[key].rounds * 17 });
      expect(regular[key].wallMs).toBe(regular[key].rounds * 60000);
    }
    expect(fast.groups).toEqual(regular.groups);
  });

  it('exposes the focus-fire confound before any medium-hull buff', () => {
    expect(formations('crew').wins).toEqual({ s: 18, m: 0, l: 18, mutual: 0 });
    expect(formations('crew', true).wins).toEqual({ s: 0, m: 12, l: 24, mutual: 0 });
    expect(formations('materials').wins).toEqual({ s: 8, m: 12, l: 16, mutual: 0 });
    const sensitivity = combatRound(1, 1.1);
    expect(sensitivity.groups[0]!.wins.m).toBe(2);
    expect(sensitivity.haulers.won).toBe(159);
    expect(battleHull('m', 1).power).toBe(30);
  });
});
