/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/BALANCE_LOG.md Round 53
 * @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§29–30 | docs/BALANCE_LOG.md Round 53 */
import { expect, it } from 'vitest';
import { BUILDINGS } from '../buildings.js';
import { DEPOSIT_COUNT_MAX } from '../formulas.js';
import { GROUND } from '../groundAssault.js';
import { FORCE, theatre } from './groundScenario.js';
import { NPC_ROLES } from '../types.js';
import { groundRound } from './groundRound.js';

it('replays the same orders from loading to a single title and counts even turns and wrecks', () => {
  const n = 12, round = groundRound(n);
  expect(groundRound(n)).toEqual(round);
  expect(theatre('53-holdout', 0)).not.toEqual(theatre('53', 0));
  const { rows, groups } = round;
  for (const row of Object.values(rows)) {
    expect(row.orders).toBe(n);
    expect(row.turned + row.wreck + row.taken + row.repelled).toBe(row.orders);
    expect(row.early).toBe(0);
  }
  expect(rows.none.turned).toBe(n);
  expect(rows.both.taken / n).toBeGreaterThanOrEqual(0.40);
  expect(rows.both.taken / n).toBeLessThanOrEqual(0.60);
  expect(rows.clear.taken / n).toBeLessThanOrEqual(0.10);
  expect(rows.both.attackDead + rows.both.joined).toBe(n * FORCE);
  expect(rows.relief.attackDead + rows.relief.joined).toBe(n * FORCE + rows.relief.attempts * FORCE / 2);
  expect(groups.present.orders + groups.absent.orders).toBe(n);
  expect(groups.s.orders + groups.m.orders + groups.l.orders).toBe(n);
  expect(groups.absent.first).toBeGreaterThanOrEqual(GROUND.absentHours);
  for (const role of NPC_ROLES) {
    expect(round.heroes[role].none.turned).toBe(n);
    expect(round.heroes[role].both.orders).toBe(n);
    expect(Math.abs(round.heroes[role].both.taken - rows.both.taken) / n).toBeLessThanOrEqual(0.15);
  }
});

it('only draws possible locations for individual buildings and extraction sites', () => {
  for (let i = 0; i < 256; i++) {
    const { sites } = theatre('53', i);
    for (const key of new Set(sites.map(s => s.key))) {
      const cap = key === 'mine' ? DEPOSIT_COUNT_MAX : BUILDINGS[key].maxInstances;
      if (cap) expect(sites.filter(s => s.key === key).length).toBeLessThanOrEqual(cap);
    }
  }
});

it('compares rejected exchanges on the same worlds without changing any rule between runs', () => {
  const ordinary = groundRound(6, 'same');
  expect(ordinary.trials.initial.orders).toBe(6);
  expect(ordinary.trials.noLimit.orders).toBe(6);
  expect(ordinary.trials.h72.taken).toBeLessThanOrEqual(ordinary.rows.both.taken);
  expect(ordinary.trials.h96.taken).toBeGreaterThanOrEqual(ordinary.trials.h72.taken);
  expect(ordinary.rows.clearGood.orders).toBe(6);
  expect(ordinary.heroes.soldier.clear.early).toBe(0);
  expect(ordinary.heroes.pilot.armour.orders).toBe(6);
  expect(ordinary.heroes.scientist.cover.orders).toBe(6);
  expect(ordinary.heroes.diplomat.both.taken).toBe(ordinary.rows.both.taken);
  expect(GROUND.hours).toBe(120);
});
