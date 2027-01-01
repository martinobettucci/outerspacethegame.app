/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 | docs/ANIMATION.md §40 */
import type { CrystalResource } from '@atg/shared';
import * as T from 'three';
import { cuts } from '../architecture/factoryCycles';
import { facets, profile, tint } from './crystalLooks';
import { armAt, ARMS, armsOf, BED, breakOf, EXIT, hex, leanOf, LINK, MOUND, POST_CORNERS, spiresOf, STUMP, VIOLET } from './crystalPlan';
import { Kit, type V3 } from './kit';
import { hue, lamp, shadeless } from './machines';
import type { Matter } from './matter';
import { chance } from './streaks';

const SIX = Math.PI / 3, { x: BX, z: BZ } = BED;

/** A flat ring with six corners, one towards the viewer, from `low` to `high`. */
function ring(inner: number, outer: number, low: number, high: number) {
  const six = <P extends T.Path>(p: P, r: number) => { for (let i = 0; i <= 6; i++) p[i ? 'lineTo' : 'moveTo'](Math.cos((i + 0.5) * SIX) * r, Math.sin((i + 0.5) * SIX) * r); return p; };
  const s = six(new T.Shape(), outer);
  if (inner) s.holes.push(six(new T.Path(), inner));
  return new T.ExtrudeGeometry(s, { depth: high - low, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, low, 0);
}
/** The middle of side `i` of a ring whose corners are at `r`, and the turn of what lies along it. */
const side = (i: number, r: number) => { const a = i * SIX, d = hex(r, a); return { a, x: Math.cos(a) * d, z: Math.sin(a) * d, yaw: -a + Math.PI / 2 }; };
const corner = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];

/** What the bed stands on: the rock of the deposit, the dark foot and six isolators. The violet posts of the last level stand on the foot too. */
export function footing(k: Kit, level: number, on: number) {
  const { foot, low } = BED, slab = 1.2;
  k.at([BX, 0, BZ], 0, () => {
    k.part('bed foot', () => {
      k.add('machine', tint.carbon, ring(5.05, foot, 0.004, slab)); k.add('paint', 0x3d474d, ring(foot - 0.3, foot + 0.02, slab, slab + 0.05));
      for (let i = 0; i < 6; i++) {
        const [x, , z] = corner((i + 0.5) * SIX, 6.15, 0), s = side(i, foot);
        k.rod('steel', 0x9aa4a8, [x, slab, z], [x, low - 0.01, z], 0.36, 0.36, 18);
        for (const y of [1.42, 1.74, 2.06]) k.rod('paint', tint.brass, [x, y - 0.07, z], [x, y + 0.07, z], 0.58, 0.58, 20);
        // Panels of the foot, with a small warm lamp each.
        k.at([s.x, 0, s.z], s.yaw, (a) => { for (const d of [-2.1, 0, 2.1]) a.box('panel', 0x454f56, [d, 0.6, 0.03], [1.8, 0.76, 0.06], { bevel: 0.02 }); lamp(a, hue.warm, 2.2 * on, [0, 0.98, 0.075], [1.2, 0.06, 0.03]); });
      }
    });
    k.part('rock', () => {
      const n = 34, rows = [[0, 4.85], [1, 4.82], [2.2, 4.74], [3.05, 4.68], [MOUND.top, MOUND.r], [MOUND.top, 0]] as const, end = rows.length - 1, points: number[] = [], at = (j: number, i: number): V3 => {
        const [y, r] = rows[j]!, a = (i / n) * Math.PI * 2, rough = j === end ? 0 : r - 0.4 * chance(i % n, j + 1);
        return [Math.cos(a) * rough, y - (j && j < end - 1 ? 0.3 * chance(i % n, j + 9) : 0), Math.sin(a) * rough];
      };
      for (let j = 0; j < end; j++) for (let i = 0; i < n; i++) { const a = at(j, i), b = at(j, i + 1), c = at(j + 1, i), d = at(j + 1, i + 1); points.push(...a, ...c, ...b, ...b, ...c, ...d); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(points), 3)); g.computeVertexNormals();
      k.add('rock', 0x57504b, g);
      for (let i = 0; i < 34; i++) { const a = chance(i, 21) * 6.28, d = 1 + 3 * chance(i, 22), r = 0.12 + 0.22 * chance(i, 23); k.add('rock', i % 2 ? 0x6a625c : 0x4a4541, new T.IcosahedronGeometry(r, 0).translate(Math.cos(a) * d, MOUND.top + r * 0.4, Math.sin(a) * d)); }
    });
    // Their feet belong to the foot of the bed.
    if (level > 2) k.part('bed foot', () => { for (const a of POST_CORNERS) k.rod('machine', tint.carbon, corner(a, VIOLET.r, 0.004), corner(a, VIOLET.r, slab + 0.2), 0.46, 0.42, 18); });
    if (level > 2) for (const a of POST_CORNERS) k.part('violet post', () => {
      const r = VIOLET.r, { lamp: top } = VIOLET, p = (y: number) => corner(a, r, y);
      k.rod('paint', tint.carbon, p(slab + 0.21), p(top - 0.45), 0.3, 0.22, 16);
      for (const y of [3.1, 3.5]) k.rod('paint', tint.brass, p(y), p(y + 0.2), 0.38, 0.38, 18);
      k.rod('lamp', new T.Color(0xb58cff).multiplyScalar(4 * on), p(top - 0.45), p(top + 0.45), 0.2, 0.2, 14); for (const y of [top - 0.45, top + 0.45]) k.rod('paint', tint.slate, p(y - 0.05), p(y + 0.05), 0.27, 0.27, 16);
    });
  });
}
const up = new T.Vector3(0, 1, 0), leaning = (lx: number, lz: number, way = new T.Vector3()) => new T.Quaternion().setFromUnitVectors(up, way.set(lx, 1, lz).normalize());
/** The grey foot that every spire leaves in the rock, with the light of the seam on its break. */
export function stumps(k: Kit, kind: CrystalResource, level: number) {
  const { sides, twist, tip } = cuts[kind], p = profile(kind);
  k.part('seam', () => {
    for (const s of spiresOf(level)) {
      const [lx, lz] = leanOf(s), long = Math.hypot(lx, 1, lz), at = new T.Matrix4().compose(new T.Vector3(BX + s.x, MOUND.top, BZ + s.z), leaning(lx, lz), new T.Vector3(1, 1, 1)), r = p.foot * s.r;
      k.add('rock', tint.stump, facets(r * 1.1, r * 1.03, (STUMP + 0.3) * long, sides, twist).translate(0, -0.3 * long, 0).applyMatrix4(at));
      k.add('gauge', new T.Color(tip).multiplyScalar(0.9), facets(r * 0.7, r * 0.7, 0.05, sides, twist).translate(0, STUMP * long - 0.03, 0).applyMatrix4(at));
    }
  });
}
/** Parts of the body between two fractures: how high each begins and how light it is. */
const BANDS = [[0, 0.02], [0.3, 0.16], [0.56, 0.32], [0.8, 0.5], [1, 0]] as const;
/** What stands over the stumps: the bodies, the glowing breaks and the points, as low as the deposit is. */
export function spires(m: Matter, kind: CrystalResource, level: number, left: number) {
  const { body, tip, sides, cap, twist } = cuts[kind], p = profile(kind), all = spiresOf(level), low = new Kit(), seal = new Kit(), high = new Kit(), ink = (u: number) => new T.Color(body).lerp(new T.Color(tip), u);
  const wide = (u: number) => p.foot + (p.shoulder - p.foot) * u;
  low.part('seam', () => {
    // The deeper the crystal, the darker it is. Each fracture is a little out of line.
    for (let i = 0; i < BANDS.length - 1; i++) { const [a, light] = BANDS[i]!, b = BANDS[i + 1]![0]; low.add('tiles', ink(light), facets(wide(a), wide(b) * (i < 3 ? 1.02 : 1), b - a, sides, twist + (i % 2 ? 0.05 : 0)).translate(0, a, 0)); }
    // The light of the crystal runs up its edges, as thin as a hand.
    for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2 + twist, at = (r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r]; low.rod('gauge', new T.Color(tip).multiplyScalar(0.75), at(p.foot * 0.995, 0.02), at(p.shoulder * 0.995, 0.98), 0.03, 0.03, 4, false); }
  });
  seal.part('seam', () => { seal.add('gauge', new T.Color(tip).multiplyScalar(2.2), facets(p.shoulder * 1.02, p.shoulder * 1.02, 1, sides, twist)); });
  high.part('seam', () => {
    // The point, lighter towards its end.
    const at = (u: number) => p.root + (p.end - p.root) * u;
    for (const [a, b, light] of [[0, 0.45, 0.78], [0.45, 1, 1]] as const) high.add('tiles', ink(light), facets(at(a), at(b), b - a, sides, twist).translate(0, a, 0));
  });
  const way = new T.Vector3(), foot = new T.Vector3(), at = new T.Vector3(), size = new T.Vector3();
  /** The three parts of one spire. */
  const place = (i: number, share: number) => {
    const s = all[i]!, [lx, lz] = leanOf(s), long = Math.hypot(lx, 1, lz), q = leaning(lx, lz, way), h = breakOf(s, share, cap)[1] - MOUND.top;
    foot.set(BX + s.x + lx * STUMP, MOUND.top + STUMP, BZ + s.z + lz * STUMP);
    const tall = Math.max(0.001, (h - STUMP) * long), one = (d: number, height: number, r: number) => new T.Matrix4().compose(at.copy(foot).addScaledVector(way, d), q, size.set(r, height, r));
    return [one(0, tall, s.r), one(tall, 0.09, s.r), one(tall + 0.09, s.tall * cap * long - 0.09, s.r)] as const;
  };
  const groups = ([low, seal, high] as const).map((k, n) => m.copies(k, 'Spires', all.map((_, i) => place(i, left)[n]!), all.map((_, i) => new T.Color(0xffffff).multiplyScalar(0.8 + 0.2 * chance(i, 3)).getHex())));
  let last = left;
  const show = (share: number) => groups.forEach((g, n) => g.traverse((o) => {
    if (!(o instanceof T.InstancedMesh)) return;
    // An empty deposit leaves only the stumps.
    o.count = share > 0 ? all.length : 0;
    if (share > 0) all.forEach((_, i) => o.setMatrixAt(i, place(i, share)[n]!));
    o.instanceMatrix.needsUpdate = true;
  }));
  if (left <= 0) show(0);
  return { groups, read(share: number) { if (share === last) return false; last = share; show(share); return true; } };
}

/** The six-sided bed, all in one: it shakes as one piece. */
export function bedOf(m: Matter, on: number) {
  const k = new Kit(), { inner, outer, low, deck } = BED;
  k.part('bed', () => {
    k.add('paint', tint.slate, ring(outer - 0.3, outer, low, deck - 0.14)); k.add('paint', tint.slate, ring(inner, inner + 0.2, low, deck - 0.14));
    k.add('steel', 0xa8b0b2, ring(inner, outer, deck - 0.14, deck)); k.add('steel', 0x6c767c, ring(inner + 0.2, outer - 0.3, low, low + 0.1));
    for (let i = 0; i < 6; i++) {
      const o = side(i, outer), open = Math.abs(o.a - EXIT) < 0.01, long = outer - 0.12, gap = 1.05;
      k.at([o.x, 0, o.z], o.yaw, (a) => {
        a.box('panel', tint.pearl, [0, 2.82, 0.06], [4.7, 0.86, 0.12], { bevel: 0.04 }); lamp(a, tint.blue, 3 * on, [0, 2.86, 0.13], [2.1, 0.2, 0.02]);
        a.box('paint', tint.brass, [0, deck - 0.09, 0.03], [long, 0.09, 0.06]);
        // The rim is open over the chute.
        for (const s of open ? [-1, 1] : [0]) a.box('paint', tint.pearl, [s * (long / 4 + gap / 4), deck + 0.13, -0.05], [open ? long / 2 - gap / 2 : long, 0.26, 0.07]);
      });
      const n = side(i, inner), c = side(i, 5.86);
      k.at([n.x, 0, n.z], n.yaw, (a) => { a.box('paint', tint.pearl, [0, deck + 0.1, 0.05], [inner - 0.1, 0.2, 0.07]); });
      // A clamp holds the cluster on each side. It stands inside the way of the pieces.
      k.at([c.x, 0, c.z], c.yaw, (a) => {
        a.box('steel', 0x7b868c, [0, deck + 0.34, 0], [1.3, 0.68, 0.24], { bevel: 0.03 });
        a.rod('panel', tint.pearl, [0, deck + 0.5, 0.02], [0, 5.35, -0.32], 0.26, 0.2, 14); a.box('paint', tint.brass, [0, 5.5, -0.38], [0.95, 0.62, 0.24], { rot: [-0.18, 0, 0], bevel: 0.03 });
      });
    }
  });
  const o = m.mesh(k, 'Bed');
  o.position.set(BX, 0, BZ);
  return o;
}

/** The post of an arm. It stands beside the bed and never moves. */
export function armPosts(k: Kit, level: number) {
  const { shoulder } = LINK;
  for (const { x, z } of armsOf(level)) k.part('arm post', () => {
    k.rod('machine', tint.carbon, [x, 0.004, z], [x, 1.2, z], 1.5, 1.38, 26); k.rod('panel', tint.pearl, [x, 1.2, z], [x, 2.55, z], 1.08, 0.9, 24); k.rod('paint', tint.brass, [x, 2.55, z], [x, 2.67, z], 0.94, 0.94, 24);
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a); k.rod('steel', 0xb9c1c4, [x + c * 1.2, 1.2, z + s * 1.2], [x + c * 1.2, 1.3, z + s * 1.2], 0.08, 0.08, 6); if (i % 2) k.box('paint', hue.hazard, [x + c * 1.44, 0.5, z + s * 1.44], [0.5, 0.3, 0.1], { rot: [0, -a + Math.PI / 2, 0], bevel: 0 }); }
    k.rod('steel', 0x6c767c, [x, 2.67, z], [x, shoulder - 0.84, z], 0.6, 0.6, 20);
  });
}
/** Both bars of an arm and its head, each drawn along its own length from its joint. */
export function armOf(m: Matter, root: T.Group, n: number, on: number) {
  const make = (name: string, draw: (k: Kit) => void) => { const k = new Kit(); k.part(name, () => draw(k)); const o = m.mesh(k, 'Arm ' + (n + 1)); o.rotation.order = 'YXZ'; root.add(o); return o; };
  const p0 = armAt(ARMS[n]!, 1, 0.4), far = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), LONG = { upper: far(p0.shoulder, p0.elbow), fore: far(p0.elbow, p0.wrist) };
  const turret = make('link turret', (k) => {
    k.rod('machine', tint.carbon, [0, -0.83, 0], [0, -0.66, 0], 0.86, 0.8, 24);
    for (const s of [-1, 1]) { k.box('panel', tint.pearl, [s * 0.66, -0.2, 0], [0.2, 1, 0.9], { bevel: 0.05 }); k.rod('paint', tint.brass, [s * 0.56, 0.06, 0], [s * 0.82, 0.06, 0], 0.5, 0.5, 22); }
  });
  /** A bar between two joints: a hub that turns in the fork before it, a shell that grows thinner, and its own fork at the end. */
  const bar = (long: number, shell: number, foot: number, end: number, hub: number, fork: number) => (k: Kit) => {
    k.rod('machine', tint.carbon, [-hub, 0, 0], [hub, 0, 0], foot * 1.02, foot * 1.02, 22);
    const from = foot * 0.9, to = long - fork * 1.25;
    k.rod('panel', shell, [0, 0, from], [0, 0, to], foot, end, 20); for (const u of [0.12, 0.62]) { const r = foot + (end - foot) * u + 0.03, z = from + (to - from) * u; k.rod('paint', u < 0.5 ? tint.brass : tint.carbon, [0, 0, z], [0, 0, z + 0.14], r, r, 20); }
    for (const s of [-1, 1]) { k.box('machine', tint.carbon, [s * (hub * 0.62 + 0.17), 0, long - fork * 0.72], [0.16, end * 1.5, fork * 1.5], { bevel: 0.03 }); k.rod('paint', tint.brass, [s * (hub * 0.62 + 0.09), 0, long], [s * (hub * 0.62 + 0.34), 0, long], fork, fork * 0.86, 22); }
    // The piston over the shell and the hoses that follow it.
    k.rod('steel', 0xc2c8c8, [0, foot + 0.12, from + 0.1], [0, end + 0.16, to * 0.94], 0.07, 0.07, 10); k.rod('paint', tint.carbon, [0, foot + 0.12, from + 0.1], [0, (foot + end) / 2 + 0.14, to * 0.55], 0.12, 0.12, 12);
    for (const s of [-1, 1]) k.hose('shade', hue.dark, [[s * foot * 0.8, -foot * 0.7, from + 0.1], [s * (foot + 0.16), -foot * 0.5, long * 0.4], [s * end * 0.8, -end * 0.75, to - 0.1]], 0.05, 10, 6);
  };
  const upper = make('link upper', bar(LONG.upper, tint.pearl, 0.54, 0.42, 0.5, 0.56)), fore = make('link fore', bar(LONG.fore, tint.slate, 0.42, 0.33, 0.38, 0.4));
  const head = make('link head', (k) => {
    const { head: long } = LINK;
    k.rod('machine', tint.carbon, [-0.28, 0, 0], [0.28, 0, 0], 0.36, 0.36, 20); k.rod('panel', tint.pearl, [0, 0, 0.3], [0, 0, 1.45], 0.38, 0.31, 20); k.rod('paint', tint.brass, [0, 0, 1.45], [0, 0, 1.62], 0.33, 0.33, 20); k.rod('machine', tint.carbon, [0, 0, 1.62], [0, 0, long], 0.24, 0.11, 18);
    for (const z of [0.62, 0.86, 1.1]) k.rod('lamp', new T.Color(tint.red).multiplyScalar(2.6 * on), [0, 0, z], [0, 0, z + 0.08], 0.375, 0.375, 20);
  });
  const ray = new Kit();
  ray.part('beam', () => { ray.rod('lamp', new T.Color(tint.red).multiplyScalar(9), [0, 0, 0], [0, 0, 1], 0.06, 0.06, 10); ray.rod('lamp', new T.Color(0xffd9c8).multiplyScalar(6), [0, 0, 0], [0, 0, 1.0005], 0.028, 0.028, 8); });
  const beam = shadeless(m.mesh(ray, 'Beam ' + (n + 1)));
  beam.rotation.order = 'YXZ';
  root.add(beam);
  const from = new T.Vector3(), to = new T.Vector3(), lay = (o: T.Object3D, a: V3, b: V3) => { from.set(...a); to.set(...b).sub(from); o.position.copy(from); o.rotation.set(-Math.atan2(to.y, Math.hypot(to.x, to.z)), Math.atan2(to.x, to.z), 0); return to.length(); };
  /** `turn` beside its line, `open`: the share of its length that the beam has. */
  return (left: number, cap: number, turn: number, open: number) => {
    const p = armAt(ARMS[n]!, left, cap, turn);
    turret.position.set(...p.shoulder); turret.rotation.y = p.yaw;
    lay(upper, p.shoulder, p.elbow); lay(fore, p.elbow, p.wrist); lay(head, p.wrist, p.mouth);
    // The first bar leans back: it keeps its turn from the post.
    upper.rotation.set(-Math.PI + Math.atan2(p.elbow[1] - p.shoulder[1], Math.hypot(p.elbow[0] - p.shoulder[0], p.elbow[2] - p.shoulder[2])), p.yaw, 0);
    const reach = lay(beam, p.mouth, p.face), wide = Math.min(1, open * 10);
    // It starts a hand beyond the mouth and ends just before the crystal.
    beam.translateZ(0.08); beam.scale.set(Math.max(1e-4, wide), Math.max(1e-4, wide), Math.max(1e-4, open * (reach - 0.12)));
    return p;
  };
}
