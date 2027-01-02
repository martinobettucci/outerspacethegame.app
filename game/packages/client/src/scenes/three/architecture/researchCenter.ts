/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { beat, slide } from './factoryCycles';
import { up } from './motionPlan';
import { study } from './stationCycles';
import { ProductionLine } from './stroke';
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(level: number, a: Kit) {
  const line = new ProductionLine(a, level);
  const P = paint;
  const FLOOR = 0.08,
    BACK = Math.PI * 1.25,
    FRONT = Math.PI / 4,
    STEP = 0.305;
  // Polar placement: local x = tangent (offset s), local z = radially outward.
  const at = (t: number, r: number, y: number, s = 0): V => [
    Math.cos(t) * r + Math.sin(t) * s,
    y,
    Math.sin(t) * r - Math.cos(t) * s,
  ];
  const yaw = (t: number): V => [0, Math.PI / 2 - t, 0];
  const wallH = (k: number): number => 0.33 - 0.16 * (k / 6) ** 2;

  // Crescent: concrete segments sweeping down from the back to the open arms
  for (let k = -6; k <= 6; k++) {
    const t = BACK + k * STEP,
      h = wallH(k),
      e = yaw(t),
      n = Math.abs(k);
    a.box(P.pearl, at(t, 0.375, FLOOR + h / 2), [0.112, h, 0.07], e);
    a.box(P.slate, at(t, 0.375, FLOOR + 0.0225), [0.114, 0.045, 0.084], e);
    a.box(P.brass, at(t, 0.375, FLOOR + h + 0.005), [0.106, 0.01, 0.076], e);
    a.lamp(P.amber, at(t, 0.339, FLOOR + h * 0.58, n % 2 ? 0.018 : -0.018), [0.011, h * 0.6, 0.006], e);
    if (n >= 5) a.lamp(P.amber, at(t, 0.411, FLOOR + h * 0.58), [0.011, h * 0.55, 0.006], e);
    if (k < 6) {
      const tf = t + STEP / 2,
        hf = wallH(k + 0.5) + 0.015;
      a.box(P.frost, at(tf, 0.38, FLOOR + hf / 2), [0.018, hf, 0.1], yaw(tf));
    }
    if (n <= 3) {
      // glazed inner cloister
      a.box(P.glass, at(t, 0.3, 0.105), [0.08, 0.05, 0.06], e);
      a.box(P.pearl, at(t, 0.3, 0.135), [0.092, 0.01, 0.075], e);
    }
  }
  for (const s of [-1, 1]) {
    // arm-end pylons
    const t = BACK + s * 6.62 * STEP,
      e = yaw(t);
    a.box(P.carbon, at(t, 0.375, FLOOR + 0.095), [0.035, 0.19, 0.09], e);
    a.box(P.brass, at(t, 0.375, FLOOR + 0.195), [0.042, 0.01, 0.098], e);
    a.lamp(P.amber, at(t, 0.375, FLOOR + 0.11, -s * 0.018), [0.005, 0.12, 0.014], e);
  }

  // Podium and levitation emitter
  a.drum(P.carbon, [0, 0.11, 0], 0.19, 0.06, 0.19, 8);
  // @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 — its beam carries the pyramid from the start.
  a.as('member', () => {
    a.drum(P.pearl, [0, 0.1575, 0], 0.15, 0.035, 0.145, 8);
    a.drum(P.brass, [0, 0.1825, 0], 0.08, 0.015, 0.072, 24);
    a.lamp(P.amber, [0, 0.193, 0], [0.05, 0.006, 0.05]);
    a.lamp(P.ice, [0, 0.2425, 0], [0.005, 0.085, 0.005]);
  });
  a.beam(P.brass, [0, 0.325, 0], [0, 0.285, 0], 0.02, 0.004);

  // Floating inverted pyramid: half-width grows 0.4 per unit of height
  const half = (y: number): number => 0.02 + 0.4 * (y - 0.32),
    tilt = Math.atan(0.4);
  [P.brass, P.carbon, P.pearl, P.carbon, P.pearl].forEach((color, i) => {
    const y0 = 0.32 + 0.08 * i,
      y1 = y0 + 0.07,
      w = 2 * (half(y1) - 0.004);
    a.drum(color, [0, (y0 + y1) / 2, 0], half(y0) * Math.SQRT2, 0.07, half(y1) * Math.SQRT2, 4, [
      0,
      Math.PI / 4,
      0,
    ]);
    if (i < 4) a.lamp(P.amber, [0, y1 + 0.005, 0], [w, 0.012, w]);
  });
  a.box(P.brass, [0, 0.716, 0], [0.364, 0.012, 0.364]);
  a.box(P.carbon, [0, 0.725, 0], [0.335, 0.01, 0.335]);
  a.box(P.glass, [0, 0.735, 0], [0.12, 0.012, 0.12]);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const lo = half(0.32),
        hi = half(0.71);
      a.beam(P.brass, [x * lo, 0.32, z * lo], [x * hi, 0.71, z * hi], 0.004, 0.006);
      a.beam(P.steel, [x * 0.09, 0.17, z * 0.09], [x * 0.05, 0.24, z * 0.05], 0.013, 0.005);
      a.box(P.slate, [x * 0.13, 0.7415, z * 0.13], [0.042, 0.023, 0.042]);
    }
  // Panes lie flush on the sloped +Z and +X faces
  const pane = (lit: boolean, color: number, u: number, y: number, w: number, h: number) => {
    const d = half(y) + 0.001;
    const put = (c: V, s: V, e: V) => (lit ? a.lamp(color, c, s, e) : a.box(color, c, s, e));
    put([u, y, d], [w, h, 0.006], [tilt, 0, 0]);
    put([d, y, u], [0.006, h, w], [0, 0, -tilt]);
  };
  for (const u of [-1, 0, 1]) {
    pane(true, P.amber, u * 0.045, 0.515, 0.007, 0.05);
    pane(true, P.amber, u * 0.09, 0.675, 0.009, 0.052);
  }
  pane(false, P.glass, 0, 0.595, 0.2, 0.042);

  // Two thin bands follow the slope just outside the panes. The centre
  // support and its light stay independent of these moving reflections.
  const y0 = .403, d0 = half(y0) + .011;
  for (const axis of [0, 2] as const) {
    const path = (u: number): V => axis === 0 ? [.11 * u, .275 * u, 0] : [0, .275 * u, .11 * u];
    slide(line, 'pane-' + axis, path(0), path(1), pose => path(study.scan(beat(pose))), () => {
      if (axis === 0) a.lamp(P.blue, [d0, y0, 0], [.004, .011, .081], [0, 0, -tilt]);
      else a.lamp(P.blue, [0, y0, d0], [.081, .011, .004], [tilt, 0, 0]);
    });
  }

  // Ceremonial stair, widening toward the viewer
  for (let i = 0; i < 10; i++) {
    const r = 0.425 - 0.03 * i,
      h = 0.0093 * (i + 1),
      w = 0.2 - 0.007 * i;
    a.box(i % 2 ? P.frost : P.pearl, at(FRONT, r, FLOOR + h / 2), [w, h, 0.034], yaw(FRONT));
    if (i % 2)
      a.lamp(P.amber, at(FRONT, r + 0.0175, FLOOR + h - 0.004), [w * 0.8, 0.003, 0.003], yaw(FRONT));
  }
  for (const s of [-1, 1]) {
    a.box(P.carbon, at(FRONT, 0.42, 0.115, s * 0.125), [0.03, 0.07, 0.05], yaw(FRONT));
    a.lamp(P.amber, at(FRONT, 0.42, 0.153, s * 0.125), [0.018, 0.006, 0.034], yaw(FRONT));
    a.beam(P.brass, at(FRONT, 0.42, 0.145, s * 0.125), at(FRONT, 0.155, 0.178, s * 0.07), 0.005);
  }

  if (level >= 2) {
    const reach = at(FRONT, .051, 0);
    for (const s of [-1, 1]) a.box(P.steel, at(BACK, .306, .443, s * .042), [.008, .016, .112], yaw(BACK));
    slide(line, 'file', [0, 0, 0], reach, pose => at(FRONT, .051 * study.file(beat(pose)), 0), () => {
      a.box(P.brass, at(BACK, .328, .447), [.073, .027, .054], yaw(BACK));
      a.lamp(P.ice, at(BACK, .3, .447), [.045, .008, .002], yaw(BACK));
    });
    for (let k = -3; k <= 3; k++) {
      // set-back upper archive tier
      const t = BACK + k * STEP,
        y = FLOOR + wallH(k) + 0.01,
        e = yaw(t);
      a.box(P.pearl, at(t, 0.385, y + 0.05), [0.104, 0.1, 0.05], e);
      a.box(P.carbon, at(t, 0.385, y + 0.105), [0.11, 0.01, 0.058], e);
      a.lamp(P.amber, at(t, 0.359, y + 0.072), [0.074, 0.011, 0.006], e);
    }
    for (const s of [-1, 1]) {
      const t = BACK + s * 3 * STEP,
        e = yaw(t); // tapered cantilever walkway
      a.box(P.pearl, at(t, 0.215, 0.39), [0.045, 0.01, 0.29], e);
      a.beam(P.brass, at(t, 0.345, 0.345), at(t, 0.09, 0.383), 0.011, 0.004);
      a.lamp(P.amber, at(t, 0.215, 0.396), [0.005, 0.003, 0.25], e);
      a.box(P.carbon, at(t, 0.07, 0.398), [0.056, 0.042, 0.022], e);
      for (const q of [-0.02, 0.02]) {
        a.beam(P.steel, at(t, 0.355, 0.418, q), at(t, 0.08, 0.418, q), 0.002);
        for (const r of [0.16, 0.27]) a.beam(P.steel, at(t, r, 0.394, q), at(t, r, 0.418, q), 0.002);
      }
      const p = at(BACK + s * 4.6 * STEP, 0.265, 0.135); // teal cryo-lab rotunda
      a.drum(P.carbon, [p[0], 0.09, p[2]], 0.048, 0.02, 0.048, 20);
      a.drum(P.glass, p, 0.04, 0.07, 0.04, 20);
      a.drum(P.pearl, [p[0], 0.176, p[2]], 0.046, 0.012, 0.042, 20);
      a.ball(P.brass, [p[0], 0.182, p[2]], [0.026, 0.016, 0.026]);
      a.lamp(P.amber, [p[0] + 0.0283, 0.135, p[2] + 0.0283], [0.012, 0.045, 0.006], yaw(FRONT));
    }
  }

  if (level >= 3) {
    for (let k = -2; k <= 2; k++) {
      // rear monoliths
      const t = BACK + k * STEP,
        top = 0.68 - 0.04 * Math.abs(k),
        e = yaw(t);
      a.box(P.carbon, at(t, 0.432, (FLOOR + top) / 2), [0.03, top - FLOOR, 0.04], e);
      a.lamp(P.amber, at(t, 0.4115, top - 0.06), [0.008, 0.08, 0.005], e);
    }
    // Lantern hall crowning the pyramid
    a.box(P.glass, [0, 0.76, 0], [0.15, 0.06, 0.15]);
    a.lamp(P.amber, [0, 0.752, 0], [0.155, 0.008, 0.155]);
    a.box(P.pearl, [0, 0.797, 0], [0.18, 0.014, 0.18]);
    a.drum(P.brass, [0, 0.819, 0], 0.036, 0.03, 0.022, 20);
    a.beam(P.brass, [0, 0.834, 0], [0, 0.905, 0], 0.005, 0.002);
    a.lamp(P.ice, [0, 0.88, 0], [0.012, 0.012, 0.012]);
    // Bronze field arc echoing the crescent, braced to three pyramid corners
    const arc = (o: number): V => at(BACK + o, 0.27, 0.6);
    for (let i = 0; i < 10; i++) a.beam(P.brass, arc(-1.9 + 0.38 * i), arc(-1.52 + 0.38 * i), 0.006);
    for (const o of [-Math.PI / 2, 0, Math.PI / 2])
      a.beam(P.steel, at(BACK + o, half(0.6) * Math.SQRT2 - 0.004, 0.6), arc(o), 0.007, 0.004);
    for (const o of [-1.9, 1.9]) a.lamp(P.ice, arc(o), [0.014, 0.018, 0.018], yaw(BACK + o));
    line.turn('arcLight', [0, .62, 0], up, 0, 3.8, pose => 3.8 * study.scan(beat(pose)), () =>
      a.lamp(P.ice, at(BACK + 1.9, .27, .62), [.018, .012, .012], yaw(BACK + 1.9)));
  }
  return line;
}
