/** @spec docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { Box3, Vector3, type Group } from 'three';
import type { ShipView } from '../../api';
import { refitSwarm } from './refitSwarm';
import { seedOf } from './atelier';

export type FitWatch = Partial<
  Pick<
    ShipView,
    | 'id'
    | 'status'
    | 'custody'
    | 'morphingShield'
    | 'morphCompletesAt'
    | 'installingItem'
    | 'installCompletesAt'
  >
>;
export function serviceJob(ship: FitWatch) {
  if (ship.custody || !['warehoused', 'docked', 'hovering', 'idle'].includes(ship.status ?? '')) return;
  const [name, expires, category] = ship.installingItem
    ? [ship.installingItem, ship.installCompletesAt, 'fitting' as const]
    : [ship.morphingShield, ship.morphCompletesAt, 'shield' as const];
  if (!name || !expires) return;
  const eta = Date.parse(expires);
  if (!Number.isFinite(eta)) return;
  return { job: name, eta, category };
}

export function serviceKey(ship: FitWatch) {
  const work = serviceJob(ship);
  return work ? [ship.id, work.category, work.job, work.eta].join('/') : '';
}

export function serviceTooling(vessel: Group, ship: FitWatch) {
  const work = serviceJob(ship);
  if (!work) return;
  // Measure in model coordinates, before adding the rail or applying the
  // viewer rotation. A turret on the dorsal surface must clear the beam.
  const box = new Box3();
  vessel.updateWorldMatrix(true, true);
  const relative = vessel.matrixWorld.clone().invert();
  vessel.traverse((o) => {
    if (!('isMesh' in o && o.isMesh) || !o.visible || !('geometry' in o)) return;
    const geo = o.geometry as import('three').BufferGeometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (geo.boundingBox)
      box.union(geo.boundingBox.clone().applyMatrix4(relative.clone().multiply(o.matrixWorld)));
  });
  if (box.isEmpty()) return;
  const center = box.getCenter(new Vector3());
  const span = box.max.x - box.min.x;
  const fit = refitSwarm(seedOf(serviceKey(ship)));
  const scale = Math.min(1.38, Math.max(0.35, span / 2.5));
  fit.root.scale.setScalar(scale);
  fit.root.position.set(center.x, box.max.y - 0.305 * scale, center.z);
  vessel.add(fit.root);
  fit.root.visible = false;
  return {
    tick(t: number, utc: number, reduced: boolean) {
      // The authoritative due time gates the animation. Do not assume
      // delivery or update the equipment before the next fleet reading.
      fit.tick(t, utc < work.eta ? 1 : 0, reduced);
    },
    dispose: fit.dispose,
  };
}
