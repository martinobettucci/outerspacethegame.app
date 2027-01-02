/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { REFINERY_RECIPES } from '../../../interior/refinery';
import { CARRIER, LANE, PACKER, SAW, STACK_TOP } from './fuelcellPlan';
import { Kit } from './kit';
import { report, watchRoom } from './roomCheck';
import { build } from './fuelcellWatch';
import { sampleFuelcell } from './sampleRoom';
import type { Builder } from './stage';

const LONG = Number(process.env.ROOM_SECONDS ?? 0), levels = [1, 2, 3] as const;
/** The four crystals at each level, each with another thing on the bench, or nothing. */
const items = ['solar_sails', '', 'cell_cracker', 'cell_decompressor_enhanced'];
const cases = levels.flatMap((level) => REFINERY_RECIPES.map((recipe, i) => ({ level, recipe, item: items[(i + level) % 4]! })));

describe('fuel cell plant: nothing goes through anything, slides, jumps or appears', () => {
  it.each(cases)('level $level, $recipe, bench "$item"', ({ level, recipe, item }) => {
    const { findings, people, still } = watchRoom(build, sampleFuelcell(level, 1, { recipe, item }), { seconds: LONG || 60, dt: LONG ? 0.1 : 0.15, rehearsal: 150 });
    expect(report(findings)).toEqual([]);
    expect(people).toBe(6 * (level + 1));
    expect(still).toBeGreaterThan(1000);
  }, LONG ? 900_000 : 120_000);

  // One long stack, as high as a finished one, stands for all of them between the two closed machines
  // at the ends of the lane. The tools that come down on a stack are left out: they touch it by their work.
  it.each(levels)('level %i: leaves the way of the stacks free', (level) => {
    const from = SAW.to + 0.05, to = PACKER.x - PACKER.half - 0.05, tools = ['press ram', 'contacts', 'slices', 'silicon plates', 'carriers', 'charge gauges'];
    const swept: Builder = function* (stage, plan, root) {
      const k = new Kit();
      k.part('all stacks', () => k.box('steel', 0xffffff, [(from + to) / 2, (LANE.y + STACK_TOP) / 2 + 0.002, LANE.z], [to - from, STACK_TOP - LANE.y - 0.004, CARRIER.depth + 0.04], { bevel: 0 }));
      root.add(stage.matter.mesh(k, 'All stacks'));
      return yield* build(stage, plan, root);
    };
    const through = watchRoom(swept, sampleFuelcell(level, 1, { item: 'solar_sails' }), { seconds: LONG || 26, dt: 0.1 }).findings.filter((f) => [f.a, f.b].includes('all stacks') && ![f.a, f.b].some((n) => tools.includes(n.split('/').at(-1)!)));
    expect(report(through)).toEqual([]);
  }, LONG ? 900_000 : 60_000);

  // The plant stops and starts again: gestures cut short, the way to the lamps and back, an order in the middle of each.
  const damage = { condition: { hp: 50, maxHp: 100 } };
  it.each([...levels.map((level) => ({ level, patch: {}, name: 'whole' })), { level: 2, patch: damage, name: 'damaged' }])('level $level, $name, two stops and two starts in a row', ({ level, patch }) => {
    const turns = [6, 110, 128, 146, 164], end = 210, run = sampleFuelcell(level, 1, { patch }), halt = sampleFuelcell(level, 0, { patch });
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
    const halt = sampleFuelcell(2, 0, { item: 'cell_cracker' }), run = sampleFuelcell(2, 1, { item: 'cell_cracker' });
    expect(report(watchRoom(build, run, { seconds: LONG || 150, dt: LONG ? 0.1 : 0.2, during: ({ read }, t) => { if (t > 6 && t < 6.3) read!(halt); if (t > 110 && t < 110.3) read!(run); } }).findings)).toEqual([]);
  }, LONG ? 900_000 : 180_000);
});
