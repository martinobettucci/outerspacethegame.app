/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
import { roomCrewSize } from '@atg/shared';
import { expect, it } from 'vitest';
import { awake, LONG, watches } from './refineryCheck';
import { report, watchRoom } from './roomCheck';

/** There is only one line. Works and a refit are exclusive statuses of that line.
 * A pending accessory can still be on the bench through either. */
const waits = { item: 'ram_scoop', waits: true };
const cases = watches((level, recipe) => {
  const crystal = recipe.replace('cells_from_', 'crystal_');
  return [
    { name: 'nobody', state: 'unstaffed', pace: 0, options: { workforce: 0 } },
    { name: 'disabled', state: 'closed', pace: 0, options: { active: false } },
    { name: 'abandoned', state: 'closed', pace: 0, options: { patch: { condition: { hp: 0, maxHp: 100, abandoned: true } } } },
    { name: 'building', state: 'works', pace: 0, options: { patch: { status: 'constructing' } } },
    { name: 'dismantling', state: 'works', pace: 0, options: { patch: { status: 'demolishing' } } },
    { name: 'refit', state: 'refit', pace: 0, options: { ...waits, patch: { status: 'retooling' } } },
    { name: 'repair', state: 'repair', pace: 0, options: { patch: { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } } } },
    { name: 'paused', state: 'paused', pace: 0, options: {} },
    { name: 'missing crystal', state: 'missing', pace: 0, options: { stock: { [crystal]: 0 }, patch: { runPct: 100, limiting: 'input:' + crystal } } },
    { name: 'missing silicon', state: 'missing', pace: 0, options: { stock: { silicon: 0 }, patch: { runPct: 100, limiting: 'input:silicon' } } },
    { name: 'full', state: 'full', pace: 0, options: { stock: { fuel_cells: 800 }, patch: { runPct: 100, limiting: 'storage_full' }, planet: { storageUsedT: 1000 } } },
    ...(level < 3 ? [{ name: 'upgrade', state: 'works' as const, pace: 0, options: { ...waits, patch: { status: 'constructing', upgradeTo: level + 1 } } }] : []),
  ];
});

it.each(cases)('level $level, $recipe, $name', ({ plan, level, state, pace }) => {
  expect(plan.refinery).toMatchObject({ state, pace });
  expect(plan.notes.length).toBeLessThanOrEqual(1);
  const { findings, people } = watchRoom(awake, plan, { seconds: LONG || 24, dt: LONG ? 0.1 : 0.15, rehearsal: 150 });
  expect(people).toBe(roomCrewSize(plan.crew, level));
  expect(report(findings)).toEqual([]);
}, LONG ? 900_000 : 120_000);
