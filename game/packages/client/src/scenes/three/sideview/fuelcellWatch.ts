/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
import { rooms } from './rooms';
import type { Builder, Scene } from './stage';

/** A visitor sees the first steps and a charge before the watch rehearses. */
export const build: Builder = function* (stage, plan, root) {
  const scene = yield* rooms.fuelcell_plant.build(stage, plan, root);
  for (let i = 0; i < 90; i++) scene.tick(1 / 60, () => true);
  // Standing under a lamp is intentional. A working round always leaves
  // its post within 45 seconds, even after a stop on the stairs.
  const at = root.children.filter((o) => o.name === 'Person').map(({ position }) => ({ position, last: position.clone(), wait: 0 }));
  let runs = !!plan.cells!.pace;
  const watched: Scene = { ...scene, read(next, direct) {
    runs = !!next.cells!.pace;
    return scene.read!(next, direct);
  }, tick(dt, seen) {
    scene.tick(dt, seen);
    for (const p of at) {
      if (!runs || p.position.distanceToSquared(p.last) > 0.0025) { p.last.copy(p.position); p.wait = 0; }
      else if ((p.wait += dt) > 45) throw new Error('Waiting for 45 s at ' + p.last.toArray().join(', '));
    }
  } };
  return watched;
};
