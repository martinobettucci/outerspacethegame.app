/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4 | docs/DESIGN_SYSTEM_APP.md §14.16 | docs/MANUAL_PLAN.md §4 */
import { describe, it, expect } from 'vitest';
import { shiftScope, type Census } from './shiftScope';
const census: Census = {
  workforceAssignable: 215,
  planetEfficiency: 0.838,
  buildings: [
    { key: 'mine', id: 'a', tileIndex: 0, status: 'active', workforce: 35, workforceOptimal: 50 },
    { key: 'residential', id: 'b', tileIndex: 1, status: 'active', workforce: 6, workforceOptimal: 20 },
    { key: 'waterworks', id: 'c', tileIndex: 2, status: 'active', workforce: 0, workforceOptimal: 50 },
    { key: 'farm', id: 'd', tileIndex: 3, status: 'constructing', workforce: 20, workforceOptimal: 50 },
  ],
};
describe('Surface shift scope', () => {
  it('plots staffed units and reports the server mean with construction reservations separate', () => {
    const reading = shiftScope(census);
    expect(reading.markers.map((v) => v.u)).toEqual([0.7, 0.3]);
    expect(reading.markers[0]?.e).toBe(1);
    expect(reading.label).toBe('84%');
    expect(reading.jobs).toEqual('61k / 215k');
    expect(reading.description).toMatch(/mine · 1, crew 100% of the best, output 100%/);
  });
  it('counts waiting and active workers without adding them to the production curve', () => {
    const view = shiftScope({ ...census, demographics: { onWorks: 10 } });
    expect(view.jobs).toEqual('71k / 215k');
    expect(view.markers).toHaveLength(2);
    expect(view.average).toBe(census.planetEfficiency);
  });
  it('retains the figures while reading the crew, empty state and mean in French', () => {
    const reading = shiftScope({ ...census, workforceAssignable: 12000 }, 'fr');
    expect(reading.jobs).toEqual('61k / 12 000k');
    expect(reading.description).toContain('mine · 1, équipe à 100 % de la meilleure');
    expect(reading.description).toContain('Rendement pondéré des équipes 84 %');
    expect(reading.description).not.toMatch(/residential|staffing|assigned|efficiency/i);
    expect(shiftScope({ ...census, buildings: [] }, 'fr').label).toBe('Aucune équipe en activité');
  });
  it('does not present the default growth coefficient as active production', () => {
    const reading = shiftScope({ ...census, buildings: census.buildings.slice(2) });
    expect(reading.markers).toHaveLength(0);
    expect(reading.label).toEqual('No active shifts');
    expect(reading.assigned).toBe(20);
  });
});
