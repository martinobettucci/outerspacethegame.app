/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/SCHEMA.md §162 */
import { describe, expect, it } from 'vitest';
import { LAND_RESTART_HOURS, landUpkeep } from '@atg/shared';
import { darkenPlots, landReading } from '../../src/sim/landPower.js';
import { config } from '../../src/config.js';

const row = (key: string, tile_index: number | null, status = 'active') => ({ key, tile_index, status });
const NOW = Date.UTC(2026, 11, 28);

describe('the plots follow the power of their structure', () => {
  it('stops and restarts only what runs on an artificial plot', () => {
    const rows = [row('artificial_land', null), row('farm', 3), row('farm', 4), row('depot', 5, 'constructing'),
      row('market', 6, 'occupied'), row('clinic', 7, 'demolishing'), row('probe_pad', null)];
    darkenPlots(rows, 4, false);
    expect(rows.map((r) => r.status)).toEqual(
      ['active', 'active', 'unpowered', 'constructing', 'occupied', 'demolishing', 'active']);
    darkenPlots(rows, 4, true);
    expect(rows.map((r) => r.status)).toEqual(
      ['active', 'active', 'active', 'constructing', 'occupied', 'demolishing', 'active']);
  });
});

describe('what the owner reads', () => {
  const snap = (powered: boolean, cells: number, rate: number, plots = 2) => ({
    land: { id: 'land', plots, powered, since: null }, stocks: { fuel_cells: cells }, rates: { stockRates: { fuel_cells: rate } },
  });
  const rows = [row('artificial_land', null), row('farm', 0), row('farm', 9)];

  it('says when the cells end, on the clock of the universe', () => {
    const read = landReading(snap(true, 16, -8), rows, 9, 3, NOW)!;
    expect(read).toMatchObject({ limit: 3, plots: 2, used: 1, powered: true, cutAt: null, upkeepCells: landUpkeep(2) });
    expect(Date.parse(read.outAt!) - NOW).toBeCloseTo((2 * 86_400_000) / config.TIME_SCALE, -1);
  });

  it('has no end when the world makes enough', () => {
    expect(landReading(snap(true, 16, 0.5), rows, 9, 3, NOW)!.outAt).toBeNull();
  });

  it('says what the store must hold after a cut', () => {
    const read = landReading(snap(false, 0, 0), rows, 9, 2, NOW)!;
    expect(read).toMatchObject({ powered: false, outAt: null, cutAt: new Date(NOW).toISOString() });
    expect(read.restartCells).toBeCloseTo((landUpkeep(2) * LAND_RESTART_HOURS) / 24, 9);
  });

  it('offers the structure before it exists, and never on a world that refuses it', () => {
    const empty = { ...snap(true, 5, 0), land: null };
    expect(landReading(empty, [], 9, 1, NOW)).toMatchObject({ limit: 1, plots: 0, used: 0, buildingId: null, cutAt: null });
    expect(landReading(empty, [], 9, 0, NOW)).toBeNull();
  });
});
