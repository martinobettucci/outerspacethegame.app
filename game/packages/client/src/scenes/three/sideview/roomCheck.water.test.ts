/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §14.237 | docs/ANIMATION.md §36 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §14.237 | docs/ANIMATION.md §36 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleWater } from './sampleRoom';

type Weather = NonNullable<Parameters<typeof sampleWater>[2]>['outside'];
const LONG = Number(process.env.ROOM_SECONDS ?? 0);
const cases = ([1, 2, 3] as const).flatMap((level) => (['water', 'heavy_water'] as const).flatMap((recipe) => [0, 0.5, 1].map((pace) => ({ level, recipe, pace }))));

describe('water plant: nothing goes through anything, slides, jumps or appears', () => {
  it.each(cases)('level $level, $recipe, pace $pace', ({ level, recipe, pace }) => {
    const { findings, people, still } = watchRoom(rooms.waterworks.build, sampleWater(level, pace, { recipe }), { seconds: LONG || (pace === 1 ? 78 : 30), dt: LONG ? 0.1 : 0.15 });
    expect(report(findings)).toEqual([]);
    expect(people).toBe(6 * (level + 1));
    expect(still).toBeGreaterThan(1000);
  }, LONG ? 600_000 : 90_000);

  // The line stops and starts again: gestures cut short, the way to the lamp and back, and an order in the middle of each.
  it.each(([1, 2, 3] as const).flatMap((level) => (['water', 'heavy_water'] as const).map((recipe) => ({ level, recipe }))))('level $level, $recipe, two stops and two starts in a row', ({ level, recipe }) => {
    const gather = [44, 64, 128][level - 1]!, back = [40, 60, 76][level - 1]!, turns = [6, 6 + gather, 6 + gather + 14, 6 + gather + 26, 6 + gather + 46], end = turns[4]! + back;
    const run = sampleWater(level, 1, { recipe }), halt = sampleWater(level, 0, { recipe });
    let done = 0, waited = 0;
    const { findings } = watchRoom(rooms.waterworks.build, run, { seconds: LONG || end, dt: LONG ? 0.1 : 0.2, during: ({ read, heard }, t) => {
      const now = LONG ? t % (end + 30) : t;
      if (now < turns[0]!) done = 0;
      while (done < turns.length && turns[done]! <= now) read!(done++ % 2 ? run : halt);
      if (done === 1 && now > turns[1]! - 1) { waited++; expect(heard!.voices).toEqual([]); }
    } });
    expect(waited).toBeGreaterThan(0);
    expect(report(findings)).toEqual([]);
  }, LONG ? 900_000 : 120_000);

  // Nobody at work, or a crew that walks round the leak. Then rain and wind: the drops, the sails and the nets touch nothing.
  it.each([
    ['works', { status: 'constructing', upgradeTo: 2 }], ['refit', { status: 'retooling' }], ['repair', { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } }],
    ['damaged', { condition: { hp: 50, maxHp: 100 } }], ['missing', { limiting: 'input:hydrogen' }], ['full', { limiting: 'storage_full' }],
    ['nothing comes in', { limiting: 'input:hydrogen' }, 0], ['rain at night', {}, 1, { daylight: 0, fall: { kind: 'rain', strength: 1 } }],
  ] as [string, object, number?, Weather?][])('%s', (_, patch, pace = 0.6, outside) => {
    for (const level of [1, 2, 3]) expect(report(watchRoom(rooms.waterworks.build, sampleWater(level, pace, { patch, outside }), { seconds: LONG || 24, dt: LONG ? 0.1 : 0.15 }).findings)).toEqual([]);
  }, LONG ? 900_000 : 120_000);
});
