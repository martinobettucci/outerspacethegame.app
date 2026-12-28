/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
import { describe, expect, it } from 'vitest';
import { newWork, type SchoolStore } from '@atg/shared';
import { forecastOrder } from './worksForecast';

describe.each([1, 3600])('orders in the store review at ×%i', scale => {
  const dayMs = 86_400_000 / scale;
  const store: SchoolStore = { stock: { water: 31 }, kept: { water: 30 }, base: {}, queue: [], dayMs };
  it('keeps the supply of the residents, showing what the first hour lacks', () => {
    const f = forecastOrder(store, { water: 36 }, 12);
    expect(f.free('water')).toBe(1);
    expect(f.short).toEqual([{ good: 'water', need: 3, have: 1 }]);
    expect(f.stop).toEqual({ atMs: 0, goods: ['water'] });
    expect(f.endMs).toBeNull();
    expect(f.perDay.water).toBe(72);
  });
  it('accounts for what an older work on the line will have taken', () => {
    const old = { ...newWork({ water: 1 }, dayMs, 'first'), line: 'district' };
    const f = forecastOrder({ ...store, queue: [old] }, { water: 1 }, 24, 'district');
    expect(f.stop).toEqual({ atMs: dayMs, goods: ['water'] });
    expect(f.endMs).toBeNull();
    expect(forecastOrder({ ...store, queue: [{ ...old, state: 'suspended' }] }, { water: 1 }, 24, 'district').endMs).toBe(dayMs);
  });
  it('never promises cover when the previous order cannot start', () => {
    const old = { ...newWork({ ore: 1 }, dayMs, 'first'), line: 'yard' };
    const f = forecastOrder({ ...store, queue: [old] }, { water: 1 }, 24, 'yard');
    expect(f.queued).toBe(true);
    expect(f.endMs).toBeNull();
  });
});
