/** @verifies docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/BALANCE_LOG.md Round 51 */
/** @verifies docs/BACKLOG.md#O4-25 | docs/COMBAT.md §30 */
import { expect, it } from 'vitest';
import { descentPlan, descentShot } from './descent.js';
import { campaign } from './balance/descent.js';

it('only the best specialist in each band acts, never as preparation', () => {
  const plan = descentPlan(1, false, ['pilot','pilot','scientist','soldier'].map(role => ({role, rarity:'legendary'})));
  expect(plan).toMatchObject({ prepared:false, hover:0.05, landing:0.05 });
  const gun = { id:'a', key:'tank_ground' as const, level:1 };
  expect(descentShot([gun], 'hover', plan, 0, 0)).toBeUndefined();
  expect(descentShot([gun], 'landing', plan, 0, 0)?.damage).toBeCloseTo(57);
});

it('lets a dry battery pass its turn and scales a shot by its ammunition', () => {
  const plan = descentPlan(2, false, []);
  const dry = { id:'a', key:'turret_light' as const, level:1, ammo:0 };
  const half = { id:'b', key:'turret_light' as const, level:1, ammo:0.5 };
  expect(descentShot([dry], 'hover', plan, 0, 0)).toBeUndefined();
  // The dry gun has the older turn: the next one that can fire takes it.
  expect(descentShot([dry, half], 'hover', plan, 0, 0)).toMatchObject({ id:'b' });
  expect(descentShot([half], 'hover', plan, 0, 0)?.damage).toBeCloseTo(40 * 0.5 * 0.85);
});

it('holds the campaign targets', () => {
  console.table(campaign(true));
  const results = campaign();
  console.table(results);
  expect(results.equal.none).toBeLessThanOrEqual(10);
  expect(results.equal.armour).toBeGreaterThanOrEqual(40);
  expect(results.equal.armour).toBeLessThanOrEqual(60);
  expect(results.equal.cover).toBeGreaterThanOrEqual(40);
  expect(results.equal.cover).toBeLessThanOrEqual(60);
  for (const row of Object.values(results)) expect(row.delta).toBeLessThanOrEqual(15);
  expect(results.cheap.armour).toBeGreaterThan(0);
  expect(results.strong.armour).toBeLessThan(60);
  expect(results.high.cover).toBeGreaterThan(results.high.armour);
  expect(results.low.armour).toBeGreaterThan(results.low.cover);
});
