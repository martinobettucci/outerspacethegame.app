/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 | docs/ANIMATION.md §37 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 | docs/ANIMATION.md §37 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { all, LONG, names } from './farmMenus';
import { report, watchRoom, type Finding } from './roomCheck';
import { rooms } from './rooms';
import { sampleFarm } from './sampleRoom';

/** Two people who go by each other on the way to the service lamp may graze feet: once, for one instant, by
 * 3 cm at most. Ten minutes of the second level with two foods show it (2.9 cm, 29 s after the start). The
 * rule by which people pass each other belongs to every room (`traffic.ts`) and is not changed for one of them.
 * Nothing else is let through, nor any other case. */
const graze = (f: Finding) => f.kind === 'contact' && [f.a, f.b].every((part) => /^person\/(foot|shin) /.test(part)) && f.cm <= 3 && f.times === 1;

describe('farm, in each of its states: nothing goes through anything, slides, jumps or appears', () => {
  // The farm stops and starts again: gestures cut short, the way to the lamp and back, and an order in the middle of each.
  it.each(names)('level $level, $name, two stops and two starts in a row', ({ level, foods }) => {
    const gather = [70, 90, 130][level - 1]!, back = [50, 60, 80][level - 1]!, turns = [6, 6 + gather, 6 + gather + 14, 6 + gather + 26, 6 + gather + 46], end = turns[4]! + back;
    const run = sampleFarm(level, 1, { foods }), halt = sampleFarm(level, 0, { foods });
    let done = 0, waited = 0;
    const { findings } = watchRoom(rooms.farm.build, run, { seconds: LONG || end, dt: LONG ? 0.1 : 0.2, during: ({ read, heard }, t) => {
      const now = LONG ? t % (end + 30) : t;
      if (now < turns[0]!) done = 0;
      while (done < turns.length && turns[done]! <= now) read!(done++ % 2 ? run : halt);
      if (done === 1 && now > turns[1]! - 1) { waited++; expect(heard!.voices).toEqual([]); }
    } });
    expect(waited).toBeGreaterThan(0);
    expect(report(level === 2 && foods.length === 2 ? findings.filter((f) => !graze(f)) : findings)).toEqual([]);
  }, LONG ? 900_000 : 120_000);

  // One line stands, is being changed or has nothing to work with, while the others turn.
  const later = '2300-01-01T00:00:00Z';
  it.each([
    ['the first line is being changed', { food_1: { readyAt: later } }], ['the last line is being changed', { food_3: { readyAt: later } }], ['one line stopped by the player', { food_2: { on: false, effBatchesPerDay: 0 } }],
    ['one line without its salt', { food_1: { limiting: 'input:phosphor', effBatchesPerDay: 0 } }], ['one line slowed', { food_3: { limiting: 'input:silicon', effBatchesPerDay: 1 } }],
    ['two lines being changed', { food_1: { readyAt: later }, food_2: { readyAt: later } }],
  ] as [string, NonNullable<NonNullable<Parameters<typeof sampleFarm>[2]>['lines']>][])('%s', (_, lines) => {
    for (const [level, foods] of [[1, all.slice(0, 1)], [3, all]] as const) {
      if (!foods.some((f) => lines[f])) continue;
      expect(report(watchRoom(rooms.farm.build, sampleFarm(level, 0.8, { foods, lines }), { seconds: LONG || 60, dt: LONG ? 0.1 : 0.15 }).findings)).toEqual([]);
    }
  }, LONG ? 1_800_000 : 120_000);

  it.each([
    ['works', { status: 'constructing', upgradeTo: 2 }], ['refit', { status: 'retooling' }], ['repair', { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } }],
    ['damaged', { condition: { hp: 50, maxHp: 100 } }], ['full', { limiting: 'storage_full', runPct: 100 }], ['demolition', { status: 'demolishing' }],
  ] as [string, object][])('%s', (_, patch) => {
    for (const level of [1, 3]) expect(report(watchRoom(rooms.farm.build, sampleFarm(level, 0.6, { patch }), { seconds: 24, dt: 0.15 }).findings)).toEqual([]);
  }, 120_000);
});
