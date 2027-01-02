/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §14.237 | docs/ANIMATION.md §35 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §14.237 | docs/ANIMATION.md §35 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/ANIMATION.md §18 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { LAB_RECIPES, type LabRecipe } from '../../../interior/lab';
import { Kit } from './kit';
import { CLOSED, LOOKS } from './labLooks';
import { BELT, HOUSE, inPod, linesOf, TABLE, TRAY } from './labPlan';
import { report, watchRoom, type Watch } from './roomCheck';
import { rooms } from './rooms';
import { sampleLab } from './sampleRoom';
import type { Builder } from './stage';

const LONG = Number(process.env.ROOM_SECONDS ?? 0), build = rooms.lab.build, levels = [1, 2, 3] as const;
/** The three medicines at each level, each with another article on the bench, or none. */
const items = ['cryo_stasis_pod', '', 'med_synth_enhanced', 'apothecary_still', 'cryo_larder'];
const cases = levels.flatMap((level) => LAB_RECIPES.map((recipe, i) => ({ level, recipe, item: items[(i * 2 + level) % 5]! })));

/** One whole round of the case of jars at level 3: every door of the lift has opened once. */
const ROUND = 420;
/** Everybody finds their stride at the normal pace before anything is measured. */
const settled = (then?: NonNullable<Watch['during']>): NonNullable<Watch['during']> => (scene, seconds) => { if (!seconds) for (let i = 0; i < 45; i++) scene.tick(1 / 30, () => true); then?.(scene, seconds); };

describe('lab: nothing goes through anything, slides, jumps or appears', () => {
  it.each(cases)('level $level, $recipe, bench "$item"', ({ level, recipe, item }) => {
    const { findings, people, still } = watchRoom(build, sampleLab(level, 1, { recipe, item }), { seconds: LONG || 60, dt: LONG ? 0.1 : 0.15, rehearsal: ROUND, during: settled() });
    expect(report(findings)).toEqual([]);
    expect(people).toBe(6 * (level + 1));
    expect(still).toBeGreaterThan(1000);
  }, LONG ? 900_000 : 120_000);

  // Packs and trays move as copies, which the check reads where they start. One ring as high as a closed pack
  // stands for all those of a table, and one long tray for all those of the belt between its two hoods.
  const through = (level: number, recipe: LabRecipe, name: string, own: readonly string[], draw: (k: Kit) => void) => {
    const swept: Builder = function* (stage, plan, root) {
      const k = new Kit();
      k.part(name, () => draw(k));
      root.add(stage.matter.mesh(k, 'Way'));
      return yield* build(stage, plan, root);
    };
    return report(watchRoom(swept, sampleLab(level, 1, { recipe }), { seconds: 26, dt: 0.1 }).findings.filter((f) => [f.a, f.b].some((n) => n.endsWith(name)) && ![f.a, f.b].some((n) => own.some((o) => n.endsWith(o)))));
  };
  it.each(levels.map((level, i) => ({ level, recipe: LAB_RECIPES[i]! })))('level $level, $recipe: leaves the way of the packs free', ({ level, recipe }) => {
    const up = CLOSED[LOOKS[recipe].kind];
    // The head and the press come down on the packs while the table stands.
    expect(through(level, recipe, 'all packs', ['packs', 'fillings', 'lids', 'filling head', 'press'], (k) => {
      for (const i of linesOf(level)) k.add('steel', 0xffffff, new T.CylinderGeometry(TABLE.ring + 0.17, TABLE.ring + 0.17, up, 40, 1, true).translate(...inPod(i, TABLE.x, TABLE.top + up / 2 + 0.002, TABLE.z)));
    })).toEqual([]);
    expect(HOUSE.low - TABLE.top - up).toBeGreaterThan(0.05);
    const from = BELT.x - TRAY.width / 2, to = BELT.x + BELT.trays * BELT.pitch + TRAY.width / 2, high = TRAY.thick + up;
    expect(through(level, recipe, 'all trays', ['trays', 'tray packs'], (k) => k.box('steel', 0xffffff, [(from + to) / 2, BELT.y + high / 2 + 0.001, BELT.z], [to - from, high, TRAY.depth], { bevel: 0 }))).toEqual([]);
  }, 120_000);

  // The lab stops and starts again: gestures cut short, the way to the lamps and back, an order in the middle of each.
  const damage = { condition: { hp: 50, maxHp: 100 } };
  it.each([...levels.map((level) => ({ level, patch: {}, name: 'whole' })), { level: 2, patch: damage, name: 'damaged' }])('level $level, $name, two stops and two starts in a row', ({ level, patch }) => {
    const turns = [6, 150, 168, 186, 204], end = 250, run = sampleLab(level, 1, { patch }), halt = sampleLab(level, 0, { patch });
    let done = 0, waited = 0;
    const { findings } = watchRoom(build, run, { seconds: LONG || end, dt: LONG ? 0.1 : 0.2, rehearsal: ROUND, during: settled(({ read, heard }, t) => {
      const now = LONG ? t % (end + 30) : t;
      if (now < turns[0]!) done = 0;
      while (done < turns.length && turns[done]! <= now) read!(done++ % 2 ? run : halt);
      if (done === 1 && now > turns[1]! - 1) { waited++; expect(heard!.voices).toEqual([]); }
    }) });
    expect(waited).toBeGreaterThan(0);
    expect(report(findings)).toEqual([]);
  }, LONG ? 900_000 : 180_000);

  // An order at the bench does not wait for the lines: its maker works while the others stand under their lamps.
  it('keeps the bench at work while the lines wait', () => {
    const halt = sampleLab(2, 0, { item: 'med_synth' }), run = sampleLab(2, 1, { item: 'med_synth' });
    expect(report(watchRoom(build, run, { seconds: 150, dt: 0.2, rehearsal: ROUND, during: settled(({ read }, t) => { if (t > 6 && t < 6.3) read!(halt); if (t > 110 && t < 110.3) read!(run); }) }).findings)).toEqual([]);
  }, 180_000);

  it.each([
    ['works', { status: 'constructing', upgradeTo: 2 }], ['refit', { status: 'retooling' }], ['repair', { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } }],
    ['damaged', damage], ['less crew', { workforce: 40 }], ['no ingredient', { limiting: 'input:lithium', runPct: 100 }, 0], ['full', { limiting: 'storage_full', runPct: 100 }, 0], ['abandoned', { condition: { hp: 0, maxHp: 100, abandoned: true } }],
  ] as [string, object, number?][])('%s', (_, patch, pace = 0.6) => {
    for (const level of LONG ? levels : [1, 3]) expect(report(watchRoom(build, sampleLab(level, pace, { patch }), { seconds: LONG || 24, dt: 0.15, rehearsal: ROUND, during: settled() }).findings)).toEqual([]);
  }, LONG ? 1_800_000 : 120_000);
  // The glass that waits on its trestle has the shape of each medicine.
  it.each(LAB_RECIPES)('refit for %s', (recipe) => expect(report(watchRoom(build, sampleLab(1, 0.6, { recipe, patch: { status: 'retooling' } }), { seconds: 5, dt: 0.2 }).findings)).toEqual([]), 60_000);
});
