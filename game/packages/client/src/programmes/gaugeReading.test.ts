/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { describe, expect, it } from 'vitest';
import { gaugeReading } from './gaugeReading';
import { classifyTransfer } from './transferGlass';

const indication = (free: number, tons: number, hold: Record<string, number> = {}) => {
  const r = gaugeReading(hold, free, { resource: 'carbon', tons });
  return { ...r, signal: classifyTransfer(r.from, r.to, r.limit, r.amount) };
};

describe('hold gauge', () => {
  it('starts on an empty scale, independent of stock at the port', () => {
    expect(gaugeReading({}, 3, null)).toEqual({ from: 0, to: 0, limit: 3, amount: 0 });
    expect(indication(3, 1)).toEqual({ from: 0, to: 1, limit: 3, amount: 1, signal: 'ready' });
  });
  it('keeps previously claimed bins out of the free space allowance', () => {
    expect(indication(2, 2, { steel: 0.125 })).toMatchObject({
      from: 0,
      to: 2,
      limit: 2,
      signal: 'ready',
    });
    expect(indication(2, 2.001, { steel: 0.125 })).toMatchObject({ signal: 'over' });
  });
  it('reuses fractions of this good only, including a signed programme at rest', () => {
    expect(indication(1, 1.25, { carbon: 0.75, steel: 1 })).toEqual({
      from: 0.75,
      to: 2,
      limit: 2,
      signal: 'ready',
      amount: 1.25,
    });
    expect(indication(0, 0, { carbon: 2, steel: 1 })).toEqual({
      from: 2,
      to: 2,
      limit: 2,
      signal: 'idle',
      amount: 0,
    });
  });
});
