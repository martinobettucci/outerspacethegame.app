/** @spec docs/BACKLOG.md#O1-43 | docs/OVERHAUL.md §O1.43 | docs/ASSET_PIPELINE.md §10.10 | docs/ANIMATION.md §9 | docs/DAT.md §14.44 | docs/MANUAL_PLAN.md §10.44 */
import * as T from 'three';
import { randomFrom } from './atelier';

type Profile = [height: number, radius: number, colour: number];
const bend = (a: number, b: number, q: number) => a + (b - a) * q;

/** A single instanced cluster per climate. The fractured rim and the
 * fungi's hanging cap have distinct normals even at macro distance. */
export function shoreCluster(toxic: boolean, seed: number) {
  const points: number[] = [],
    normals: number[] = [],
    uv: number[] = [],
    colours: number[] = [];
  const random = randomFrom(seed);
  const solid = new T.Vector3(),
    e1 = new T.Vector3(),
    e2 = new T.Vector3();
  type Node = { p: T.Vector3; c: T.Color; u: number; v: number };
  function triangle(a: Node, b: Node, c: Node) {
    solid.crossVectors(e1.subVectors(b.p, a.p), e2.subVectors(c.p, a.p));
    if (solid.lengthSq() < 1e-14) return;
    solid.normalize();
    for (const node of [a, b, c]) {
      points.push(node.p.x, node.p.y, node.p.z);
      normals.push(solid.x, solid.y, solid.z);
      uv.push(node.u, node.v);
      colours.push(node.c.r, node.c.g, node.c.b);
    }
  }
  function lathe(
    x: number,
    z: number,
    size: number,
    width: number,
    profile: Profile[],
    n: number,
    lean: number,
    tilt: number,
  ) {
    const phase = random() * Math.PI * 2;
    const shape = Array.from({ length: n }, () => [0.76 + random() * 0.32, random() - 0.5] as const);
    let lower: Node[] | undefined;
    for (const [h, r, shade] of profile) {
      const ring: Node[] = [];
      for (let j = 0; j <= n; j++) {
        const [rim, wobble] = shape[j % n]!;
        const azimuth = phase + (Math.PI * 2 * (j % n)) / n;
        const radial = r * width * rim;
        const lift = h * size;
        const c = Math.cos(azimuth),
          s = Math.sin(azimuth);
        const y = lift + radial * (tilt * s + 0.12 * wobble);
        const p = new T.Vector3(x + radial * c + lean * lift * lift, y, z + radial * s * 0.88);
        const color = new T.Color(shade).multiplyScalar(bend(0.72, 1.15, rim) + 0.16 * wobble);
        ring.push({ p, c: color, u: (j / n) * 0.71 + 0.16 * x, v: 0.54 * y + 0.2 * r });
        if (lower && j) {
          const a = lower[j - 1]!,
            b = lower[j]!,
            c = ring[j - 1]!,
            d = ring[j]!;
          triangle(a, c, b);
          triangle(b, c, d);
        }
      }
      lower = ring;
    }
  }
  if (toxic) {
    // A ribbed fruiting body, curved at the root and rolled in at the edge.
    const profile: Profile[] = [
      [-0.09, 0.154, 0x423940],
      [0.29, 0.046, 0x52847a],
      [0.51, 0.072, 0x77ae96],
      [0.57, 0.24, 0xd78f66],
      [0.49, 0.345, 0x85492d],
      [0.62, 0.31, 0xc0ad77],
      [0.71, 0.2, 0x53837a],
      [0.76, 0.086, 0x7bb6a5],
      [0.74, 0, 0x41404c],
    ];
    lathe(0.02, 0, 1.1, 1, profile, 10, 0.12, 0.19);
    lathe(-0.155, 0.109, 0.64, 0.65, profile, 7, -0.29, -0.25);
    lathe(0.16, -0.16, 0.47, 0.41, profile, 6, 0.22, -0.08);
  } else {
    const face: Profile[] = [
      [-0.16, 0.42, 0x351e24],
      [0.19, 0.344, 0x713b2b],
      [0.57, 0.257, 0x73433d],
      [0.77, 0.228, 0x4b3937],
      [0.81, 0.2, 0x9b7360],
      [0.865, 0, 0x89695c],
    ];
    lathe(0, 0, 1, 0.84, face, 7, -0.085, 0.64);
    lathe(-0.18, 0.16, 0.68, 0.67, face, 6, 0.145, 0.32);
    lathe(0.18, -0.21, 0.47, 0.69, face, 6, 0.41, -0.49);
  }
  const mesh = new T.BufferGeometry();
  for (const [k, v, n] of [
    ['position', points, 3],
    ['normal', normals, 3],
    ['uv', uv, 2],
    ['color', colours, 3],
  ] as const)
    mesh.setAttribute(k, new T.Float32BufferAttribute(v, n));
  mesh.computeBoundingSphere();
  return mesh;
}
