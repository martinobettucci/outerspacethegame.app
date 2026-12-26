/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import { describe, it, expect } from 'vitest';
import { deckScale, padSpur } from './orbitalPlatform';
import { colonyGrid } from './planetRelief';
describe('living deck clearance', () => {
  it.each([8, 9, 10, 11, 12])('keeps %i plots clear of the service line and probe berths', (tiles) => {
    const g = colonyGrid(tiles);
    const scale = deckScale(g.cols, g.rows);
    for (const p of g.sites)
      expect(Math.hypot(Math.abs(p.x) + 0.5, Math.abs(p.z) + 0.5)).toBeLessThan(1.99 * scale);
    const piers = Array.from({ length: 36 }, (_, index) => padSpur(index, scale));
    for (const [index, p] of piers.entries()) {
      expect(Math.hypot(p.x, p.z) - 0.54).toBeGreaterThan(2.92 * scale);
      for (const q of piers.slice(0, index))
        expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(1.09);
    }
  });
});
