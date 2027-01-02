/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17–14.18 | docs/MANUAL_PLAN.md §10 */
import { describe, it, expect } from 'vitest';
import type { PlanetDetail } from '../api';
import { warning } from './DamageAlarm';

describe('surface sound', () => {
  const time = Date.UTC(2026, 1, 1);
  const snapshot = (
    revision: number,
    incidentAt: number | null,
    repairDueAt: number | null = null,
    id = 'home',
  ) =>
    ({
      id,
      buildings: [
        {
          id: 'survey',
          condition: {
            revision,
            incidentAt,
            repairDueAt,
            abandoned: false,
            hp: incidentAt === null ? 1500 : 1280,
            maxHp: 1500,
            repairOre: incidentAt === null ? 0 : 2,
          },
        },
      ],
    }) as PlanetDetail;
  it('stays quiet on first visit, reload, another planet and repeated readings', () => {
    const p = snapshot(1, time);
    expect(warning(null, p, time, 1)).toBeNull();
    expect(warning(p, p, time, 1)).toBeNull();
    expect(warning(snapshot(0, null, null, 'elsewhere'), p, time, 1)).toBeNull();
    expect(warning(p, snapshot(2, time, time + 3000), time, 1)).toBeNull();
  });
  it('sounds a fresh strike and a real delivery only', () => {
    expect(warning(snapshot(0, null), snapshot(1, time), time, 1)).toBe('strike');
    expect(warning(snapshot(1, time), snapshot(2, time + 5), time + 22222, 3600)).toBeNull();
    expect(warning(snapshot(2, time, 10000), snapshot(3, null), time, 3600)).toBe('accept');
    expect(warning(snapshot(2, time, 10000), snapshot(3, time + 3), time + 4, 3600)).toBe('strike');
    expect(warning(snapshot(2, time, 10000), snapshot(1, time + 3), time + 4, 3600)).toBeNull();
  });
});
