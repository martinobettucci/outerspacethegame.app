/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

const portalMat = paint;
const portalDeg = Math.PI / 180;
/** Polar point on the ring: radius, angle (radians), z. */
const portalAt = (r: number, t: number, z: number): V => [r * Math.cos(t), 0.5 + r * Math.sin(t), z];

/** Fixed yard: cradle, stator shoes, ramp, gantry, power plant. */
export function build(level: number, a: Kit): void {
  const m = portalMat,
    sides = [-1, 1],
    axial: V = [Math.PI / 2, 0, 0];
  const cable = (p: V, c: V, q: V, r: number, n: number) => {
    const at = (u: number): V => {
      const i = (1 - u) * (1 - u),
        j = 2 * u * (1 - u),
        k = u * u;
      return [
        i * p[0] + j * c[0] + k * q[0],
        i * p[1] + j * c[1] + k * q[1],
        i * p[2] + j * c[2] + k * q[2],
      ];
    };
    for (let i = 0; i < n; i++) a.beam(m.black, at(i / n), at((i + 1) / n), r);
  };

  // Ramp: s runs down the slope, h along the deck normal
  const tilt = 0.387,
    sn = Math.sin(tilt),
    cs = Math.cos(tilt),
    slope: V = [tilt, 0, 0];
  const ramp = (x: number, s: number, h: number): V => [
    x,
    0.17 - s * sn + h * cs,
    0.266 + s * cs + h * sn,
  ];
  a.box(m.steel, ramp(0, 0, 0), [0.2, 0.02, 0.4], slope);
  for (let i = 0; i < 6; i++)
    a.box(m.joint, ramp(0, -0.16 + i * 0.064, 0.012), [0.16, 0.006, 0.014], slope);
  for (const s of sides) {
    a.box(m.pearl, ramp(s * 0.108, 0, 0.008), [0.022, 0.034, 0.39], slope);
    for (const d of [-0.1, 0.1]) a.lamp(m.amber, ramp(s * 0.108, d, 0.026), [0.008, 0.005, 0.09], slope);
    for (const d of [-0.14, 0]) {
      const top = ramp(s * 0.08, d, -0.01);
      a.beam(m.carbon, [top[0], 0.08, top[2]], top, 0.011);
    }
    a.beam(m.brass, [s * 0.15, 0.1, 0.26], ramp(s * 0.11, -0.1, 0), 0.008);
    a.box(m.slate, [s * 0.136, 0.1, 0.425], [0.036, 0.04, 0.05]);
  }

  // Cradle: cheek plates clasp the rotor, which turns on four bearing rollers
  a.box(m.carbon, [0, 0.105, 0], [0.66, 0.05, 0.24]);
  for (const s of sides) {
    for (const f of sides) {
      a.box(m.carbon, [s * 0.35, 0.235, f * 0.095], [0.14, 0.31, 0.05]);
      a.box(m.slate, [s * 0.35, 0.207, f * 0.18], [0.05, 0.04, 0.264], [f * 1.056, 0, 0]);
    }
    a.box(m.pearl, [s * 0.35, 0.25, 0.126], [0.1, 0.2, 0.014]);
    a.box(m.pearl, [s * 0.427, 0.25, 0], [0.014, 0.18, 0.2]);
    a.lamp(m.amber, [s * 0.35, 0.338, 0.134], [0.07, 0.012, 0.006]);
    a.lamp(m.amber, [s * 0.4345, 0.3, 0], [0.006, 0.022, 0.12]);
    a.box(m.slate, [s * 0.158, 0.15, 0.095], [0.05, 0.07, 0.04]);
    for (const d of [25, 50])
      a.as('member', () => a.drum(m.frost, portalAt(0.374, (-90 + s * d) * portalDeg, 0), 0.02, 0.16, 0.02, 16, axial));
  }

  // Fixed stator shoes: linear-motor blocks hugging the rim
  for (const s of sides)
    for (const d of level >= 2 ? [-8, 14, 36, 58] : [-8, 14, 36]) {
      const t = (s > 0 ? d : 180 - d) * portalDeg,
        r: V = [0, 0, t];
      a.box(m.carbon, portalAt(0.3825, t, 0), [0.045, 0.125, 0.17], r);
      a.box(m.pearl, portalAt(0.412, t, 0), [0.014, 0.09, 0.13], r);
      a.box(m.brass, portalAt(0.382, t, 0.09), [0.05, 0.03, 0.012], r);
      if (level >= 3) a.lamp(m.plasma, portalAt(0.37, t, 0.087), [0.008, 0.1, 0.006], r);
    }

  // Service gantry
  a.box(m.slate, [0, 0.875, -0.2], [0.9, 0.03, 0.05]);
  a.beam(m.steel, [-0.42, 0.8, -0.2], [0.42, 0.8, -0.2], 0.01);
  for (let i = 0; i < 4; i++) {
    const x = -0.4 + i * 0.2,
      up = i % 2 === 0;
    a.beam(m.steel, [x, up ? 0.8 : 0.86, -0.2], [x + 0.2, up ? 0.86 : 0.8, -0.2], 0.007);
  }
  for (const s of sides) {
    a.box(m.carbon, [s * 0.43, 0.47, -0.2], [0.04, 0.78, 0.05]);
    a.box(m.slate, [s * 0.43, 0.12, -0.2], [0.055, 0.08, 0.09]);
    a.box(m.pearl, [s * 0.43, 0.62, -0.2], [0.046, 0.16, 0.056]);
    a.lamp(m.red, [s * 0.43, 0.896, -0.2], [0.015, 0.012, 0.015]);
  }

  // Capacitor bank and main bore cables
  a.box(m.slate, [0.32, 0.1, -0.345], [0.24, 0.04, 0.2]);
  for (const x of [0.25, 0.325, 0.4]) {
    a.drum(m.cobalt, [x, 0.2, -0.345], 0.034, 0.16, 0.034, 18);
    a.ball(m.brass, [x, 0.28, -0.345], [0.03, 0.018, 0.03]);
  }
  cable([0.25, 0.285, -0.345], [0.34, 0.68, -0.3], portalAt(0.385, 14 * portalDeg, -0.085), 0.016, 4);
  cable([0.325, 0.285, -0.345], [0.36, 0.52, -0.3], portalAt(0.385, -8 * portalDeg, -0.085), 0.016, 4);

  // Control bunker
  a.box(m.slate, [0.33, 0.115, 0.36], [0.17, 0.07, 0.13]);
  a.box(m.pearl, [0.33, 0.157, 0.36], [0.18, 0.014, 0.14]);
  a.box(m.glass, [0.32, 0.168, 0.36], [0.08, 0.012, 0.06]);
  a.lamp(m.amber, [0.33, 0.125, 0.427], [0.11, 0.018, 0.006]);
  a.lamp(m.amber, [0.417, 0.125, 0.36], [0.006, 0.018, 0.08]);
  a.beam(m.frost, [0.39, 0.16, 0.32], [0.39, 0.25, 0.32], 0.005, 0.002);

  if (level >= 2) {
    // overhead feed head and coolant accumulator
    a.box(m.pearl, [0, 0.872, 0], [0.17, 0.02, 0.1]);
    a.lamp(m.amber, [0, 0.872, 0.052], [0.11, 0.009, 0.006]);
    for (const s of sides) {
      a.box(m.steel, [s * 0.07, 0.885, -0.07], [0.022, 0.02, 0.28]);
      a.drum(m.brass, [s * 0.035, 0.885, 0], 0.014, 0.08, 0.014, 14, axial);
    }
    a.box(m.slate, [-0.32, 0.1, 0.36], [0.2, 0.04, 0.17]);
    a.drum(m.brass, [-0.32, 0.129, 0.36], 0.058, 0.018, 0.054, 24);
    a.drum(m.glass, [-0.32, 0.185, 0.36], 0.05, 0.1, 0.05, 24);
    a.drum(m.pearl, [-0.32, 0.247, 0.36], 0.056, 0.026, 0.038, 24);
    cable([-0.34, 0.255, 0.36], [-0.39, 0.5, 0.3], portalAt(0.385, 188 * portalDeg, 0.085), 0.013, 3);
    cable([-0.3, 0.255, 0.36], [-0.34, 0.66, 0.3], portalAt(0.385, 166 * portalDeg, 0.085), 0.013, 3);
  }
  if (level >= 3) {
    // observation cab and aperture-focusing emitters
    a.box(m.pearl, [0.405, 0.72, -0.135], [0.09, 0.07, 0.07]);
    a.box(m.glass, [0.405, 0.73, -0.099], [0.07, 0.03, 0.006]);
    a.lamp(m.amber, [0.451, 0.73, -0.135], [0.005, 0.022, 0.05]);
    for (const s of sides) {
      a.beam(m.slate, [s * 0.2, 0.083, 0.22], [s * 0.185, 0.26, 0.2], 0.016, 0.012);
      a.beam(m.brass, [s * 0.185, 0.26, 0.2], [s * 0.155, 0.31, 0.15], 0.012, 0.005);
      a.lamp(m.plasma, [s * 0.152, 0.315, 0.146], [0.012, 0.012, 0.012]);
    }
  }
}

/** Moving ring: spin about the Z axis through (0, .5, 0). Swept radius < .36, |z| < .066. */
export function buildRotor(level: number, a: Kit): void {
  const m = portalMat,
    step = Math.PI / 10,
    axial: V = [Math.PI / 2, 0, 0];
  for (let i = 0; i < 20; i++) {
    const t = i * step,
      r: V = [0, 0, t];
    // @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 — the bare ring rises with the frame.
    a.as('member', () => a.box(m.carbon, portalAt(0.3, t, 0), [0.07, 0.106, 0.07], r));
    if (i % 2 === 0) {
      // armoured sector: ceramic face, drive lug, emitter liner, skewed vernier vane
      a.box(m.pearl, portalAt(0.305, t, 0.041), [0.05, 0.082, 0.014], r);
      a.as('member', () => a.box(m.steel, portalAt(0.341, t, 0), [0.014, 0.07, 0.05], r));
      a.lamp(level >= 2 ? m.blue : m.amber, portalAt(0.262, t, 0), [0.008, 0.07, 0.04], r);
      a.box(m.frost, portalAt(0.252, t + step / 2, 0), [0.03, 0.008, 0.05], [0, 0, t + step / 2 + 0.5]);
      continue;
    }
    a.box(m.brass, portalAt(0.3, t, 0), [0.078, 0.04, 0.09], r); // bronze induction collar
    if (i % 4 === 3) a.lamp(m.amber, portalAt(0.315, t, 0.047), [0.026, 0.012, 0.006], r);
    else if (level >= 2) {
      // five phase-locking dogs
      a.box(m.cobalt, portalAt(0.3, t, 0.048), [0.1, 0.052, 0.022], r);
      a.drum(m.brass, portalAt(0.285, t, 0.047), 0.013, 0.03, 0.013, 14, axial);
      a.lamp(m.ice, portalAt(0.33, t, 0.06), [0.016, 0.03, 0.006], r);
    }
  }
  if (level >= 3) {
    // energised aperture membrane
    a.drum(m.glass, [0, 0.5, 0], 0.243, 0.008, 0.243, 40, axial);
    a.ball(m.plasma, [0, 0.5, 0.004], [0.03, 0.03, 0.012]);
    for (let arm = 0; arm < 3; arm++)
      for (let k = 0; k < 3; k++) {
        const t = (arm * Math.PI * 2) / 3 + k * 0.55;
        a.lamp(
          k === 0 ? m.ice : m.blue,
          portalAt(0.07 + k * 0.06, t, 0.006),
          [0.055, 0.012, 0.005],
          [0, 0, t + 0.9],
        );
      }
  }
}
