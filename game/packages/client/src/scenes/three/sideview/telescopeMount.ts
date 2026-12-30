/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
import * as T from 'three';
import { Kit, type V3 } from './kit';
import { lamp } from './machines';
import { HAND_WHEEL, LANDING, MOUNT, mounted, SIDE_DISH, SIDE_DISHES, STAIRS, STAIR_HALF, SWEEP } from './telescopePlan';
import { shine, tone } from './telescopeShell';

const TAU = Math.PI * 2;
/** A dish: its middle, its right, its up, the way it looks, and four times its focal length. */
interface Bowl { c: V3; u: V3; v: V3; n: V3; f: number }
const add = (p: V3, q: V3, k = 1): V3 => [p[0] + q[0] * k, p[1] + q[1] * k, p[2] + q[2] * k];
const mix = (p: V3, q: V3, t: number): V3 => add(p, add(q, p, -1), t);
function bowl(c: V3, yaw: number, el: number, f: number): Bowl {
  const s = Math.sin(yaw), k = Math.cos(yaw), S = Math.sin(el), C = Math.cos(el);
  return { c, u: [k, 0, -s], v: [-S * s, C, -S * k], n: [C * s, S, C * k], f };
}
const at = (B: Bowl, r: number, q: number, h: number): V3 => add(add(add(B.c, B.u, r * Math.cos(q)), B.v, r * Math.sin(q)), B.n, h);
/** On the mirror itself, `r` away from its axis. */
const on = (B: Bowl, r: number, q: number, lift = 0) => at(B, r, q, (r * r) / B.f + lift);
/** A cylinder along the way the dish looks. */
const drum = (k: Kit, stuff: Parameters<Kit['rod']>[0], c: number | T.Color, B: Bowl, h: number, low: number, tall: number, high: number, sides = 24) => k.rod(stuff, c, at(B, 0, 0, h - tall / 2), at(B, 0, 0, h + tall / 2), low, high, sides);
const angles = ({ u, v, n }: Bowl): V3 => { const e = new T.Euler().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(...u), new T.Vector3(...v), new T.Vector3(...n))); return [e.x, e.y, e.z]; };

/** One petal of the mirror: a curved plate, with a small joint on each side. */
export function petal(B: Bowl, r0: number, r1: number, q: number, half: number, thick: number): T.BufferGeometry {
  const n = 5, pos: number[] = [], index: number[] = [];
  for (const back of [0, 1]) for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) pos.push(...on(B, r0 + ((r1 - r0) * i) / n, q + (half * 0.985 * (2 * j - n)) / n, -back * thick));
  const id = (back: number, i: number, j: number) => back * (n + 1) ** 2 + i * (n + 1) + j;
  const quad = (a: number, b: number, c: number, d: number) => index.push(a, b, c, a, c, d);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { quad(id(0, i, j), id(0, i + 1, j), id(0, i + 1, j + 1), id(0, i, j + 1)); quad(id(1, i, j), id(1, i, j + 1), id(1, i + 1, j + 1), id(1, i + 1, j)); }
  for (let i = 0; i < n; i++) {
    quad(id(0, i, 0), id(1, i, 0), id(1, i + 1, 0), id(0, i + 1, 0)); quad(id(0, i, n), id(0, i + 1, n), id(1, i + 1, n), id(1, i, n));
    quad(id(0, 0, i), id(0, 0, i + 1), id(1, 0, i + 1), id(1, 0, i)); quad(id(0, n, i), id(1, n, i), id(1, n, i + 1), id(0, n, i + 1));
  }
  const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  g.dispose();
  return flat;
}
const petals = (k: Kit, B: Bowl, r0: number, r1: number, count: number, color: number, thick: number, gone = -1) => { for (let i = 0; i < count; i++) if (i !== gone) k.add('panel', color, petal(B, r0, r1, (i / count) * TAU, Math.PI / count, thick)); };
const hoop = (k: Kit, B: Bowl, r: number, count: number, color: number, radius: number, h = (r * r) / B.f) => {
  for (let i = 0; i < count; i++) k.rod('steel', color, at(B, r, ((i - 0.5) / count) * TAU, h), at(B, r, ((i + 0.5) / count) * TAU, h), radius, radius, 8);
};

const K = MOUNT.scale, m = (n: number) => n * K;
/** The dish of the colony, in metres from the middle of its turntable. */
const DISH = bowl([m(-0.0212), m(0.54 - MOUNT.from), m(-0.0212)], Math.PI / 4, 0.838, m(0.8938));
/** The petal that a site takes away: high on the rim, seen as soon as the dish faces the hall. */
export const LOST = 6;

/** Feet, laced legs, drum and rings: everything that stands still. */
export function pedestal(k: Kit, level: number) {
  const { x, z, foot, top, deck } = MOUNT;
  k.part('pedestal', () => k.at([x, 0, z], 0, (p) => {
    const node = (i: number, r: number, y: number): V3 => [r * Math.cos((i * TAU) / 6), y, r * Math.sin((i * TAU) / 6)];
    for (let i = 0; i < 6; i++) {
      p.rod('concrete', tone.slate, node(i, foot, 0), node(i, foot, 0.32), 0.34, 0.27, 16);
      p.rod('paint', tone.frost, node(i, foot, 0.28), node(i + 0.5, top, 3.95), 0.15, 0.11, 12); p.rod('paint', tone.frost, node(i + 1, foot, 0.28), node(i + 0.5, top, 3.95), 0.15, 0.11, 12);
      p.rod('steel', tone.steel, node(i, foot, 0.24), node(i + 1, foot, 0.24), 0.07, 0.07, 10);
    }
    p.rod('machine', tone.carbon, [0, 0, 0], [0, 3.95, 0], 0.64, 0.5, 28);
    for (const y of [0.9, 1.9, 2.9]) p.rod('steel', tone.brass, [0, y, 0], [0, y + 0.05, 0], 0.66 - y * 0.03, 0.66 - y * 0.03, 28);
    p.rod('panel', tone.pearl, [0, 3.92, 0], [0, 4.2, 0], 1.1, 1.21, 40); p.rod('steel', tone.brass, [0, 4.2, 0], [0, deck - 0.03, 0], 1.24, 1.24, 48);
    // The teeth of the drive, on the edge of the brass ring.
    for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU; p.box('steel', tone.brass, [1.26 * Math.cos(a), 4.26, 1.26 * Math.sin(a)], [0.06, 0.1, 0.06], { rot: [0, -a, 0], bevel: 0 }); }
    if (level > 1) for (const a of [0.9, 2.2]) p.hose('paint', tone.mint, [[1.02 * Math.cos(a), 0.05, 1.02 * Math.sin(a)], [0.84 * Math.cos(a), 1.6, 0.84 * Math.sin(a)], [0.78 * Math.cos(a), 3.9, 0.78 * Math.sin(a)]], 0.05, 16, 8);
  }));
}

/** Steps, landing, rails, and the post of the hand drive with its shaft to the ring. */
export function landing(k: Kit, power: number) {
  const { x, z, count: n, run, rise } = STAIRS, { y, from, to, half } = LANDING, long = Math.hypot(n * run, n * rise), side = STAIR_HALF, w = HAND_WHEEL;
  k.part('flight', () => {
    for (let i = 0; i < n; i++) k.box('steel', i % 2 ? tone.steel : 0x5c6770, [x - (i + 0.5) * run, (i + 1) * rise - 0.02, z], [run + 0.015, 0.04, side * 2], { bevel: 0.006 });
    k.box('steel', tone.slate, [(from + to) / 2, y - 0.05, z], [to - from, 0.1, half * 2], { bevel: 0.01 });
    for (const dx of [from + 0.12, to - 0.12]) for (const s of [-1, 1]) { k.rod('paint', tone.carbon, [dx, 0, z + s * (half - 0.1)], [dx, y - 0.1, z + s * (half - 0.1)], 0.055, 0.055, 10); k.rod('steel', tone.slate, [dx, 0, z + s * (half - 0.1)], [dx, 0.05, z + s * (half - 0.1)], 0.13, 0.13, 14); }
    for (const s of [-1, 1]) {
      k.box('paint', tone.carbon, [x - (n * run) / 2 + 0.04, (n * rise) / 2 - 0.03, z + s * (side - 0.03)], [long - 0.45, 0.16, 0.05], { rot: [0, 0, Math.atan2(rise, -run)], bevel: 0.01 });
      // One brass rail on each side of the steps, then round the landing.
      const h = z + s * (side + 0.05), e = z + s * (half - 0.03);
      for (const i of [0, 4, 8, 11]) k.rod('steel', tone.steel, [x - (i + 0.5) * run, (i + 1) * rise - 0.06, h], [x - (i + 0.5) * run, (i + 1) * rise + 0.97, h], 0.018, 0.018, 8);
      k.rod('steel', tone.brass, [x - 0.5 * run, rise + 0.97, h], [to + 0.02, y + 1, h], 0.028, 0.028, 10); k.rod('steel', tone.brass, [to + 0.02, y + 1, h], [to - 0.05, y + 1, e], 0.028, 0.028, 10);
      k.rod('steel', tone.brass, [to - 0.05, y + 1, e], [from + 0.03, y + 1, e], 0.028, 0.028, 10); k.rod('steel', tone.steel, [to - 0.05, y + 0.52, e], [from + 0.03, y + 0.52, e], 0.016, 0.016, 8);
      for (const px of [to - 0.05, (from + to) / 2, from + 0.03]) k.rod('steel', tone.steel, [px, y - 0.02, e], [px, y + 1, e], 0.018, 0.018, 8);
    }
    k.rod('steel', tone.brass, [from + 0.03, y + 1, z - half + 0.03], [from + 0.03, y + 1, z + half - 0.03], 0.028, 0.028, 10); k.rod('steel', tone.steel, [from + 0.03, y + 0.52, z - half + 0.03], [from + 0.03, y + 0.52, z + half - 0.03], 0.016, 0.016, 8);
    for (let i = 1; i < n; i += 3) lamp(k, tone.amber, 0.3 + 1.8 * power, [x - i * run + 0.006, (i + 1) * rise - 0.055, z], [0.012, 0.018, 0.5]);
    // The hand drive: a post under the wheel, and its shaft that goes to the drum.
    k.rod('machine', tone.carbon, [w.x, y, z], [w.x, y + 0.07, z], 0.16, 0.16, 18); k.rod('paint', tone.cobalt, [w.x, y + 0.07, z], [w.x, w.y - 0.03, z], 0.06, 0.05, 14);
    k.rod('steel', tone.brass, [w.x, y + 0.34, z], [MOUNT.x + 0.6, y + 0.34, z], 0.035, 0.035, 10);
  });
}

/** Everything that turns. `gone`: one petal has been taken down. */
export function dish(level: number, power: number, gone: boolean): Kit {
  const k = new Kit(), B = DISH, tilt = angles(B), up = (y: number) => m(y - MOUNT.from), half = Math.SQRT1_2, place = (side: number, y: number, ahead: number): V3 => [m((side + ahead) * half), up(y), m((ahead - side) * half)], turn: V3 = [0, Math.PI / 4, 0];
  const pivot = at(B, 0, 0, m(-0.075));
  k.part('mount', () => {
    k.rod('machine', tone.carbon, [0, 0, 0], [0, up(0.373), 0], m(0.112), m(0.112), 40); k.rod('panel', tone.pearl, [0, up(0.373), 0], [0, up(0.387), 0], m(0.115), m(0.106), 40);
    for (const s of [-1, 1]) {
      k.box('paint', tone.cobalt, place(s * 0.095, 0.435, -0.07), [m(0.022), m(0.12), m(0.06)], { rot: turn, bevel: 0.05 });
      k.rod('steel', tone.brass, add(pivot, B.u, s * m(0.106)), add(pivot, B.u, s * m(0.118)), m(0.026), m(0.026), 28);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, o = add(add(add(pivot, B.u, s * m(0.118)), B.v, m(0.019) * Math.cos(a)), B.n, m(0.019) * Math.sin(a)); k.rod('steel', tone.carbon, o, add(o, B.u, s * 0.03), 0.022, 0.022, 6); }
      if (level > 1) k.box('panel', tone.pearl, place(s * 0.116, 0.42, -0.07), [m(0.02), m(0.05), m(0.045)], { rot: turn, bevel: 0.03 });
    }
    k.rod('steel', tone.steel, add(pivot, B.u, -m(0.11)), add(pivot, B.u, m(0.11)), m(0.014), m(0.014), 18);
    k.rod('steel', tone.slate, at(B, 0, 0, m(-0.08)), at(B, 0, 0, m(-0.135)), m(0.03), m(0.03), 18);
    k.box('machine', tone.carbon, at(B, 0, 0, m(-0.15)), [m(0.12), m(0.07), m(0.04)], { rot: tilt, bevel: 0.05 });
    k.rod('paint', tone.frost, place(0, 0.385, 0.06), at(B, m(0.12), -TAU / 4, m(-0.025)), m(0.011), m(0.007), 14);
    drum(k, 'machine', tone.carbon, B, m(-0.045), m(0.06), m(0.08), m(0.08), 28);
    drum(k, 'paint', tone.frost, B, m(0.0025), m(0.09), m(0.012), m(0.09), 36);
    petals(k, B, m(0.085), m(0.175), 10, tone.frost, m(0.008));
    petals(k, B, m(0.175), m(0.27), 16, tone.pearl, m(0.008));
    petals(k, B, m(0.27), m(0.36), 20, tone.pearl, m(0.008), gone ? LOST : -1);
    hoop(k, B, m(0.175), 10, tone.steel, m(0.0035), (m(0.175) ** 2) / B.f + 0.02); hoop(k, B, m(0.27), 16, tone.steel, m(0.0035), (m(0.27) ** 2) / B.f + 0.02); hoop(k, B, m(0.36), 20, tone.brass, m(0.006));
    for (let i = 0; i < 8; i++) { const q = ((i + 0.5) / 8) * TAU; k.rod('steel', tone.slate, at(B, m(0.05), q, m(-0.07)), at(B, m(0.31), q, m(0.094)), m(0.006), m(0.004), 8); }
    if (level > 1) {
      hoop(k, B, m(0.2), 8, tone.steel, m(0.004), m(0.05));
      for (const s of [-1, 1]) k.rod('paint', tone.mint, at(B, s * m(0.048), 0, m(0.2)), at(B, s * m(0.048), 0, m(0.25)), m(0.009), m(0.009), 12);
    }
    // The laced tripod and the receiver at the focus.
    for (let i = 0; i < 3; i++) {
      const q = TAU / 4 + (i * TAU) / 3, ends = [-1, 1].map((s) => [at(B, m(0.27), q + s * 0.06, m(0.083)), at(B, m(0.04), q + s * 0.2, m(0.225))] as const);
      for (const [a, b] of ends) k.rod('paint', tone.frost, a, b, m(0.004), m(0.003), 8);
      for (let j = 0; j < 6; j++) { const t = 0.08 + j * 0.15, [p, r] = j % 2 ? [ends[1]!, ends[0]!] : [ends[0]!, ends[1]!]; k.rod('steel', tone.steel, mix(p[0], p[1], t), mix(r[0], r[1], t + 0.15), m(0.002), m(0.002), 6); }
    }
    drum(k, 'paint', tone.frost, B, m(0.205), m(0.022), m(0.02), m(0.045)); drum(k, 'machine', tone.carbon, B, m(0.2325), m(0.036), m(0.035), m(0.036)); drum(k, 'steel', tone.brass, B, m(0.252), m(0.039), m(0.008), m(0.035));
    drum(k, 'lamp', shine(tone.amber, 3 * power), B, m(0.258), m(0.028), m(0.004), m(0.028));
    drum(k, 'steel', tone.brass, B, m(0.03), m(0.026), m(0.045), m(0.014)); k.add('glass', 0x9fd0d8, new T.SphereGeometry(m(0.012), 14, 10).translate(...at(B, 0, 0, m(0.055))));
    if (level > 2) {
      drum(k, 'lamp', shine(tone.blue, 5 * power), B, m(0.264), m(0.011), m(0.01), m(0.011));
      for (let i = 0; i < 4; i++) k.add('lamp', shine(tone.ice, 4 * power), new T.SphereGeometry(m(0.0075), 12, 8).translate(...at(B, m(0.362), (i * TAU) / 4 + TAU / 8, m(0.152))));
    }
  });
  return k;
}

/** A petal of the rim out of its place, on a stand. `cracked`: the damaged one, otherwise the new one. */
export function loosePetal(k: Kit, x: number, z: number, cracked: boolean) {
  const B = bowl([0, 0, 0], 0, 0, m(0.8938)), r0 = m(0.27), r1 = m(0.36), y = 0.42 - r0;
  // Upright on its narrow side, the mirror to the hall.
  k.add('panel', tone.pearl, petal(B, r0, r1, TAU / 4, Math.PI / 20, m(0.008)).translate(x, y, z - 0.95));
  for (const s of [-1, 1]) { k.rod('steel', tone.steel, [x + s * 0.32, 0.02, z + 0.2], [x + s * 0.32, 0.42, z - 0.08], 0.025, 0.025, 8); k.rod('steel', tone.steel, [x + s * 0.32, 0.02, z - 0.36], [x + s * 0.32, 0.9, z - 0.12], 0.025, 0.025, 8); }
  k.box('steel', tone.slate, [x, 0.4, z - 0.06], [0.86, 0.05, 0.16], { bevel: 0.01 });
  if (!cracked) return;
  // The crack goes from edge to edge, in black: it does not count on a colour.
  const front = z + 0.075, line: V3[] = [[x - 0.4, 0.62, front], [x - 0.17, 0.78, front], [x - 0.08, 0.69, front], [x + 0.14, 0.98, front], [x + 0.21, 0.88, front], [x + 0.43, 1.12, front + 0.02]];
  for (let i = 1; i < line.length; i++) k.rod('shade', 0x07090b, line[i - 1]!, line[i]!, 0.016, 0.016, 6);
  k.rod('shade', 0x07090b, line[3]!, [x + 0.05, 1.27, front + 0.02], 0.012, 0.005, 6);
}

/** A comparison dish of the second or of the third level. It keeps its bearing, as on the colony. */
export function sideDish(k: Kit, i: number, power: number) {
  const { x, z, yaw } = SIDE_DISHES[i]!, { foot, scale: s } = SIDE_DISH, B = bowl([x, foot + 0.32, z], yaw, 0.75, 0.24 * s);
  k.part('comparison dish ' + (i + 1), () => {
    k.rod('concrete', tone.slate, [x, 0, z], [x, 0.22, z], 0.72, 0.62, 28); k.rod('steel', tone.brass, [x, 0.22, z], [x, 0.27, z], 0.5, 0.5, 28);
    k.rod('machine', tone.carbon, [x, 0.27, z], [x, foot, z], 0.3, 0.17, 24); k.rod('steel', tone.brass, [x, foot - 0.05, z], [x, foot + 0.03, z], 0.21, 0.21, 24);
    k.add('steel', tone.brass, new T.SphereGeometry(0.24, 20, 14).translate(...at(B, 0, 0, -0.26)));
    drum(k, 'machine', tone.carbon, B, -0.07, 0.18, 0.2, 0.28);
    petals(k, B, 0.02 * s, 0.085 * s, 8, tone.pearl, 0.045); hoop(k, B, 0.085 * s, 16, tone.brass, 0.022);
    k.rod('steel', tone.steel, at(B, 0, 0, 0), at(B, 0, 0, 0.06 * s), 0.045, 0.03, 12); k.add('steel', tone.brass, new T.SphereGeometry(0.1, 16, 12).translate(...at(B, 0, 0, 0.065 * s)));
    lamp(k, tone.ice, 2.2 * power, [x, 1.2, z + 0.262], [0.1, 0.28, 0.02]);
  });
}

/** What the dish passes through in one turn: how far from its axis, how low and how high. */
export function sweepOf(level: number) {
  let radius = 0, low = Infinity, high = -Infinity;
  for (const [, g] of dish(level, 1, false).geometries()) {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { radius = Math.max(radius, Math.hypot(p.getX(i), p.getZ(i))); low = Math.min(low, MOUNT.deck + p.getY(i)); high = Math.max(high, MOUNT.deck + p.getY(i)); }
    g.dispose();
  }
  return { radius, low, high };
}
/** Lowest point of the mirror and of its rim, the part that reaches over the landing. */
export const RIM_LOW = mounted(0.54) - m(0.36) * Math.cos(0.838) + ((m(0.36) ** 2) / m(0.8938)) * Math.sin(0.838);
