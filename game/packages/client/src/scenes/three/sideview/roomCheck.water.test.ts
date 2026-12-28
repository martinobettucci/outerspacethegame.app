/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleWater } from './sampleRoom';

const LONG = Number(process.env.ROOM_SECONDS ?? 0);
const cases = ([1, 2, 3] as const).flatMap((level) => (['water', 'heavy_water'] as const).flatMap((recipe) => [0, 0.5, 1].map((pace) => ({ level, recipe, pace }))));

describe('water plant: nothing goes through anything, slides, jumps or appears', () => {
  it.each(cases)('level $level, $recipe, pace $pace', ({ level, recipe, pace }) => {
    const { findings, people, still } = watchRoom(rooms.waterworks.build, sampleWater(level, pace, { recipe }), { seconds: LONG || (pace === 1 ? 78 : 30), dt: LONG ? 0.1 : 0.15 });
    expect(report(findings)).toEqual([]);
    expect(people).toBe(6 * (level + 1));
    expect(still).toBeGreaterThan(1000);
  }, LONG ? 600_000 : 90_000);

  // No hands in these halls, or a crew that walks round the leak.
  it.each([
    ['works', { status: 'constructing', upgradeTo: 2 }], ['refit', { status: 'retooling' }], ['repair', { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } }],
    ['damaged', { condition: { hp: 50, maxHp: 100 } }], ['missing', { limiting: 'input:hydrogen' }], ['full', { limiting: 'storage_full' }],
  ] as const)('%s', (_, patch) => {
    for (const level of [1, 3]) expect(report(watchRoom(rooms.waterworks.build, sampleWater(level, 0.6, { patch }), { seconds: 24, dt: 0.15 }).findings)).toEqual([]);
  }, 90_000);
});
