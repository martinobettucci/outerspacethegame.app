/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { LONG, names } from './farmMenus';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleFarm } from './sampleRoom';

describe('farm: nothing goes through anything, slides, jumps or appears', () => {
  it.each(names.flatMap((menu) => [0, 0.5, 1].map((pace) => ({ ...menu, pace }))))('level $level, $name, pace $pace', ({ level, foods, pace }) => {
    const { findings, people, still } = watchRoom(rooms.farm.build, sampleFarm(level, pace, { foods }), { seconds: LONG || (pace === 1 ? 78 : 30), dt: LONG ? 0.1 : 0.15 });
    expect(report(findings)).toEqual([]);
    expect(people).toBe(6 * (level + 1));
    expect(still).toBeGreaterThan(1000);
  }, LONG ? 900_000 : 120_000);
});
