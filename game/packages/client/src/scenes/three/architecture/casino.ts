/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

import { cycle } from './civicMotion';
import { up } from './motionPlan';
import { ProductionLine } from './stroke';

export function build(level: number, a: Kit) {
  const line = new ProductionLine(a, level);
  const { pearl, steel, slate, carbon, black, glass, cobalt, terra, mint, amber, plasma, red, brass } =
    paint;
  const Q = Math.PI / 4,
    S = Math.SQRT1_2,
    STEP = 0.28;
  // Local frame faces the camera: x = screen right, z = toward the front corner.
  const P = (x: number, y: number, z: number): V => [(x + z) * S, y, (z - x) * S];
  const arc = (t: number, r: number, y: number, z0: number): V =>
    P(r * Math.sin(t), y, z0 + r * Math.cos(t));
  const fan = (t: number, r: number, y: number): V => arc(t, r, y, -0.5);

  // Hotel bay: black glass slab, cornice, bronze mullion and lit suites
  const bay = (
    i: number,
    y0: number,
    y1: number,
    front: number,
    w: number,
    d: number,
    rows: number,
    cap: number,
  ) => {
    const t = i * STEP,
      rot: V = [0, Q + t, 0];
    a.box(i % 2 === 0 ? black : carbon, fan(t, front - d / 2, (y0 + y1) / 2), [w, y1 - y0, d], rot);
    a.box(cap, fan(t, front - d / 2, y1 + 0.003), [w + 0.006, 0.01, d + 0.012], rot);
    a.beam(brass, fan(t, front + 0.007, y0), fan(t, front + 0.007, y1), 0.003);
    for (let k = 0; k < rows; k++) {
      const p = fan(t, front + 0.002, y1 - 0.03 - k * 0.04),
        size: V = [w * 0.74, 0.02, 0.006];
      if (((i + 3) * 3 + k * 5) % 4 === 0) a.box(glass, p, size, rot);
      else a.lamp(amber, p, size, rot);
    }
  };
  for (let i = -3; i <= 3; i++)
    bay(i, 0.08, 0.5 - 0.06 * Math.abs(i), 0.42, 0.118, 0.16, i === 0 ? 5 : 4, pearl);
  for (let j = -4; j <= 3; j++) {
    const t = (j + 0.5) * STEP,
      m = Math.abs(j + 0.5) - 0.5;
    a.beam(brass, fan(t, 0.43, 0.08), fan(t, 0.436, 0.53 - 0.06 * m), 0.009, 0.005);
  }

  // Curved portico and gaming hall
  a.drum(carbon, P(0, 0.09, 0.1), 0.29, 0.02, 0.285, 48);
  a.drum(pearl, P(0, 0.105, 0.1), 0.275, 0.01, 0.272, 48);
  a.drum(glass, P(0, 0.155, 0.1), 0.22, 0.09, 0.22, 48);
  a.drum(pearl, P(0, 0.205, 0.1), 0.27, 0.016, 0.265, 48);
  a.drum(brass, P(0, 0.201, 0.1), 0.275, 0.006, 0.275, 48);
  a.drum(slate, P(0, 0.215, 0.1), 0.25, 0.006, 0.25, 48);
  a.drum(cobalt, P(0, 0.24, 0.1), 0.14, 0.044, 0.13, 40);
  for (let k = -4; k <= 4; k++)
    a.beam(pearl, arc(k * 0.33, 0.25, 0.108, 0.1), arc(k * 0.33, 0.25, 0.2, 0.1), 0.007, 0.011);
  for (let k = -4; k <= 3; k++) {
    const t = (k + 0.5) * 0.33;
    a.lamp(amber, arc(t, 0.222, 0.145, 0.1), [0.05, 0.045, 0.006], [0, Q + t, 0]);
  }

  // Roulette roundel, leaning back to face the camera
  const tilt = 1,
    sn = Math.sin(tilt),
    cs = Math.cos(tilt),
    face: V = [0, -Q, -tilt];
  const W = (r: number, t: number, h: number): V =>
    P(r * Math.cos(t), 0.325 + h * cs + r * Math.sin(t) * sn, 0.2 + h * sn - r * Math.sin(t) * cs);
  a.drum(brass, W(0, 0, 0), 0.105, 0.024, 0.102, 48, face);
  a.drum(pearl, W(0, 0, 0.012), 0.09, 0.008, 0.09, 48, face);
  for (let k = 0; k < 8; k++) a.lamp(amber, W(.097, k * Q, .013), [.009,.006,.009], face);
  // Only the inset turns. Its normal follows the incline of the sign.
  line.turn('roundel', W(0,0,0), P(0,cs,sn), -Math.PI, Math.PI, q => cycle(q.time,15), () => {
    a.drum(brass, W(0,0,.03), .042,.026,.012,24,face);
    a.ball(brass, W(0,0,.046), [.012,.012,.012]);
    a.drum(carbon, W(0,0,.019), .087,.004,.087,32,face);
    for (let k = 0; k < 16; k++) {
      const t = k * Math.PI / 8;
      a.beam(k === 0 ? mint : k % 2 ? terra : black, W(.047,t,.027), W(.084,t,.027), .005,.009);
    }
  });
  for (const s of [-1, 1]) a.beam(steel, P(s * 0.06, 0.215, 0.09), W(s * 0.06, 0, -0.01), 0.007, 0.005);

  // Carpeted arrival steps and boulevard lanterns
  for (let k = 0; k < 2; k++) {
    const top = 0.102 - k * 0.01,
      z = 0.385 + k * 0.025;
    a.box(pearl, P(0, (top + 0.08) / 2, z), [0.16, top - 0.08, 0.03], [0, Q, 0]);
    a.box(terra, P(0, top + 0.001, z), [0.05, 0.003, 0.031], [0, Q, 0]);
  }
  a.box(terra, P(0, 0.086, 0.495), [0.05, 0.004, 0.14], [0, Q, 0]);
  for (const x of [-0.07, 0.07])
    for (const z of [0.46, 0.54]) {
      a.beam(brass, P(x, 0.08, z), P(x, 0.128, z), 0.005, 0.003);
      a.lamp(amber, P(x, 0.134, z), [0.011, 0.014, 0.011], [0, Q, 0]);
    }

  // Shuttle pad; plasma is the palette's magenta accent
  const G = (x: number, y: number, z: number): V => [0.3 + x, y, -0.3 + z];
  a.drum(slate, G(0, 0.13, 0), 0.04, 0.1, 0.07, 24);
  a.drum(pearl, G(0, 0.187, 0), 0.134, 0.014, 0.14, 40);
  a.drum(black, G(0, 0.195, 0), 0.12, 0.006, 0.12, 40);
  a.box(brass, G(0, 0.199, 0), [0.16, 0.002, 0.008]);
  a.box(brass, G(0, 0.199, 0), [0.008, 0.0024, 0.16]);
  for (let k = 0; k < 8; k++) {
    const t = k * Q;
    a.lamp(plasma, G(0.13 * Math.sin(t), 0.196, 0.13 * Math.cos(t)), [0.034, 0.008, 0.008], [0, t, 0]);
  }
  for (let k = -1; k <= 1; k++) {
    const x = Math.sin(Q + k),
      z = Math.cos(Q + k);
    a.beam(steel, G(x * 0.05, 0.085, z * 0.05), G(x * 0.115, 0.182, z * 0.115), 0.008, 0.005);
  }
  a.box(pearl, P(0.27, 0.203, 0.035), [0.07, 0.01, 0.05], [0, Q, 0]);

  if (level >= 2) {
    // Second fan setback
    for (let i = -2; i <= 2; i++) {
      const n = Math.abs(i);
      bay(i, 0.5 - 0.06 * n, 0.67 - 0.095 * n, 0.395, 0.096, 0.12, n === 2 ? 2 : 3, brass);
    }
    for (let j = -3; j <= 2; j++) {
      const t = (j + 0.5) * STEP,
        m = Math.abs(j + 0.5) - 0.5;
      a.beam(brass, fan(t, 0.4, 0.49 - 0.06 * m), fan(t, 0.408, 0.7 - 0.095 * m), 0.007, 0.003);
    }
    // Belle Époque winter garden
    const D = (t: number, r: number, y: number): V => [-0.3 + r * Math.sin(t), y, 0.3 + r * Math.cos(t)];
    a.drum(pearl, D(0, 0, 0.1), 0.12, 0.04, 0.115, 40);
    a.drum(glass, D(0, 0, 0.145), 0.105, 0.05, 0.105, 40);
    a.drum(brass, D(0, 0, 0.172), 0.112, 0.008, 0.108, 40);
    a.ball(glass, D(0, 0, 0.174), [0.1, 0.09, 0.1]);
    a.beam(brass, D(0, 0, 0.26), D(0, 0, 0.31), 0.007, 0.001);
    a.box(glass, P(-0.267, 0.14, 0.035), [0.12, 0.05, 0.06], [0, Q, 0]);
    for (let k = 0; k < 4; k++) {
      const t = Q + (k - 1.5) * 0.7;
      const rib = (j: number): V =>
        D(t, 0.103 * Math.cos((j * Math.PI) / 6), 0.174 + 0.093 * Math.sin((j * Math.PI) / 6));
      for (let j = 0; j < 3; j++) a.beam(brass, rib(j), rib(j + 1), 0.004, 0.003);
      a.lamp(amber, D(t, 0.106, 0.145), [0.036, 0.032, 0.005], [0, t, 0]);
    }
    // Docked luxury shuttle, nose toward +X
    const H = (x: number, y: number, z: number): V => G(x, 0.24 + y, z);
    a.ball(pearl, H(0, 0, 0), [0.085, 0.02, 0.028]);
    a.ball(black, H(0, -0.008, 0), [0.07, 0.014, 0.032]);
    a.ball(glass, H(0.04, 0.011, 0), [0.027, 0.013, 0.017]);
    a.box(brass, H(-0.06, 0.027, 0), [0.035, 0.032, 0.004], [0, 0, -0.35]);
    a.beam(steel, H(0.045, -0.012, 0), H(0.05, -0.041, 0), 0.004, 0.003);
    for (const s of [-1, 1]) {
      a.box(pearl, H(-0.025, 0, s * 0.045), [0.05, 0.005, 0.07], [0, -s * 0.35, 0]);
      a.drum(slate, H(-0.035, 0, s * 0.08), 0.011, 0.06, 0.008, 16, [0, 0, Math.PI / 2]);
      a.lamp(plasma, H(-0.035, 0.011, s * 0.08), [0.045, 0.004, 0.006]);
      a.beam(steel, H(-0.02, -0.012, s * 0.028), H(-0.025, -0.041, s * 0.042), 0.004, 0.003);
    }
  }

  if (level >= 3) {
    // Penthouse setback, sunburst crown and rooftop plant
    for (let i = -1; i <= 1; i++) {
      const n = Math.abs(i);
      bay(i, 0.67 - 0.095 * n, 0.8 - 0.135 * n, 0.37, 0.072, 0.08, 2 - n, brass);
    }
    a.drum(brass, P(0, 0.822, -0.126), 0.03, 0.016, 0.027, 32, [0, -Q, -Math.PI / 2]);
    a.lamp(amber, P(0, 0.822, -0.117), [0.024, 0.024, 0.006], [0, Q, 0]);
    for (let k = -3; k <= 3; k++) {
      const t = k * 0.38,
        r = 0.08 - 0.008 * Math.abs(k);
      a.beam(
        k % 2 === 0 ? brass : pearl,
        P(0.024 * Math.sin(t), 0.822 + 0.024 * Math.cos(t), -0.128),
        P(r * Math.sin(t), 0.822 + r * Math.cos(t), -0.128),
        0.006,
        0.002,
      );
    }
    a.lamp(red, P(0, 0.905, -0.128), [0.008, 0.008, 0.008], [0, Q, 0]);
    for (const s of [-1, 1]) {
      a.drum(steel, fan(s * 3 * STEP, 0.34, 0.338), 0.024, 0.026, 0.018, 20);
      const c = fan(s * 3 * STEP, .34, .357);
      line.turn('roofFan/' + s, c, up, -Math.PI, Math.PI, q => s * cycle(q.time, 10 / 9), () => {
        a.beam(brass, [c[0],.351,c[2]], [c[0],.43,c[2]], .004,.0015);
        for (const t of [0,Q*2]) a.box(pearl, c, [.042,.006,.009], [0,t,0]);
      });
    }
  }
  return line;
}
