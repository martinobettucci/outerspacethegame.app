/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
import { GEAR, roomCrewSize, type ResourceId } from '@atg/shared';
import { expect, it } from 'vitest';
import { buildFoundry } from './foundry';
import { items, seconds, warned, watches } from './foundryWatches';
import { report, watchRoom } from './roomCheck';

const cases = watches(() => [
  { name: 'idle', state: 'idle', options: { item: null } },
  { name: 'no more room', state: 'full', options: { item: null, full: true } },
  { name: 'out for delivery', state: 'delivery', options: { done: 1 } },
  { name: 'untouched order', state: 'queued', options: { status: 'waiting', done: 0 } },
  { name: 'held', state: 'paused', options: { status: 'held' } },
  { name: 'order stopped', state: 'suspended', options: { status: 'suspended', done: 0.44, queue: true } },
  { name: 'line stopped', state: 'paused', options: { patch: { runPct: 0 } } },
  ...items.flatMap(item => (Object.keys(GEAR[item]!.fabricationCost) as ResourceId[]).map(resource => ({
    name: 'waiting for ' + resource, state: 'missing' as const, options: {
      item, status: 'waiting', done: 0.28, waitingFor: [resource], stock: { [resource]: 0 },
    },
  }))),
]);

it.each(cases)('level $level, $name, $item', ({ level, plan, state, pace }) => {
  expect(plan.foundry).toMatchObject({ state, pace });
  expect(plan.notes.length > 0).toBe(warned(plan));
  const check = watchRoom(buildFoundry, plan, { seconds: seconds || 20, dt: seconds ? 0.1 : 0.15, warmup: 1.5 });
  expect(check.people).toBe(roomCrewSize(plan.crew, level));
  expect(report(check.findings)).toEqual([]);
}, seconds ? 900_000 : 120_000);
