/** @verifies docs/BACKLOG.md#O5-20 | docs/DESIGN_GUIDE.md §§16, 19 | docs/OPTIONAL_SERVICES.md §5.5 | docs/OBSERVATORY.md §2 | docs/DAT.md §14.108 */
import { describe, expect, it } from 'vitest';
import { DEPOSIT_WINDOW_DAYS } from '@atg/shared';
import { regulate, type RegulatorReading } from '../../../src/observatory/worldRegulator.js';

const at = 1_800_000_000_000;
const census = (cells: number, residents = 1000, extra = {}) => ({ cells, residents, complete: true, ...extra });
const reading = (change: Partial<RegulatorReading> = {}): RegulatorReading => ({
  universe: 'here',
  from: at - DEPOSIT_WINDOW_DAYS * 86_400_000,
  until: at,
  opening: census(100),
  closing: census(150),
  seasoned: true,
  steady: true,
  sold: [{ id: 'w1', at: at - 5000, deposits: { silicon: 4000 } }],
  ...change,
});

describe('The regulator of purchased worlds', () => {
  it('reads the growth of cells per resident, not of cells alone', () => {
    expect(regulate(reading())).toEqual({ percent: 80, state: 'reduced', growth: 50 });
    expect(regulate(reading({ closing: census(150, 1500) }))).toMatchObject({ percent: 100, state: 'whole' });
    expect(regulate(reading({ closing: census(100, 500) }))).toMatchObject({ percent: 60 });
  });
  it('stays whole at the target exactly, and in a deflation', () => {
    expect(regulate(reading({ closing: census(120) }))).toEqual({ percent: 100, state: 'whole', growth: 20 });
    expect(regulate(reading({ closing: census(10) }))).toMatchObject({ percent: 100, state: 'whole' });
  });
  it('does nothing when no world was sold in the window', () => {
    expect(regulate(reading({ sold: [] }))).toMatchObject({ percent: 100, state: 'no-sale' });
    expect(regulate(reading({ sold: [{ id: 'old', at: at - 31 * 86_400_000, deposits: { ore: 1 } }] }))).toMatchObject({
      percent: 100,
      state: 'no-sale',
    });
  });
  it('does nothing when the growth is not known', () => {
    for (const change of [
      { opening: null },
      { closing: null },
      { opening: census(0) },
      { opening: census(100, 0) },
      { closing: census(150, 1000, { complete: false }) },
      { seasoned: false },
      { steady: false },
    ])
      expect(regulate(reading(change)), JSON.stringify(change)).toEqual({ percent: 100, state: 'unknown', growth: null });
  });
});
