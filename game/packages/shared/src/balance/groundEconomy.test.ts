/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29.1 | docs/BALANCE_LOG.md Round 53
 * @verifies docs/BACKLOG.md#O4-23 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/BALANCE_LOG.md Round 53 */
import { expect, it } from 'vitest';
import { embarkParty } from '../groundParty.js';
import { residentTotals } from '../residents.js';
import { FORCE } from './groundScenario.js';
import { costs, mineShift, recover, workingWorlds } from './groundEconomy.js';

it('prices a real shift, counts lost jobs and measures recovery with and without a home and school', () => {
  const { origin, attack } = workingWorlds('53', 0);
  const { home } = embarkParty(origin, attack, { hull: 'civil_m' });
  expect(residentTotals(origin.residents).actives).toBeCloseTo(600);
  const before = mineShift(origin), after = mineShift(home);
  expect(before.jobs).toBe(600);
  expect(after.jobs).toBe(600 - FORCE);
  expect(after.output).toBeLessThan(before.output);
  expect(after.output).toBeGreaterThan(0);
  expect(recover(origin, origin, 2).adults).toBe(0);
  const price = recover(origin, home, 2);
  expect(price.adults).toBeGreaterThan(0);
  expect(price.skills).toBeGreaterThanOrEqual(price.adults!);
  expect(price.rationKg).toBeGreaterThan(0);
  expect(recover(origin, home, 0).adults).toBeNull();
});

it('charges failed descents, returns the turned parties, and never charges an idle post twice', () => {
  const run = costs(32, '53');
  expect(run.turned.n).toBe(32);
  expect(run.taken.n + run.repelled.n + run.wreck.n).toBe(32);
  expect(run.turned.returned + run.turned.attackDead).toBe(32 * FORCE);
  expect(run.turned.defenceDays).toBe(0);
  expect(run.wreck.attackDead).toBe(run.wreck.n * FORCE);
  for (const r of [run.taken, run.repelled]) {
    expect(r.n).toBeGreaterThan(0);
    expect(r.attackDead + r.joined).toBe(FORCE * r.n);
    expect(r.defenceDays).toBeGreaterThan(0);
    expect(r.defenceDays).toBeLessThanOrEqual(r.hours / 24);
    expect(r.attackDays).toBeGreaterThan(0);
  }
});

it('separates the post-battle production deficit from the sortie and credits the local survivors', () => {
  const { origin, attack } = workingWorlds('53', 0);
  const { home } = embarkParty(origin, attack, { hull: 'civil_m' });
  expect(recover(origin, origin, 2).lostDays).toBe(0);
  const after = recover(origin, home, 2);
  expect(after.lostDays).toBeGreaterThan(0);
  expect(after.lostDays).toBeLessThan(after.skills!);
  expect(recover(origin, home, 0).lostDays).toBeGreaterThan(after.lostDays);
  const rows = costs(24, '53');
  expect(rows.repelled.homeRecovery).toBeGreaterThan(rows.repelled.attackDays);
  expect(rows.repelled.localRecovery).toBeGreaterThan(0);
  expect(rows.taken.localRecovery).toBe(0);
  for (const r of Object.values(rows)) expect(r.censored).toBe(0);
});
