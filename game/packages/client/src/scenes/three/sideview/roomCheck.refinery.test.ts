/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { REFINERY_RECIPES } from '../../../interior/refinery';
import { Kit } from './kit';
import { BELT, CELL_TOP, stationsAt, TRAY } from './refineryPlan';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleRefinery } from './sampleRoom';
import type { Builder } from './stage';

const LONG = Number(process.env.ROOM_SECONDS ?? 0), build = rooms.refinery.build, levels = [1, 2, 3] as const;
/** The four crystals at each level, each with another thing on the bench, or nothing. */
const items = ['ram_scoop', '', 'heat_recycler', 'ram_scoop_enhanced'];
const cases = levels.flatMap((level) => REFINERY_RECIPES.map((recipe, i) => ({ level, recipe, item: items[(i + level) % 4]! })));

describe('refinery: nothing goes through anything, slides, jumps or appears', () => {
  it.each(cases)('level $level, $recipe, bench "$item"', ({ level, recipe, item }) => {
    const { findings, people, still } = watchRoom(build, sampleRefinery(level, 1, { recipe, item }), { seconds: LONG || 60, dt: LONG ? 0.1 : 0.15, rehearsal: 150 });
    expect(report(findings)).toEqual([]);
    expect(people).toBe(6 * (level + 1));
    expect(still).toBeGreaterThan(1000);
  }, LONG ? 900_000 : 120_000);

  // The trays move as copies, which the check reads where they start. One long tray, as high as the sealed
  // cells, stands for all of them between the two closed machines at the ends of the belt.
  it.each(levels)('level %i: leaves the way of the trays free', (level) => {
    const s = stationsAt(level), from = BELT.first + 1.7, to = s.racker - 1.5;
    const swept: Builder = function* (stage, plan, root) {
      const k = new Kit();
      k.part('all trays', () => k.box('steel', 0xffffff, [(from + to) / 2, (BELT.y + CELL_TOP) / 2 + 0.001, BELT.z], [to - from, CELL_TOP - BELT.y - 0.002, TRAY.depth], { bevel: 0 }));
      root.add(stage.matter.mesh(k, 'All trays'));
      return yield* build(stage, plan, root);
    };
    const through = watchRoom(swept, sampleRefinery(level, 1, { item: 'ram_scoop' }), { seconds: 26, dt: 0.1 }).findings.filter((f) => [f.a, f.b].includes('all trays') && ![f.a, f.b].some((n) => ['trays', 'charges', 'caps'].includes(n)));
    expect(report(through)).toEqual([]);
  }, 60_000);

  // The refinery stops and starts again: gestures cut short, the way to the lamps and back, an order in the middle of each.
  const damage = { condition: { hp: 50, maxHp: 100 } };
  it.each([...levels.map((level) => ({ level, patch: {}, name: 'whole' })), { level: 2, patch: damage, name: 'damaged' }])('level $level, $name, two stops and two starts in a row', ({ level, patch }) => {
    const turns = [6, 110, 128, 146, 164], end = 210, run = sampleRefinery(level, 1, { patch }), halt = sampleRefinery(level, 0, { patch });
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

  // An order at the bench does not wait for the line: its maker works while the others stand under their lamps.
  it('keeps the bench at work while the line waits', () => {
    const halt = sampleRefinery(2, 0, { item: 'heat_recycler' }), run = sampleRefinery(2, 1, { item: 'heat_recycler' });
    expect(report(watchRoom(build, run, { seconds: 150, dt: 0.2, during: ({ read }, t) => { if (t > 6 && t < 6.3) read!(halt); if (t > 110 && t < 110.3) read!(run); } }).findings)).toEqual([]);
  }, 180_000);

  it.each([
    ['works', { status: 'constructing', upgradeTo: 2 }], ['refit', { status: 'retooling' }], ['repair', { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } }],
    ['damaged', damage], ['no silicon', { limiting: 'input:silicon', runPct: 100 }, 0], ['full', { limiting: 'storage_full', runPct: 100 }, 0], ['abandoned', { condition: { hp: 0, maxHp: 100, abandoned: true } }],
  ] as [string, object, number?][])('%s', (_, patch, pace = 0.6) => {
    for (const level of [1, 3]) expect(report(watchRoom(build, sampleRefinery(level, pace, { patch }), { seconds: 24, dt: 0.15, rehearsal: 150 }).findings)).toEqual([]);
  }, 120_000);
});
