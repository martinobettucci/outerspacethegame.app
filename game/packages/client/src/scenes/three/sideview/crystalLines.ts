/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import type { CrystalResource } from '@atg/shared';
import * as T from 'three';
import { cuts } from '../architecture/factoryCycles';
import type { Chorus } from './chorus';
import { facets, pieceGeometry, profile } from './crystalLooks';
import {
  ageOf, armAt, ARMS, armsOf, beamAt, BED, breakOf, CHUTE, COLUMN, COOLANT, DISH, FALL, flockOf, LAP, leanOf, lifeOf, LINK, MOUND, pieceAt, ROLLS, rollsAt, shiftOf, SIZES, smooth, SORTER, SPIRES,
  spiresOf, strokeAt, STUMP, TOWER, TOWERS, WASHER,
} from './crystalPlan';
import { Kit, type V3 } from './kit';
import { hue, lamp, shadeless } from './machines';
import type { Matter } from './matter';
import { levelOf } from './sidePlan';
import { glide } from './standby';
import { chance, Streaks } from './water';

/** The colours of the colony model: pearl shells, brass bands, frost and slate. */
export const tint = { pearl: 0xd5dad8, brass: 0xb08a3c, frost: 0x9db2bc, slate: 0x4a5a66, carbon: 0x2c3338, blue: 0x4aa8ff, red: 0xff3326, amber: 0xffa63a, stump: 0x6a6460 } as const;
const SIX = Math.PI / 3, { x: BX, z: BZ } = BED;

/** A flat ring with six corners, one on each side along the room, from `low` to `high`. */
function ring(inner: number, outer: number, low: number, high: number) {
  const six = <P extends T.Path>(p: P, r: number) => { for (let i = 0; i <= 6; i++) p[i ? 'lineTo' : 'moveTo'](Math.cos(i * SIX) * r, Math.sin(i * SIX) * r); return p; };
  const s = six(new T.Shape(), outer);
  s.holes.push(six(new T.Path(), inner));
  return new T.ExtrudeGeometry(s, { depth: high - low, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, low, 0);
}
/** The middle of side `i` of a ring whose corners are at `r`, and the turn of what lies along it. */
const side = (i: number, r: number) => { const a = (i + 0.5) * SIX, d = r * Math.cos(SIX / 2); return { a, x: Math.cos(a) * d, z: Math.sin(a) * d, yaw: -a + Math.PI / 2 }; };

/** What the bed stands on: the shaft of the deposit, its rock, and six isolators. */
export function footing(k: Kit) {
  k.at([BX, 0, BZ], 0, () => {
    k.part('bed foot', () => {
      k.add('concrete', 0x59626a, ring(2.32, 3.62, 0.004, 0.1)); k.add('paint', hue.hazard, ring(3.62, 3.78, 0.004, 0.02));
      for (let i = 0; i < 6; i++) {
        const a = (i + 0.5) * SIX, x = Math.cos(a) * 2.72, z = Math.sin(a) * 2.72;
        k.rod('steel', 0x9aa4a8, [x, 0.1, z], [x, 0.585, z], 0.16, 0.16, 16);
        for (const y of [0.2, 0.34, 0.48]) k.rod('paint', tint.brass, [x, y - 0.035, z], [x, y + 0.035, z], 0.22, 0.22, 18);
      }
    });
    k.part('rock', () => {
      const n = 26, rows = [[0, 2.2], [0.45, 2.16], [0.85, 2.08], [MOUND.top, 1.98], [MOUND.top, 0]] as const, points: number[] = [], at = (j: number, i: number): V3 => {
        const [y, r] = rows[j]!, a = (i / n) * Math.PI * 2, rough = j === 4 ? 0 : r - 0.16 * chance(i % n, j + 1);
        return [Math.cos(a) * rough, y - (j && j < 3 ? 0.12 * chance(i % n, j + 9) : 0), Math.sin(a) * rough];
      };
      for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { const a = at(j, i), b = at(j, i + 1), c = at(j + 1, i), d = at(j + 1, i + 1); points.push(...a, ...c, ...b, ...b, ...c, ...d); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(points), 3)); g.computeVertexNormals();
      k.add('rock', 0x57504b, g);
      for (let i = 0; i < 16; i++) { const a = chance(i, 21) * 6.28, d = 0.6 + 1.1 * chance(i, 22), r = 0.05 + 0.07 * chance(i, 23); k.add('rock', i % 2 ? 0x6a625c : 0x4a4541, new T.IcosahedronGeometry(r, 0).translate(Math.cos(a) * d, MOUND.top + r * 0.5, Math.sin(a) * d)); }
    });
  });
}
/** The grey foot that every spire leaves in the rock, with the light of the seam under it. */
export function stumps(k: Kit, kind: CrystalResource, level: number) {
  const { sides, twist, tip } = cuts[kind], p = profile(kind);
  k.part('seam', () => {
    for (const s of spiresOf(level)) {
      const at = new T.Matrix4().makeTranslation(BX + s.x, MOUND.top - 0.08, BZ + s.z);
      k.add('rock', tint.stump, facets(p.foot * s.r * 1.08, p.foot * s.r * 1.02, STUMP + 0.08, sides, twist).applyMatrix4(at));
      k.rod('gauge', new T.Color(tip).multiplyScalar(0.9), [BX + s.x, MOUND.top + STUMP - 0.02, BZ + s.z], [BX + s.x, MOUND.top + STUMP + 0.004, BZ + s.z], p.foot * s.r * 0.7, p.foot * s.r * 0.7, sides);
    }
  });
}
/** What stands over the stumps: the bodies, the glowing breaks and the points, as low as the deposit is. */
export function spires(m: Matter, kind: CrystalResource, level: number, left: number) {
  const { body, tip, sides, cap, twist } = cuts[kind], p = profile(kind), all = spiresOf(level), low = new Kit(), seal = new Kit(), high = new Kit();
  low.part('seam', () => {
    low.add('tiles', body, facets(p.foot, p.shoulder, 1, sides, twist));
    // The light of the crystal runs up its edges, as thin as a hand.
    for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2 + twist, at = (r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r]; low.rod('gauge', new T.Color(tip).multiplyScalar(0.75), at(p.foot * 0.985, 0.02), at(p.shoulder * 0.985, 0.98), 0.032, 0.032, 4, false); }
  });
  seal.part('seam', () => { seal.add('gauge', new T.Color(tip).multiplyScalar(2.2), facets(p.shoulder * 1.02, p.shoulder * 1.02, 1, sides, twist)); });
  high.part('seam', () => { high.add('tiles', tip, facets(p.root, p.end, 1, sides, twist)); });
  const q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), way = new T.Vector3(), foot = new T.Vector3(), at = new T.Vector3(), size = new T.Vector3();
  /** The three parts of one spire. */
  const place = (i: number, share: number) => {
    const s = all[i]!, [lx, lz] = leanOf(s), h = STUMP + s.tall * (1 - cap) * Math.min(1, Math.max(0, share)), long = Math.hypot(lx, 1, lz);
    q.setFromUnitVectors(up, way.set(lx, 1, lz).normalize());
    foot.set(BX + s.x + lx * STUMP, MOUND.top + STUMP, BZ + s.z + lz * STUMP);
    const tall = Math.max(0.001, (h - STUMP) * long), one = (d: number, height: number, r: number) => new T.Matrix4().compose(at.copy(foot).addScaledVector(way, d), q, size.set(r, height, r));
    return [one(0, tall, s.r), one(tall, 0.035, s.r), one(tall + 0.035, s.tall * cap * long - 0.035, s.r)] as const;
  };
  const groups = ([low, seal, high] as const).map((k, n) => shadeless(m.copies(k, 'Spires', all.map((_, i) => place(i, left)[n]!), all.map((_, i) => new T.Color(0xffffff).multiplyScalar(0.8 + 0.2 * chance(i, 3)).getHex()))));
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
function bedOf(m: Matter, level: number, on: number) {
  const k = new Kit(), { inner, outer, low, deck } = BED;
  k.part('bed', () => {
    k.add('paint', tint.slate, ring(outer - 0.14, outer, low, deck - 0.1)); k.add('paint', tint.slate, ring(inner, inner + 0.12, low, deck - 0.1));
    k.add('steel', 0xa8b0b2, ring(inner, outer, deck - 0.1, deck)); k.add('steel', 0x6c767c, ring(inner + 0.12, outer - 0.14, low, low + 0.06));
    for (let i = 0; i < 6; i++) {
      const o = side(i, outer), open = i === 0 || i === 5, long = outer - 0.1, cut = 0.55, shift = i === 0 ? 1 : i === 5 ? -1 : 0;
      k.at([o.x, 0, o.z], o.yaw, (a) => {
        a.box('panel', tint.pearl, [0, 0.9, 0.035], [2.7, 0.38, 0.07], { bevel: 0.03 }); lamp(a, tint.blue, 3 * on, [0, 0.9, 0.075], [1.5, 0.07, 0.012]);
        a.box('paint', tint.brass, [0, deck - 0.055, 0.03], [3.1, 0.05, 0.05]);
        // The rim is open at the corner over the chute.
        a.box('paint', tint.pearl, [open ? -shift * (cut / 2) : 0, deck + 0.075, -0.045], [long - (open ? cut : 0), 0.15, 0.05]);
      });
      const n = side(i, inner);
      k.at([n.x, 0, n.z], n.yaw, (a) => { a.box('paint', tint.pearl, [0, deck + 0.06, 0.035], [inner - 0.08, 0.12, 0.045]); });
      if (level > 2 && i) {
        const a = i * SIX, r = outer + 0.09, x = Math.cos(a) * r, z = Math.sin(a) * r;
        k.rod('paint', tint.carbon, [x, 0.75, z], [x, 1.45, z], 0.075, 0.05, 12); k.rod('paint', tint.brass, [x, 1.06, z], [x, 1.17, z], 0.11, 0.11, 16); k.rod('lamp', new T.Color(0xb58cff).multiplyScalar(3.4 * on), [x, 1.45, z], [x, 1.7, z], 0.085, 0.06, 6); k.rod('paint', tint.pearl, [x, 1.7, z], [x, 1.77, z], 0.09, 0.03, 12);
      }
    }
  });
  const o = m.mesh(k, 'Bed');
  o.position.set(BX, 0, BZ);
  return o;
}

/** The post of an arm. It stands behind the bed and never moves. */
export function armPosts(k: Kit, level: number) {
  for (const { x, z } of armsOf(level)) k.part('arm post', () => {
    k.rod('paint', tint.carbon, [x, 0.004, z], [x, 0.16, z], 0.62, 0.56, 24); k.rod('panel', tint.pearl, [x, 0.16, z], [x, 1.5, z], 0.4, 0.29, 20); k.rod('paint', tint.brass, [x, 1.5, z], [x, 1.6, z], 0.32, 0.32, 20);
    k.rod('steel', 0x8a949a, [x, 1.6, z], [x, LINK.shoulder - 0.36, z], 0.21, 0.21, 18);
    for (let i = 0; i < 6; i++) { const a = i * SIX; k.rod('steel', 0xb9c1c4, [x + Math.cos(a) * 0.5, 0.16, z + Math.sin(a) * 0.5], [x + Math.cos(a) * 0.5, 0.2, z + Math.sin(a) * 0.5], 0.035, 0.035, 6); }
  });
}
/** Both bars of an arm and its head, each drawn along its own length from its joint. */
function armOf(m: Matter, root: T.Group, n: number, on: number) {
  const make = (name: string, draw: (k: Kit) => void) => { const k = new Kit(); k.part(name, () => draw(k)); const o = m.mesh(k, 'Arm ' + (n + 1)); o.rotation.order = 'YXZ'; root.add(o); return o; };
  const turret = make('link turret', (k) => { k.rod('machine', tint.carbon, [0, -0.35, 0], [0, -0.2, 0], 0.25, 0.25, 20); for (const s of [-1, 1]) k.box('panel', tint.pearl, [s * 0.18, -0.06, 0], [0.09, 0.38, 0.3], { bevel: 0.03 }); k.rod('steel', 0xb9c1c4, [-0.25, 0, 0], [0.25, 0, 0], 0.07, 0.07, 14); });
  const bar = (long: number, shell: number, thick: number) => (k: Kit) => {
    k.rod('paint', tint.brass, [-thick - 0.02, 0, long], [thick + 0.02, 0, long], 0.115, 0.115, 18);
    k.rod('machine', tint.carbon, [-thick, 0, 0], [thick, 0, 0], 0.105, 0.105, 18);
    k.box('panel', shell, [0, 0, long / 2], [thick * 1.5, thick * 1.7, long - 0.2], { bevel: 0.035 });
    k.rod('steel', 0xc2c8c8, [0, thick * 0.98, 0.24], [0, thick * 0.98, long * 0.72], 0.03, 0.03, 10); k.rod('paint', tint.brass, [0, thick * 0.98, long * 0.5], [0, thick * 0.98, long * 0.74], 0.042, 0.042, 12);
  };
  const upper = make('link upper', bar(LINK.upper, tint.pearl, 0.12)), fore = make('link fore', bar(LINK.fore, tint.slate, 0.1));
  const head = make('link head', (k) => {
    k.rod('machine', tint.carbon, [-0.1, 0, 0], [0.1, 0, 0], 0.09, 0.09, 16); k.rod('panel', tint.frost, [0, 0, 0.04], [0, 0, 0.42], 0.1, 0.085, 18); k.rod('paint', tint.brass, [0, 0, 0.42], [0, 0, 0.48], 0.09, 0.09, 18); k.rod('paint', tint.carbon, [0, 0, 0.48], [0, 0, LINK.head], 0.07, 0.035, 18);
    for (const z of [0.16, 0.24, 0.32]) k.rod('lamp', new T.Color(tint.red).multiplyScalar(2.6 * on), [0, 0, z], [0, 0, z + 0.025], 0.099, 0.099, 18);
  });
  const ray = new Kit();
  ray.part('beam', () => { ray.rod('lamp', new T.Color(tint.red).multiplyScalar(9), [0, 0, 0], [0, 0, 1], 0.032, 0.032, 10); ray.rod('lamp', new T.Color(0xffd9c8).multiplyScalar(6), [0, 0, 0], [0, 0, 1.0005], 0.014, 0.014, 8); });
  const beam = shadeless(m.mesh(ray, 'Beam ' + (n + 1)));
  beam.rotation.order = 'YXZ';
  root.add(beam);
  const from = new T.Vector3(), to = new T.Vector3(), lay = (o: T.Object3D, a: V3, b: V3) => { from.set(...a); to.set(...b).sub(from); o.position.copy(from); o.rotation.set(-Math.atan2(to.y, Math.hypot(to.x, to.z)), Math.atan2(to.x, to.z), 0); return to.length(); };
  /** `turn` beside its line, `open`: the share of its length that the beam has. */
  return (left: number, cap: number, turn: number, open: number) => {
    const p = armAt(ARMS[n]!, left, cap, turn);
    turret.position.set(...p.shoulder); turret.rotation.y = p.yaw;
    lay(upper, p.shoulder, p.elbow); lay(fore, p.elbow, p.wrist); lay(head, p.wrist, p.mouth);
    const far = lay(beam, p.mouth, p.face), wide = Math.min(1, open * 10);
    // It starts three fingers beyond the mouth, which looks a little aside of it, and ends just before the crystal.
    beam.translateZ(0.034); beam.scale.set(Math.max(1e-4, wide), Math.max(1e-4, wide), Math.max(1e-4, open * (far - 0.046)));
    return p;
  };
}

/** Chute, rollers, washer and sorter: what stands still of the line. */
export function collector(k: Kit, on: number) {
  const { z, top, half } = ROLLS, { from, to } = CHUTE, long = to - from;
  k.part('chute', () => {
    const drop = CHUTE.high - CHUTE.low, tilt = -Math.atan2(drop, long), a = { rot: [0, 0, tilt] as V3 }, mid = (from + to) / 2, y = (CHUTE.high + CHUTE.low) / 2;
    k.box('steel', 0xb4bcbe, [mid, y - 0.03, z], [Math.hypot(long, drop), 0.04, 0.86], a);
    for (const s of [-1, 1]) { k.box('paint', tint.pearl, [mid, y + 0.1, z + s * 0.45], [Math.hypot(long, drop), 0.26, 0.05], a); k.box('steel', 0x68737a, [to - 0.14, 0.42, z + s * 0.38], [0.08, 0.8, 0.08]); k.box('steel', 0x68737a, [from + 0.5, 0.5, z + s * 0.38], [0.08, 0.96, 0.08]); }
  });
  k.part('roller frame', () => {
    for (const s of [-1, 1]) {
      k.box('paint', tint.slate, [(ROLLS.from + ROLLS.to) / 2 - 0.02, top - 0.03, z + s * (half + 0.055)], [ROLLS.to - ROLLS.from + 0.1, 0.16, 0.05]);
      for (let x = 14.3; x < ROLLS.to; x += 1.6) if (x < WASHER.from - 0.1 || (x > WASHER.to + 0.1 && x < SORTER.from - 0.1)) { k.box('steel', 0x68737a, [x, (top - 0.11) / 2, z + s * (half + 0.055)], [0.09, top - 0.11, 0.08]); k.box('steel', hue.dark, [x, 0.02, z + s * (half + 0.055)], [0.22, 0.04, 0.2]); }
    }
    lamp(k, tint.amber, 2.4 * on, [15.6, top - 0.03, z + half + 0.084], [2.9, 0.03, 0.006]);
    // A dirty piece leaves its dust in a tray.
    k.box('steel', 0x545e64, [15.6, 0.5, z], [2.8, 0.05, 0.7]); for (const s of [-1, 1]) k.box('steel', 0x545e64, [15.6, 0.57, z + s * 0.34], [2.8, 0.12, 0.03]);

  });
  const w = WASHER, mid = (w.from + w.to) / 2, wide = w.to - w.from, deep = w.near - w.far, zc = (w.near + w.far) / 2;
  k.part('washer', () => {
    k.box('panel', tint.pearl, [mid, (w.mouth + w.top) / 2 + 0.08, zc], [wide, w.top - w.mouth - 0.16, deep], { bevel: 0.05 });
    k.box('paint', tint.brass, [mid, w.mouth + 0.12, w.near + 0.012], [wide, 0.05, 0.03]);
    for (const [a, b] of [[w.near, 1], [w.far, -1]] as const) {
      k.box('panel', tint.pearl, [mid, 0.39, a - b * 0.03], [wide, 0.74, 0.06]);
      for (const x of [w.from + 0.05, mid, w.to - 0.05]) k.box('paint', tint.slate, [x, 1.13, a - b * 0.03], [0.1, 0.74, 0.07]);
    }
    for (const s of [-1, 1]) k.box('glass', 0x9fdcf2, [mid + (s * (wide - 0.05)) / 4, 1.13, w.near - 0.02], [wide / 2 - 0.14, 0.72, 0.02], { bevel: 0 });
    k.box('steel', 0x39464c, [mid, 0.3, zc], [wide - 0.14, 0.06, deep - 0.16]);
    for (const s of [-1, 1]) k.rod('steel', 0xaeb9b7, [w.from + 0.2, 1.4, zc + s * 0.24], [w.to - 0.2, 1.4, zc + s * 0.24], 0.035, 0.035, 10);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.rod('paint', tint.brass, [w.from + 0.4 + i * 0.4, 1.365, zc + s * 0.24], [w.from + 0.4 + i * 0.4, 1.3, zc + s * 0.24], 0.03, 0.018, 8);
    lamp(k, 0x8fdcf5, 3 * on, [mid, 1.86, w.near + 0.004], [1.5, 0.09, 0.012]);
    // Air blows the last drops off before the way out.
    k.rod('machine', tint.slate, [w.to - 0.5, w.top - 0.02, zc], [w.to - 0.5, w.top + 0.42, zc], 0.3, 0.24, 18); k.rod('paint', tint.brass, [w.to - 0.5, w.top + 0.42, zc], [w.to - 0.5, w.top + 0.48, zc], 0.27, 0.27, 18);
  });
  const { from: a, to: b, front } = SORTER;
  k.part('sorter', () => {
    k.box('panel', tint.pearl, [(a + b) / 2, 0.5, front - 0.09], [b - a, 0.82, 0.06]); k.box('steel', 0x6c777d, [(a + b) / 2, 0.09, -7.62], [b - a, 0.06, 1.66]);
    for (const x of [a + 0.03, 22.4, 23.5, b - 0.03]) k.box('steel', 0x7d888d, [x, 0.45, -7.62], [0.05, 0.66, 1.6]);
    k.box('panel', tint.pearl, [(a + b) / 2, 0.5, -8.45], [b - a, 0.82, 0.05]);
    k.box('tiles', 0xe2e6e2, [(a + b) / 2, SORTER.top - 0.03, front - 0.13], [b - a, 0.06, 0.26]);
    SIZES.forEach((s, i) => {
      const x = [21.55, 22.95, 24.18][i]!, far = -8.62;
      k.box('paint', tint.slate, [x, 0.5, front - 0.045], [0.94, 0.62, 0.03]); k.rod('steel', 0xc2c8c8, [x - 0.24, 0.7, front - 0.012], [x + 0.24, 0.7, front - 0.012], 0.016, 0.016, 8);
      // The size that falls here, drawn on the drawer.
      k.add('panel', 0xf0ecdc, new T.CylinderGeometry(0.05 + i * 0.045, 0.05 + i * 0.045, 0.012, 6).rotateX(Math.PI / 2).translate(x, 0.42, front - 0.024));
      // A lamp behind each gap shows which size it lets through.
      k.box('steel', 0x68737a, [s.gap, 1.16, far], [0.07, 1.4, 0.07]); lamp(k, 0x7affbb, 2.4 * on, [s.gap, 1.72, far + 0.05], [0.16 + i * 0.07, 0.16 + i * 0.07, 0.02]);
    });
  });
}
/** Rollers with a painted stripe: one sees them turn. */
function wheelsOf(m: Matter, root: T.Group) {
  const k = new Kit(), { r, half, z, top } = ROLLS, places = rollsAt();
  k.part('roller', () => { k.rod('steel', 0x8b959a, [0, 0, -half], [0, 0, half], r, r, 10); for (const s of [-1, 1]) k.box('paint', hue.hazard, [0, r * 0.62, s * (half - 0.09)], [0.026, r * 0.6, 0.1], { bevel: 0 }); });
  const at = new T.Matrix4(), turn = new T.Matrix4(), spin = (x: number, a: number) => at.makeTranslation(x, top - r, z).multiply(turn.makeRotationZ(-a)), group = shadeless(m.copies(k, 'Rollers', places.map((x) => spin(x, 0).clone())));
  root.add(group);
  return (a: number) => group.traverse((o) => { if (!(o instanceof T.InstancedMesh)) return; places.forEach((x, i) => o.setMatrixAt(i, spin(x, a))); o.instanceMatrix.needsUpdate = true; });
}

/** Behind the line: the towers that cool it, their glass tanks, and the dish of the last level. */
export function towers(k: Kit, level: number, on: number) {
  const { wide: w, storeys: n, top } = TOWER, h = (top - 0.3) / n;
  TOWERS.slice(0, Math.min(2, levelOf(level))).forEach(({ x, z }) => k.part('cooling tower', () => {
    k.box('paint', tint.carbon, [x, 0.15, z], [w + 0.2, 0.3, w + 0.2]); k.box('shade', 0x1b2226, [x, (top + 0.3) / 2, z], [w * 0.86, top - 0.3, w * 0.86]);
    for (let i = 0; i < n; i++) {
      const y = 0.3 + h * (i + 0.5);
      k.box('panel', i % 2 ? tint.frost : tint.pearl, [x, y - 0.08, z], [w * 0.95, h * 0.68, w * 0.95], { bevel: 0.06 }); k.box('paint', tint.brass, [x, y + h * 0.4, z], [w * 0.92, h * 0.08, w * 0.92]);
      lamp(k, tint.amber, 2.6 * on, [x, y - 0.08, z + w * 0.475 + 0.008], [w * 0.55, h * 0.14, 0.012]);
    }
    k.box('paint', tint.slate, [x, top + 0.05, z], [w, 0.1, w]); k.rod('machine', tint.carbon, [x, top + 0.1, z], [x, top + 0.24, z], 0.62, 0.62, 26); k.add('paint', tint.brass, new T.TorusGeometry(0.66, 0.05, 8, 30).rotateX(Math.PI / 2).translate(x, top + 0.4, z));
    for (let i = 0; i < 4; i++) { const a = i * (Math.PI / 2) + 0.4; k.rod('steel', 0x9aa4a8, [x + Math.cos(a) * 0.66, top + 0.1, z + Math.sin(a) * 0.66], [x + Math.cos(a) * 0.66, top + 0.38, z + Math.sin(a) * 0.66], 0.025, 0.025, 8); }
    k.rod('paint', tint.frost, [x - w * 0.42, top + 0.1, z - w * 0.42], [x - w * 0.42, top + 1.15, z - w * 0.42], 0.04, 0.02, 8); k.rod('lamp', new T.Color(tint.red).multiplyScalar(4 * on), [x - w * 0.42, top + 1.15, z - w * 0.42], [x - w * 0.42, top + 1.25, z - w * 0.42], 0.05, 0.05, 10);
  }));
  COOLANT.slice(0, Math.max(1, Math.min(2, levelOf(level)))).forEach(({ x, z }, i) => k.part('coolant tank', () => {
    const { r, low, high } = COLUMN;
    k.rod('paint', tint.carbon, [x, 0.004, z], [x, low - 0.12, z], r + 0.16, r + 0.12, 28); k.rod('paint', tint.brass, [x, low - 0.12, z], [x, low - 0.02, z], r + 0.1, r + 0.1, 28); k.rod('glass', 0xa9e2ff, [x, low - 0.02, z], [x, high, z], r + 0.06, r + 0.06, 28, false);
    for (let j = 0; j < 4; j++) { const a = j * (Math.PI / 2) + 0.7; k.rod('steel', 0xaab3b6, [x + Math.cos(a) * (r + 0.1), low - 0.1, z + Math.sin(a) * (r + 0.1)], [x + Math.cos(a) * (r + 0.1), high + 0.04, z + Math.sin(a) * (r + 0.1)], 0.03, 0.03, 8); }
    k.rod('paint', tint.brass, [x, high, z], [x, high + 0.12, z], r + 0.14, r + 0.14, 28); k.add('panel', tint.pearl, new T.SphereGeometry(r + 0.1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(x, high + 0.12, z));
    // Its pipe runs behind the towers to the bed.
    if (!i) k.hose('paint', tint.frost, [[x - 0.7, 0.3, z - 0.2], [x - 1, 0.3, z - 1.35], [15, 0.3, z - 1.4], [11, 0.3, z - 1.2], [9.4, 0.3, BZ - 3.9]], 0.1, 40, 8);
  }));
  if (level > 2) k.part('dish mast', () => { const { x, z, mast } = DISH; k.box('steel', hue.dark, [x, 0.05, z], [0.8, 0.1, 0.8]); k.rod('paint', tint.pearl, [x, 0.1, z], [x, mast - 0.35, z], 0.13, 0.09, 16); k.rod('paint', tint.brass, [x, mast - 0.35, z], [x, mast - 0.27, z], 0.15, 0.15, 18); for (let i = 0; i < 3; i++) { const a = i * SIX * 2 + 0.5; k.rod('steel', 0x8a949a, [x + Math.cos(a) * 0.32, 0.1, z + Math.sin(a) * 0.32], [x, 2.1, z], 0.03, 0.03, 8); } });
}

/** What moves with the output, on one clock: the bed, the arms and their beams, the pieces, the rollers,
 * the washer, the towers and the dish. */
export function moving(m: Matter, root: T.Group, heard: Chorus, level: number, kind: CrystalResource, on: number) {
  const { cap } = cuts[kind], bed = bedOf(m, level, on), arms = armsOf(level).map((_, n) => armOf(m, root, n, on)), spin = wheelsOf(m, root), n = arms.length, flock = flockOf(level);
  root.add(bed);
  const geometry = pieceGeometry(kind), pieces = new T.InstancedMesh(geometry, m.of('tiles'), flock.length), dust = new T.Color(0x8d8375), clean = new T.Color(0xffffff), ink = new T.Color();
  pieces.name = 'Pieces'; pieces.frustumCulled = false; pieces.castShadow = false; pieces.receiveShadow = true;
  flock.forEach((_, i) => pieces.setColorAt(i, clean));
  root.add(pieces);
  const blade = new Kit();
  blade.part('fan blades', () => { blade.rod('machine', hue.dark, [0, -0.05, 0], [0, 0.07, 0], 0.13, 0.1, 14); for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5; blade.box('steel', 0xb9c6c8, [Math.cos(a) * 0.34, 0, -Math.sin(a) * 0.34], [0.44, 0.015, 0.17], { rot: [0.35, a, 0], bevel: 0 }); } });
  const fans = TOWERS.slice(0, Math.min(2, n)).map(({ x, z }) => { const o = shadeless(m.mesh(blade, 'Fan')); o.position.set(x, TOWER.top + 0.36, z); root.add(o); return o; });
  const fill = new Kit();
  fill.part('coolant', () => { fill.rod('gauge', new T.Color(tint.blue).multiplyScalar(0.9), [0, 0, 0], [0, 1, 0], COLUMN.r - 0.04, COLUMN.r - 0.04, 26); });
  const columns = COOLANT.slice(0, Math.max(1, Math.min(2, n))).map(({ x, z }) => { const o = shadeless(m.mesh(fill, 'Coolant')); o.position.set(x, COLUMN.low + 0.01, z); root.add(o); return o; });
  let dish: T.Group | undefined;
  if (n > 2) {
    const k = new Kit(), { r } = DISH;
    k.part('dish', () => {
      k.rod('machine', tint.carbon, [0, -0.25, 0], [0, 0.16, 0], 0.12, 0.12, 14);
      k.add('panel', tint.pearl, new T.SphereGeometry(r * 1.4, 28, 8, 0, Math.PI * 2, 0, 0.75).rotateX(-Math.PI / 2 - 0.35).translate(0, 0.6, r * 1.28 + 0.1)); k.add('panel', tint.frost, new T.SphereGeometry(r * 1.38, 28, 8, 0, Math.PI * 2, 0, 0.75).scale(-1, 1, 1).rotateX(-Math.PI / 2 - 0.35).translate(0, 0.6, r * 1.28 + 0.1));
      k.rod('steel', 0xb9c1c4, [0, 0.42, 0.14], [0, 0.8, 1.05], 0.025, 0.018, 8); k.rod('lamp', new T.Color(tint.blue).multiplyScalar(4 * on), [0, 0.8, 1.05], [0, 0.83, 1.12], 0.06, 0.05, 12);
    });
    dish = m.mesh(k, 'Dish'); dish.position.set(DISH.x, DISH.mast, DISH.z); root.add(dish);
  }
  const jets = new Streaks(110, 0x8fdcf5, [0.009, 0.15, 0.009]), chips = new Streaks(16 * n, cuts[kind].tip, [0.022, 0.022, 0.022]);
  root.add(jets.mesh, chips.mesh);

  const extra = flock.map(() => 0), was = flock.map(() => Infinity), before = flock.map(() => Infinity);
  const at = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), p = new T.Vector3(), s = new T.Vector3();
  let clock = 7, now = 0, rest = 0, first = true, left = 1;
  /** `dt` in seconds of the room, `pace` from 0 to 1. `direct`: that pace at once. */
  return function pose(dt: number, pace: number, deposit: number, direct = false) {
    const at0 = first || direct;
    now = at0 ? pace : glide(now, pace, dt);
    // A stop closes the beams first, then the arms stand aside. A start goes the other way.
    rest = at0 ? Number(!pace) : Math.min(1, Math.max(0, rest + (pace > 0 ? -dt : dt) / 5));
    left = at0 ? deposit : glide(left, deposit, dt);
    first = false;
    clock += dt * now;
    const aside = smooth((rest - 0.3) / 0.7), shut = 1 - smooth(rest / 0.24);
    bed.position.x = BX + BED.shake * Math.sin((clock * Math.PI * 2) / BED.beat) * Math.min(1, now * 3);
    if (now > 0.02) heard.voice({ id: 'bed', clip: 'shaker', at: [BX, 1, BZ], power: 0.44 * Math.sqrt(now), rate: 0.82 + 0.2 * now });
    const faces = arms.map((arm, i) => {
      const t = (((clock + shiftOf(i, n)) % LAP) + LAP) % LAP, turn = ARMS[i]!.aside * (1 - strokeAt(t) * (1 - aside)), open = beamAt(t) * shut, pose = arm(left, cap, turn, open);
      heard.motor('arm-' + i, 'slide', pose.elbow, heard.speed('arm-' + i, turn), 0.5, 0.42);
      if (open > 0.02 && dt > 0) heard.voice({ id: 'beam-' + i, clip: 'room/beam', at: pose.face, power: 0.4 * open });
      return { ...pose, open };
    });
    flock.forEach((f, i) => {
      const arm = ARMS[f.arm]!, raw = ageOf(clock, f, n), life = lifeOf(arm, f.size), from = breakOf(SPIRES[arm.spire]!, left, cap);
      if (raw < was[i]! - 1) {
        if (Number.isFinite(was[i]!) && faces[f.arm]!.open > 0) heard.strike('crack', from, 0.48);
        extra[i] = 0; before[i] = 0;
      }
      was[i] = raw;
      let one = pieceAt(arm, f.size, raw + extra[i]!, from);
      // What is in the air falls as fast as anything does, whatever the pace: nothing ever hangs there.
      if (one.shown && one.falls) { extra[i]! += at0 && !now ? FALL : dt * (1 - now); one = pieceAt(arm, f.size, raw + extra[i]!, from); }
      const age = raw + extra[i]!, { r, long } = SIZES[f.size]!;
      if (dt > 0) {
        if (before[i]! < FALL && age >= FALL) heard.strike('chips', [one.x, one.y, one.z], 0.34 + 0.1 * f.size);
        if (before[i]! < life && age >= life) heard.strike('pad', [SIZES[f.size]!.gap, 0.4, ROLLS.z], 0.26 + 0.1 * f.size);
      }
      before[i] = age;
      const grown = one.shown ? Math.min(1, 0.35 + age / 0.3) : 0;
      pieces.setMatrixAt(i, at.compose(p.set(one.x, one.y, one.z), q.setFromEuler(e.set(one.tilt, one.yaw, 0)), s.set(r * grown, r * grown, long * grown)));
      pieces.setColorAt(i, ink.copy(dust).lerp(clean, one.washed));
    });
    pieces.instanceMatrix.needsUpdate = true;
    if (pieces.instanceColor) pieces.instanceColor.needsUpdate = true;
    spin(clock * (0.95 / ROLLS.r));
    heard.motor('rollers', 'belt', [16, ROLLS.top, ROLLS.z], heard.speed('rollers', clock), 1, 0.36);
    fans.forEach((f, i) => { f.rotation.y = clock * (i ? -4.6 : 5); });
    columns.forEach((c, i) => { c.scale.y = (COLUMN.high - COLUMN.low - 0.04) * (0.62 + 0.24 * Math.cos((Math.PI * 2 * clock) / 16 + i * 2.1)); });
    if (dish) dish.rotation.y = 0.35 + 0.7 * Math.sin(clock * 0.13);
    if (now > 0.02) {
      heard.voice({ id: 'washer', clip: 'jet', at: [(WASHER.from + WASHER.to) / 2, 1.2, ROLLS.z], power: 0.36 * Math.sqrt(now) });
      heard.voice({ id: 'coolant', clip: 'pump', at: [COOLANT[0].x, 1, COOLANT[0].z], power: 0.26 * Math.sqrt(now) });
    }
    heard.motor('towers', 'fan', [TOWERS[0].x, TOWER.top, TOWERS[0].z], heard.speed('towers', clock), 1, 0.3);
    jets.set((i, o, turn) => {
      turn.identity();
      const u = (chance(i, 1) + clock * 1.9) % 1, side = i % 2 ? 1 : -1;
      o.set(WASHER.from + 0.4 + (i % 6) * 0.4 + (chance(i, 2) - 0.5) * 0.2 * u, 1.24 - 0.3 * u, ROLLS.z + side * (0.24 - 0.16 * u));
      return now > 0.02 && chance(i, 4) < 0.3 + 0.7 * now ? 1 : 0;
    });
    chips.set((i, o, turn) => {
      turn.identity();
      const f = faces[Math.floor(i / 16)]!, u = (chance(i, 1) + clock * 1.3) % 1, a = chance(i, 2) * 6.28;
      o.set(f.face[0] + Math.cos(a) * 0.3 * u, f.face[1] + 0.16 * u - 0.5 * u * u, f.face[2] + Math.sin(a) * 0.3 * u);
      return f.open > 0.9 && now > 0 ? 1 - u : 0;
    });
  };
}
