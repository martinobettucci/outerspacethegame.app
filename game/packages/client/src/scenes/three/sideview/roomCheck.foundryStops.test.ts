/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
import { roomCrewSize } from '@atg/shared';
import { expect, it } from 'vitest';
import { buildFoundry } from './foundry';
import { seconds, warned, watches } from './foundryWatches';
import { report, watchRoom } from './roomCheck';

/** Construction and dismantling exclude one another on this one line.
 * Two orders cannot put a second crew at another skid. */
const cases = watches(level => [
  { name: 'empty shift', state: 'unstaffed', options: { workforce: 0 } },
  { name: 'closed', state: 'closed', options: { active: false } },
  { name: 'sealed world', state: 'closed', options: { planet: { hibernation: { mode: 'sealed' } } } },
  { name: 'abandoned', state: 'abandoned', options: { patch: { condition: { hp: 0, maxHp: 100, abandoned: true } } } },
  { name: 'under repair', state: 'repair', options: { patch: { condition: { hp: 45, maxHp: 100, repairDueAt: 1 } } } },
  { name: 'dismantling', state: 'works', options: { patch: { status: 'demolishing' } } },
  { name: 'works', state: 'works', options: { item: null, patch: { status: 'constructing' } } },
  ...(level < 3 ? [{ name: 'another level', state: 'upgrade' as const, options: { patch: { status: 'constructing', upgradeTo: level + 1 } } }] : []),
]);

it.each(cases)('level $level, $name, $item', ({ level, plan, state, pace }) => {
  expect(plan.foundry).toMatchObject({ state, pace });
  expect(plan.notes.length > 0).toBe(warned(plan));
  const check = watchRoom(buildFoundry, plan, { seconds: seconds || 20, dt: seconds ? 0.1 : 0.15, warmup: 1.5 });
  expect(check.people).toBe(roomCrewSize(plan.crew, level));
  expect(report(check.findings)).toEqual([]);
}, seconds ? 900_000 : 120_000);
