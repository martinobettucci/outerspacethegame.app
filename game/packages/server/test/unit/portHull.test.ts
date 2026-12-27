/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import type pg from 'pg';
import { describe, expect, it, vi } from 'vitest';
import * as locks from '../../src/services/hullLocks.js';
import * as drain from '../../src/sim/shipDrain.js';
import { hullRepaired } from '../../src/sim/handlers.js';
import { config } from '../../src/config.js';
import { evalShipHull } from '../../src/sim/shipDrain.js';

const start = Date.UTC(2026, 11, 27);
describe.each([1, 3600])('a prepaid hull on a delayed clock ×%i', speed => {
  it('stops earning HP at its limit and keeps ordinary wear running', () => {
    const scale = config.TIME_SCALE;
    try {
      config.TIME_SCALE = speed;
      const day = 86_400_000 / speed;
      const hull = { hull_category: 'cargo', hull_size: 's', hull_hp: 30, hull_as_of: new Date(start),
        hull_wear_hp_per_day: 16, hull_repair_hp_per_day: 20, port_repair_until_ms: start + day / 4 };
      expect(evalShipHull(hull, start + day / 8).hp).toBeCloseTo(32);
      expect(evalShipHull(hull, start + day / 4).hp).toBeCloseTo(34);
      const late = evalShipHull(hull, start + day);
      expect(late.hp).toBeCloseTo(31);
      expect(late.net).toBe(-4);
      expect(evalShipHull({ ...hull, port_repair_until_ms: null }, start + day).hp).toBeCloseTo(46);
    } finally { config.TIME_SCALE = scale; }
  });
});

// The first completion can reach the handler after a newer signature.
// It must neither overwrite the new rate nor rebase its stock in the past.
it('discards an old completion after the next job started', async () => {
  const lock = vi.spyOn(locks, 'lockFleets').mockResolvedValue();
  const write = vi.spyOn(drain, 'rebaseShipDrain').mockResolvedValue({ type: 'cold', units: 1, ratePerDay: 0 });
  const c = { query: vi.fn().mockResolvedValue({ rows: [{
    id: 'guest', status: 'docked', port_repair_until_ms: start + 5000, hull_as_of: new Date(start + 1),
  }] }) } as unknown as pg.PoolClient;
  try {
    await hullRepaired(c, { id: 'old', kind: 'hull_repaired', dueAt: new Date(start), payload: { shipId: 'guest' } });
    expect(lock).toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  } finally { lock.mockRestore(); write.mockRestore(); }
});
