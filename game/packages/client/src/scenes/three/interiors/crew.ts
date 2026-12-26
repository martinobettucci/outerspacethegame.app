/** @spec docs/BACKLOG.md#O1-58 | docs/ANIMATION.md §8 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Atelier, disposeTree, paint as p } from '../atelier';

/** Height of a person. The hulls and the furniture follow this measure. */
export const PERSON = 0.46;
export interface Stop {
  x: number;
  z: number;
  /** Direction of the work, in radians. Without it, the person walks on. */
  face?: number;
}
export type Round = readonly Stop[];
const SPEED = 0.55;
const WORK = 5;

/** Pose on a closed round at a given time. Pure, so a pause of the page or a
 * reduced motion setting can never leave a person between two places. */
export function onRound(round: Round, seconds: number) {
  const legs = round.map((from, i) => {
    const to = round[(i + 1) % round.length]!;
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    return { from, to, length, rest: from.face === undefined ? 0 : WORK, walk: length / SPEED };
  });
  const total = legs.reduce((n, l) => n + l.rest + l.walk, 0);
  let t = total ? ((seconds % total) + total) % total : 0;
  for (const { from, to, rest, walk } of legs) {
    if (t < rest) return { x: from.x, z: from.z, yaw: from.face!, working: true };
    t -= rest;
    if (t < walk) {
      const k = t / walk;
      return {
        x: from.x + (to.x - from.x) * k,
        z: from.z + (to.z - from.z) * k,
        yaw: Math.atan2(to.x - from.x, to.z - from.z),
        working: false,
      };
    }
    t -= walk;
  }
  const { x, z, face } = round[0]!;
  return { x, z, yaw: face ?? 0, working: face !== undefined };
}

function part(build: (a: Atelier) => void) {
  const a = new Atelier(10, 1);
  build(a);
  const group = a.finish('part');
  const pieces = group.children.map((m) => {
    const g = (m as T.Mesh).geometry.clone();
    g.deleteAttribute('uv');
    return g;
  });
  const merged = mergeGeometries(pieces);
  pieces.forEach((g) => g.dispose());
  disposeTree(group);
  return merged;
}

/** Three instanced draws for the whole crew. */
export function roomCrew(rounds: readonly Round[], suit: number) {
  const group = new T.Group();
  group.name = 'Crew';
  const n = rounds.length;
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.05 });
  const mesh = (g: T.BufferGeometry, count: number) => {
    const m = new T.InstancedMesh(g, material, count);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    group.add(m);
    return m;
  };
  // One unit is the height of the person. The face looks along +z.
  const body = mesh(
    part((a) => {
      a.box(suit, [0, 0.64, 0], [0.25, 0.32, 0.15]);
      a.box(p.ochre, [0, 0.68, 0.079], [0.255, 0.05, 0.012]);
      a.box(p.carbon, [0, 0.67, -0.105], [0.17, 0.2, 0.07]);
      a.box(p.carbon, [0, 0.485, 0], [0.22, 0.05, 0.15]);
      a.ball(p.pearl, [0, 0.91, 0], [0.088, 0.095, 0.092]);
      a.box(p.glass, [0, 0.905, 0.075], [0.115, 0.055, 0.04]);
    }),
    n,
  );
  const legs = mesh(
    part((a) => {
      a.box(suit, [0, -0.2, 0], [0.095, 0.42, 0.11]);
      a.box(p.joint, [0, -0.43, 0.025], [0.1, 0.07, 0.17]);
    }),
    n * 2,
  );
  const arms = mesh(
    part((a) => {
      a.box(suit, [0, -0.13, 0], [0.07, 0.29, 0.085]);
      a.box(p.joint, [0, -0.3, 0], [0.07, 0.07, 0.08]);
    }),
    n * 2,
  );
  const root = new T.Matrix4(),
    limb = new T.Matrix4(),
    turn = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    size = new T.Vector3().setScalar(PERSON);
  const swing = (x: number, y: number, angle: number) =>
    limb.makeRotationX(angle).setPosition(x, y, 0).premultiply(root);
  return {
    group,
    tick(seconds: number, still: boolean) {
      rounds.forEach((round, i) => {
        const at = onRound(round, still ? 0 : seconds + i * 7.3);
        const step = still || at.working ? 0 : Math.sin((seconds + i) * 7.4) * 0.52;
        const hands = at.working ? -1.05 + (still ? 0 : Math.sin(seconds * 3.1 + i) * 0.16) : 0;
        root.compose(new T.Vector3(at.x, 0.01, at.z), turn.setFromAxisAngle(up, at.yaw), size);
        body.setMatrixAt(i, root);
        legs.setMatrixAt(i * 2, swing(-0.065, 0.46, step));
        legs.setMatrixAt(i * 2 + 1, swing(0.065, 0.46, -step));
        arms.setMatrixAt(i * 2, swing(-0.165, 0.79, hands || -step * 0.8));
        arms.setMatrixAt(i * 2 + 1, swing(0.165, 0.79, hands || step * 0.8));
      });
      for (const m of [body, legs, arms]) m.instanceMatrix.needsUpdate = true;
    },
  };
}
