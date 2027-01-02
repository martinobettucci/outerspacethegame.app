/** @spec docs/BACKLOG.md#O5-40 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
/** @spec docs/BACKLOG.md#O1-72 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/DAT.md §14.82 */
/** @spec docs/BACKLOG.md#O4-19 | docs/COMBAT.md §§4, 26 | docs/DESIGN_GUIDE.md §10.1 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
import * as T from 'three';
import type { PlanetDetail } from '../../api';
import { Atelier, disposeTree, paint as alloy, seedOf } from './atelier';
import { buildUnit } from './colonyModels';
import type { Field } from './planetRelief';
import type { Standing } from './settlementPlot';
import { clearOf, type Rect } from './quay';

type Unit = NonNullable<PlanetDetail['groundUnits']>[number];
type Point = { x: number; z: number };
export interface Emplacement extends Point {
  id: string;
  yaw: number;
  y: number;
}
const step = 0.43;

/** The perimeter is independent of the building grid. The same unit list
 * always yields the same posts, regardless of the order of the response.
 * A pier reserves its entire mooring. Fill successive belts on crowded sites.
 * Each belt starts with the two sides facing the camera at rest. A tall
 * roof hides a unit on the far sides until the player turns the view. */
export function perimeterPosts(
  grid: Pick<Field, 'cols' | 'rows'>,
  units: readonly Unit[],
  piers: readonly Point[] = [],
  dome?: Standing,
  shore: readonly Rect[] = [],
): Emplacement[] {
  const pending = [...new Set(units.map((u) => u.id))].sort();
  const posts: Emplacement[] = [];
  const w = grid.cols / 2,
    d = grid.rows / 2;
  for (let ring = 0; posts.length < pending.length; ring++) {
    const shift = 0.246 + step * ring;
    const cols = Math.max(0, Math.floor((w + shift - step * 0.78) / step)),
      rows = Math.max(0, Math.floor((d + shift - step * 0.78) / step));
    function post(x: number, z: number, yaw: number) {
      if (posts.length === pending.length || piers.some((p) => Math.hypot(p.x - x, p.z - z) < 0.79))
        return;
      if (dome && Math.hypot(dome.x - x, dome.z - z) < dome.reach + 0.21) return;
      if (!clearOf(shore, x, z, 0.21)) return;
      posts.push({ x, z, y: 0.134, id: pending[posts.length]!, yaw });
    }
    for (const side of [1, -1]) {
      for (let j = 0; j <= 2 * Math.max(cols, rows); j++) {
        const n = Math.ceil(j / 2) * (j % 2 ? 1 : -1);
        if (Math.abs(n) <= cols) post(side * n * step, side * (d + shift), (-side * Math.PI) / 2);
        if (Math.abs(n) <= rows) post(side * (w + shift), -side * n * step, side > 0 ? 0 : Math.PI);
      }
    }
  }
  return posts;
}

/** One draw per model component and variant even for a dense garrison.
 * The firing assembly rotates while the tracks, pad and base stay fixed. */
export function perimeterWatch(
  scene: T.Scene | T.Group,
  grid: Field,
  finish: (root: T.Group) => void,
  dome?: Standing,
) {
  let signature = '',
    root: T.Group | undefined;
  let posts: Emplacement[] = [];
  const animations: ((clock: number, still: boolean) => void)[] = [];
  function reconcile(
    units: readonly Unit[],
    piers: readonly Point[],
    sealed: boolean,
    actors: ReadonlySet<string> = new Set(),
    shore: readonly Rect[] = [],
  ) {
    const key = JSON.stringify([sealed, units, piers, [...actors], shore]);
    if (key === signature) return false;
    signature = key;
    animations.length = 0;
    if (root) disposeTree(root);
    root = undefined;
    posts = perimeterPosts(grid, units, piers, dome, shore);
    if (!posts.length) return true;
    root = new T.Group();
    root.name = 'Perimeter watch';
    const byId = new Map(units.map((u) => [u.id, u]));
    const pads = new Atelier(16, 3.8);
    const p = alloy;
    const variants = new Map<string, (Emplacement & { online: boolean })[]>();
    for (const post of posts) {
      const u = byId.get(post.id)!;
      // A seal stops the machinery. It does not cut the power of a defense.
      const online = u.powered && !sealed;
      const { x, y, z } = post;
      pads.drum(p.joint, [x, y - 0.61, z], 0.169, 1.15, 0.137, 10);
      pads.drum(p.brass, [x, y - 0.041, z], 0.204, 0.042, 0.166, 12);
      pads.drum(p.slate, [x, y - 0.017, z], 0.192, 0.03, 0.19, 12);
      pads.hoop(p.ochre, [x, y - 0.001, z], 0.154, 0.006);
      for (const side of [-1, 1]) {
        pads.lamp(u.powered ? p.lime : p.amber, [x + side * 0.158, y + 0.003, z], [0.026, 0.018, 0.046]);
      }
      if (actors.has(post.id)) continue;
      const variant = u.key + '-' + u.level;
      const list = variants.get(variant) ?? [];
      list.push({ ...post, online });
      variants.set(variant, list);
    }
    root.add(pads.finish('Reinforced footings'));
    for (const group of variants.values()) {
      const u = byId.get(group[0]!.id)!;
      const model = buildUnit(u.key, u.level);
      const turret = model.getObjectByName('turret');
      const barrel = model.getObjectByName('barrel');
      const zero = barrel?.rotation.z ?? 0;
      const visitors: { part: T.Mesh; batch: T.InstancedMesh; moving: boolean }[] = [];
      model.traverse((part) => {
        if (!(part instanceof T.Mesh)) return;
        const batch = new T.InstancedMesh(part.geometry, part.material, group.length);
        batch.name = 'Emplacement · ' + u.key;
        batch.userData = { ...part.userData };
        batch.frustumCulled = false;
        batch.receiveShadow = batch.castShadow = part.castShadow;
        let moving = false;
        part.traverseAncestors((parent) => {
          if (parent === turret) moving = true;
        });
        if (moving) batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
        root!.add(batch);
        visitors.push({ part, batch, moving });
      });
      const phase = group.map((point) => (seedOf(point.id) % 877) / 97);
      const transform = new T.Matrix4(),
        matrix = new T.Matrix4();
      const scale = 0.257;
      let first = true,
        locked = false;
      const move = (clock: number, still: boolean) => {
        if (still && locked) return;
        locked = still;
        for (const [i, point] of group.entries()) {
          const t = still ? 0 : clock;
          if (turret) turret.rotation.y = point.online ? Math.sin(phase[i]! + t * 0.41) * 0.76 : 0;
          if (barrel)
            barrel.rotation.z = point.online ? zero + 0.114 + 0.073 * Math.cos(t * 0.32 + phase[i]!) : 0;
          model.updateMatrixWorld(true);
          transform.makeRotationY(point.yaw).scale(scaleVector).setPosition(point.x, point.y, point.z);
          for (const { part, batch, moving } of visitors)
            if (first || moving)
              batch.setMatrixAt(i, matrix.multiplyMatrices(transform, part.matrixWorld));
        }
        for (const { batch, moving } of visitors)
          if (first || moving) batch.instanceMatrix.needsUpdate = true;
        first = false;
      };
      const scaleVector = new T.Vector3(scale, scale, scale);
      move(0, true);
      if (group.some((p) => p.online)) animations.push(move);
    }
    scene.add(root);
    finish(root);
    return true;
  }
  return {
    reconcile,
    tick(clock: number, still: boolean) {
      for (const step of animations) step(clock, still);
    },
    posts: () => posts,
    dispose() {
      if (root) disposeTree(root);
      root = undefined;
      posts = [];
      animations.length = 0;
      signature = '';
    },
  };
}
