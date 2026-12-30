/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleClinic } from './sampleRoom';

type Options = Parameters<typeof sampleClinic>[2];
const LONG = Number(process.env.ROOM_SECONDS ?? 0), build = rooms.clinic.build, levels = [1, 2, 3] as const;
const damaged = { patch: { condition: { hp: 50, maxHp: 100 } } };
/** The worlds that fill the seats and the beds in other ways, and with other bodies. */
const days: [string, number, Options][] = [
  ['every place taken, a mixed world', 1, {}],
  ['a young world of Humans', 1, { human: [160, 60, 0], vess: [0, 0, 0] }],
  ['an old world of Vess, damaged', 1, { human: [0, 0, 0], vess: [10, 30, 90], ...damaged }],
  ['nobody ill', 0, {}],
  ['too few people on duty, much illness', 0.6, { workforce: 40, rate: 0.4 }],
  ['no medicine', 0.5, { days: [0, 0, 0] }],
];

describe('clinic: nothing goes through anything, slides, jumps or appears', () => {
  it.each(levels.flatMap((level) => days.map(([name, illness, options]) => ({ level, name, illness, options }))))('level $level, $name', ({ level, illness, options }) => {
    const plan = sampleClinic(level, illness, { id: `c${level}`, ...options }), { findings, people } = watchRoom(build, plan, { seconds: LONG || 110, dt: LONG ? 0.1 : 0.15, rehearsal: 150 });
    expect(report(findings)).toEqual([]);
    expect(people).toBe((options?.workforce ? Math.round(6 * options.workforce / 100) : 6) * (level + 1) + plan.clinic!.patients.length);
  }, LONG ? 900_000 : 120_000);

  it.each([
    ['works', { patch: { status: 'constructing', upgradeTo: 2 } }], ['repair', { patch: { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } } }], ['damaged', damaged],
    ['nobody on duty', { workforce: 0 }], ['closed', { active: false }], ['one person on duty', { workforce: 1, rate: 0.01 }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 100, abandoned: true } } }],
  ] as [string, Options][])('%s', (_, options) => {
    for (const level of levels) expect(report(watchRoom(build, sampleClinic(level, 0.5, options), { seconds: 24, dt: 0.15, rehearsal: 150 }).findings), String(level)).toEqual([]);
  }, 120_000);
});
