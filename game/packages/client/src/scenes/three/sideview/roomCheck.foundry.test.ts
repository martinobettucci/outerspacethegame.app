/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { buildFoundry } from './foundry';
import { items, levels, seconds as long } from './foundryWatches';
import { report, watchRoom } from './roomCheck';
import { sampleFoundry } from './sampleRoom';

const cases = levels.flatMap(level => items.flatMap((item, index) => [1, 2, 3].flatMap(stage =>
  long || (level + index + stage) % 3 === 0 ? [{ level, item, stage }] : [])));

describe('the complete sweep of the foundry', () => {
  it.each(cases)('level $level, $item at stage $stage', ({ level, item, stage }) => {
    const plan = sampleFoundry(level, { item, done: (stage - 0.5) / 3, queue: true, patch: { condition: { hp: 87, maxHp: 100 } } });
    expect(plan.foundry?.piece).toMatchObject({ item, stage });
    const check = watchRoom(buildFoundry, plan, { seconds: long || 35, warmup: 1.5, dt: long ? 0.1 : 0.15 });
    expect(check.people).toBe(crewShown(plan.crew, level));
    expect(check.still).toBeGreaterThan(900);
    expect(report(check.findings)).toEqual([]);
  }, long ? 900_000 : 120_000);
});
