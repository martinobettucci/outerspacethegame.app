/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import type { Group } from 'three';
import { winchProgress, type NoxWork } from '@atg/shared';
import { makeExtractor } from './extractor';
import { seedOf } from './atelier';

/** One model per vessel, in both the detailed inspection bay and
 * the projected formation. disposeTree owns its buffers and materials. */
export function hangExtractor(hull: Group, order?: NoxWork | null) {
  if (!order) return;
  const winch = makeExtractor(seedOf(order.id));
  winch.group.position.set(0.03, -0.39, 0.045);
  winch.group.scale.setScalar(1.7);
  hull.add(winch.group);
  return (at: number, t: number, quiet: boolean, work?: NoxWork | null) => {
    winch.group.visible = work?.id === order.id;
    if (work && winch.group.visible) winch.sample(t, winchProgress(work, at), quiet);
  };
}
