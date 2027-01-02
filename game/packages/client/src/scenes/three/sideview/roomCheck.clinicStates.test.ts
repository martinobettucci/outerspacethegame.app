/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM_APP.md §14.212 | docs/ANIMATION.md §§18, 38 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM_APP.md §14.212 | docs/ANIMATION.md §§18, 38 */
import { describe, expect, it } from 'vitest';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleClinic } from './sampleRoom';

type Options = NonNullable<Parameters<typeof sampleClinic>[2]>;
const LONG = Number(process.env.ROOM_SECONDS ?? 0), build = rooms.clinic.build;

describe('clinic in each of its states: nothing goes through anything, slides, jumps or appears', () => {
  it.each([
    ['works', { patch: { status: 'constructing', upgradeTo: 2 } }], ['repair', { patch: { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } } }], ['damaged', { patch: { condition: { hp: 50, maxHp: 100 } } }],
    ['nobody on duty', { workforce: 0 }], ['closed', { active: false }], ['one person on duty', { workforce: 1, rate: 0.01 }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 100, abandoned: true } } }],
  ] as [string, Options][])('%s', (_, options) => {
    for (const level of [1, 2, 3]) expect(report(watchRoom(build, sampleClinic(level, 0.5, options), { seconds: LONG || 24, dt: 0.15, rehearsal: options.workforce === 0 || options.active === false ? 0 : level > 1 ? 240 : 60 }).findings), String(level)).toEqual([]);
  }, LONG ? 900_000 : 120_000);
});
