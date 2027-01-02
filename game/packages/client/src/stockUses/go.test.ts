/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @verifies docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @verifies docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** Which screen a place is on, and the mark the keyboard looks for there. */
import { describe, expect, it } from 'vitest';
import { markOf, screenOf } from './go';

describe('where a use leads', () => {
  it('carries the receiving side to the exchange and hold, and the reverse direction to Systems', () => {
    expect(screenOf({ at: 'bourse', mark: 'bourse', bodyId: 'w', get: 'water' }, 'w'))
      .toEqual({ kind: 'bourse', bodyId: 'w', get: 'water' });
    expect(screenOf({ at: 'ship', shipId: 's', mark: 'unload', good: 'ore' }, 'w'))
      .toEqual({ kind: 'galaxy', shipId: 's', bank: 'Hold', unload: 'ore' });
    expect(screenOf({ at: 'ship', shipId: 's', mark: 'convert:electrolyzer_l2', reverse: true }, 'w'))
      .toEqual({ kind: 'galaxy', shipId: 's', bank: 'Systems', reverse: 'electrolyzer_l2' });
  });

  it('stays on the colony for its own places', () => {
    for (const place of [{ at: 'card', building: 'mine' }, { at: 'panel', buildingId: 'b', mark: 'level' },
      { at: 'tech', node: 'mine' }, { at: 'stats', mark: 'training' }, { at: 'inspector', mark: 'course' }] as const)
      expect(screenOf(place, 'w')).toBeNull();
    expect(markOf({ at: 'card', building: 'mine' })).toBe('card:mine');
    expect(markOf({ at: 'tech', node: 'mine' })).toBe('tech:mine');
    expect(markOf({ at: 'panel', buildingId: 'b', mark: 'make:colonizer' })).toBe('make:colonizer');
  });

  it('opens the craft on the family that holds its key', () => {
    expect(screenOf({ at: 'ship', shipId: 's', mark: 'refuel' }, 'w'))
      .toEqual({ kind: 'galaxy', shipId: 's', bank: 'Berth' });
    expect(screenOf({ at: 'ship', shipId: 's', mark: 'fit', item: 'hull_patch_kit' }, 'w'))
      .toEqual({ kind: 'galaxy', shipId: 's', bank: 'Hold', fit: 'hull_patch_kit' });
    expect(screenOf({ at: 'chart', bodyId: 'w', mark: 'probe', level: 2 }, 'w'))
      .toEqual({ kind: 'galaxy', bodyId: 'w', probe: 2 });
  });

  it('opens the defence on the mark asked for, or on the unit that fires', () => {
    expect(screenOf({ at: 'defense', bodyId: 'w', mark: 'production', unit: 'turret_light', level: 2 }, 'w'))
      .toEqual({ kind: 'combat', tab: 'garrison', bodyId: 'w', make: { key: 'turret_light', level: 2 } });
    expect(screenOf({ at: 'defense', bodyId: 'w', mark: 'garrison', unit: 'turret_light', level: 1, vehicle: 'v' }, 'w'))
      .toEqual({ kind: 'combat', tab: 'garrison', bodyId: 'w', unitId: 'v' });
  });

  it('opens the market, the exchange and the charters', () => {
    expect(screenOf({ at: 'market', tab: 'recruit', mark: 'recruit', bodyId: 'w', pay: 'ore' }, 'w'))
      .toEqual({ kind: 'market', tab: 'recruit', bodyId: 'w', pay: 'ore' });
    expect(screenOf({ at: 'bourse', mark: 'bourse', bodyId: 'w', give: 'ore' }, 'w'))
      .toEqual({ kind: 'bourse', bodyId: 'w', give: 'ore' });
    expect(screenOf({ at: 'charters', mark: 'charter' }, 'w'))
      .toEqual({ kind: 'comms', tab: 'charters', bodyId: 'w' });
  });
});
