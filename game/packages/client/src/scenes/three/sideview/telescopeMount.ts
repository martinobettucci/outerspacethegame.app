/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §§14.224, 14.237 | docs/ANIMATION.md §33 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
/** The mount of the colony in metres. The numbers of `architecture/telescope.ts` come through `m`
 * and `tall`: what is near only adds joints, ribs, teeth and bolts to the same shapes. */
import * as T from 'three';
import { TELESCOPE_TURN } from '../architecture/telescope';
import { Kit, type V3 } from './kit';
import { lamp } from './machines';
import type { Matter } from './matter';
import { bowl, CONTROL, DISH, FOCUS, HAND_WHEEL, LANDING, MOUNT, PITCH, SIDE_DISH, SIDE_DISHES, STAIRS, STAIR_HALF, tall, UNIT, type Bowl } from './telescopePlan';
import { shine, tone } from './telescopeShell';

const TAU = Math.PI * 2;
const add = (p: V3, q: V3, k = 1): V3 => [p[0] + q[0] * k, p[1] + q[1] * k, p[2] + q[2] * k];
const mix = (p: V3, q: V3, t: number): V3 => add(p, add(q, p, -1), t);
const at = (B: Bowl, r: number, q: number, h: number): V3 => add(add(add(B.c, B.u, r * Math.cos(q)), B.v, r * Math.sin(q)), B.n, h);
/** On the mirror itself, `r` away from its axis. */
const on = (B: Bowl, r: number, q: number, lift = 0) => at(B, r, q, (r * r) / B.f + lift);
/** A cylinder along the way the dish looks. */
const drum = (k: Kit, stuff: Parameters<Kit['rod']>[0], c: number | T.Color, B: Bowl, h: number, low: number, long: number, high: number, sides = 24) => k.rod(stuff, c, at(B, 0, 0, h - long / 2), at(B, 0, 0, h + long / 2), low, high, sides);
const angles = ({ u, v, n }: Bowl): V3 => { const e = new T.Euler().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(...u), new T.Vector3(...v), new T.Vector3(...n))); return [e.x, e.y, e.z]; };

/** One petal of the mirror: a curved plate, with a small joint on each side. */
export function petal(B: Bowl, r0: number, r1: number, q: number, half: number, thick: number, n = 5): T.BufferGeometry {
  const pos: number[] = [], index: number[] = [];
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
/** No two plates came out of one casting: each has its own shade of the same colour. */
const shade = (color: number, i: number) => { const r = Math.sin(i * 78.233 + color * 0.00031) * 43758.5453; return new T.Color(color).multiplyScalar(0.9 + 0.13 * (r - Math.floor(r))); };
/** A ring of petals. Each one is laid with `rows` by `cols` plates. */
const petals = (k: Kit, B: Bowl, r0: number, r1: number, count: number, color: number, thick: number, { gone = -1, rows = 1, cols = 1 } = {}) => {
  const dr = (r1 - r0) / rows, dq = TAU / count / cols;
  for (let i = 0; i < count; i++) if (i !== gone) for (let a = 0; a < rows; a++) for (let b = 0; b < cols; b++)
    k.add('panel', shade(color, i * 31 + a * 7 + b * 3), petal(B, r0 + a * dr + (a ? 0.012 : 0), r0 + (a + 1) * dr, (i / count) * TAU + (b - (cols - 1) / 2) * dq, dq / 2, thick, rows * cols > 1 ? 3 : 5));
};
const hoop = (k: Kit, B: Bowl, r: number, count: number, color: number, radius: number, h = (r * r) / B.f) => {
  for (let i = 0; i < count; i++) k.rod('steel', color, at(B, r, ((i - 0.5) / count) * TAU, h), at(B, r, ((i + 0.5) / count) * TAU, h), radius, radius, 10);
};
const m = (n: number) => n * UNIT;

/** The petal that a site takes away: high on the rim, seen as soon as the dish faces the viewer. */
export const LOST = 6;

/** Feet, slanted legs, drum and ring: everything that stands still. */
export function pedestal(k: Kit, level: number, power: number) {
  const { x, z, foot, top, neck, deck } = MOUNT;
  k.part('pedestal', () => k.at([x, 0, z], 0, (p) => {
    const node = (i: number, r: number, y: number): V3 => [r * Math.cos((i * TAU) / 6), y, r * Math.sin((i * TAU) / 6)];
    for (let i = 0; i < 6; i++) {
      p.rod('concrete', tone.slate, node(i, foot, 0), node(i, foot, m(0.024)), m(0.03), m(0.028), 12);
      for (let j = 0; j < 6; j++) { const q = (j / 6) * TAU + 0.3, [fx, , fz] = node(i, foot, 0); p.rod('steel', tone.steel, [fx + 0.34 * Math.cos(q), m(0.024), fz + 0.34 * Math.sin(q)], [fx + 0.34 * Math.cos(q), m(0.024) + 0.05, fz + 0.34 * Math.sin(q)], 0.03, 0.03, 6); }
      for (const way of [0, 1]) {
        const a = node(i + way, foot, m(0.022)), b = node(i + 0.5, top, neck);
        p.rod('paint', tone.frost, a, b, m(0.015), m(0.011), 18);
        // Collars where the tube is welded.
        for (const t of [0.12, 0.5, 0.86]) p.rod('steel', tone.steel, mix(a, b, t), mix(a, b, t + 0.018), m(0.015) - t * 0.06 + 0.02, m(0.015) - t * 0.06 + 0.02, 18);
      }
      p.rod('steel', tone.steel, node(i, foot, m(0.017)), node(i + 1, foot, m(0.017)), m(0.007), m(0.007), 12);
    }
    p.rod('machine', tone.carbon, [0, 0, 0], [0, tall(0.323), 0], m(0.06), m(0.045), 32);
    for (const y of [0.7, 1.6, 2.5, 3.3]) p.rod('steel', tone.brass, [0, y, 0], [0, y + 0.06, 0], m(0.06) + 0.025 - y * 0.062, m(0.06) + 0.025 - y * 0.062, 32);
    // The way into the drum, and a lamp over it.
    p.box('paint', tone.slate, [0, 0.98, 0.86], [0.66, 1.72, 0.1], { bevel: 0.02 }); p.rod('steel', tone.brass, [0.22, 0.98, 0.9], [0.22, 0.98, 0.96], 0.045, 0.045, 12);
    lamp(p, tone.amber, 3 * power, [0, 1.98, 0.86], [0.42, 0.07, 0.05]);
    p.rod('panel', tone.pearl, [0, tall(0.323), 0], [0, tall(0.349), 0], m(0.104), m(0.115), 48); p.rod('steel', tone.brass, [0, tall(0.3475), 0], [0, deck, 0], m(0.118), m(0.118), 64);
    // The teeth of the drive, on the edge of the brass ring, and the motor that turns it.
    for (let i = 0; i < 84; i++) { const a = (i / 84) * TAU; p.box('steel', tone.brass, [(m(0.118) + 0.03) * Math.cos(a), deck - 0.055, (m(0.118) + 0.03) * Math.sin(a)], [0.07, 0.09, 0.07], { rot: [0, -a, 0], bevel: 0 }); }
    for (const a of [2.35, 4.9]) {
      const c = Math.cos(a), s = Math.sin(a), r = m(0.118) + 0.24;
      p.box('machine', tone.carbon, [(r - 0.32) * c, neck - 0.42, (r - 0.32) * s], [0.5, 0.12, 0.42], { rot: [0, -a, 0] });
      p.rod('machine', 0x35535a, [r * c, neck - 0.36, r * s], [r * c, neck + 0.12, r * s], 0.2, 0.2, 20); for (let j = 0; j < 3; j++) p.rod('steel', tone.steel, [r * c, neck - 0.28 + j * 0.14, r * s], [r * c, neck - 0.24 + j * 0.14, r * s], 0.215, 0.215, 20);
      p.rod('steel', tone.brass, [r * c, neck + 0.12, r * s], [r * c, deck - 0.02, r * s], 0.15, 0.15, 18);
    }
    // Work lamps under the ring light the drum.
    for (let i = 0; i < 6; i++) { const [lx, , lz] = node(i, m(0.09), 0); lamp(p, tone.amber, 3.6 * power, [lx, tall(0.323) - 0.03, lz], [0.3, 0.05, 0.14]); }
    if (level > 1) for (const a of [0.9, 2.2]) p.hose('paint', tone.mint, [[1.12 * Math.cos(a), 0.08, 1.12 * Math.sin(a)], [1.0 * Math.cos(a), 1.6, 1.0 * Math.sin(a)], [0.9 * Math.cos(a), tall(0.322), 0.9 * Math.sin(a)]], 0.06, 16, 10);
    // The cable of the control house runs over the deck to the drum.
    p.hose('rubber', 0x1a1d20, [[CONTROL.to + 0.09 - x, 0.09, -1.15], [CONTROL.to + 1.4 - x, 0.08, -1.2], [-2.9, 0.075, -1.35], [-1.7, 0.075, -1.05], [-0.8, 0.09, -0.45]], 0.065, 22, 8);
  }));
}

/** Steps, landing, rails, and the post of the hand drive with its shaft to the ring. */
export function landing(k: Kit, power: number) {
  const { x, z, count: n, run, rise } = STAIRS, { y, from, to, half } = LANDING, long = Math.hypot(n * run, n * rise), side = STAIR_HALF, w = HAND_WHEEL;
  k.part('flight', () => {
    for (let i = 0; i < n; i++) k.box('steel', i % 2 ? tone.steel : 0x5c6770, [x - (i + 0.5) * run, (i + 1) * rise - 0.02, z], [run + 0.015, 0.04, side * 2], { bevel: 0.006 });
    k.box('steel', tone.slate, [(from + to) / 2, y - 0.05, z], [to - from, 0.1, half * 2], { bevel: 0.01 });
    for (const s of [-1, 1]) { const px = to - 0.14, pz = z + s * (half - 0.1); k.rod('paint', tone.carbon, [px, 0, pz], [px, y - 0.1, pz], 0.06, 0.06, 10); k.rod('steel', tone.slate, [px, 0, pz], [px, 0.05, pz], 0.14, 0.14, 14); k.rod('paint', tone.carbon, [from + 0.1, y - 0.1, pz], [px, y - 0.9, pz], 0.04, 0.04, 8); }
    for (const s of [-1, 1]) {
      k.box('paint', tone.carbon, [x - (n * run) / 2 + 0.04, (n * rise) / 2 - 0.03, z + s * (side - 0.03)], [long - 0.45, 0.16, 0.05], { rot: [0, 0, Math.atan2(rise, -run)], bevel: 0.01 });
      // One brass rail on each side of the steps, then round the landing.
      const h = z + s * (side + 0.05), e = z + s * (half - 0.03);
      for (const i of [0, 4, 7, n - 1]) k.rod('steel', tone.steel, [x - (i + 0.5) * run, (i + 1) * rise - 0.06, h], [x - (i + 0.5) * run, (i + 1) * rise + 0.97, h], 0.02, 0.02, 8);
      k.rod('steel', tone.brass, [x - 0.5 * run, rise + 0.97, h], [to + 0.02, y + 1, h], 0.032, 0.032, 10); k.rod('steel', tone.brass, [to + 0.02, y + 1, h], [to - 0.05, y + 1, e], 0.032, 0.032, 10);
      k.rod('steel', tone.brass, [to - 0.05, y + 1, e], [from + 0.03, y + 1, e], 0.032, 0.032, 10); k.rod('steel', tone.steel, [to - 0.05, y + 0.52, e], [from + 0.03, y + 0.52, e], 0.018, 0.018, 8);
      for (const px of [to - 0.05, (from + to) / 2, from + 0.03]) k.rod('steel', tone.steel, [px, y - 0.02, e], [px, y + 1, e], 0.02, 0.02, 8);
    }
    // The drive itself closes the side of the drum, on its own bracket between two legs: one low bar is enough there.
    k.box('steel', tone.slate, [(w.x - 0.12 + from + 0.05) / 2, y - 0.05, z], [from + 0.17 - w.x, 0.08, 0.24], { bevel: 0.01 });
    k.rod('steel', tone.steel, [from + 0.03, y + 0.52, z - half + 0.03], [from + 0.03, y + 0.52, z + half - 0.03], 0.018, 0.018, 8);
    for (let i = 1; i < n; i += 3) lamp(k, tone.amber, 0.3 + 1.8 * power, [x - i * run + 0.006, (i + 1) * rise - 0.055, z], [0.012, 0.018, 0.5]);
    // The hand drive: a post under the wheel, and its shaft that goes to the drum.
    k.rod('machine', tone.carbon, [w.x, y, z], [w.x, y + 0.07, z], 0.09, 0.09, 18); k.rod('paint', tone.cobalt, [w.x, y + 0.07, z], [w.x, w.y - 0.03, z], 0.06, 0.05, 14);
    k.rod('steel', tone.brass, [w.x, y + 0.34, z], [MOUNT.x + 0.755, y + 0.34, z], 0.035, 0.035, 10);
  });
}

const D = bowl([...DISH.c] as V3, DISH.yaw, DISH.el, DISH.f), PIN = at(D, 0, 0, DISH.pin);
/** The same bowl, counted from its pin: what tilts is built there. */
const TILTED: Bowl = { ...D, c: add(D.c, PIN, -1) };

/** The turntable and the two cheeks of the fork, in metres from the middle of the ring. */
export function fork(level: number): Kit {
  const k = new Kit(), up = (y: number) => m(y - MOUNT.from), half = Math.SQRT1_2, place = (side: number, y: number, ahead: number): V3 => [m((side + ahead) * half), up(y), m((ahead - side) * half)], turn: V3 = [0, Math.PI / 4, 0];
  k.part('mount', () => {
    k.rod('machine', tone.carbon, [0, up(0.355), 0], [0, up(0.373), 0], m(0.112), m(0.112), 48); k.rod('panel', tone.pearl, [0, up(0.373), 0], [0, up(0.387), 0], m(0.115), m(0.106), 48);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; k.rod('steel', tone.carbon, [1.46 * Math.cos(a), up(0.387) - 0.02, 1.46 * Math.sin(a)], [1.46 * Math.cos(a), up(0.387) + 0.035, 1.46 * Math.sin(a)], 0.035, 0.035, 6); }
    for (const s of [-1, 1]) {
      k.box('paint', tone.cobalt, place(s * 0.095, 0.425, -0.081), [m(0.022), m(0.101), m(0.038)], { rot: turn, bevel: 0.05 });
      // A gusset on the outer side, bolted to the turntable.
      k.box('paint', tone.cobalt, place(s * 0.093, 0.396, -0.081), [m(0.036), m(0.016), m(0.06)], { rot: turn, bevel: 0.03 });
      k.rod('steel', tone.brass, add(PIN, D.u, s * m(0.106)), add(PIN, D.u, s * m(0.118)), m(0.026), m(0.026), 32);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, o = add(add(add(PIN, D.u, s * m(0.118)), D.v, m(0.019) * Math.cos(a)), D.n, m(0.019) * Math.sin(a)); k.rod('steel', tone.carbon, o, add(o, D.u, s * 0.035), 0.03, 0.03, 6); }
      if (level > 1) k.box('panel', tone.pearl, place(s * 0.116, 0.42, -0.07), [m(0.02), m(0.05), m(0.045)], { rot: turn, bevel: 0.03 });
      k.rod('steel', tone.steel, add(PIN, D.u, s * m(0.083)), add(PIN, D.u, s * m(0.11)), m(0.014), m(0.014), 18);
    }
  });
  return k;
}
/** Everything that tilts on the pin, in metres from it. `gone`: one petal has been taken down. */
export function tilting(level: number, power: number, gone: boolean): Kit {
  const k = new Kit(), B = TILTED, tilt = angles(B), thick = m(0.008);
  k.part('mount', () => {
    for (const s of [-1, 1]) k.rod('steel', tone.slate, add([0, 0, 0], B.u, s * m(0.044)), add([0, 0, 0], B.u, s * m(0.083)), m(0.018), m(0.018), 20);
    k.rod('steel', tone.slate, at(B, 0, 0, m(-0.058)), at(B, 0, 0, m(-0.122)), m(0.029), m(0.029), 20);
    k.box('machine', tone.carbon, at(B, 0, 0, m(-0.134)), [m(0.115), m(0.03), m(0.063)], { rot: tilt, bevel: 0.05 });
    drum(k, 'machine', tone.carbon, B, m(-0.045), m(0.06), m(0.08), m(0.08), 32);
    drum(k, 'paint', tone.frost, B, m(0.0025), m(0.09), m(0.012), m(0.09), 40);
    petals(k, B, m(0.085), m(0.175), 10, tone.frost, thick, { rows: 3, cols: 3 });
    petals(k, B, m(0.175), m(0.27), 16, tone.pearl, thick, { rows: 3, cols: 3 });
    petals(k, B, m(0.27), m(0.36), 20, tone.pearl, thick, { gone: gone ? LOST : -1, rows: 3, cols: 3 });
    hoop(k, B, m(0.175), 10, tone.carbon, m(0.0035), m(0.175) ** 2 / B.f + 0.03); hoop(k, B, m(0.27), 16, tone.carbon, m(0.0035), m(0.27) ** 2 / B.f + 0.03); hoop(k, B, m(0.36), 20, tone.brass, m(0.006));
    // Behind the mirror: struts of the model, then the ribs that carry the plates and two hoops.
    for (let i = 0; i < 8; i++) { const q = ((i + 0.5) / 8) * TAU; k.rod('steel', tone.slate, at(B, m(0.05), q, m(-0.07)), at(B, m(0.31), q, m(0.094)), m(0.006), m(0.004), 10); }
    for (let i = 0; i < 20; i++) for (let j = 0; j < 3; j++) { const q = ((i + 0.5) / 20) * TAU, r = (n: number) => m(0.09 + 0.088 * n); k.rod('steel', tone.slate, on(B, r(j), q, -thick - 0.05), on(B, r(j + 1), q, -thick - 0.05), 0.05, 0.05, 6); }
    for (const r of [0.22, 0.315]) hoop(k, B, m(r), 20, tone.slate, 0.045, m(r) ** 2 / B.f - thick - 0.08);
    if (level > 1) {
      hoop(k, B, m(0.2), 8, tone.steel, m(0.004), m(0.02));
      for (const s of [-1, 1]) k.rod('paint', tone.mint, at(B, s * m(0.048), 0, m(0.212)), at(B, s * m(0.048), 0, m(0.25)), m(0.009), m(0.009), 16);
    }
    // The laced tripod and the receiver at the focus.
    for (let i = 0; i < 3; i++) {
      const q = TAU / 4 + (i * TAU) / 3, ends = [-1, 1].map((s) => [at(B, m(0.27), q + s * 0.06, m(0.083)), at(B, m(0.04), q + s * 0.2, m(0.225))] as const);
      for (const [a, b] of ends) { k.rod('paint', tone.frost, a, b, m(0.004), m(0.003), 12); k.box('steel', tone.steel, a, [0.22, 0.22, 0.1], { rot: tilt, bevel: 0.02 }); }
      for (let j = 0; j < 6; j++) { const t = 0.08 + j * 0.15, [p, r] = j % 2 ? [ends[1]!, ends[0]!] : [ends[0]!, ends[1]!]; k.rod('steel', tone.steel, mix(p[0], p[1], t), mix(r[0], r[1], t + 0.15), m(0.002), m(0.002), 8); }
    }
    drum(k, 'paint', tone.frost, B, m(0.205), m(0.022), m(0.02), m(0.045)); drum(k, 'machine', tone.carbon, B, m(0.2325), m(0.036), m(0.035), m(0.036), 32); drum(k, 'steel', tone.brass, B, m(0.252), m(0.039), m(0.008), m(0.035), 32);
    for (let i = 0; i < 10; i++) { const q = (i / 10) * TAU, o = at(B, m(0.0365), q, m(0.2325)); k.box('steel', tone.brass, o, [0.09, 0.09, 0.34], { rot: tilt, bevel: 0.01 }); }
    for (const s of [-1, 1]) k.box('steel', tone.steel, at(B, s * m(0.031), 0, m(0.262)), [m(0.006), m(0.032), m(0.018)], { rot: tilt, bevel: 0.015 });
    drum(k, 'steel', tone.brass, B, m(0.03), m(0.026), m(0.045), m(0.014)); drum(k, 'machine', tone.carbon, B, m(0.053), m(0.0145), m(0.004), m(0.0145)); k.add('glass', 0x9fd0d8, new T.SphereGeometry(m(0.012), 18, 12).translate(...at(B, 0, 0, m(0.055))));
    if (level > 2) for (let i = 0; i < 4; i++) k.box('lamp', shine(tone.ice, 4 * power), at(B, m(0.362), (i * TAU) / 4, m(0.15)), [m(0.012), m(0.008), m(0.008)], { rot: tilt, bevel: 0 });
  });
  return k;
}
/** The receiver, that slides on its two guides to find the sharpest point. */
export function receiver(level: number, power: number): Kit {
  const k = new Kit(), B = TILTED;
  k.part('receiver', () => {
    drum(k, 'paint', tone.mint, B, m(0.269), m(0.028), m(0.014), m(0.024), 28);
    k.box('lamp', shine(level > 2 ? tone.blue : tone.amber, 3.4 * power), at(B, 0, 0, m(0.279)), [m(0.032), m(0.006), m(0.032)], { rot: angles(B), bevel: 0 });
  });
  return k;
}

const stroke = (seconds: number, period: number) => 0.5 - 0.5 * Math.cos((TAU * seconds) / period);
/** Tilt of the bowl and place of its receiver, by the cycles of the colony (`flightCycles`). */
export const pitchAt = (seconds: number) => PITCH * Math.sin((TAU * seconds) / 20);
/** The great dish: a fork that turns, a bowl that tilts in it, a receiver that slides on the bowl. */
export function greatDish(matter: Matter, level: number, power: number, gone: boolean, bearing: number) {
  const rotor = matter.mesh(fork(level), 'Great dish'), tilt = matter.mesh(tilting(level, power, gone), 'Bowl'), slide = matter.mesh(receiver(level, power), 'Receiver'), axle = new T.Vector3(...D.u), way = new T.Vector3(...D.n);
  rotor.position.set(MOUNT.x, MOUNT.deck, MOUNT.z); tilt.position.set(...PIN);
  rotor.add(tilt); tilt.add(slide);
  const pose = (seconds: number) => {
    rotor.rotation.y = bearing + seconds * TELESCOPE_TURN;
    tilt.quaternion.setFromAxisAngle(axle, pitchAt(seconds));
    slide.position.copy(way).multiplyScalar(FOCUS * stroke(seconds, 6));
  };
  pose(0);
  return { rotor, moving: [rotor, tilt, slide], pose };
}
/** Its two comparison dishes look a little to each side in turn. */
export const swingAt = (i: number, seconds: number) => SIDE_DISH.swing * (i ? 2 * stroke(seconds, 12) - 1 : Math.sin((TAU * seconds) / 14));

/** The foot of a comparison dish. */
export function sideFoot(k: Kit, i: number, power: number) {
  const { x, z } = SIDE_DISHES[i]!, y = tall;
  k.part('comparison dish ' + (i + 1), () => {
    k.rod('concrete', tone.slate, [x, 0, z], [x, 0.16, z], 0.92, 0.88, 28);
    k.rod('machine', tone.carbon, [x, 0.16, z], [x, y(0.2035), z], m(0.036), m(0.02), 24);
    for (const s of [-1, 1]) { k.rod('paint', tone.brass, [x + s * m(0.051), 0.14, z], [x + s * 0.12, y(0.192), z], m(0.008), m(0.006), 12); k.rod('paint', tone.brass, [x, 0.14, z + s * m(0.051)], [x, y(0.192), z + s * 0.12], m(0.006), m(0.005), 12); }
    lamp(k, tone.ice, 2.4 * power, [x, 0.5, z + m(0.034) + 0.01], [0.12, 0.3, 0.02]);
  });
}
/** What turns on it, in metres from its bearing. */
export function sideBowl(i: number): Kit {
  const k = new Kit(), B = bowl([0, SIDE_DISH.centre - SIDE_DISH.pivot, 0], 0, SIDE_DISH.el, SIDE_DISH.f);
  k.part('comparison dish ' + (i + 1), () => {
    k.rod('steel', tone.brass, [0, 0.005, 0], [0, m(0.026), 0], m(0.021), m(0.021), 24);
    k.add('steel', tone.steel, new T.SphereGeometry(m(0.021), 20, 14).translate(...at(B, 0, 0, m(-0.022))));
    drum(k, 'machine', tone.carbon, B, m(-0.005), m(0.016), m(0.014), m(0.024), 24);
    petals(k, B, m(0.02), m(0.099), 10, tone.pearl, m(0.005), { rows: 2, cols: 1 }); hoop(k, B, m(0.099), 10, i ? tone.mint : tone.brass, m(0.004));
    for (let j = 0; j < 10; j++) { const q = ((j + 0.5) / 10) * TAU; k.rod('steel', tone.slate, on(B, m(0.02), q, -0.11), on(B, m(0.092), q, -0.11), 0.025, 0.025, 6); }
    k.rod('steel', tone.steel, B.c, at(B, 0, 0, m(0.076)), m(0.004), m(0.0025), 12); drum(k, 'steel', tone.brass, B, m(0.078), m(0.009), m(0.018), m(0.007), 16);
  });
  return k;
}

/** A petal of the rim out of its place, on a stand. `cracked`: the damaged one, otherwise the new one. */
export function loosePetal(k: Kit, x: number, z: number, cracked: boolean) {
  const B = bowl([0, 0, 0], 0, 0, DISH.f), r0 = m(0.27), r1 = m(0.36), y = 0.42 - r0, back = z - r0 ** 2 / DISH.f - 0.12;
  // Upright on its narrow side, the mirror to the viewer.
  k.add('panel', tone.pearl, petal(B, r0, r1, TAU / 4, Math.PI / 20, m(0.008)).translate(x, y, back));
  for (const s of [-1, 1]) { k.rod('steel', tone.steel, [x + s * 0.5, 0.02, z + 0.36], [x + s * 0.5, 0.42, z - 0.08], 0.03, 0.03, 8); k.rod('steel', tone.steel, [x + s * 0.5, 0.02, z - 0.46], [x + s * 0.5, 0.95, z - 0.27], 0.03, 0.03, 8); }
  k.box('steel', tone.slate, [x, 0.4, z - 0.16], [1.3, 0.05, 0.26], { bevel: 0.01 });
  if (!cracked) return;
  // The crack goes from edge to edge, in black: it does not count on a colour.
  const front = (py: number) => back + (py - y) ** 2 / DISH.f + 0.012, line: [number, number][] = [[-0.66, 0.7], [-0.28, 0.98], [-0.12, 0.8], [0.22, 1.2], [0.36, 1.05], [0.74, 1.42]], spot = ([px, py]: [number, number]): V3 => [x + px, py, front(py) + px ** 2 / DISH.f];
  for (let i = 1; i < line.length; i++) k.rod('shade', 0x07090b, spot(line[i - 1]!), spot(line[i]!), 0.024, 0.024, 6);
  k.rod('shade', 0x07090b, spot(line[3]!), spot([0.05, 1.62]), 0.018, 0.008, 6);
}

/** Every corner of a kit, moved by `place`. */
function corners(k: Kit, see: (p: T.Vector3) => void) {
  const p = new T.Vector3();
  for (const [, g] of k.geometries()) { const a = g.getAttribute('position'); for (let i = 0; i < a.count; i++) see(p.fromBufferAttribute(a, i)); g.dispose(); }
}
const parts = (level: number, pitch: number, see: (p: T.Vector3) => void) => {
  const turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(...D.u), pitch), pin = new T.Vector3(...PIN), out = new T.Vector3(...D.n).multiplyScalar(FOCUS);
  corners(fork(level), see);
  corners(tilting(level, 1, false), (p) => see(p.applyQuaternion(turn).add(pin)));
  corners(receiver(level, 1), (p) => see(p.add(out).applyQuaternion(turn).add(pin)));
};
/** Edges of the dish at rest, from the middle of its ring, as the outside model gives them. */
export function edgesOf(level: number) { const box = new T.Box3(); parts(level, 0, (p) => box.expandByPoint(p)); return box; }
/** What the dish passes through, whatever its bearing and its tilt: how far from its axis, how low and how high. */
export function sweepOf(level: number) {
  let radius = 0, low = Infinity, high = -Infinity;
  for (const pitch of [-PITCH, 0, PITCH]) parts(level, pitch, (p) => { radius = Math.max(radius, Math.hypot(p.x, p.z)); if (p.y > 0.5) low = Math.min(low, Math.hypot(p.x, p.z) > MOUNT.top ? MOUNT.deck + p.y : Infinity); high = Math.max(high, MOUNT.deck + p.y); });
  return { radius, low, high };
}
/** The same for a comparison dish, that only turns. */
export function sideEdges() {
  let radius = 0, high = 0;
  corners(sideBowl(0), (p) => { radius = Math.max(radius, Math.hypot(p.x, p.z)); high = Math.max(high, SIDE_DISH.pivot + p.y); });
  return { radius, high };
}
