/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 | docs/ANIMATION.md §40 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 | docs/ANIMATION.md §40 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 */
import { CRYSTAL_RESOURCES } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleExtractor } from './sampleRoom';

const LONG = Number(process.env.ROOM_SECONDS ?? 0), build = rooms.crystal_extractor.build;
const cases = ([1, 2, 3] as const).flatMap((level) => CRYSTAL_RESOURCES.map((crystal) => ({ level, crystal })));

describe('crystal extractor: nothing goes through anything, slides, jumps or appears', () => {
  it.each(cases)('level $level, $crystal', ({ level, crystal }) => {
    const { findings, people, still } = watchRoom(build, sampleExtractor(level, 1, { crystal }), { seconds: LONG || 60, dt: LONG ? 0.1 : 0.15, rehearsal: 150 });
    expect(report(findings)).toEqual([]);
    expect(people).toBe(6 * (level + 1));
    expect(still).toBeGreaterThan(1000);
  }, LONG ? 1_800_000 : 120_000);
});
