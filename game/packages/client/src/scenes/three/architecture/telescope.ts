/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

import { orderPanel } from './flightPanel';
import { flightCycles as drive, PointingMount } from './flightCycles';
import { up } from './motionPlan';
import type { ProductionLine } from './stroke';

interface Frame {
  c: V;
  u: V;
  v: V;
  n: V;
  f: number;
} // origin, right, up, boresight, 4 x focal length

/** Turn of the dish in radians a second, on the colony and inside the building. */
export const TELESCOPE_TURN = 0.17;

const M = paint;
const TAU = Math.PI * 2;
const add = (p: V, q: V, k = 1): V => [p[0] + q[0] * k, p[1] + q[1] * k, p[2] + q[2] * k];
const mix = (p: V, q: V, t: number): V => add(p, add(q, p, -1), t);
const cross = (p: V, q: V): V => [
  p[1] * q[2] - p[2] * q[1],
  p[2] * q[0] - p[0] * q[2],
  p[0] * q[1] - p[1] * q[0],
];
// Intrinsic XYZ Euler (three.js default) taking local Y and Z onto the given orthonormal axes.
const rot = (y: V, z: V): V => [
  Math.atan2(-z[1], z[2]),
  Math.asin(Math.max(-1, Math.min(1, z[0]))),
  Math.atan2(-y[0], cross(y, z)[0]),
];
const frame = (c: V, yaw: number, el: number, f: number): Frame => {
  const s = Math.sin(yaw),
    k = Math.cos(yaw),
    S = Math.sin(el),
    C = Math.cos(el);
  return { c, u: [k, 0, -s], v: [-S * s, C, -S * k], n: [C * s, S, C * k], f };
};
const at = (F: Frame, r: number, q: number, h: number): V =>
  add(add(add(F.c, F.u, r * Math.cos(q)), F.v, r * Math.sin(q)), F.n, h);
const axial = (F: Frame): V => rot(F.n, [-F.v[0], -F.v[1], -F.v[2]]);

function petals(
  a: Kit,
  F: Frame,
  r0: number,
  r1: number,
  count: number,
  color: number,
  thick: number,
): void {
  for (let i = 0; i < count; i++) {
    const q = (i / count) * TAU,
      p = at(F, r0, q, (r0 * r0) / F.f),
      e = at(F, r1, q, (r1 * r1) / F.f);
    const d = add(e, p, -1),
      len = Math.hypot(d[0], d[1], d[2]),
      z: V = [d[0] / len, d[1] / len, d[2] / len];
    const y = cross(z, add(at({ ...F, c: [0, 0, 0] }, 1, q + TAU / 4, 0), [0, 0, 0]));
    a.box(
      color,
      add(mix(p, e, 0.5), y, -thick / 2),
      [2 * r1 * Math.tan(Math.PI / count) * 0.985, thick, len],
      rot(y, z),
    );
  }
}
function hoop(
  a: Kit,
  F: Frame,
  r: number,
  count: number,
  color: number,
  radius: number,
  h = (r * r) / F.f,
): void {
  const R = r / Math.cos(Math.PI / count);
  for (let i = 0; i < count; i++)
    a.beam(color, at(F, R, ((i - 0.5) / count) * TAU, h), at(F, R, ((i + 0.5) / count) * TAU, h), radius);
}
function sideDish(line: PointingMount, x: number, z: number, yaw: number, weather: boolean) {
  const a = line.kit, F = frame([x,.251,z], yaw, .75, .32);
  a.drum(M.slate, [x,.144,z], .042,.12,.02,12);
  for (const sign of [-1,1]) a.beam(M.ochre, [x+.051*sign,.084,z], [x,.192,z], .008);
  line.turn(weather ? 'weatherBowl' : 'scanBowl', [x,.204,z], up, -.48,.48,
    q => .48 * (weather ? Math.sin(drive.weather(q)) : 2*drive.scan(q)-1), () => {
      a.drum(M.brass, [x,.218,z], .021,.028,.021,12);
      a.ball(M.steel, at(F, 0, 0, -.022), [.021,.021,.021]);
      a.drum(M.carbon, at(F,0,0,-.005), .016,.014,.024,12,axial(F));
      petals(a,F,.02,.099,10,M.pearl,.005);
      hoop(a,F,.099,10,weather ? M.ochre : M.mint,.004);
      a.beam(M.steel,F.c,at(F,0,0,.076),.004,.0025);
      a.ball(M.brass,at(F,0,0,.078),[.009,.009,.009]);
    });
}

export function build(level: number, a: Kit, rotor = a) {
  const line = new PointingMount(level, a, rotor, drive.sky);
  // Triangulated concrete pedestal around the azimuth-drive core
  const node = (i: number, r: number, y: number): V => [
    r * Math.cos((i * TAU) / 6),
    y,
    r * Math.sin((i * TAU) / 6),
  ];
  for (let i = 0; i < 6; i++) {
    a.drum(M.slate, node(i, 0.17, 0.095), 0.03, 0.03, 0.024, 8);
    a.beam(M.frost, node(i, 0.17, 0.105), node(i + 0.5, 0.095, 0.33), 0.015, 0.011);
    a.beam(M.frost, node(i + 1, 0.17, 0.105), node(i + 0.5, 0.095, 0.33), 0.015, 0.011);
    a.beam(M.steel, node(i, 0.17, 0.1), node(i + 1, 0.17, 0.1), 0.007);
  }
  a.drum(M.carbon, [0, 0.2025, 0], 0.06, 0.245, 0.045, 16);
  a.drum(M.pearl, [0, 0.336, 0], 0.104, 0.026, 0.115, 24);
  a.drum(M.brass, [0, 0.351, 0], 0.118, 0.007, 0.118, 32);
  // Service stairs and landing
  for (let i = 0; i < 7; i++)
    a.box(M.steel, [0.405 - i * 0.032, 0.09 + i * 0.019, 0], [0.034, 0.007, 0.075]);
  a.box(M.slate, [0.158, 0.222, 0], [0.09, 0.01, 0.095]);
  for (const z of [-0.04, 0.04]) {
    a.beam(M.carbon, [0.425, 0.087, z], [0.2, 0.218, z], 0.005);
    a.beam(M.brass, [0.425, 0.132, z], [0.2, 0.263, z], 0.003);
    a.beam(M.steel, [0.405, 0.099, z], [0.405, 0.144, z], 0.0025);
    a.beam(M.steel, [0.213, 0.21, z], [0.213, 0.255, z], 0.0025);
  }
  // Control shed
  a.box(M.carbon, [-0.05, 0.0875, 0.33], [0.27, 0.015, 0.16]);
  a.box(M.pearl, [-0.05, 0.135, 0.33], [0.26, 0.08, 0.15]);
  a.box(M.slate, [-0.05, 0.181, 0.33], [0.28, 0.012, 0.17]);
  a.lamp(M.amber, [-0.09, 0.14, 0.406], [0.13, 0.028, 0.004]);
  a.box(M.glass, [0.081, 0.14, 0.33], [0.005, 0.035, 0.09]);
  a.box(M.joint, [0.035, 0.1275, 0.406], [0.045, 0.065, 0.006]);
  a.lamp(M.ice, [0.035, 0.167, 0.407], [0.04, 0.005, 0.008]);
  a.drum(M.brass, [0.02, 0.198, 0.31], 0.024, 0.022, 0.018, 12);
  a.beam(M.joint, [-0.05, 0.1, 0.25], [-0.03, 0.1, 0.05], 0.009);
  orderPanel(a, [-.094,.196,.396]);
  if (level >= 2) {
    // Observation cupola and first array dish
    a.box(M.glass, [-0.11, 0.205, 0.33], [0.11, 0.036, 0.09]);
    a.box(M.pearl, [-0.11, 0.227, 0.33], [0.12, 0.008, 0.1]);
    a.lamp(M.amber, [-0.11, 0.2, 0.3755], [0.08, 0.01, 0.004]);
    sideDish(line, .325, -.31, .95, true);
  }
  if (level >= 3) {
    // Second array dish, cryogenic tanks, uplink mast
    sideDish(line, -.337, .06, .6, false);
    for (const x of [.163,.276]) {
      a.drum(M.slate, [x,.094,.315], .061,.02,.061,16);
      a.drum(x < .2 ? M.pearl : M.mint, [x,.202,.315], .052,.196,.052,16);
      a.ball(M.frost, [x,.3,.315], [.052,.035,.052], false, true);
      for (const h of [.143,.265]) a.drum(M.brass, [x,h,.315], .055,.011,.055,16);
    }
    a.beam(M.steel, [-.298,.084,.368], [-.298,.489,.368], .018,.008);
    for (const y of [.29,.365,.44]) a.drum(M.ochre, [-.298,y,.368], .036,.014,.036,10);
    a.lamp(M.red, [-.298,.494,.368], [.016,.011,.016]);
  }
  buildRotor(level, line.head);
  return line;
}

function buildRotor(level: number, line: ProductionLine) {
  const a = line.kit;
  const D = frame([-0.0212, 0.54, -0.0212], Math.PI / 4, 0.838, 0.8938),
    face = axial(D),
    k = Math.SQRT1_2;
  const place = (side: number, y: number, fwd: number): V => [(side + fwd) * k, y, (fwd - side) * k];
  const yaw: V = [0, Math.PI / 4, 0],
    pivot = at(D, 0, 0, -0.075);
  line.fixed('skyFork', () => a.as('member', () => {
    a.drum(M.carbon, [0,.364,0],.112,.018,.112,32);
    a.drum(M.pearl, [0,.38,0],.115,.014,.106,32);
    for (const s of [-1,1]) {
      a.box(M.cobalt, place(s*.095,.425,-.081), [.022,.101,.038], yaw);
      a.drum(M.brass, add(pivot,D.u,s*.112),.026,.012,.026,16,rot(D.u,[0,1,0]));
      if (level >= 2) a.box(M.pearl,place(s*.116,.42,-.07),[.02,.05,.045],yaw);
    }
    for (const s of [-1,1]) a.beam(M.steel,add(pivot,D.u,s*.083),add(pivot,D.u,s*.11),.014);
  }));
  line.turn('dishPitch', pivot, D.u, -.065, .065, drive.elevation, () => {
    a.as('member', () => {
      // Short sleeves sit between the end bearings of the fork.
      for (const s of [-1,1])
        a.beam(M.slate, add(pivot,D.u,s*.044), add(pivot,D.u,s*.083), .018);
      a.beam(M.slate,at(D,0,0,-.058),at(D,0,0,-.122),.029);
      a.box(M.carbon,at(D,0,0,-.134),[.115,.03,.063],face);
      // Parabolic reflector, concentric strut rings, rear truss
      a.drum(M.carbon, at(D, 0, 0, -0.045), 0.06, 0.08, 0.08, 20, face);
      a.drum(M.frost, at(D, 0, 0, 0.0025), 0.09, 0.012, 0.09, 30, face);
    });
    petals(a, D, 0.085, 0.175, 10, M.frost, 0.008);
    petals(a, D, 0.175, 0.27, 16, M.pearl, 0.008);
    petals(a, D, 0.27, 0.36, 20, M.pearl, 0.008);
    a.as('member', () => {
      hoop(a, D, 0.175, 10, M.steel, 0.0035);
      hoop(a, D, 0.27, 16, M.steel, 0.0035);
      hoop(a, D, 0.36, 20, M.brass, 0.006);
    });
    for (let i = 0; i < 8; i++) {
      const q = ((i + 0.5) / 8) * TAU;
      a.beam(M.slate, at(D, 0.05, q, -0.07), at(D, 0.31, q, 0.094), 0.006, 0.004);
    }
    if (level >= 2) hoop(a, D, 0.2, 8, M.steel, 0.004, 0.02);
    // Laced tripod carrying the secondary receiver at prime focus
    for (let i = 0; i < 3; i++) {
      const q = TAU / 4 + (i * TAU) / 3;
      const p0 = at(D, 0.27, q - 0.06, 0.083),
        p1 = at(D, 0.04, q - 0.2, 0.225);
      const q0 = at(D, 0.27, q + 0.06, 0.083),
        q1 = at(D, 0.04, q + 0.2, 0.225);
      a.beam(M.frost, p0, p1, 0.004, 0.003);
      a.beam(M.frost, q0, q1, 0.004, 0.003);
      for (let j = 0; j < 3; j++) {
        const t = 0.08 + j * 0.28,
          odd = j % 2 === 1;
        a.beam(
          M.steel,
          odd ? mix(q0, q1, t) : mix(p0, p1, t),
          odd ? mix(p0, p1, t + 0.28) : mix(q0, q1, t + 0.28),
          0.002,
        );
      }
    }
    a.drum(M.frost, at(D,0,0,.205), .022,.02,.045,20,face);
    a.drum(M.carbon, at(D,0,0,.2325), .036,.035,.036,20,face);
    a.drum(M.brass, at(D,0,0,.252), .039,.008,.035,20,face);
    // Two flat guides bear on the opposite sides of the receiver shoe.
    for (const s of [-1,1]) a.box(M.steel, at(D,s*.031,0,.262), [.006,.032,.018], face);
    a.drum(M.brass, at(D,0,0,.03), .026,.045,.014,16,face);
    a.ball(M.glass, at(D,0,0,.055), [.012,.012,.012]);
    if (level >= 2) for (const s of [-1,1])
      a.beam(M.mint, at(D,s*.048,0,.212), at(D,s*.048,0,.25), .009);
    if (level >= 3) for (let i = 0; i < 4; i++)
      a.lamp(M.ice, at(D,.362,i*TAU/4,.15), [.012,.008,.008], face);
  });
  // The lens slides on the tilted optical axis. Its travel is bounded
  // separately so that it may stop anywhere while the mount slews.
  const reach = .004, path: V = [reach, reach, reach];
  line.move('skyFocus', { kind: 'turn', pivot, axis: D.u, low: -.065, high: .065,
    slide: { low: [0,0,0], high: path, carriedPath: D.n.map(v => v * reach) as V } }, (joint, q) => {
    const t = drive.elevation(q), v = reach * drive.focus(q);
    const c = v * Math.cos(t), s = v * Math.sin(t);
    joint.carry(pivot, D.u, t, c*D.n[0]-s*D.v[0], c*D.n[1]-s*D.v[1], c*D.n[2]-s*D.v[2]);
  }, () => {
    a.drum(M.mint, at(D,0,0,.269), .028,.014,.024,16,face);
    a.lamp(level >= 3 ? M.blue : M.amber, at(D,0,0,.279), [.032,.006,.032], face);
  });
}
