/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/BALANCE_LOG.md Round 45 */
import { expect, it } from 'vitest';
import { ACCESSORY_NODES } from '../techtree.js';
import { discoveryRound } from './accessoryDiscoveryRound.js';

it('finds every accessory somewhere in each galaxy of 100 captains', () => {
  const round = discoveryRound(8);
  expect(round.worlds).toBe(2400);
  expect(round.accessories).toHaveLength(ACCESSORY_NODES.length);
  expect(round.incomplete).toBe(0);
  for (const row of round.accessories) expect(row.fewest, row.key).toBeGreaterThan(0);
});

it('teaches no world everything, and leaves something to learn on most', () => {
  const { perWorld } = discoveryRound(4);
  expect(perWorld.max).toBeLessThan(ACCESSORY_NODES.length);
  expect(perWorld.p10).toBeGreaterThan(0);
});
