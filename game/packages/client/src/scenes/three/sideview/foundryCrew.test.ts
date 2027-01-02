/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
import { roomCrewSize } from '@atg/shared';
import { expect, it } from 'vitest';
import { foundryShift } from './foundryCrew';
import { DECK, PORTAL, SKID, TAP } from './foundryPlan';
import { items, levels } from './foundryWatches';
import { sampleFoundry } from './sampleRoom';
import { Traffic } from './traffic';

it.each(levels.flatMap(level => items.map(item => ({ level, item }))))(
  'the whole sampled shift clears the way to duty and back at level $level, $item', ({ level, item }) => {
    const plan = sampleFoundry(level, { item, id: 'check' + level + item });
    const { shift, roles } = foundryShift(plan);
    const count = roomCrewSize(plan.crew, level), crew = new Traffic(shift, count);
    expect(crew.people).toHaveLength(count);
    expect(roles.slice(0, count).filter(r => r?.dress === 'heat').length).toBe(item === 'salvo_router' ? 0 : 2);
    // The hoist carries its gauge. No one can pass within reach of the
    // load, or between the tap guard and the hot trough, even on a stair.
    let nearest = Infinity, wait = 0;
    for (let frame = 0; frame < 7200; frame++) {
      const t = frame % 1200, resting = (t >= 70 && t < 590) || (t > 1050 && t < 1100);
      crew.rest(resting);
      crew.tick(0.1);
      for (const p of crew.people) {
        wait = Math.max(wait, p.waited);
        if (p.y > DECK - 1.8) {
          if (p.x > PORTAL.left && p.x < PORTAL.right) nearest = Math.min(nearest, p.z - (SKID.z + 2.8));
          if (p.x > TAP.x - 1.5 && p.x < TAP.end + 1.5) nearest = Math.min(nearest, p.z - (TAP.z + 1.55));
        }
        if (t === 519) {
          const end = p.gather!.at(-1)!;
          expect(Math.hypot(p.x - end.x, p.y - (end.y ?? 0), p.z - end.z)).toBeLessThan(0.005);
        }
        if (t === 1039) expect(p.away).toBe(false);
      }
    }
    expect(wait).toBeLessThan(45);
    expect(nearest).toBeGreaterThan(0.65);
  }, 90_000);
