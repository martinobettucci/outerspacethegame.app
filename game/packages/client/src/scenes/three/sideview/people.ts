/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/ANIMATION.md §§8, 18 | docs/GAME_BIBLE.md §4 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ankleOf, Gait, STAND, type Body, type Feet, type Stairs } from './gait';
import { CARRY, frameOf, Limb, type Hands, type P3 } from './limbs';
import type { Matter } from './matter';
import { angle, SEAT_BACK, type Deed } from './rounds';

/** One unit is one metre. A person stands 1.78 m tall and looks along +z. */
export const PERSON = 1.78;
export type People = 'human' | 'forged' | 'vess';

const B = { hips: 0, spine: 1, chest: 2, head: 3, armL: 4, foreL: 5, handL: 6, armR: 7, foreR: 8, handR: 9, thighL: 10, shinL: 11, footL: 12, thighR: 13, shinR: 14, footR: 15 } as const;
export const HIP = 0.93;
const THIGH = 0.43, SHIN = 0.41, ANKLE = 0.09;
const joints: [number, number, number, number][] = [
  // parent, x, y, z in the standing pose
  [-1, 0, HIP, 0], [0, 0, 1.06, 0], [1, 0, 1.26, 0], [2, 0, 1.53, 0.005],
  [2, 0.2, 1.45, 0], [4, 0.225, 1.17, 0], [5, 0.235, 0.92, 0.01],
  [2, -0.2, 1.45, 0], [7, -0.225, 1.17, 0], [8, -0.235, 0.92, 0.01],
  [0, 0.095, HIP, 0], [10, 0.1, HIP - THIGH, 0.005], [11, 0.1, ANKLE, -0.01],
  [0, -0.095, HIP, 0], [13, -0.1, HIP - THIGH, 0.005], [14, -0.1, ANKLE, -0.01],
];
/** The volume of a body, in the standing pose: bars with round ends between two points of a
 * bone, a little thinner than the clothes. The check of the volumes reads it. */
export interface Flesh { part: string; bone: number; a: [number, number, number]; b: [number, number, number]; r: number }
const pair = (part: string, l: number, r: number, a: [number, number, number], b: [number, number, number], w: number): Flesh[] =>
  [{ part: part + ' L', bone: l, a, b, r: w }, { part: part + ' R', bone: r, a: [-a[0], a[1], a[2]], b: [-b[0], b[1], b[2]], r: w }];
export const FLESH: readonly Flesh[] = [
  { part: 'pelvis', bone: B.hips, a: [-0.06, 0.92, -0.005], b: [0.06, 0.92, -0.005], r: 0.108 },
  { part: 'belly', bone: B.spine, a: [-0.055, 1.09, 0], b: [0.055, 1.09, 0], r: 0.108 },
  { part: 'chest', bone: B.chest, a: [-0.065, 1.31, 0], b: [0.065, 1.31, 0], r: 0.12 },
  { part: 'shoulders', bone: B.chest, a: [-0.12, 1.42, -0.004], b: [0.12, 1.42, -0.004], r: 0.075 },
  { part: 'head', bone: B.head, a: [0, 1.655, 0.004], b: [0, 1.71, 0], r: 0.088 },
  { part: 'pack', bone: B.chest, a: [-0.06, 1.32, -0.16], b: [0.06, 1.32, -0.16], r: 0.045 },
  ...pair('upper arm', B.armL, B.armR, [0.205, 1.4, 0], [0.225, 1.18, 0], 0.055),
  ...pair('forearm', B.foreL, B.foreR, [0.228, 1.15, 0], [0.242, 0.96, 0.005], 0.045),
  ...pair('hand', B.handL, B.handR, [0.244, 0.9, 0.012], [0.232, 0.8, 0.025], 0.028),
  ...pair('thigh', B.thighL, B.thighR, [0.092, 0.83, -0.002], [0.099, 0.53, 0.004], 0.076),
  ...pair('shin', B.shinL, B.shinR, [0.1, 0.46, 0], [0.1, 0.18, -0.012], 0.062),
  ...pair('foot', B.footL, B.footR, [0.102, 0.05, -0.05], [0.105, 0.043, 0.14], 0.04),
];
export const boneAt = (i: number) => joints[i]!;
type Ring = { c: [number, number, number]; r: [number, number]; w: [number, number, number]; flat?: boolean };
type Tint = (x: number, y: number, z: number, t: number) => number;

function loft(rings: Ring[], tint: Tint, seg = 16, square = 2.3) {
  const pos: number[] = [], col: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [];
  const c = new T.Color();
  rings.forEach((g, j) => {
    for (let i = 0; i <= seg; i++) {
      const q = (i / seg) * Math.PI * 2, cs = Math.cos(q), sn = Math.sin(q);
      const u = Math.sign(cs) * Math.abs(cs) ** (2 / square) * g.r[0], v = Math.sign(sn) * Math.abs(sn) ** (2 / square) * g.r[1];
      const [x, y, z] = g.flat ? [g.c[0] + u, g.c[1] + v, g.c[2]] : [g.c[0] + u, g.c[1], g.c[2] + v];
      pos.push(x, y, z);
      c.set(tint(x, y, z, j / (rings.length - 1))).toArray(col, col.length);
      si.push(g.w[0], g.w[1], 0, 0);
      sw.push(1 - g.w[2], g.w[2], 0, 0);
      if (j && i < seg) {
        const a = (j - 1) * (seg + 1) + i, b = a + seg + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4));
  // The caller lists the rings upwards or along +z. The seam is welded by hand.
  const up = rings.at(-1)!.c, lo = rings[0]!.c;
  if (rings[0]!.flat ? up[2] < lo[2] : up[1] > lo[1]) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2]!, idx[i + 1]!];
  g.setIndex(idx);
  g.computeVertexNormals();
  const n = g.getAttribute('normal');
  rings.forEach((_, j) => {
    const a = j * (seg + 1), b = a + seg, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l);
  });
  const flat = g.toNonIndexed();
  g.dispose();
  return flat;
}
function solid(g: T.BufferGeometry, bone: number, color: number, at: [number, number, number], rot?: [number, number, number]) {
  const s = g.index ? g.toNonIndexed() : g;
  if (rot) s.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));
  s.translate(...at);
  s.deleteAttribute('uv');
  const n = s.getAttribute('position').count, c = new T.Color(color);
  s.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  s.setAttribute('skinIndex', new T.Uint16BufferAttribute(Array.from({ length: n }, () => [bone, 0, 0, 0]).flat(), 4));
  s.setAttribute('skinWeight', new T.Float32BufferAttribute(Array.from({ length: n }, () => [1, 0, 0, 0]).flat(), 4));
  return s;
}

export const shadeOf = (color: number, k: number) => new T.Color(color).multiplyScalar(k).getHex();
/** Palm, four fingers of two parts, a thumb and a cuff, half closed as at rest. */
function hand(side: number, bone: number, glove: number) {
  const out: T.BufferGeometry[] = [], dark = shadeOf(glove, 0.8), at = (x: number, y: number, z: number): [number, number, number] => [side * x, y, z];
  out.push(solid(new T.CylinderGeometry(0.041, 0.037, 0.026, 12).scale(0.92, 1, 1.06), bone, dark, at(0.245, 0.912, 0.01)));
  out.push(solid(new T.SphereGeometry(1, 10, 8).scale(0.021, 0.05, 0.042), bone, glove, at(0.244, 0.868, 0.014)));
  for (let i = 0; i < 4; i++) {
    const z = 0.046 - i * 0.0205, l = [0.036, 0.041, 0.038, 0.03][i]!, r = [0.0098, 0.0102, 0.0098, 0.0085][i]!;
    out.push(solid(new T.CylinderGeometry(r * 1.06, r, l, 7), bone, glove, at(0.24, 0.826 - l * 0.36, z), [0, 0, side * -0.26]));
    out.push(solid(new T.SphereGeometry(r * 1.08, 6, 5), bone, dark, at(0.235, 0.826 - l * 0.84, z)));
    out.push(solid(new T.CylinderGeometry(r, r * 0.8, l * 0.95, 7), bone, glove, at(0.223, 0.826 - l * 1.16, z), [0, 0, side * -0.95]));
    out.push(solid(new T.SphereGeometry(r * 0.84, 6, 4), bone, glove, at(0.21, 0.826 - l * 1.42, z)));
  }
  out.push(solid(new T.CylinderGeometry(0.0125, 0.011, 0.042, 7), bone, glove, at(0.234, 0.866, 0.058), [-0.62, 0, side * -0.2]));
  out.push(solid(new T.CylinderGeometry(0.0108, 0.0086, 0.032, 7), bone, glove, at(0.227, 0.838, 0.07), [-0.15, 0, side * -0.35]));
  out.push(solid(new T.SphereGeometry(0.0092, 6, 5), bone, glove, at(0.224, 0.822, 0.072)));
  return out;
}
/** Measures of a face, in metres from the middle of the head. */
interface Features { wide: number; long: number; jaw: number; nose: number; brow: number; cheek: number; lips: number; eye: [number, number]; hairline: number }
const HUMAN: Features = { wide: 0.074, long: 0.097, jaw: 0.84, nose: 0.023, brow: 0.007, cheek: 0.004, lips: 0.0055, eye: [0.0305, 1.68], hairline: 1.733 };
const VESS: Features = { wide: 0.067, long: 0.092, jaw: 0.7, nose: 0.009, brow: 0.009, cheek: 0.009, lips: 0.003, eye: [0.032, 1.68], hairline: 1.752 };
const FORGED: Features = { wide: 0.08, long: 0.1, jaw: 0.94, nose: 0.021, brow: 0.013, cheek: 0.007, lips: 0.003, eye: [0.034, 1.68], hairline: 1.79 };
/** A head modelled from the chin to the crown, with most of its points in front:
 * brow, sockets, nose, cheeks, lips and chin catch the light of the lamps. The
 * painted face of the same people lies on it, eyes on eyes: see `peopleMatter`. */
function face(o: Outfit, f: Features) {
  const rows = 26, cols = 30, y0 = 1.566, y1 = 1.785, pos: number[] = [], col: number[] = [], idx: number[] = [], c = new T.Color();
  const bump = (x: number, y: number, cx: number, cy: number, w: number, h: number) => Math.exp(-(((x - cx) / w) ** 2) - ((y - cy) / h) ** 2);
  const skin = new T.Color(o.skin), hair = new T.Color(o.hair), lip = new T.Color(o.skin).multiply(new T.Color(1, 0.66, 0.62)), dark = new T.Color(o.skin).multiplyScalar(0.6);
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, y = y0 + (y1 - y0) * t, up = (y - 1.68) / (y > 1.68 ? 0.105 : 0.114), ring = Math.sqrt(Math.max(0, 1 - Math.abs(up) ** 2.5));
    const low = T.MathUtils.smoothstep(1.665 - y, 0, 0.1), wide = f.wide * ring ** 0.8 * (1 - (1 - f.jaw) * low), chin = 0.012 * T.MathUtils.smoothstep(1.605 - y, 0, 0.02);
    for (let i = 0; i <= cols; i++) {
      const s = (i / cols) * 2 - 1, q = Math.PI * Math.sign(s) * Math.abs(s) ** 1.45, front = Math.cos(q) > 0;
      let x = Math.sin(q) * wide;
      let z = Math.cos(q) * f.long * (front ? 0.96 : 1.02) * ring ** (front ? 0.62 : 0.85) * (front ? 1 : 1 - 0.42 * low) + 0.006 + (front ? chin * Math.cos(q) : 0);
      if (front) {
        const e = f.eye, k = Math.cos(q) ** 0.6;
        const nose = f.nose * Math.max(0, 1 - Math.abs(x) / (0.0075 + 0.006 * T.MathUtils.clamp((1.685 - y) / 0.04, 0, 1))) ** 0.7 * T.MathUtils.smoothstep(y, 1.638, 1.648) * (1 - T.MathUtils.smoothstep(y, 1.652, 1.7));
        const wings = f.nose * 0.32 * (bump(x, y, 0.011, 1.647, 0.006, 0.006) + bump(x, y, -0.011, 1.647, 0.006, 0.006));
        z += k * (nose + wings
          + f.brow * (bump(x, y, 0.028, 1.7, 0.026, 0.009) + bump(x, y, -0.028, 1.7, 0.026, 0.009))
          - 0.007 * (bump(x, y, e[0], e[1] - 0.001, 0.017, 0.012) + bump(x, y, -e[0], e[1] - 0.001, 0.017, 0.012))
          + f.cheek * (bump(x, y, 0.043, 1.65, 0.018, 0.016) + bump(x, y, -0.043, 1.65, 0.018, 0.016))
          + f.lips * (bump(x, y, 0, 1.6195, 0.02, 0.0045) + 1.1 * bump(x, y, 0, 1.6085, 0.017, 0.005)) - 0.0035 * bump(x, y, 0, 1.6145, 0.024, 0.0022)
          - 0.004 * bump(x, y, 0, 1.596, 0.02, 0.006) + 0.007 * bump(x, y, 0, 1.578, 0.02, 0.013)
          - 0.003 * (bump(x, y, 0.05, 1.625, 0.014, 0.018) + bump(x, y, -0.05, 1.625, 0.014, 0.018)));
      }
      x *= 1 - 0.05 * bump(0, y, 0, 1.705, 1, 0.016);
      pos.push(x, y, z);
      const temple = f.hairline - 0.03 * T.MathUtils.smoothstep(Math.abs(x), 0.04, 0.068);
      const hairy = z < -0.012 ? y > 1.6 + 0.03 * T.MathUtils.smoothstep(z, -0.06, -0.012) : y > temple;
      c.copy(skin);
      if (hairy && o.people === 'human') c.copy(hair);
      else if (z > 0.03) {
        const m = Math.min(1, bump(x, y, 0, 1.614, 0.021, 0.0085) * 1.25), sock = Math.min(1, 0.75 * (bump(x, y, f.eye[0], f.eye[1] + 0.003, 0.018, 0.011) + bump(x, y, -f.eye[0], f.eye[1] + 0.003, 0.018, 0.011)));
        c.lerp(lip, m).lerp(dark, sock);
        const browed = o.people === 'human' && y > 1.6945 && y < 1.7045 && Math.abs(x) > 0.013 && Math.abs(x) < 0.05;
        if (browed) c.lerp(hair, 0.85);
      }
      c.toArray(col, col.length);
      if (j && i < cols) { const a = (j - 1) * (cols + 1) + i, b = a + cols + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n = g.getAttribute('normal');
  for (let j = 0; j <= rows; j++) {
    const a = j * (cols + 1), b = a + cols, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l);
  }
  const count = pos.length / 3;
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(Array.from({ length: count }, () => [3, 0, 0, 0]).flat(), 4));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(Array.from({ length: count }, () => [1, 0, 0, 0]).flat(), 4));
  const head = g.toNonIndexed();
  g.dispose();
  head.setAttribute('look', new T.Float32BufferAttribute(new Float32Array(head.getAttribute('position').count).fill(1 + o.look), 1));
  return head;
}

/** Trades wear their own clothes, as in the portraits of each people. */
export interface Outfit { people: People; suit: number; vest: number; trousers: number; hat: number | null; skin: number; hair: number; /** Which of the four painted faces. */ look: number; dress?: Dress; age?: Age }
/** Clothes of a trade with its harness, clothes of the home, or those with an apron and a cap over them.
 * `frame`: the bare chassis of a Forged at rest, before its shell. */
export type Dress = 'trade' | 'home' | 'apron' | 'frame' | 'heat';
export type Age = 'children' | 'actives' | 'seniors';
/** Who somebody is, when the room says so itself. */
export interface Role { people: People; age: Age; dress: Dress; /** Picks the face and the clothes. */ seed: number }
const boot = 0x1b1a1a, strap = 0x24262a, band = 0xd9dccf;
function body(o: Outfit) {
  const parts: T.BufferGeometry[] = [];
  const slim = o.people === 'vess' ? 0.88 : o.people === 'forged' ? 1.06 : 1, home = !!o.dress && o.dress !== 'trade' && o.dress !== 'heat', sole = o.dress === 'frame' ? 0x33383d : shoe;
  const glove = o.people === 'forged' ? 0x3a3f45 : home ? o.skin : 0x4b3a2a;
  /** At home: a shirt under an open jacket, or an apron over it. No belt, no harness. */
  const dressed: Tint = (x, y, z) => {
    const across = Math.abs(x);
    if (o.dress === 'apron') return z > 0.03 && across < 0.135 && y < 1.4 ? o.vest : y < 0.97 ? o.trousers : o.suit;
    if (y < 0.93) return o.trousers;
    return z > 0.05 && across < 0.02 + 0.075 * Math.max(0, y - 0.95) ? o.suit : y > 1.5 ? o.suit : o.vest;
  };
  const torso: Tint = (x, y, z) => {
    if (home) return dressed(x, y, z, 0);
    if (y < 1.02 && y > 0.965) return strap;
    if (y < 0.97) return o.trousers;
    const across = Math.abs(x);
    if (across > 0.075 && across < 0.115 && y > 1.03) return strap;
    if (y > 1.16 && y < 1.2) return band;
    if (y > 1.5) return o.suit;
    if (across > 0.165 && y > 1.36) return o.suit;
    return Math.abs(z) > 0.0 ? o.vest : o.suit;
  };
  const s = slim;
  parts.push(loft([
    { c: [0, 0.8, 0], r: [0.09 * s, 0.09], w: [0, 0, 0] }, { c: [0, 0.86, -0.005], r: [0.165 * s, 0.125], w: [0, 0, 0] },
    { c: [0, 0.94, -0.008], r: [0.172 * s, 0.128], w: [0, 0, 0] }, { c: [0, 0.966, -0.005], r: [0.166 * s, 0.122], w: [0, 1, 0.1] },
    { c: [0, 0.97, -0.005], r: [0.176 * s, 0.13], w: [0, 1, 0.15] }, { c: [0, 1.015, 0], r: [0.17 * s, 0.126], w: [0, 1, 0.4] },
    { c: [0, 1.022, 0], r: [0.163 * s, 0.12], w: [0, 1, 0.5] }, { c: [0, 1.1, 0], r: [0.166 * s, 0.118], w: [0, 1, 1] },
    { c: [0, 1.158, 0], r: [0.174 * s, 0.123], w: [1, 2, 0.35] }, { c: [0, 1.165, 0], r: [0.178 * s, 0.126], w: [1, 2, 0.4] }, { c: [0, 1.198, 0], r: [0.182 * s, 0.128], w: [1, 2, 0.6] },
    { c: [0, 1.205, 0], r: [0.18 * s, 0.126], w: [1, 2, 0.65] }, { c: [0, 1.3, 0.004], r: [0.194 * s, 0.135], w: [2, 2, 0] }, { c: [0, 1.38, 0], r: [0.2 * s, 0.13], w: [2, 2, 0] },
    { c: [0, 1.45, -0.008], r: [0.192 * s, 0.108], w: [2, 2, 0] }, { c: [0, 1.495, -0.012], r: [0.13 * s, 0.085], w: [2, 2, 0] },
    { c: [0, 1.5, -0.01], r: [0.09, 0.082], w: [2, 2, 0] }, { c: [0, 1.555, -0.004], r: [0.074, 0.074], w: [2, 3, 0.4] }, { c: [0, 1.553, -0.002], r: [0.05, 0.054], w: [3, 3, 0] },
  ], torso, 28, 2.5));
  for (const side of [1, -1]) {
    const L = side > 0, [ua, fa, ha] = L ? [B.armL, B.foreL, B.handL] : [B.armR, B.foreR, B.handR], [th, sh, ft] = L ? [B.thighL, B.shinL, B.footL] : [B.thighR, B.shinR, B.footR];
    const x = side;
    parts.push(loft([
      { c: [x * 0.245, 0.9, 0.008], r: [0.036, 0.04], w: [fa, ha, 0.5] }, { c: [x * 0.243, 0.945, 0.006], r: [0.044, 0.046], w: [fa, fa, 0] }, { c: [x * 0.242, 0.955, 0.004], r: [0.04, 0.042], w: [fa, fa, 0] },
      { c: [x * 0.238, 1.05, 0.002], r: [0.05, 0.053], w: [fa, fa, 0] }, { c: [x * 0.232, 1.13, 0], r: [0.053, 0.056], w: [fa, ua, 0.2] }, { c: [x * 0.228, 1.17, 0], r: [0.052, 0.057], w: [fa, ua, 0.5] },
      { c: [x * 0.224, 1.21, 0], r: [0.055, 0.059], w: [fa, ua, 0.85] }, { c: [x * 0.219, 1.285, 0], r: [0.06, 0.064], w: [ua, ua, 0] }, { c: [x * 0.2185, 1.29, 0], r: [0.062, 0.066], w: [ua, ua, 0] }, { c: [x * 0.216, 1.318, 0], r: [0.063, 0.068], w: [ua, ua, 0] }, { c: [x * 0.2155, 1.323, 0], r: [0.061, 0.066], w: [ua, ua, 0] }, { c: [x * 0.2, 1.42, 0], r: [0.067, 0.074], w: [ua, 2, 0.15] },
      { c: [x * 0.178, 1.48, -0.004], r: [0.058, 0.066], w: [ua, 2, 0.45] }, { c: [x * 0.15, 1.505, -0.006], r: [0.02, 0.03], w: [2, 2, 0] },
    ], (_x, y) => (y < 0.95 ? glove : home ? (o.dress === 'apron' ? o.suit : o.vest) : y > 1.288 && y < 1.32 && o.people !== 'vess' ? band : o.suit), 12, 2.2));
    parts.push(...hand(x, ha, glove));
    const calf = o.people === 'forged' ? 0.074 : 0.068;
    parts.push(loft([
      { c: [x * 0.1, 0.11, -0.012], r: [0.055, 0.063], w: [sh, ft, 0.4] }, { c: [x * 0.1, 0.27, -0.012], r: [0.062, 0.07], w: [sh, sh, 0] }, { c: [x * 0.1, 0.285, -0.01], r: [calf + 0.006, 0.08], w: [sh, sh, 0] },
      { c: [x * 0.1, 0.38, -0.012], r: [calf + 0.002, 0.079], w: [sh, sh, 0] }, { c: [x * 0.1, 0.455, 0], r: [0.067, 0.074], w: [sh, th, 0.2] }, { c: [x * 0.1, 0.5, 0.006], r: [0.068, 0.077], w: [sh, th, 0.5] },
      { c: [x * 0.1, 0.55, 0.004], r: [0.073, 0.08], w: [sh, th, 0.85] }, { c: [x * 0.097, 0.7, 0], r: [0.082, 0.093], w: [th, th, 0] }, { c: [x * 0.092, 0.83, -0.004], r: [0.088, 0.104], w: [th, th, 0] },
      { c: [x * 0.086, 0.91, -0.006], r: [0.083, 0.11], w: [th, 0, 0.45] }, { c: [x * 0.07, 0.97, -0.006], r: [0.05, 0.08], w: [0, 0, 0] },
    ], (_x, y, z) => (y < (home ? 0.2 : 0.275) ? (home ? sole : boot) : !home && y > 0.44 && y < 0.56 && z > 0.03 ? strap : o.trousers), 14, 2.2));
    parts.push(loft([
      { c: [x * 0.102, 0.05, -0.085], r: [0.02, 0.03], w: [ft, ft, 0], flat: true }, { c: [x * 0.102, 0.062, -0.075], r: [0.042, 0.06], w: [ft, ft, 0], flat: true },
      { c: [x * 0.102, 0.066, 0.01], r: [0.048, 0.066], w: [ft, ft, 0], flat: true }, { c: [x * 0.106, 0.05, 0.1], r: [0.053, 0.05], w: [ft, ft, 0], flat: true },
      { c: [x * 0.106, 0.036, 0.165], r: [0.046, 0.036], w: [ft, ft, 0], flat: true }, { c: [x * 0.104, 0.028, 0.188], r: [0.018, 0.016], w: [ft, ft, 0], flat: true },
    ], () => (home ? sole : boot), 12, 3));
    // Pouches on the belt and the thigh.
    if (!home) parts.push(solid(new T.BoxGeometry(0.05, 0.1, 0.1), 0, strap, [x * 0.19 * s, 0.945, 0.015]));
  }
  // Radio pack and the harness lamp.
  if (!home) {
    parts.push(solid(new T.BoxGeometry(0.2, 0.26, 0.09), 2, o.people === 'forged' ? 0x4c4a44 : 0x2e3230, [0, 1.32, -0.165]));
    parts.push(solid(new T.BoxGeometry(0.15, 0.05, 0.1), 2, strap, [0, 1.44, -0.155]));
    parts.push(solid(new T.CylinderGeometry(0.005, 0.005, 0.24, 5), 2, 0x111111, [0.08, 1.56, -0.16]));
    parts.push(solid(new T.BoxGeometry(0.045, 0.045, 0.025), 2, 0xffe2a0, [0.1, 1.37, 0.135]));
  } else if (o.dress === 'apron') {
    // The knot of the apron, and its pocket.
    parts.push(solid(new T.BoxGeometry(0.09, 0.05, 0.02), 1, o.vest, [0, 1.06, -0.122]));
    parts.push(solid(new T.BoxGeometry(0.17, 0.1, 0.012), 1, shadeOf(o.vest, 0.86), [0, 1.08, 0.122]));
  } else if (o.age === 'seniors') {
    // A shawl over the shoulders.
    parts.push(solid(new T.TorusGeometry(0.115, 0.032, 7, 20).scale(1.25, 0.95, 1).rotateX(Math.PI / 2 - 0.18), 2, o.suit, [0, 1.485, 0]));
  }
  const skin: Tint = () => o.skin;
  if (o.people === 'human') {
    parts.push(loft([{ c: [0, 1.5, -0.004], r: [0.056, 0.058], w: [2, 3, 0.5] }, { c: [0, 1.6, 0], r: [0.052, 0.056], w: [3, 3, 0] }], skin, 14, 2));
    parts.push(face(o, HUMAN));
    for (const e of [-1, 1]) {
      parts.push(solid(new T.SphereGeometry(0.02, 8, 6).scale(0.36, 1.35, 0.8), 3, o.skin, [e * 0.0755, 1.668, -0.004], [0, e * -0.35, 0]));
      parts.push(solid(new T.SphereGeometry(0.011, 6, 5).scale(0.4, 1.3, 0.7), 3, shadeOf(o.skin, 0.55), [e * 0.0805, 1.669, 0.002], [0, e * -0.35, 0]));
    }
  } else if (o.people === 'forged') {
    parts.push(loft([{ c: [0, 1.5, 0], r: [0.04, 0.042], w: [2, 3, 0.5] }, { c: [0, 1.6, 0.004], r: [0.038, 0.042], w: [3, 3, 0] }], () => 0x33373b, 14, 2.4));
    parts.push(face(o, FORGED));
    // Hearing discs and the bolts of the jaw.
    for (const e of [-1, 1]) {
      parts.push(solid(new T.CylinderGeometry(0.03, 0.036, 0.024, 12), 3, 0x3c4045, [e * 0.084, 1.68, -0.008], [0, 0, Math.PI / 2]));
      parts.push(solid(new T.CylinderGeometry(0.016, 0.016, 0.034, 10), 3, shadeOf(o.skin, 0.8), [e * 0.086, 1.68, -0.008], [0, 0, Math.PI / 2]));
    }
  } else {
    parts.push(loft([{ c: [0, 1.5, -0.002], r: [0.043, 0.046], w: [2, 3, 0.5] }, { c: [0, 1.6, 0.002], r: [0.04, 0.044], w: [3, 3, 0] }], skin, 14, 2));
    parts.push(face(o, VESS));
    parts.push(loft([
      { c: [0, 1.735, -0.03], r: [0.05, 0.07], w: [3, 3, 0] }, { c: [0, 1.78, -0.05], r: [0.044, 0.07], w: [3, 3, 0] }, { c: [0, 1.825, -0.085], r: [0.026, 0.055], w: [3, 3, 0] }, { c: [0, 1.87, -0.135], r: [0.01, 0.03], w: [3, 3, 0] }, { c: [0, 1.895, -0.17], r: [0.003, 0.004], w: [3, 3, 0] },
    ], () => o.hair, 14, 2.1));
    // Swept fins of the crest.
    for (const e of [-1, 1]) for (const [y, l] of [[1.72, 0.17], [1.67, 0.12]] as const)
      parts.push(solid(new T.ConeGeometry(0.035, l, 4).scale(0.35, 1, 1), 3, o.hair, [e * 0.088, y, -0.07], [-1.75, 0, e * -0.35]));
  }
  if (o.dress === 'heat') {
    // Aluminised hood, brass visor in its gasket and a neck guard.
    parts.push(solid(new T.SphereGeometry(1, 16, 10).scale(0.134, 0.161, 0.14), 3, o.suit, [0, 1.68, 0]));
    parts.push(solid(new T.BoxGeometry(0.222, 0.122, 0.065), 3, 0x242932, [0, 1.66, 0.113]));
    parts.push(solid(new T.BoxGeometry(0.186, 0.085, 0.012), 3, 0xc98d36, [0, 1.665, 0.149]));
    parts.push(solid(new T.CylinderGeometry(0.11, 0.159, 0.13, 16), 3, o.vest, [0, 1.54, 0]));
  } else if (home && o.dress === 'apron') {
    parts.push(solid(new T.CylinderGeometry(0.098, 0.088, 0.055, 18).scale(1, 1, 1.2), 3, 0xf1ece0, [0, 1.772, -0.004]));
    parts.push(solid(new T.SphereGeometry(1, 16, 8).scale(0.108, 0.034, 0.128), 3, 0xf1ece0, [0, 1.803, -0.006]));
  } else if (home) {
    // Hair, cut in three ways, low on the neck.
    if (o.people === 'human') {
      parts.push(solid(new T.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(0.084, 0.098, 0.106), 3, o.hair, [0, 1.712, -0.012], [-0.32, 0, 0]));
      if (o.look % 2) parts.push(solid(new T.SphereGeometry(0.036, 10, 8), 3, o.hair, [0, 1.735, -0.118]));
      else parts.push(solid(new T.SphereGeometry(1, 12, 8).scale(0.068, 0.07, 0.045), 3, o.hair, [0, 1.635, -0.068]));
    }
  } else if (o.hat !== null) {
    parts.push(solid(new T.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.103, 0.1, 0.126), 3, o.hat, [0, 1.712, 0]));
    parts.push(solid(new T.CylinderGeometry(0.108, 0.114, 0.014, 18).scale(1, 1, 1.24), 3, o.hat, [0, 1.71, 0.008]));
    parts.push(solid(new T.BoxGeometry(0.03, 0.012, 0.2), 3, o.hat, [0, 1.812, 0]));
    parts.push(solid(new T.BoxGeometry(0.036, 0.03, 0.02), 3, 0xfff1c4, [0, 1.752, 0.122]));
  } else if (o.people !== 'forged') parts.push(solid(new T.TorusGeometry(0.082, 0.009, 5, 18, Math.PI), 3, 0x1e2125, [0, 1.7, 0]));
  for (const p of parts) if (!p.hasAttribute('look')) p.setAttribute('look', new T.Float32BufferAttribute(new Float32Array(p.getAttribute('position').count), 1));
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  g.computeBoundingSphere();
  return g;
}

const shoe = 0x4a3427;
/** Clothes of the home: shirt, jacket, trousers. Warm, and never those of a trade. */
const wear: Record<People, [number, number, number][]> = {
  human: [[0xe6d9bd, 0xa8482e, 0x3f4656], [0xd8c9a4, 0x40706a, 0x5b4a3c], [0xead9c8, 0xc2852d, 0x38424d], [0xcfd6cf, 0x6d4668, 0x4a4238]],
  forged: [[0xb79a6b, 0x4f6372, 0x46423c], [0xa9a294, 0x7c4a2e, 0x3b3f44]],
  vess: [[0xd5dccf, 0x2f7f86, 0x3d4a5c], [0xe0d2dc, 0x7a5aa0, 0x3f3c52], [0xdcd6b4, 0x4c8a5a, 0x46505a]],
};
/** Grey hair of the seniors, and the two youngest faces of the four. */
const GREY = [0xc9c6c0, 0xa9a49c], YOUNG = [0, 3], OLD = [1, 2];
/** Each people has four painted faces: skin and hair follow them, in the same order. */
const people: Record<People, { skins: number[]; hairs: number[]; suits: [number, number, number][]; hats: (number | null)[] }> = {
  human: { skins: [0x985f43, 0xaf725a, 0xb67b5d, 0xb67b5a], hairs: [0x1a1513, 0x6b655d, 0x5a544e, 0x17120f], suits: [[0x4d4b36, 0xc8621f, 0x3b3c33], [0xb9822a, 0xb9822a, 0x8a6424], [0x3d4a55, 0xc8621f, 0x2c343c]], hats: [0xd9a62c, 0xd8d4c6, null, 0xc4511f] },
  forged: { skins: [0xbdb5a9, 0x858383, 0x83301b, 0x4c4b4b], hairs: [0xc1b8a4, 0x6d7072, 0x7a2c19, 0x3d3e40], suits: [[0xb9822a, 0xc26a22, 0x5a5448], [0x5d5a50, 0xb65a22, 0x3f3f3b]], hats: [null, 0xd9a62c] },
  vess: { skins: [0x80a4aa, 0x808d77, 0xa39bbb, 0x917795], hairs: [0x5b8d95, 0x5f7a5c, 0x8a80b0, 0x7a5f86], suits: [[0xa9551f, 0xa9551f, 0x33363c], [0x6f7378, 0xb9622a, 0x3a3d44]], hats: [null] },
};
export const outfit = (who: People, i: number, role?: Role): Outfit => {
  const p = people[who], pick = <X>(a: X[], k: number) => a[k % a.length]!;
  if (role && role.dress !== 'trade') {
    const look = pick(role.age === 'seniors' ? OLD : YOUNG, i), [suit, vest, trousers] = pick(wear[who], i + (i >> 2)), old = role.age === 'seniors' && who === 'human';
    if (role.dress === 'heat') return { people: who, suit: 0xe9e9dc, vest: 0xbac6ce, trousers: 0xb7bdc3, hat: null,
      skin: pick(p.skins, look), hair: pick(p.hairs, look), look, dress: 'heat', age: role.age };
    if (role.dress === 'frame') return { people: who, suit: 0x4a5057, vest: 0x5a6168, trousers: 0x454b52, hat: null, skin: pick(p.skins, look), hair: pick(p.hairs, look), look, dress: 'frame', age: role.age };
    return { people: who, suit: role.dress === 'apron' ? 0x5c7480 : suit, vest: role.dress === 'apron' ? 0xeee6d2 : vest, trousers, hat: null, skin: pick(p.skins, look), hair: old ? pick(GREY, i) : pick(p.hairs, look), look, dress: role.dress, age: role.age };
  }
  const [suit, vest, trousers] = pick(p.suits, i);
  return { people: who, suit, vest, trousers, hat: pick(p.hats, i), skin: pick(p.skins, i), hair: pick(p.hairs, i), look: i % 4 };
};

/** Width in metres of a painted face, so that its eyes fall on the modelled ones. */
const FACE: Record<People, number> = { human: 0.149, forged: 0.15, vess: 0.16 };
/** Cloth and skin in one finish. The weave is painted for each people, light grey: the
 * colour comes from the trade. A sheet holds four faces, eyes at 45 % from the top. */
export function peopleMatter(who: People, matter: Matter) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.02, side: T.FrontSide });
  const blank = new T.Texture(), u = { grain: { value: matter.noise }, cloth: { value: blank }, face: { value: blank }, worn: { value: 0 }, seen: { value: 0 }, broad: { value: FACE[who] } };
  matter.map('interiors/cloth-' + who, true).then((t) => { u.cloth.value = t; u.worn.value = 1; }).catch(() => undefined);
  matter.map('interiors/face-' + who, true).then((t) => { u.face.value = t; u.seen.value = 1; }).catch(() => undefined);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute float look;varying vec3 vRest,vTurn;varying float vLook;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;vTurn=normal;vLook=look;');
    s.fragmentShader = 'uniform sampler2D grain,cloth,face;uniform float worn,seen,broad;varying vec3 vRest,vTurn;varying float vLook;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 fold=vec2(vRest.x+vRest.z*1.3,vRest.y*1.7);
        float side=smoothstep(.35,.65,vTurn.x*vTurn.x/max(.001,vTurn.x*vTurn.x+vTurn.z*vTurn.z));
        vec2 a=vRest.xy/.6+.21, b=vRest.zy/.6+.21;
        vec4 wear=texture2D(grain,fold*.6+.3);
        float bare=smoothstep(1.52,1.56,vRest.y);
        float knit=mix(1.,mix(texture2D(cloth,a).g,texture2D(cloth,b).g,side)/max(textureLod(cloth,a,9.).g,.02),worn);
        diffuseColor.rgb*=mix(clamp(.1+.9*knit,.3,1.7)*mix(1.,.55,smoothstep(.55,.85,wear.b)),1.,bare);
        if(vLook>.5){
          float n=floor(vLook-.5);
          vec2 f=vec2(vRest.x/broad+.5,.55+(vRest.y-1.68)/broad);
          vec3 paint=texture2D(face,(vec2(mod(n,2.),1.-floor(n*.5))+clamp(f,.01,.99))*.5).rgb;
          float shown=smoothstep(.12,.45,vTurn.z)*smoothstep(.02,.1,f.y)*(1.-smoothstep(.88,.98,f.y))*(1.-smoothstep(.42,.49,abs(f.x-.5)));
          diffuseColor.rgb=mix(diffuseColor.rgb,paint,shown*seen);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.56,bare);')
      .replace('#include <normal_fragment_maps>', `
        float woven=(1.-bare)*worn;
        vec2 lean=vec2(texture2D(cloth,a+vec2(.006,0.)).g-texture2D(cloth,a).g,texture2D(cloth,a+vec2(0.,.006)).g-texture2D(cloth,a).g);
        normal=normalize(normal-woven*2.*(vec3(1.,0.,0.)*lean.x+vec3(0.,1.,0.)*lean.y));`);
  };
  return m;
}

type Pose = Float32Array;
/** hipsX, hipsY, hipsZ, hipsPitch, hipsYaw, hipsRoll, spineX, spineY, spineZ, headX, headY, then arms (x, z, elbow, twist). */
const N = 11 + 8;
/** How fast a pose follows what is wished, per second. */
const PACE = 11;
const P = { x: 0, y: 1, z: 2, pitch: 3, yaw: 4, roll: 5, sx: 6, sy: 7, sz: 8, hx: 9, hy: 10, la: 11, ra: 15 } as const;
/** `swing` is the way of the feet from −1 to 1, `pace` how fast the body goes, `low` how far the hands must go down. */
interface Way { swing: number; pace: number; low: number; side: number; push: number }

function strike(deed: Deed, t: number, seed: number, { swing: sw, pace, low, side, push: k }: Way): Pose {
  const a = new Float32Array(N), s = Math.sin, w = seed * 1.7;
  const set = (i: number, x: number, y?: number, z?: number, u?: number, v?: number, r?: number) => {
    a[i] = x;
    if (y !== undefined) a[i + 1] = y;
    if (z !== undefined) a[i + 2] = z;
    if (u !== undefined) a[i + 3] = u;
    if (v !== undefined) a[i + 4] = v;
    if (r !== undefined) a[i + 5] = r;
  };
  const breath = s(t * 1.5 + w) * 0.012, going = Math.min(1, pace / 0.9);
  // The weight goes to the foot that carries, the hips and the shoulders turn against each other.
  set(P.x, side * 0.018 * going, HIP - 0.016 - 0.02 * going, 0, 0.03 * going, sw * 0.09 * going, side * 0.03 * going);
  set(P.sx, 0.02 + breath + 0.02 * going, -sw * 0.17 * going, -side * 0.03 * going);
  set(P.hx, 0, sw * 0.07 * going);
  set(P.la, 0.05 - sw * 0.44 * going, 0.12, 0.24 + (0.1 + Math.max(0, -sw) * 0.16) * going, 0);
  set(P.ra, 0.05 + sw * 0.44 * going, 0.12, 0.24 + (0.1 + Math.max(0, sw) * 0.16) * going, 0);
  if (deed === 'stand') { set(P.hx, 0.02 + s(t * 0.31 + w) * 0.06, s(t * 0.43 + w * 2) * 0.42); if (!going) { set(P.x, s(t * 0.27 + w) * 0.02); set(P.roll, s(t * 0.27 + w) * 0.02); } }
  if (deed === 'carry' || deed === 'hold' || deed === 'lift' || deed === 'drop') {
    // The back leans away from the load, and goes down to it with the knees.
    set(P.sx, -0.06 + low * 1.15 + breath, -sw * 0.05 * going); set(P.y, HIP - 0.018 - 0.02 * going - low * 0.42, -low * 0.24, low * 0.35);
    if (deed === 'hold') set(P.hx, 0, s(t * 0.45 + w) * 0.4); else set(P.hx, low * 0.3, sw * 0.04);
  } else if (deed === 'work') {
    set(P.sx, 0.1 + breath, s(t * 0.61 + w) * 0.07); set(P.hx, 0.2 + s(t * 0.4 + w) * 0.08, -s(t * 0.61 + w) * 0.12);
  } else if (deed === 'talk' || deed === 'listen') {
    const g = s(t * 1.9 + w) * 0.5 + s(t * 3.1 + w * 2) * 0.3, on = deed === 'talk' ? 1 : 0;
    set(P.x, s(t * 0.33 + w) * 0.022); set(P.roll, s(t * 0.33 + w) * 0.02);
    set(P.sx, 0.02 + breath, s(t * 0.5 + w) * 0.08, -s(t * 0.33 + w) * 0.02); set(P.hx, 0.03 + s(t * 2.3 + w) * 0.05 * on, s(t * 0.7 + w) * 0.18);
    if (on) { set(P.la, 0.24 + g * 0.12, 0.2, 1.3 - g * 0.25, -0.1); set(P.ra, 0.1 + s(t * 1.3) * 0.08, 0.2, 1.0 + g * 0.2, -0.1); }
    else { set(P.la, 0.1, 0.12, 0.35, 0); set(P.ra, 0.08, 0.12, 0.3, 0); }
  } else if (deed === 'read') {
    const up = Math.max(0, s(t * 0.55 + w)) ** 2;
    set(P.sx, 0.03 + breath, up * 0.1, 0); set(P.hx, 0.34 - up * 0.66, up * 0.18);
  } else if (deed === 'weld') {
    set(P.x, 0.02, 0.5, 0.02, 0.3); set(P.sx, 0.72 + breath, 0.04, 0); set(P.hx, 0.05 + s(t * 0.7) * 0.03, 0);
  } else if (deed === 'drive') {
    set(P.x, 0, HIP, 0, -0.06, 0, 0); set(P.sx, 0.02, s(t * 0.5 + w) * 0.04, 0); set(P.hx, 0.04, s(t * 0.62 + w) * 0.3 + side);
  } else if (deed === 'rake') {
    // The back follows the stroke of the bar: forward as it goes out.
    set(P.y, HIP - 0.03, -0.02 + 0.03 * k, 0.1); set(P.sx, 0.12 + 0.2 * k + breath, 0.1); set(P.hx, 0.16 + 0.08 * k, 0);
  } else if (deed === 'hose') {
    set(P.y, HIP - 0.025, -0.02, 0.04); set(P.sx, 0.1 + breath, 0.08 + s(t * 0.8) * 0.06); set(P.hx, 0.14, s(t * 0.8) * 0.16);
  } else if (deed === 'valve') {
    // Weight goes into the wheel, then comes back with the hands.
    set(P.y, HIP - 0.03, 0, 0.06); set(P.sx, 0.2 + 0.04 * k + breath, 0.13 * k); set(P.hx, 0.3, -0.08 * k);
  } else if (deed === 'sit') {
    // One hand speaks, the other one stays on the knee.
    const g = s(t * 1.7 + w) * 0.5 + s(t * 2.9 + w * 2) * 0.3;
    set(P.x, 0, HIP - 0.016, 0, -0.02, 0, 0); set(P.sx, 0.07 + breath, s(t * 0.23 + w) * 0.05, 0); set(P.hx, 0.05 + s(t * 0.31 + w) * 0.05, s(t * 0.37 + w * 2) * 0.36);
    set(P.la, 0.5, 0.1, 0.95, 0); set(P.ra, 0.55 + g * 0.15, 0.12, 1.3 - g * 0.3, -0.1);
  } else if (deed === 'sleep') {
    // On their back, straight: the bed carries them.
    set(P.x, 0, HIP - 0.016, 0, 0, 0, 0); set(P.sx, s(t * 1.05 + w) * 0.018, 0, 0); set(P.hx, 0.1, s(seed * 2.3) * 0.3);
    set(P.la, 0.04, 0.17, 0.3, 0); set(P.ra, 0.04, 0.17, 0.3, 0);
  } else if (deed === 'signal') {
    const k = s(t * 2.4);
    set(P.la, 2.1 + k * 0.25, -0.35 + k * 0.1, 0.35 + k * 0.2, 0); set(P.ra, 2.1 + k * 0.25, -0.35 + k * 0.1, 0.35 + k * 0.2, 0); set(P.hx, -0.18, 0);
  }
  return a;
}
const jointAt = (i: number) => { const [parent, x, y, z] = joints[i]!, up = parent < 0 ? undefined : joints[parent]!; return new T.Vector3(x - (up?.[1] ?? 0), y - (up?.[2] ?? 0), z - (up?.[3] ?? 0)); };
const rest = joints.map((_, i) => jointAt(i)), FORE = new T.Vector3(0, 0, 1), BACK = new T.Vector3(0, 0, -1);
const arms = [[1, B.armL, B.foreL, B.handL, P.la], [-1, B.armR, B.foreR, B.handR, P.ra]] as const, legs = [[B.thighL, B.shinL, B.footL], [B.thighR, B.shinR, B.footR]] as const;
const armOf = arms.map(([, , f, h]) => new Limb(rest[f]!, rest[h]!, BACK)), legOf = legs.map(([, s, f]) => new Limb(rest[s]!, rest[f]!, FORE));
/** A hand at rest hangs with its fingers down, its palm to the body. */
const handRest = [1, -1].map((s) => frameOf(new T.Vector3(0, -1, 0), new T.Vector3(-s, 0, 0)).invert());
/** Where somebody sits: hips and ankles in the frame of the machine, and the wheel under the hands. */
export interface Cab { hips: P3; feet: readonly [P3, P3]; hands: Hands; /** Turn of the head, over the shoulder when the machine backs. */ look?: number }
export interface Doing { hands?: Hands; feet?: Feet; stairs?: Stairs; cab?: Cab; /** Way left to an exact place, in metres. */ room?: number; /** Height of a seat in metres, and how far they are down on it, from 0 to 1. */ seat?: { y: number; share: number } }
/** Hips over what they rest on, for a body of one unit: its volume in `FLESH`. */
export const LAP = 0.112;

export class Person {
  readonly root = new T.Group();
  private bones: T.Bone[] = [];
  private now?: Pose;
  private going = new Float32Array(N);
  private twist = 0;
  private held = 0;
  private grips: Hands = { hold: 0 };
  readonly mesh: T.SkinnedMesh;
  /** Both feet on the ground of the room. The sounds listen to it. */
  readonly gait: Gait;
  constructor(geometry: T.BufferGeometry, matter: T.Material, private seed: number, readonly tall = 1, head = 1) {
    this.root.name = 'Person';
    joints.forEach(([parent], i) => {
      const b = new T.Bone();
      b.position.copy(rest[i]!);
      if (parent >= 0) this.bones[parent]!.add(b);
      this.bones[i] = b;
    });
    this.bones[B.head]!.scale.setScalar(head);
    this.mesh = new T.SkinnedMesh(geometry, matter);
    this.mesh.add(this.bones[0]!);
    this.mesh.bind(new T.Skeleton(this.bones));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    // Known in advance: working it out would move every point of the body once.
    this.mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.95, 0), 1.2);
    this.root.add(this.mesh);
    this.root.scale.setScalar(tall);
    this.gait = new Gait({ x: 0, y: 0, z: 0, yaw: 0 }, STAND, tall);
  }
  /** Out of the picture nobody is drawn, and their limbs are not placed. */
  get seen() { return this.mesh.visible; }
  set seen(on: boolean) {
    if (on === this.mesh.visible) return;
    this.mesh.visible = this.root.matrixAutoUpdate = this.mesh.matrixAutoUpdate = on;
    for (const b of this.bones) b.matrixAutoUpdate = on;
  }
  /** Somebody comes back into the picture: nothing of the last pose is kept. */
  wake(at: Body, feet: Feet = STAND) { this.now = undefined; this.gait.reset(at, feet); }
  /** The body follows its feet, and the hands the thing they hold. `at` is the place in the
   * room, or the frame of the machine for somebody who drives. */
  pose(deed: Deed, t: number, dt: number, at: Body, { hands, feet = STAND, stairs, cab, room, seat }: Doing = {}) {
    const size = this.tall, fresh = !this.now, g = this.gait;
    this.root.position.set(at.x, at.y, at.z);
    this.root.rotation.y = at.yaw;
    if (!cab) { if (fresh) g.reset(at, feet); g.step(at, dt, feet, stairs, room); }
    // Two feet and two knees never cross: the body leans to the foot that is down.
    const down = g.feet[0].from ? -1 : g.feet[1].from ? 1 : 0, low = hands?.left && (deed === 'lift' || deed === 'drop' || deed === 'carry' || deed === 'hold') ? Math.max(0, CARRY[1] - hands.left.at[1] - 0.04) * hands.hold : 0;
    const aim = strike(deed, t, this.seed, { swing: g.swing, pace: cab ? 0 : g.speed, low, side: cab ? cab.look ?? 0 : down, push: hands?.push ?? 0 });
    if (seat) {
      // Down and back at once, the chest forward on the way.
      const k = seat.share;
      aim[P.y] = T.MathUtils.lerp(HIP - 0.016, seat.y / size + LAP, k); aim[P.z] = -SEAT_BACK * k; aim[P.sx]! += 0.55 * Math.sin(Math.PI * k);
    }
    const p = (this.now ??= aim.slice()), v0 = this.going;
    // One pose grows into the next: a limb starts and stops with its own weight.
    if (fresh || dt > 0.5) { p.set(aim); v0.fill(0); }
    else for (let left = dt; left > 1e-6; left -= 1 / 60) { const h = Math.min(1 / 60, left); for (let i = 0; i < N; i++) { v0[i]! += (PACE * PACE * (aim[i]! - p[i]!) - 2 * PACE * v0[i]!) * h; p[i]! += v0[i]! * h; } }
    // On a turn the hips stay with the feet, the chest looks the new way first.
    const lag = cab ? 0 : T.MathUtils.clamp((angle(at.yaw, g.feet[0].yaw) + angle(at.yaw, g.feet[1].yaw)) * 0.4, -0.6, 0.6);
    this.twist = fresh ? lag : this.twist + (lag - this.twist) * (1 - Math.exp(-dt * 12));
    const b = this.bones, v = (i: number) => p[i]!;
    const ankles = cab ? cab.feet.map((f) => new T.Vector3(...f).divideScalar(size)) : g.feet.map((f) => {
      const q = ankleOf(f, size), dx = q.x - at.x, dz = q.z - at.z, s = Math.sin(at.yaw), c = Math.cos(at.yaw);
      return new T.Vector3((dx * c - dz * s) / size, (q.y - at.y) / size, (dx * s + dz * c) / size);
    });
    const hips = new T.Vector3(v(P.x), v(P.y), v(P.z)), q0 = new T.Quaternion().setFromEuler(new T.Euler(v(P.pitch), v(P.yaw) + this.twist, v(P.roll), 'YXZ'));
    if (cab) hips.set(...cab.hips).divideScalar(size);
    else {
      // No leg is longer than it is: the hips come down to the foot that is farthest.
      if (stairs) { const mid = (ankles[0]!.z + ankles[1]!.z) / 2; hips.z += T.MathUtils.clamp(mid, -0.06, 0.06); }
      for (const [i, [thigh]] of legs.entries()) {
        const j = rest[thigh]!.clone().applyQuaternion(q0).add(hips), f = ankles[i]!, flat = Math.hypot(f.x - j.x, f.z - j.z), top = f.y + Math.sqrt(Math.max(0.01, (legOf[i]!.reach - 0.004) ** 2 - flat * flat));
        if (j.y > top) hips.y -= j.y - top;
      }
    }
    b[0]!.position.copy(hips); b[0]!.quaternion.copy(q0);
    b[1]!.rotation.set(v(P.sx) * 0.5, v(P.sy) * 0.5 - this.twist * 0.5, v(P.sz));
    b[2]!.rotation.set(v(P.sx) * 0.5, v(P.sy) * 0.5 - this.twist * 0.5, 0);
    b[3]!.rotation.set(v(P.hx), v(P.hy), 0);
    const q1 = q0.clone().multiply(b[1]!.quaternion), q2 = q1.clone().multiply(b[2]!.quaternion);
    const chest = rest[2]!.clone().applyQuaternion(q1).add(rest[1]!.clone().applyQuaternion(q0)).add(hips);
    const u = new T.Quaternion(), l = new T.Quaternion(), into = q0.clone().invert();
    // Knees open when the feet come close to each other.
    const gap = ankles[0]!.clone().sub(ankles[1]!).applyQuaternion(into).x, open = 0.12 + 0.5 * T.MathUtils.clamp((0.17 - gap) / 0.17, 0, 1);
    for (const [i, [thigh, shin, foot]] of legs.entries()) {
      const from = rest[thigh]!.clone().applyQuaternion(q0).add(hips), f = g.feet[i]!, turn = cab ? 0 : angle(at.yaw, f.yaw), side = i ? -1 : 1;
      legOf[i]!.solve(from, ankles[i]!, new T.Vector3(Math.sin(turn * 0.6) + side * open, 0, Math.cos(turn * 0.6)), u, l);
      b[thigh]!.quaternion.copy(into).multiply(u);
      b[shin]!.quaternion.copy(u).invert().multiply(l);
      b[foot]!.quaternion.copy(l).invert().multiply(new T.Quaternion().setFromEuler(new T.Euler(cab ? -0.12 : f.tip, turn, 0, 'YXZ')));
    }
    // Hands: free, they follow the arms of the pose; on a thing, the arms follow them.
    const full = hands?.hold ?? 0;
    this.held = fresh ? full : this.held + T.MathUtils.clamp(full - this.held, -dt * 2.1, dt * 2.1);
    if (hands) this.grips = hands;
    into.copy(q2).invert();
    for (const [i, [side, arm, fore, hand, a]] of arms.entries()) {
      const from = rest[arm]!.clone().applyQuaternion(q2).add(chest);
      const s1 = new T.Quaternion().setFromEuler(new T.Euler(-v(a), 0, side * v(a + 1), 'ZXY')), s2 = s1.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(-v(a + 2), 0, -side * v(a + 3), 'ZXY')));
      const elbow = rest[fore]!.clone().applyQuaternion(s1), to = rest[hand]!.clone().applyQuaternion(s2).add(elbow).applyQuaternion(q2).add(from), pole = elbow.applyQuaternion(q2).normalize();
      const grip = side > 0 ? this.grips.left : this.grips.right, e = grip ? T.MathUtils.smoothstep(this.held, 0, 1) * (grip.share ?? 1) : 0;
      if (grip && e > 0) {
        to.lerp(new T.Vector3(...grip.at), e);
        const arc = Math.sin(Math.PI * e), by = this.grips.by;
        if (by === 'round') { const over = grip.share !== undefined; to.x += side * (over ? 0.08 : 0.2) * arc; if (over) to.y += 0.16 * arc; } else if (by === 'over') { to.y += 0.18 * arc; to.z -= 0.1 * arc; }
        pole.sub(to.clone().sub(from).normalize().multiplyScalar(pole.dot(to.clone().sub(from).normalize()))).normalize().lerp(new T.Vector3(side * (this.grips.by === 'round' ? 1.3 : 0.62), -0.62, -0.48), e);
      }
      armOf[i]!.solve(from, to, pole, u, l);
      b[arm]!.quaternion.copy(into).multiply(u);
      b[fore]!.quaternion.copy(u).invert().multiply(l);
      if (grip && e > 0) b[hand]!.quaternion.copy(l).invert().multiply(frameOf(new T.Vector3(...grip.fingers).normalize(), new T.Vector3(...grip.palm)).multiply(handRest[i]!)).slerp(new T.Quaternion(), 1 - e);
      else b[hand]!.quaternion.identity();
    }
  }
}

/** Size of somebody whom the room names: children come to the waist of the adults, seniors stoop a little. */
export const tallOf = ({ people: who, age, seed: i }: Pick<Role, 'people' | 'age' | 'seed'>) =>
  (who === 'vess' ? 1.04 : who === 'forged' ? 1.03 : 0.95 + ((i * 7) % 5) * 0.022) * (age === 'children' ? 0.6 + (i % 3) * 0.05 : age === 'seniors' ? 0.965 : 1);

/** The clothes of the crew are cut once for each people and trade. Pictures belong to the room. */
export class Wardrobe {
  private cut = new Map<string, T.BufferGeometry>();
  private finish = new Map<People, T.Material>();
  constructor(private matter: Matter) {}
  owns(m: T.Material) { return [...this.finish.values()].includes(m); }
  person(who: People, i: number, role?: Role) {
    const key = who + (role ? [i % 12, role.dress, role.age].join('-') : i % 4);
    let g = this.cut.get(key);
    if (!g) this.cut.set(key, (g = body(outfit(who, i, role))));
    if (role) {
      const p = new Person(g, this.cloth(who), i, tallOf(role), role.age === 'children' ? 1.24 : 1);
      // Nobody carries a pack at home: the check of the volumes leaves it out.
      p.root.userData.bare = role.dress !== 'heat';
      return p;
    }
    return new Person(g, this.cloth(who), i, who === 'vess' ? 1.04 : who === 'forged' ? 1.03 : 0.95 + ((i * 7) % 5) * 0.022);
  }
  /** A body without a shape, for the card to prepare the drawing of the crew. */
  sample() { return new T.SkinnedMesh(new T.BufferGeometry(), this.cloth('human')); }
  private cloth(who: People) {
    let m = this.finish.get(who);
    if (!m) this.finish.set(who, (m = peopleMatter(who, this.matter)));
    return m;
  }
  dispose() {
    this.cut.forEach((g) => g.dispose());
    this.finish.forEach((m) => m.dispose());
  }
}
