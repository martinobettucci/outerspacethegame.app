/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleMine } from './sampleRoom';

const LONG = Number(process.env.ROOM_SECONDS ?? 0), build = rooms.mine.build;
/** Ore, one dry extraction and the three wells at each level, then the mine that works every seam. */
const looks = ['extract:ore', 'extract:uranium', 'extract:hydrogen', 'extract:oxygen', 'extract:deuterium'];
const cases = [...([1, 2, 3] as const).flatMap((level) => looks.map((recipe) => ({ level, recipe }))), { level: 3, recipe: 'generic_mine' }];

describe('mine: nothing goes through anything, slides, jumps or appears', () => {
  it.each(cases)('level $level, $recipe', ({ level, recipe }) => {
    const { findings, people, still } = watchRoom(build, sampleMine(level, 1, { recipe }), { seconds: LONG || 60, dt: LONG ? 0.1 : 0.15, rehearsal: 150 });
    expect(report(findings)).toEqual([]);
    expect(people).toBe(recipe === 'generic_mine' ? 0 : 6 * (level + 1));
    expect(still).toBeGreaterThan(1000);
  }, LONG ? 900_000 : 120_000);

  // The other seams differ by their blocks, their container and their care.
  it.each(['carbon', 'lithium', 'sulfur', 'gold', 'aluminium', 'phosphor', 'silicon'])('%s', (r) => {
    expect(report(watchRoom(build, sampleMine(1, 0.6, { recipe: 'extract:' + r }), { seconds: LONG || 24, dt: 0.15, rehearsal: 150 }).findings)).toEqual([]);
  }, LONG ? 900_000 : 90_000);

  // The mine stops and starts again: gestures cut short, the way to the lamps and back, and an order in the middle of each.
  // The last one has fallen rock behind a barrier, beside the place where its crew gathers.
  const damage = { condition: { hp: 50, maxHp: 100 } };
  it.each([...([1, 2, 3] as const).flatMap((level) => ['extract:ore', 'extract:oxygen'].map((recipe) => ({ level, recipe, patch: {}, name: 'whole' }))), { level: 2, recipe: 'extract:ore', patch: damage, name: 'damaged' }])('level $level, $recipe, $name, two stops and two starts in a row', ({ level, recipe, patch }) => {
    const turns = [6, 110, 128, 146, 164], end = 210, run = sampleMine(level, 1, { recipe, patch }), halt = sampleMine(level, 0, { recipe, patch });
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

  // Nobody at work, or a crew that goes round the fallen rock.
  it.each([
    ['works', { status: 'constructing', upgradeTo: 2 }], ['refit', { status: 'retooling' }], ['repair', { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } }],
    ['damaged', { condition: { hp: 50, maxHp: 100 } }], ['dry', { limiting: 'deposit_dry', runPct: 100 }, 0], ['full', { limiting: 'storage_full', runPct: 100 }, 0], ['abandoned', { condition: { hp: 0, maxHp: 100, abandoned: true } }],
  ] as [string, object, number?][])('%s', (_, patch, pace = 0.6) => {
    for (const [level, recipe] of [[1, 'extract:ore'], [3, 'extract:hydrogen']] as const) expect(report(watchRoom(build, sampleMine(level, pace, { patch, recipe }), { seconds: 24, dt: 0.15, rehearsal: 150 }).findings)).toEqual([]);
  }, 120_000);
});
