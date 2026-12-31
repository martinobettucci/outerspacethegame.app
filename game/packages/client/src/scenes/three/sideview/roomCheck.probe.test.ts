/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.230, 14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.230, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleProbe } from './sampleRoom';

type Options = NonNullable<Parameters<typeof sampleProbe>[1]>;
const LONG = Number(process.env.ROOM_SECONDS ?? 0), build = rooms.probe_pad.build, levels = [1, 2, 3] as const;
const damaged = { patch: { condition: { hp: 50, maxHp: 100 } } };
const days: [string, Options][] = [
  ['the highest kind ready, a full rack', { ships: [3, 2, 1, 1] }],
  ['the smallest kind alone, an order on the bench, damaged', { stock: { ore: 20, silicon: 12 }, item: 'probe_cradle_enhanced', ...damaged }],
  ['every start used, an order on the bench', { built: 20, item: 'probe_cradle' }],
];

describe('probe pad: nothing goes through anything, slides, jumps or appears', () => {
  it.each(levels.flatMap((level) => days.map(([name, options]) => ({ level, name, options }))))('level $level, $name', ({ level, options }) => {
    const plan = sampleProbe(level, { id: `p${level}`, ...options }), { findings, people } = watchRoom(build, plan, { seconds: LONG || 80, dt: LONG ? 0.1 : 0.15, rehearsal: 110 });
    expect(report(findings)).toEqual([]);
    expect(people).toBe(6 * (level + 1));
  }, LONG ? 900_000 : 120_000);

  it.each([
    ['works', { patch: { status: 'constructing', upgradeTo: 2 } }], ['repair', { patch: { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } } }], ['damaged', damaged], ['paused', { runPct: 0 }], ['no silicon', { stock: { ore: 900, silicon: 0 } }],
    ['nobody on duty', { workforce: 0, item: 'probe_cradle' }], ['closed', { active: false }], ['too few people on duty', { workforce: 40, rate: 0.4 }], ['one person on duty', { workforce: 1, rate: 0.01 }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 100, abandoned: true } } }],
  ] as [string, Options][])('%s', (_, options) => {
    for (const level of levels) expect(report(watchRoom(build, sampleProbe(level, options), { seconds: 20, dt: 0.15, rehearsal: 60 }).findings), String(level)).toEqual([]);
  }, 120_000);

  it('sends the crew to its lamps and back to work without a step through anybody', () => {
    const { findings } = watchRoom(build, sampleProbe(3), {
      seconds: 90, dt: 0.1, rehearsal: 60,
      during: (scene, t) => { if (Math.abs(t - 5) < 0.05) scene.read!(sampleProbe(3, { runPct: 0 })); if (Math.abs(t - 50) < 0.05) scene.read!(sampleProbe(3)); },
    });
    expect(report(findings)).toEqual([]);
  }, 120_000);
});
