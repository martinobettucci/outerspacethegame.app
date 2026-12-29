/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { HOME_CREW, HOME_RESIDENTS } from '@atg/shared';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleHomes } from './sampleRoom';

/** `ROOM_SECONDS=600` plays ten minutes of each, on demand. */
const LONG = Number(process.env.ROOM_SECONDS ?? 0);
const cases = ([1, 2, 3] as const).flatMap((level) => (['morning', 'work', 'evening', 'night'] as const).map((part) => ({ level, part })));
const watch = (plan: ReturnType<typeof sampleHomes>, seconds: number) => watchRoom(rooms.residential.build, plan, { seconds: LONG || seconds, dt: LONG ? 0.1 : 0.15, rehearsal: 150 });

describe('homes: nothing goes through anything, slides, jumps or appears', () => {
  it.each(cases)('level $level, $part', ({ level, part }) => {
    const plan = sampleHomes(level, part), { findings, people, still } = watch(plan, 90);
    expect(report(findings)).toEqual([]);
    expect(people).toBe(HOME_RESIDENTS[level - 1]! - plan.homes!.out + HOME_CREW[level - 1]!);
    expect(still).toBeGreaterThan(1000);
  }, LONG ? 900_000 : 120_000);

  it.each([
    ['works', { patch: { works: { kind: 'upgrade', to: 2 }, status: 'constructing', upgradeTo: 2 } }], ['repair', { patch: { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } } }],
    ['damaged', { patch: { condition: { hp: 50, maxHp: 100 } } }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 100, abandoned: true } } }],
    ['nobody serves', { workforce: 0 }], ['nothing to eat', { food: 0, water: 0 }],
    ['only children', { human: [90, 0, 0], forged: [0, 0], vess: [0, 0, 0] }], ['only seniors', { human: [0, 0, 60], forged: [0, 0], vess: [0, 0, 40] }],
    ['only the Forged', { human: [0, 0, 0], forged: [90, 0], vess: [0, 0, 0] }], ['one person', { human: [0, 1, 0], forged: [0, 0], vess: [0, 0, 0] }],
  ] as [string, object][])('%s', (_, options) => {
    for (const [level, part] of [[1, 'evening'], [3, 'work'], [3, 'night']] as const) expect(report(watch(sampleHomes(level, part, options), 30).findings), `${level} ${part}`).toEqual([]);
  }, LONG ? 900_000 : 120_000);
});
