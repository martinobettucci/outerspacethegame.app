/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 | docs/ANIMATION.md §18 */
import type { ResourceId } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleSmelter } from './sampleRoom';

const LONG = Number(process.env.ROOM_SECONDS ?? 0), build = rooms.smelter.build;
/** Both steels, then a stock that burns, at each level. */
const jobs = ['steel_l', 'steel_h', 'carbon'] as const satisfies readonly ResourceId[], levels = [1, 2, 3] as const;
const cases = levels.flatMap((level) => jobs.map((job) => ({ level, job })));

describe('smelter: nothing goes through anything, slides, jumps or appears', () => {
  it.each(cases)('level $level, $job', ({ level, job }) => {
    const { findings, people, still } = watchRoom(build, sampleSmelter(level, 1, { job }), { seconds: LONG || 60, dt: LONG ? 0.1 : 0.15, rehearsal: 150 });
    expect(report(findings)).toEqual([]);
    expect(people).toBe(6 * (level + 1));
    expect(still).toBeGreaterThan(1000);
  }, LONG ? 900_000 : 120_000);

  // What burns changes the first vessel, its drums and its shield.
  it.each(['ore', 'uranium', 'steel_l', 'steel_h', 'food_1', 'hydrogen'] as const)('burning %s', (job) => {
    expect(report(watchRoom(build, sampleSmelter(1, 0.6, { job, burns: true }), { seconds: LONG || 24, dt: 0.15, rehearsal: 150 }).findings)).toEqual([]);
  }, LONG ? 900_000 : 90_000);

  // The smelter stops and starts again: gestures cut short, the way to the lamps and back, and an order in the middle of each.
  const damage = { condition: { hp: 50, maxHp: 100 } };
  it.each([...cases.map((c) => ({ ...c, patch: {}, name: 'whole' })), { level: 2, job: 'steel_l' as const, patch: damage, name: 'damaged' }])('level $level, $job, $name, two stops and two starts in a row', ({ level, job, patch }) => {
    const turns = [6, 110, 128, 146, 164], end = 210, run = sampleSmelter(level, 1, { job, patch }), halt = sampleSmelter(level, 0, { job, patch });
    let done = 0, waited = 0;
    const { findings } = watchRoom(build, run, { seconds: LONG || end, dt: LONG ? 0.1 : 0.2, during: ({ read, heard }, t) => {
      const now = LONG ? t % (end + 30) : t;
      if (now < turns[0]!) done = 0;
      while (done < turns.length && turns[done]! <= now) read!(done++ % 2 ? run : halt);
      if (done === 1 && now > turns[1]! - 1) { waited++; expect(heard!.voices).toEqual([]); }
    } });
    expect(waited).toBeGreaterThan(0);
    expect(report(findings)).toEqual([]);
  }, LONG ? 900_000 : 180_000);

  // Nobody at work, or a crew that goes round the leak.
  it.each([
    ['works', { status: 'constructing', upgradeTo: 2 }], ['refit', { status: 'retooling' }], ['repair', { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } }],
    ['damaged', { condition: { hp: 50, maxHp: 100 } }], ['short of ore', { limiting: 'input:ore', runPct: 100 }, 0], ['full', { limiting: 'storage_full', runPct: 100 }, 0], ['abandoned', { condition: { hp: 0, maxHp: 100, abandoned: true } }],
  ] as [string, object, number?][])('%s', (_, patch, pace = 0.6) => {
    for (const [level, job] of [[1, 'steel_l'], [3, 'steel_h']] as const) expect(report(watchRoom(build, sampleSmelter(level, pace, { patch, job }), { seconds: 24, dt: 0.15, rehearsal: 150 }).findings)).toEqual([]);
  }, 120_000);
});
