/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§1, 29 | docs/BALANCE_LOG.md Round 53
 * @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§1, 5, 29 | docs/BALANCE_LOG.md Round 53 */
import { expect, it } from 'vitest';
import { GROUND } from '../groundAssault.js';
import { HABITAT } from '../orbitals.js';
import { depots, strip, probes, exposed, mixes } from './groundChecks.js';
import { FORCE } from './groundScenario.js';

it('does not give unfinished depots a vote or make a finished belt invulnerable', () => {
  const cases = depots(24, '53');
  expect(cases.changed).toBe(0);
  expect(cases.base).toBe(cases.building);
  expect(cases.finished).toBeGreaterThan(0);
});

it('stops one rich fleet and a series of smaller hulls at the same floor', () => {
  const r = strip();
  expect(r.refused).toBe(true);
  expect(r.finalRefused).toBe(true);
  expect(r.sent).toBe(599);
  expect(r.remaining).toBe(1);
  expect(r.heads).toBeGreaterThanOrEqual(HABITAT.leaveAtHome);
  expect(r.lossPct).toBeGreaterThan(50);
});

it('charges the same route even for tiny waves and does not roll progress over between assaults', () => {
  expect(probes(6).sent).toBe(0);
  const bulk = probes(FORCE), small = probes(30);
  expect(small.sent).toBe(FORCE);
  expect(small.tripDead).toBe(bulk.tripDead);
  expect(small.sent).toBe(small.tripDead + small.wreckDead + small.groundDead + small.joined);
  expect(small.ore).toBeGreaterThan(bulk.ore);
  expect(small.damage).toBeGreaterThan(bulk.damage);
  expect(small.taken).toBe(false);
  expect(small.keptControl).toBe(0);
});

it('protects the last world, starter, account and colony grace, then measures an exposed port', () => {
  const young = exposed();
  expect(young.protectedOrders).toBeGreaterThan(0);
  expect(young.admitted).toBe(0);
  expect(young.open.hour).toBeGreaterThanOrEqual(GROUND.absentHours);
  expect(young.open.people).toBe(25);
  expect(young.trained.people).toBeGreaterThan(young.open.people);
});

it('counts ties when checking all five trades against both open and fortified posts', () => {
  const result = mixes(5);
  expect(result.entries).toBe(126);
  expect(result.common).toBe(0);
  for (const front of result.fronts) {
    expect(front.winners).toBeGreaterThan(0);
    expect(front.best).toBeGreaterThan(0);
  }
});
