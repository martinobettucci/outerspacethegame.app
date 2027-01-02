/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/ANIMATION.md §33 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/ANIMATION.md §33 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { report, watchRoom, type Watch } from './roomCheck';
import { rooms } from './rooms';
import { sampleTelescope } from './sampleRoom';

type Options = Parameters<typeof sampleTelescope>[1];
const LONG = Number(process.env.ROOM_SECONDS ?? 0), build = rooms.telescope.build, levels = [1, 2, 3] as const;
const damaged = { patch: { condition: { hp: 50, maxHp: 100 } } };
const days: [string, Options][] = [
  ['everybody at work', {}],
  ['an enhanced article, damaged', { item: 'signal_mirror_enhanced', ...damaged }],
  ['an order that waits', { order: 'paused', id: 'other' }],
  ['nothing on the bench, no chart', { item: '', chart: null }],
  ['too few people on duty', { workforce: 40, rate: 0.4 }],
  ['a night of rain', { outside: { daylight: 0, fall: { kind: 'rain', strength: 1 } } }],
];
/** The rehearsal plays two pictures a second, and leaves feet where no real picture would.
 * They get a second and a half at a normal pace before anything is measured. */
const during: Watch['during'] = (scene, seconds) => { if (!seconds) for (let i = 0; i < 45; i++) scene.tick(1 / 30, () => true); };

describe('telescope: nothing goes through anything, slides, jumps or appears', () => {
  it.each(levels.flatMap((level) => days.map(([name, options]) => ({ level, name, options }))))('level $level, $name', ({ level, options }) => {
    const plan = sampleTelescope(level, { id: `t${level}`, ...options }), { findings, people, still } = watchRoom(build, plan, { seconds: LONG || 90, dt: LONG ? 0.1 : 0.15, during });
    expect(report(findings)).toEqual([]);
    expect(people).toBe((options?.workforce ? Math.round(6 * options.workforce / 100) : 6) * (level + 1));
    expect(still).toBeGreaterThan(1000);
  }, LONG ? 900_000 : 120_000);

  it.each([
    ['works', { patch: { status: 'constructing', upgradeTo: 2 } }], ['repair', { patch: { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } } }], ['damaged', damaged],
    ['nobody on duty', { workforce: 0 }], ['closed', { active: false }], ['one person on duty', { workforce: 1, rate: 0.01 }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 100, abandoned: true } } }],
  ] as [string, Options][])('%s', (_, options) => {
    for (const level of levels) expect(report(watchRoom(build, sampleTelescope(level, options), { seconds: 24, dt: 0.15, during }).findings), String(level)).toEqual([]);
  }, 120_000);
});
