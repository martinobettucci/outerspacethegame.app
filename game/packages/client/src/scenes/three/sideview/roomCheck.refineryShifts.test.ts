/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
import { roomCrewSize } from '@atg/shared';
import { expect, it } from 'vitest';
import { awake, LONG, watches } from './refineryCheck';
import { report, watchRoom } from './roomCheck';

const damage = { condition: { hp: 50, maxHp: 100 } };
const cases = watches(() => [
  { name: 'damage at full pace', state: 'running', pace: 1, options: { patch: damage } },
  { name: 'silicon trickling in', state: 'missing', pace: 0.25, options: { patch: { limiting: 'input:silicon' }, stock: { silicon: 0 } } },
  { name: 'short crew', state: 'running', pace: 0.4, options: { workforce: 40 } },
  { name: 'maker on the smallest shift', state: 'paused', pace: 0, options: { workforce: 1, item: 'heat_recycler' } },
  { name: 'waiting article', state: 'running', pace: 1, options: { item: 'ram_scoop_enhanced', waits: true } },
  { name: 'active bench with the line off', state: 'paused', pace: 0, options: { item: 'heat_recycler_enhanced', patch: damage } },
  { name: 'empty bench in the rain at night', state: 'running', pace: 1, options: { outside: { daylight: 0, fall: { kind: 'rain', strength: 1 } } } },
  { name: 'line and bench in snow', state: 'running', pace: 1, options: { item: 'ram_scoop', outside: { daylight: 0.9, fall: { kind: 'snow', strength: 1 } } } },
]);

it.each(cases)('level $level, $recipe, $name', ({ plan, level, state, pace }) => {
  expect(plan.refinery).toMatchObject({ state, pace });
  expect(plan.notes.length).toBeLessThanOrEqual(1);
  const { findings, people } = watchRoom(awake, plan, { seconds: LONG || 24, dt: LONG ? 0.1 : 0.15, rehearsal: 150 });
  expect(people).toBe(roomCrewSize(plan.crew, level));
  expect(report(findings)).toEqual([]);
}, LONG ? 900_000 : 120_000);
