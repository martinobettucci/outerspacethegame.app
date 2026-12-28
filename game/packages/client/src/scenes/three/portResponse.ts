/** @spec docs/BACKLOG.md#O5-40 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
import * as T from 'three';
import { Atelier, paint as p, disposeTree } from './atelier';
import type { Field } from './planetRelief';
import type { ParcelPoint } from './parcelLayout';
import { shelterLights } from './shelterLights';
import { deckCrew } from './deckCrew';
import { electricFreight } from './electricFreight';
import { meetsAny, type Rect } from './quay';

/** Use only a free bank alongside an inhabited military site. A gangway
 * is part of the scenery. No extra construction lot, target or reservation. */
export function clearBank(grid: Field, posts: readonly ParcelPoint[], piers: readonly ParcelPoint[], shore: readonly Rect[] = []) {
  for (const edge of [1, -1, 2, -2]) {
    const vertical = Math.abs(edge) === 2;
    const length = vertical ? grid.rows : grid.cols;
    if (length < 3) continue;
    const radius = (vertical ? grid.cols : grid.rows) / 2;
    const depth = Math.sign(edge) * (radius + 0.225);
    const fit = Math.min(1, (length - 0.22) / 3.8);
    const close = (q: ParcelPoint, r: number) =>
      Math.abs((vertical ? q.x : q.z) - depth) < 0.215 + r &&
      Math.abs(vertical ? q.z : q.x) < 1.9 * fit + r;
    if (posts.some((q) => close(q, 0.213)) || piers.some((q) => close(q, 0.775))) continue;
    const along = 1.9 * fit, x = vertical ? depth : 0, z = vertical ? 0 : depth;
    const halfX = vertical ? 0.215 : along, halfZ = vertical ? along : 0.215;
    if (meetsAny(shore, { minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ })) continue;
    return { x: vertical ? depth : 0, z: vertical ? 0 : depth, yaw: vertical ? Math.PI / 2 : 0, fit };
  }
  return null;
}

function assemble(seed: number) {
  const group = new T.Group();
  group.name = 'Civil protection';
  const road = new Atelier(10, 3.8);
  road.box(p.slate, [0, 0.068, 0], [3.8, 0.112, 0.418]);
  road.box(p.carbon, [0, 0.128, 0.081], [3.78, 0.008, 0.247]);
  road.box(p.steel, [0, 0.128, -0.129], [3.78, 0.009, 0.15]);
  road.box(p.ochre, [0, 0.135, -0.045], [3.75, 0.004, 0.011]);
  for (let i = -9; i <= 9; i++) {
    road.box(p.ochre, [i * 0.19, 0.135, 0.081], [0.072, 0.004, 0.007]);
    if (i % 2 !== 0) continue;
    road.drum(p.slate, [i * 0.19, -0.453, 0], 0.097, 0.97, 0.123, 7);
    road.lamp(p.ice, [i * 0.19, 0.135, 0.202], [0.043, 0.012, 0.014]);
  }
  road.box(p.slate, [-1.54, 0.169, -0.125], [0.44, 0.079, 0.173]);
  group.add(road.finish('Embankment'));
  const light = shelterLights(seed),
    crew = deckCrew(seed + 17),
    freight = electricFreight(seed + 41);
  light.group.position.set(-1.54, 0.209, -0.125);
  light.group.scale.setScalar(0.85);
  crew.group.position.set(0, 0.134, -0.126);
  crew.group.scale.setScalar(0.91);
  freight.group.position.set(0, 0.134, 0.081);
  group.add(light.group, crew.group, freight.group);
  let previous: number | undefined;
  return {
    group,
    tick(t: number, demand: number, alert: boolean, still: boolean) {
      const dt = still || previous === undefined ? 0 : Math.min(0.2, Math.max(0, t - previous));
      previous = still ? undefined : t;
      freight.tick(dt, demand, still);
      crew.tick(t, alert ? 1 : 0, still);
      light.tick(dt, alert ? 1 : 0, still);
    },
    dispose() {
      for (const asset of [light, crew, freight]) {
        asset.group.removeFromParent();
        asset.dispose();
      }
      disposeTree(group);
    },
  };
}

export function portResponse(root: T.Group | T.Scene, grid: Field, seed: number) {
  let yard: ReturnType<typeof assemble> | undefined;
  function retire() {
    yard?.dispose();
    yard = undefined;
  }
  return {
    reconcile(manned: boolean, posts: readonly ParcelPoint[], piers: readonly ParcelPoint[], shore: readonly Rect[] = []) {
      const bank = manned && clearBank(grid, posts, piers, shore);
      if (!bank) {
        retire();
        return;
      }
      if (!yard) {
        yard = assemble(seed);
        root.add(yard.group);
      }
      yard.group.position.set(bank.x, 0, bank.z);
      yard.group.rotation.y = bank.yaw;
      yard.group.scale.setScalar(bank.fit);
    },
    tick: (t: number, demand: number, alert: boolean, still: boolean) =>
      yard?.tick(t, demand, alert, still),
    dispose: retire,
  };
}
