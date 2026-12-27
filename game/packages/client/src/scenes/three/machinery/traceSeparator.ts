/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.157 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/AUDIO_PLAN.md §14 | docs/MANUAL_PLAN.md §10.134 */
import { Group } from 'three';
import { Atelier, disposeTree, paint } from '../atelier';
import { buildSeparator, separatorDrive } from '../architecture/genericMine';
import type { Actuator } from '../worksite/equipment';

/** Open the casing on the inspection deck. Its frame is Z-up. */
export function createTraceSeparator(seed: number): Actuator {
  const base = new Atelier(16, 3.8), head = new Atelier(16, 3.8);
  base.drum(paint.steel, [0, 0.04, 0], 0.445, 0.08, 0.42, 24);
  buildSeparator(base, head, true);
  const group = new Group(), moving = head.finish('distributor');
  group.name = 'trace-separator';
  group.rotation.x = Math.PI / 2;
  group.add(base.finish('receivers'), moving);
  const step = separatorDrive(moving, seed);
  let live = true;
  step(0, 0, true);
  return {
    group,
    tick(seconds, load, still) {
      if (live) step(seconds, load, still);
    },
    dispose() {
      if (live) disposeTree(group);
      live = false;
    },
  };
}
