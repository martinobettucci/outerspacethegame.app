/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/ANIMATION.md §8 */
import { Group } from 'three';
import { Atelier, disposeTree, paint } from '../atelier';
import { buildSeparator } from '../architecture/genericMine';
import { BuildingDrive } from '../architecture/buildingDrive';
import { machineMotion } from '../architecture/motionPlan';
import { siteLamps } from '../sky/siteLamps';
import type { Actuator } from '../worksite/equipment';

/** Open the casing on the inspection deck. Its frame is Z-up. */
export function createTraceSeparator(seed: number): Actuator {
  const base = new Atelier(16, 3.8), head = new Atelier(16, 3.8);
  base.mark('foundation', () => base.drum(paint.steel, [0, .042, 0], .445, .084, .42, 24));
  const plan = buildSeparator(base, head, true);
  const group = new Group(), moving = head.finish('distributor');
  group.name = 'trace-separator';
  group.rotation.x = Math.PI / 2;
  const fixed = base.finish('receivers');
  fixed.userData.poweredPlant = true;
  group.add(fixed, moving);
  plan.attach(group);
  const step = machineMotion(group)!, lights = siteLamps(group);
  let live = true, study: BuildingDrive | undefined;
  return {
    group,
    tick(seconds, load, still, sky, frame) {
      if (!live) return;
      const reading = frame ?? (study ??= new BuildingDrive(seed / 4294967296)).sample(seconds, load, still);
      step(reading, 0, still);
      lights(Math.max(0, -(sky?.sun.height ?? 0)), reading.activity);
    },
    dispose() {
      if (live) disposeTree(group);
      live = false;
    },
  };
}
