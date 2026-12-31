/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleResearch } from './sampleRoom';

type Options = NonNullable<Parameters<typeof sampleResearch>[1]>;
/** `ROOM_SECONDS=600` plays ten game minutes of each, on demand. */
const LONG = Number(process.env.ROOM_SECONDS ?? 0), build = rooms.research_center.build, levels = [1, 2, 3] as const;
const damaged = { patch: { condition: { hp: 50, maxHp: 100 } } };
const days: [string, Options][] = [
  ['a quiet day', {}],
  ['a survey suite under way, damaged', { item: 'survey_suite', ...damaged }],
  ['a course optimizer under way', { item: 'course_optimizer' }],
  ['a deep scan pulse under way, rain outside', { item: 'deep_scan_pulse_enhanced', sky: { hour: 1, height: -0.5, parts: [{ weather: 'rain', strength: 1 }] } }],
];

describe('research center: nothing goes through anything, slides, jumps or appears', () => {
  it.each(levels.flatMap((level) => days.map(([name, options]) => ({ level, name, options }))))('level $level, $name', ({ level, options }) => {
    const plan = sampleResearch(level, { id: `r${level}`, ...options }), { findings, people } = watchRoom(build, plan, { seconds: LONG || 80, dt: LONG ? 0.1 : 0.15, rehearsal: 110 });
    expect(report(findings)).toEqual([]);
    expect(people).toBe(6 * (level + 1));
  }, LONG ? 900_000 : 120_000);

  it.each([
    ['works', { patch: { status: 'constructing', upgradeTo: 2 } }], ['repair', { patch: { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } } }], ['damaged', damaged],
    ['nobody on duty', { workforce: 0, item: 'survey_suite' }], ['closed', { active: false }], ['too few people on duty', { workforce: 40, rate: 0.4 }], ['one person on duty', { workforce: 1, rate: 0.01 }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 100, abandoned: true } } }],
  ] as [string, Options][])('%s', (_, options) => {
    for (const level of levels) expect(report(watchRoom(build, sampleResearch(level, options), { seconds: 20, dt: 0.15, rehearsal: 60 }).findings), String(level)).toEqual([]);
  }, 120_000);

  it('changes its pace, its hour and its weather without a jump', () => {
    const plan = sampleResearch(3, { item: 'survey_suite' });
    const { findings } = watchRoom(build, plan, {
      seconds: 60, dt: 0.1, rehearsal: 60,
      during: (scene, t) => { if (Math.abs(t - 5) < 0.05) scene.read!(sampleResearch(3, { item: 'survey_suite', rate: 0.4, done: 0.9 })); if (Math.abs(t - 25) < 0.05) scene.read!(sampleResearch(3, { item: 'survey_suite', sky: { hour: 2, height: -0.6, parts: [{ weather: 'blizzard', strength: 1 }] } })); },
    });
    expect(report(findings)).toEqual([]);
  }, 120_000);
});
