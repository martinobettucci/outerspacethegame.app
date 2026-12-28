/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
import { describe, expect, it } from 'vitest';
import { allPlots, freeShorePlots, plotsFor, slotNames, slotsOf } from './lots';
import { boardPlan } from './three/parcelLayout';

const b = (id: string, key: string, tileIndex: number | null, over = {}) => ({ id, key, tileIndex, level: 1, status: 'active', ...over });
const land = (over = {}) => b('land', 'artificial_land', null, { level: 2, ...over });
const board = [b('farm', 'farm', 0), land(), b('pad', 'probe_pad', null), b('radar', 'obs_station', 4)];
const list = (set: ReadonlySet<number>) => [...set];

describe('plots on the shore', () => {
  it('opens one for each finished level, and keeps them during an upgrade', () => {
    expect(allPlots([], 4)).toBe(4);
    expect(allPlots(board, 4)).toBe(6);
    expect(allPlots([land({ level: 1, status: 'constructing' })], 4)).toBe(4);
    expect(allPlots([land({ status: 'constructing', upgradeTo: 3 })], 4)).toBe(6);
    expect(allPlots([land({ status: 'demolishing' })], 4)).toBe(5);
    expect(freeShorePlots(board, 4)).toEqual([5]);
  });

  it('keeps a mine on natural ground and a foreign design on the shore', () => {
    const world = { tiles: 4, buildings: board, tech: { foreign: { clinic: 1 } } };
    expect(list(plotsFor(world, 'farm'))).toEqual([1, 2, 3, 5]);
    expect(list(plotsFor(world, 'mine'))).toEqual([1, 2, 3]);
    expect(list(plotsFor(world, 'crystal_extractor'))).toEqual([1, 2, 3]);
    expect(list(plotsFor(world, 'clinic'))).toEqual([5]);
    expect(list(plotsFor(world, 'artificial_land'))).toEqual([]);
  });

  it('gives each building the slot where the map draws it', () => {
    const drawn = boardPlan(board, 4), slots = slotsOf(board, 4);
    expect([...drawn.plan].map(([slot, x]) => [x.id, slot]).sort()).toEqual([...slots].sort());
    expect(drawn).toMatchObject({ ground: 6, piers: 1, landSlot: 7 });
  });

  it('names natural plots, artificial plots, piers and the structure', () => {
    const drawn = boardPlan(board, 4), en = slotNames(drawn, 4, 'en'), fr = slotNames(drawn, 4, 'fr');
    expect([0, 4, 5, 6, 7].map(en.code)).toEqual(['1', 'A1', 'A2', 'P1', 'A']);
    expect(en.site(4)).toBe('Artificial plot 1');
    expect(fr.place(5)).toBe('Parcelle artificielle 2');
    expect(fr.place(7)).toBe('Au large du rivage');
    expect(new Set([0, 1, 4, 5, 6, 7].map(fr.place)).size).toBe(6);
  });
});
