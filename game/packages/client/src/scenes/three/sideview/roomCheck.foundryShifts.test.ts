/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
import { roomCrewSize } from '@atg/shared';
import { expect, it } from 'vitest';
import { buildFoundry } from './foundry';
import { seconds, warned, watches } from './foundryWatches';
import { report, watchRoom } from './roomCheck';
import { sampleFoundry } from './sampleRoom';

const cases = watches(() => [
  { name: 'short crew', state: 'running', pace: 0.4, options: { workforce: 40 } },
  { name: 'minimum crew', state: 'running', pace: 0.01, options: { workforce: 1 } },
  { name: 'paid work with no space left', state: 'running', pace: 1, options: { full: true, queue: true } },
  { name: 'rain at night', state: 'running', pace: 1, options: { outside: { daylight: 0, fall: { kind: 'rain', strength: 1 } } } },
  { name: 'snow in daylight', state: 'running', pace: 1, options: { outside: { daylight: 1, fall: { kind: 'snow', strength: 1 } } } },
]);

it.each(cases)('level $level, $name, $item', ({ level, plan, state, pace }) => {
  expect(plan.foundry).toMatchObject({ state, pace });
  expect(plan.notes.length > 0).toBe(warned(plan));
  const check = watchRoom(buildFoundry, plan, { seconds: seconds || 20, dt: seconds ? 0.1 : 0.15, warmup: 1.5 });
  expect(check.people).toBe(roomCrewSize(plan.crew, level));
  expect(report(check.findings)).toEqual([]);
}, seconds ? 900_000 : 120_000);

it.each(cases.filter(c => c.name === 'paid work with no space left'))(
  'level $level, the whole shift stops and returns, $item', ({ plan, level, item }) => {
    const stopped = sampleFoundry(level, { id: plan.id, item, status: 'suspended', full: true, queue: true });
    const check = watchRoom(buildFoundry, plan, {
      // Include the short stop and its turn back to the console even in the daily suite.
      seconds: seconds || 104, dt: 0.1, rehearsal: 150, warmup: 1.5,
      during(room, time) {
        const part = time % 104;
        room.read!(part > 4 && part < 52 || part > 79 && part < 85 ? stopped : plan);
      },
    });
    expect(check.people).toBe(roomCrewSize(plan.crew, level));
    expect(report(check.findings)).toEqual([]);
  }, seconds ? 900_000 : 120_000);
