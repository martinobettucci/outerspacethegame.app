/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import { Box3, BoxGeometry, Mesh, MeshStandardMaterial, type Group } from 'three';
import { hullSpan } from './hullMechanism';
import { partsOf } from './jointSkin';
import { winchProgress, type NoxWork } from '@atg/shared';
import { EXTRACTOR_LIMITS, makeExtractor } from './extractor';
import { seedOf } from './atelier';

/** One model per vessel, in both the detailed inspection bay and
 * the projected formation. disposeTree owns its buffers and materials. */
export function hangExtractor(hull: Group, order?: NoxWork | null) {
  if (!order) return;
  const winch = makeExtractor(seedOf(order.id));
  // A closed hatch supports the plate on its four lower ribs. At low
  // detail use the underside of the actual bank, including extensions.
  // Read model coordinates before any inspection scale or chart rotation.
  const pad = new Box3();
  for (const p of partsOf(hull)) if (p.name.startsWith('hatch-')) pad.union(hullSpan(p));
  const keyed = !pad.isEmpty();
  if (!keyed) for (const child of hull.children) {
    if (child instanceof Mesh) pad.union(new Box3().setFromBufferAttribute(child.geometry.getAttribute('position')));
  }
  const scale = 1.7, spigot = .04, plate = .014;
  const z = keyed ? (pad.min.z + pad.max.z) / 2 : 0;
  const y = pad.min.y - (spigot + plate) * scale;
  const foot = new Mesh(new BoxGeometry(.197, plate, .108), new MeshStandardMaterial({ color: 0x47535e }));
  foot.position.set(-.085, spigot + plate / 2, -.006);
  winch.group.add(foot);
  winch.group.position.set(.49 + .085 * scale, y, z + .006 * scale);
  winch.group.scale.setScalar(scale);
  winch.group.visible = false;
  hull.add(winch.group);
  const tick = (at: number, t: number, quiet: boolean, work?: NoxWork | null) => {
    winch.group.visible = work?.id === order.id && work.started <= at && at < work.due;
    if (work && winch.group.visible) winch.sample(t, winchProgress(work, at), quiet);
    return winch.group.visible;
  };
  return Object.assign(tick, { depth: (EXTRACTOR_LIMITS.maxDepth * scale - y) * hull.scale.y });
}
