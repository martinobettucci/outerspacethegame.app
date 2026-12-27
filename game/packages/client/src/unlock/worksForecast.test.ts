/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/DESIGN_SYSTEM_APP.md §14.149 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/DESIGN_SYSTEM_APP.md §14.149 */
import { describe, expect, it } from 'vitest';
import { forecastWorks, type WorksWorld } from './worksForecast';

const DAY = 86_400_000;
/** A mine that digs 10 T a day, and a smelter that burns 6 of them. */
const world = (ore: number): WorksWorld => ({
  climate: 'temperate', tech: {},
  worksStore: { stock: { ore, uranium: 20 }, base: { ore: 4 }, kept: {}, queue: [], dayMs: DAY },
  ledger: { ore: {
    made: [{ source: { kind: 'building', id: 'mine-1' }, tPerDay: 10 }],
    used: [{ source: { kind: 'building', id: 'smelter-1' }, tPerDay: 6 }], daily: [],
  } },
} as unknown as WorksWorld);

describe('the forecast of a new work', () => {
  it('covers a level that the store and the other buildings can feed', () => {
    const f = forecastWorks(world(40), 'mine', 2);
    expect(f.stop).toBeNull();
    expect(f.endMs).toBe(DAY);
  });

  // The building under works makes nothing: its own mine cannot feed it.
  it('leaves out what the raised building makes today', () => {
    const f = forecastWorks(world(21), 'mine', 2, { raised: 'mine-1' });
    expect(f.stop?.goods).toEqual(['ore']);
    expect(f.endMs).toBeNull();
    expect(f.stop!.atMs).toBeLessThan(DAY);
  });

  it('gives back what the raised building uses today', () => {
    const lean = { ...world(21) };
    lean.worksStore = { ...lean.worksStore, base: { ore: -3 } };
    expect(forecastWorks(lean, 'smelter', 2).stop).not.toBeNull();
    // Without its 6 T a day the store gains 3: 45 T of ore over a day still run short, later.
    const before = forecastWorks(lean, 'smelter', 2).stop!.atMs;
    expect(forecastWorks(lean, 'smelter', 2, { raised: 'smelter-1' }).stop!.atMs).toBeGreaterThan(before);
  });
});
