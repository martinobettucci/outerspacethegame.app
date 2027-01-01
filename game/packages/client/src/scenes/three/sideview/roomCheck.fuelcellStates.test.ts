/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
import { describe, expect, it } from 'vitest';
import { REFINERY_RECIPES, type RefineryRecipe, type RefineryState } from '../../../interior/refinery';
import { crewShown } from '../../../interior/roomPlan';
import { build } from './fuelcellWatch';
import { report, watchRoom } from './roomCheck';
import { sampleFuelcell } from './sampleRoom';

const LONG = Number(process.env.ROOM_SECONDS ?? 0);
type Options = NonNullable<Parameters<typeof sampleFuelcell>[2]>;
type Case = [name: string, state: RefineryState, pace: number, options: Options];

/** This plant has one line. The order on the bench can run while the line waits.
 * During works or refit it can still be there but has no maker. */
function states(level: number, recipe: RefineryRecipe): Case[] {
  const crystal = recipe.replace('cells_from_', 'crystal_'), damage = { condition: { hp: 50, maxHp: 100 } };
  const works = level < 3 ? { status: 'constructing', upgradeTo: level + 1 } : { status: 'demolishing' };
  const refit = { status: 'retooling' }, held = { item: 'solar_sails', waits: true };
  const cases: Case[] = [
    ['works', 'works', 0, { patch: works }],
    ['refit', 'refit', 0, { patch: refit }],
    ['repair', 'repair', 0, { patch: { condition: { ...damage.condition, repairDueAt: 1 } } }],
    ['abandoned', 'closed', 0, { patch: { condition: { hp: 0, maxHp: 100, abandoned: true } } }],
    ['closed', 'closed', 0, { active: false }],
    ['nobody on duty', 'unstaffed', 0, { workforce: 0 }],
    ['paused', 'paused', 0, {}],
    ['no silicon', 'missing', 0, { patch: { limiting: 'input:silicon', runPct: 100 }, stock: { silicon: 0 } }],
    ['no crystal', 'missing', 0, { patch: { limiting: 'input:' + crystal, runPct: 100 }, stock: { [crystal]: 0 } }],
    ['store full', 'full', 0, { patch: { limiting: 'storage_full', runPct: 100 }, planet: { storageUsedT: 1000 } }],
    ['bench alone', 'paused', 0, { item: 'cell_cracker' }],
    ['damaged', 'running', 1, { patch: damage }],
    ['less crew', 'running', 0.4, { workforce: 40 }],
    ['slow supply', 'missing', 0.3, { patch: { limiting: 'input:silicon' }, stock: { silicon: 0 } }],
    ['order waiting', 'running', 1, held],
    ['rain at night', 'running', 1, { outside: { daylight: 0, fall: { kind: 'rain', strength: 1 } } }],
    ['snow', 'running', 1, { outside: { daylight: 1, fall: { kind: 'snow', strength: 1 } }, item: 'cell_decompressor' }],
  ];
  if (LONG) cases.push(
    ['works with order', 'works', 0, { patch: works, ...held }],
    ['refit with order', 'refit', 0, { patch: refit, ...held }],
    ['damaged and paused', 'paused', 0, { patch: damage, ...held }],
    ['line and bench', 'running', 1, { item: 'solar_sails_enhanced' }],
    ['bare bench', 'running', 1, {}],
  );
  return cases;
}

const readings = [1, 2, 3].flatMap((level) =>
  (LONG ? REFINERY_RECIPES : [REFINERY_RECIPES[level]!]).flatMap((recipe) =>
    states(level, recipe).map(([name, state, pace, options]) => ({ name, state, level, recipe, pace, options }))));

describe('fuel cell plant at work and at rest', () => {
  it.each(readings)('L$level · $recipe · $name', ({ state, level, recipe, pace, options }) => {
    const plan = sampleFuelcell(level, pace, { recipe, ...options });
    expect(plan.cells).toMatchObject({ state, pace });
    if (options.item) expect(plan.cells!.bench).toMatchObject({ making: !options.waits, item: options.item });
    const { findings, people } = watchRoom(build, plan, { seconds: LONG || 24, dt: LONG ? 0.1 : 0.15, rehearsal: plan.crew ? 150 : 0 });
    expect(people).toBe(crewShown(plan.crew, level));
    expect(report(findings)).toEqual([]);
  }, LONG ? 900_000 : 120_000);
});
