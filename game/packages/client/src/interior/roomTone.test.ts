/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { describe, expect, it } from 'vitest';
import { siteVoices } from '../audio/locations';
import { specimen } from '../../studies/yard/specimen';
import { LOW, roomTone } from './useRoomSound';

const at = { x: 0, y: 0, selected: false };
describe('the sound of the building itself', () => {
  it.each(['depot', 'warehouse', 'waterworks', 'residential', 'mine'] as const)('is the voice of the %s on the colony, low', (key) => {
    const site = specimen(key, 'temperate', null, 2, 1), [own] = siteVoices(site.building, true, site.load, false, at, at, 0, 1).sources;
    expect(roomTone(site, true, 0)).toMatchObject({ id: own!.id, clip: key, rate: own!.rate });
    expect(roomTone(site, true, 0).power).toBeCloseTo(own!.power * LOW);
    expect(roomTone(site, false, 0).power).toBe(0);
  });
  it('stops with the service and is softer after damage', () => {
    const site = specimen('spaceport', 'cold', null, 2, 1), normal = roomTone(site, true, 0).power;
    expect(roomTone({ ...site, building: { ...site.building, status: 'retooling' } }, true, 0).power).toBe(0);
    expect(roomTone({ ...site, staffed: false }, true, 0).power).toBe(0);
    // A paused line leaves its hall silent.
    expect(roomTone({ ...site, load: 0 }, true, 0).power).toBe(0);
    expect(roomTone(site, false, 0).power).toBe(0);
    const condition = { hp: 2, maxHp: 5, revision: 1, incidentAt: 0, repairDueAt: null, repairOre: 1, abandoned: false };
    const hurt = roomTone({ ...site, building: { ...site.building, condition } } as typeof site, true, 1000).power;
    expect(hurt).toBeGreaterThan(0);
    expect(hurt).toBeLessThan(normal);
  });
});
