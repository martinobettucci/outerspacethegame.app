/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
import type * as T from 'three';
import { Atelier, paint as enamel } from './atelier';
import { padSpur, padCollar, deckScale } from './orbitalPlatform';
import { servicePier, type Field } from './planetRelief';
import { allPlots, onLot, shoreLand } from '../lots';
import { quayReserve } from './quay';

function caisson(single = false) {
  const frame = new Atelier(16, 3.8);
  const p = enamel;
  frame
    .drum(p.slate, [0, -0.085, 0], 0.677, 0.17, 0.646, 8, [0, Math.PI / 8, 0])
    .drum(p.steel, [0, -0.2, 0], 0.51, 0.17, 0.635, 8)
    .drum(p.joint, [0, -0.18, 0], 0.63, 0.042, 0.63, 8);
  for (const s of [-1, 1])
    for (const k of [-1, 1]) {
      const x = s * 0.316,
        z = k * 0.316;
      frame
        .drum(p.carbon, [x, -0.91, z], 0.086, 1.52)
        .drum(p.ochre, [x, -0.45, z], 0.102, 0.098)
        .beam(p.steel, [x, -0.35, z], [-x, -0.91, z], 0.032)
        .beam(p.steel, [x, -0.35, z], [x, -0.91, -z], 0.032)
        .lamp(p.amber, [s * 0.22, -0.09, k * 0.609], [0.2, 0.036, 0.023])
        .lamp(p.ice, [s * 0.61, -0.09, k * 0.2], [0.02, 0.036, 0.18]);
    }
  return frame.finish('Marine pilings', single);
}
export type ParcelPoint = { x: number; z: number };
export function moorings(grid: Field, artificial: boolean, count: number) {
  const uniform = artificial ? deckScale(grid.cols, grid.rows) : 1;
  if (artificial) return Array.from({ length: count }, (_, i) => padSpur(i, uniform));
  const free: ParcelPoint[] = [];
  for (let i = 0; free.length < count; i++) {
    const berth = servicePier(grid, i);
    if (quayReserve(grid, berth.x, berth.z)) free.push(berth);
  }
  return free;
}

/** The slot of each building: its own plot, natural or artificial, then the
 * service piers, then the structure that carries the artificial plots. A record
 * outside the plots has no place to stand. It is left out, so that the rest of
 * the colony is still drawn. */
export function boardPlan<B extends { key?: string; tileIndex: number | null; status?: string; level?: number; upgradeTo?: number | null }>(buildings: readonly B[], tiles: number) {
  const ground = allPlots(buildings, tiles), land = shoreLand(buildings);
  const plan = new Map<number, B>();
  for (const b of buildings)
    if (onLot(b.tileIndex, ground)) plan.set(b.tileIndex, b);
  const moored = buildings.filter((b) => b.tileIndex === null && b !== land);
  moored.forEach((b, i) => plan.set(ground + i, b));
  const landSlot = land ? ground + moored.length : -1;
  if (land) plan.set(landSlot, land);
  return { plan, piers: moored.length, moored, ground, land, landSlot };
}

/** The centre of the octagonal deck is a target even between the struts
 * of a pad under construction. Outside this disc the roof ray still wins. */
export const pierDeck = .22;
export function pierAt(piers: readonly ParcelPoint[], at: ParcelPoint) {
  return piers.findIndex(p => Math.hypot(p.x - at.x, p.z - at.z) <= .45);
}

export function placeParcel(
  mesh: T.Group,
  grid: Field,
  piers: readonly ParcelPoint[],
  i: number,
  artificial: boolean,
  shore: readonly ParcelPoint[] = [],
) {
  const pos = grid.sites[i] ?? shore[i - grid.sites.length];
  if (pos) {
    mesh.position.set(pos.x, 0, pos.z);
    return;
  }
  const pier = i - grid.sites.length - shore.length;
  const berth = piers[pier];
  if (!berth) return;
  mesh.position.set(berth.x, pierDeck, berth.z);
  mesh.scale.setScalar(0.78);
  const support = artificial ? padCollar(pier, deckScale(grid.cols, grid.rows)) : caisson(!!mesh.userData.poweredPlant);
  // The lights under a probe pad share the pad's circuit.
  if (mesh.userData.poweredPlant) support.userData.poweredPlant = true;
  mesh.add(support);
}
