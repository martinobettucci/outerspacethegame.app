/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(variant: number, grade: number, enhanced: boolean, a: Kit): void {
  const palette = paint;
  const {
    pearl,
    frost,
    steel,
    slate,
    carbon,
    joint,
    black,
    glass,
    cobalt,
    ochre,
    terra,
    amber,
    blue,
    red,
    brass,
  } = palette;
  const v = Math.max(0, Math.min(5, Math.floor(variant))),
    g = Math.max(1, Math.min(3, Math.floor(grade))),
    H = Math.PI / 2;
  const sides: readonly number[] = [-1, 1];
  const dx = (c: number, x: number, y: number, z: number, r: number, h: number) =>
    a.drum(c, [x, y, z], r, h, r, 24, [0, 0, H]);
  const dz = (c: number, x: number, y: number, z: number, r: number, h: number) =>
    a.drum(c, [x, y, z], r, h, r, 24, [H, 0, 0]);
  const mix = (p: V, q: V, t: number): V => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
    p[2] + (q[2] - p[2]) * t,
  ];
  const piston = (p: V, q: V, r: number) => {
    a.beam(carbon, p, mix(p, q, 0.58), r);
    a.beam(frost, mix(p, q, 0.55), q, r * 0.55);
    a.ball(brass, p, [r * 1.25, r * 1.25, r * 1.25]);
    a.ball(brass, q, [r, r, r]);
  };
  const link = (
    c: number,
    p: V,
    q: V,
    w: number,
    t: number, // flat plate lying in an XY plane
  ) =>
    a.box(
      c,
      mix(p, q, 0.5),
      [Math.hypot(q[0] - p[0], q[1] - p[1]), w, t],
      [0, 0, Math.atan2(q[1] - p[1], q[0] - p[0])],
    );
  const spool = (x: number, y: number, R: number, hw: number, seat: number) => {
    const n = 5 + g,
      w = (hw * 2) / n,
      top = y + R * 0.5;
    dz(carbon, x, y, 0, R * 0.6, hw * 2);
    for (let i = 0; i < n; i++) dz(i % 2 ? frost : steel, x, y, -hw + (i + 0.5) * w, R * 0.76, w * 0.86);
    for (const s of sides) {
      dz(slate, x, y, s * hw, R, 0.035);
      dz(brass, x, y, s * (hw + 0.022), R * 0.7, 0.02);
      a.box(pearl, [x, (top + seat) / 2, s * (hw + 0.05)], [R * 1.2, top - seat, 0.035]);
      dz(steel, x, y, s * (hw + 0.08), R * 0.4, 0.06);
    }
    a.lamp(amber, [x, y - R * 0.75, hw + 0.07], [R * 0.7, 0.025, 0.01]);
  };

  // Skid frame: the feet land on the sled at y = -.35
  for (const sz of sides) {
    for (const sx of sides) {
      a.box(steel, [sx * 0.64, -0.3, sz * 0.44], [0.22, 0.1, 0.16]);
      a.box(joint, [sx * 0.64, -0.23, sz * 0.44], [0.16, 0.06, 0.12]);
      a.drum(brass, [sx * 0.72, -0.24, sz * 0.49], 0.018, 0.03, 0.018, 6);
    }
    a.box(slate, [0, -0.17, sz * 0.44], [1.5, 0.1, 0.09]);
    a.beam(brass, [-0.7, -0.15, sz * 0.499], [0.7, -0.15, sz * 0.499], 0.014);
    if (enhanced) {
      for (const sx of sides) a.lamp(amber, [sx * 0.34, -0.195, sz * 0.488], [0.24, 0.024, 0.01]);
      a.drum(brass, [-0.15, -0.095, sz * 0.46], 0.035, 0.05);
      a.ball(amber, [-0.15, -0.055, sz * 0.46], [0.026, 0.035, 0.026]);
    }
    const ax = v === 2 ? 0.3 : v === 4 ? 0.62 : -0.68;
    if (v > 0)
      for (let i = 0; i < g - 1; i++) {
        // hydraulic accumulators
        const x = ax + i * 0.11;
        a.drum(i ? cobalt : pearl, [x, 0.02, sz * 0.44], 0.045, 0.28);
        a.ball(brass, [x, 0.16, sz * 0.44], [0.045, 0.035, 0.045]);
        a.beam(joint, [x, 0.0, sz * 0.485], [x, -0.14, sz * 0.495], 0.012);
      }
  }
  for (let i = -1; i < 2; i++) a.box(carbon, [i * 0.55, -0.17, 0], [0.1, 0.1, 0.8]);
  const px = v === 1 ? 0 : v === 5 ? -0.24 : -0.12;
  if (v !== 0 && v !== 2) {
    a.box(slate, [px, -0.07, 0], [0.2, 0.1, 0.96]);
    spool(-0.6, 0.12, 0.21, v === 4 ? 0.14 : 0.22, -0.12);
  }

  if (v === 0) {
    // MOORING WINCH: huge transverse drum, ring gear, warping heads
    dx(carbon, 0, 0.36, 0, 0.25, 0.92);
    for (let i = 0; i < 14; i++)
      dx(i % 2 ? frost : steel, -0.4 + i * 0.0615, 0.36, 0, i > 3 && i < 10 ? 0.335 : 0.3, 0.054);
    for (const s of sides) {
      dx(slate, s * 0.47, 0.36, 0, 0.44, 0.05);
      dx(brass, s * 0.502, 0.36, 0, 0.34, 0.018);
      dx(pearl, s * 0.6, 0.36, 0, 0.13, 0.14);
      dx(frost, s * 0.74, 0.36, 0, 0.1, 0.14);
      dx(brass, s * 0.82, 0.36, 0, 0.15, 0.03);
      a.box(pearl, [s * 0.6, 0.09, 0], [0.07, 0.42, 0.28]);
      for (const q of sides) a.beam(pearl, [s * 0.6, 0.36, 0], [s * 0.6, -0.12, q * 0.42], 0.05);
      a.beam(steel, [s * 0.6, 0.36, 0], [s * 0.6, 0.625, -0.412], 0.035);
      a.box(steel, [s * 0.6, 0.02, 0.48], [0.06, 0.34, 0.08]);
      a.lamp(amber, [s * 0.638, 0.1, 0], [0.01, 0.05, 0.18]);
      if (g > 1) piston([s * 0.68, -0.1, -0.3], [s * 0.68, 0.3, -0.07], 0.03);
    }
    for (let i = 0; i < 18; i++) {
      const t = (i * Math.PI) / 9;
      a.box(
        brass,
        [0.47, 0.36 + 0.45 * Math.cos(t), 0.45 * Math.sin(t)],
        [0.055, 0.045, 0.065],
        [t, 0, 0],
      );
    }
    for (let i = 0; i < 4; i++) {
      const t = -0.55 - 0.4 * i;
      a.box(
        i % 2 ? frost : pearl,
        [0, 0.36 + 0.49 * Math.cos(t), 0.49 * Math.sin(t)],
        [1.16, 0.03, 0.2],
        [t, 0, 0],
      );
    }
    dx(frost, 0.47, 0, 0.36, 0.07, 0.06);
    dx(cobalt, 0.68, 0, 0.36, 0.08, 0.16);
    a.box(pearl, [-0.3, 0.9, -0.25], [0.32, 0.22, 0.22]);
    a.box(glass, [-0.3, 0.93, -0.137], [0.27, 0.1, 0.015]);
    a.lamp(amber, [-0.137, 0.93, -0.25], [0.01, 0.08, 0.15]);
    for (let i = 0; i < 2; i++)
      a.beam(frost, [-0.6, 0.06 + i * 0.09, 0.5], [0.6, 0.06 + i * 0.09, 0.5], 0.018);
    a.box(ochre, [0.1, 0.105, 0.5], [0.16, 0.17, 0.1]);
    a.beam(steel, [0.1, 0.4, 0.33], [0.1, 0.17, 0.49], 0.024);
    if (enhanced)
      for (let i = 0; i < 3; i++)
        a.lamp(amber, [0.06 + i * 0.16, 0.805, -0.225], [0.1, 0.02, 0.04], [-0.55, 0, 0]);
  } else if (v === 1) {
    // HARPOON: raked cannon with an oversized barbed spear
    const e = 0.48,
      at = (s: number, o = 0, z = 0): V => [
        s * Math.cos(e) - o * Math.sin(e),
        0.5 + s * Math.sin(e) + o * Math.cos(e),
        z,
      ];
    a.drum(carbon, [0, 0.03, 0], 0.25, 0.1);
    a.drum(brass, [0, 0.095, 0], 0.27, 0.035);
    for (const s of sides) {
      a.box(pearl, [0, 0.31, s * 0.2], [0.2, 0.42, 0.06]);
      dz(brass, 0, 0.5, s * 0.24, 0.09, 0.06);
      dz(joint, 0, 0.5, s * 0.275, 0.045, 0.03);
      piston(at(-0.3, 0, s * 0.135), at(0.4, 0, s * 0.105), 0.032);
      a.beam(frost, at(0.84), at(0.58, s * 0.2), 0.034, 0.005);
      a.beam(frost, at(0.84), at(0.58, 0, s * 0.2), 0.034, 0.005);
      if (g > 1) a.beam(brass, at(0.68), at(0.52, s * 0.11), 0.02, 0.004);
      if (g > 2) a.beam(brass, at(0.68), at(0.52, 0, s * 0.11), 0.02, 0.004);
      a.beam(joint, [s * 0.05, 0.1, 0.12], at(-0.2, -0.1, s * 0.07), 0.014);
    }
    a.beam(carbon, at(-0.4), at(0.4), 0.085);
    a.beam(pearl, at(-0.36), at(-0.1), 0.122);
    a.beam(slate, at(-0.42), at(-0.36), 0.1);
    for (let i = 0; i < 3 + g; i++)
      a.beam(i % 2 ? steel : brass, at(-0.05 + i * 0.075), at(-0.02 + i * 0.075), 0.102);
    a.beam(slate, at(0.38), at(0.46), 0.112);
    a.beam(joint, at(0.455), at(0.465), 0.075);
    a.beam(frost, at(0.4), at(0.8), 0.036);
    a.beam(steel, at(0.72), at(0.96), 0.08, 0.004);
    a.beam(terra, at(0.69), at(0.725), 0.06);
    piston([0.21, 0.11, 0], at(0.24, -0.09), 0.04);
    a.box(pearl, at(-0.22, 0.135), [0.28, 0.035, 0.19], [0, 0, e]);
    a.box(carbon, at(0, 0.15), [0.16, 0.1, 0.1], [0, 0, e]);
    a.box(glass, at(0.085, 0.16), [0.015, 0.06, 0.075], [0, 0, e]);
    a.lamp(red, at(0, 0.155, 0.055), [0.09, 0.025, 0.01], [0, 0, e]);
    a.beam(brass, [-0.55, 0.27, 0.06], at(-0.12, -0.14, 0.06), 0.014);
    a.beam(brass, at(-0.12, -0.14, 0.06), at(0.44, -0.13, 0.04), 0.014);
    a.beam(brass, at(0.44, -0.13, 0.04), at(0.52), 0.014);
    if (enhanced)
      for (const s of sides) a.lamp(amber, at(-0.23, 0.02, s * 0.124), [0.2, 0.025, 0.012], [0, 0, e]);
  } else if (v === 2) {
    // GRAB: wide A-frame gantry around an open clamshell bucket
    a.box(pearl, [0, 0.8, 0], [1.44, 0.1, 0.2]);
    a.box(brass, [0, 0.745, 0], [1.3, 0.02, 0.14]);
    a.box(slate, [0, 0.85, 0], [0.26, 0.02, 0.4]);
    spool(0, 0.94, 0.11, 0.12, 0.85);
    a.box(pearl, [0, 0.53, 0], [0.3, 0.15, 0.32]);
    a.box(glass, [0, 0.54, 0.163], [0.18, 0.06, 0.012]);
    a.lamp(amber, [0.153, 0.54, 0], [0.01, 0.05, 0.2]);
    a.box(carbon, [0, 0.41, 0], [0.12, 0.14, 0.4]);
    dz(brass, 0, 0.34, 0, 0.065, 0.56);
    const R = 0.5;
    for (const s of sides) {
      for (const q of sides) {
        a.beam(pearl, [s * 0.7, -0.12, q * 0.44], [s * 0.66, 0.76, q * 0.07], 0.042);
        a.box(brass, [s * 0.7, -0.09, q * 0.44], [0.13, 0.05, 0.11]);
        for (let i = 0; i < 3; i++) {
          const f = 0.5 + i * 0.35;
          a.box(
            i === 1 ? pearl : frost,
            [s * 0.31 * Math.sin(f), 0.34 - 0.31 * Math.cos(f), q * (0.225 + i * 0.003)],
            [0.17, 0.35, 0.025],
            [0, 0, s * f],
          );
        }
        piston([s * 0.12, 0.54, q * 0.19], [s * 0.42, 0.2, q * 0.19], 0.032);
        link(slate, [s * 0.05, 0.36, q * 0.26], [s * 0.45, 0.2, q * 0.26], 0.06, 0.025);
        if (g > 2) a.beam(steel, [s * 0.4, 0.75, q * 0.06], [s * 0.675, 0.45, q * 0.19], 0.018);
      }
      a.beam(steel, [s * 0.685, 0.2, -0.305], [s * 0.685, 0.2, 0.305], 0.028);
      a.beam(joint, [s * 0.07, 0.75, 0], [s * 0.07, 0.6, 0], 0.016);
      for (let i = 0; i < 6; i++) {
        const f = 0.4 + i * 0.19;
        a.box(
          i === 0 ? brass : i % 2 ? slate : cobalt,
          [s * R * Math.sin(f), 0.34 - R * Math.cos(f), 0],
          [0.1, 0.035, 0.46],
          [0, 0, s * f],
        );
      }
      for (let i = 0; i < 3 + g; i++) {
        const z = -0.19 + (i * 0.38) / (2 + g);
        a.beam(
          frost,
          [s * R * Math.sin(0.38), 0.34 - R * Math.cos(0.38), z],
          [s * R * Math.sin(0.17), 0.34 - R * Math.cos(0.17), z],
          0.03,
          0.006,
        );
      }
      if (enhanced) a.lamp(amber, [s * 0.42, 0.8, 0.102], [0.36, 0.03, 0.01]);
    }
  } else if (v === 3) {
    // CLAW: knuckle arm thrusting three giant curved talons forward
    const S: V = [-0.12, 0.2, 0],
      E: V = [-0.45, 0.72, 0],
      W: V = [0.08, 0.55, 0];
    a.drum(carbon, [-0.12, 0.03, 0], 0.19, 0.1);
    a.drum(brass, [-0.12, 0.09, 0], 0.21, 0.03);
    for (const s of sides) {
      a.box(pearl, [-0.12, 0.18, s * 0.13], [0.18, 0.2, 0.04]);
      link(pearl, [S[0], S[1], s * 0.08], [E[0], E[1], s * 0.08], 0.11, 0.035);
      link(frost, [E[0], E[1], s * 0.055], [W[0], W[1], s * 0.055], 0.12, 0.035);
      a.beam(joint, [-0.2, 0.12, s * 0.12], [-0.5, 0.7, s * 0.125], 0.014);
      a.beam(joint, [-0.5, 0.7, s * 0.125], [0.06, 0.63, s * 0.1], 0.014);
      if (g > 1) piston([-0.24, 0.24, s * 0.16], [-0.44, 0.62, s * 0.13], 0.025);
    }
    dz(brass, S[0], S[1], 0, 0.065, 0.34);
    dz(brass, E[0], E[1], 0, 0.1, 0.24);
    dz(joint, E[0], E[1], 0, 0.055, 0.28);
    piston([-0.02, 0.2, 0], [-0.13, 0.6, 0], 0.045);
    dx(carbon, 0.12, 0.55, 0, 0.14, 0.18);
    dx(brass, 0.2, 0.55, 0, 0.17, 0.05);
    dx(pearl, 0.06, 0.55, 0, 0.175, 0.06);
    a.ball(glass, [0.24, 0.55, 0], [0.06, 0.085, 0.085]);
    for (let i = 0; i < 3; i++) {
      const t = (i * Math.PI * 2) / 3,
        at = (x: number, r: number): V => [x, 0.55 + r * Math.cos(t), r * Math.sin(t)];
      const A = at(0.22, 0.12),
        B = at(0.36, 0.36),
        C = at(0.6, 0.43),
        D = at(0.78, 0.31),
        F = at(0.86, 0.12);
      a.beam(slate, A, B, 0.045);
      a.beam(slate, B, C, 0.045);
      a.beam(steel, C, D, 0.045, 0.036);
      a.beam(frost, D, F, 0.036, 0.004);
      a.beam(pearl, mix(A, B, 0.25), mix(A, B, 0.8), 0.058);
      a.beam(pearl, mix(B, C, 0.2), mix(B, C, 0.82), 0.06);
      a.beam(cobalt, mix(C, D, 0.3), mix(C, D, 0.8), 0.052, 0.046);
      for (const k of [B, C, D]) a.ball(brass, k, [0.055, 0.055, 0.055]);
      piston(at(0.05, 0.19), at(0.38, 0.4), 0.026);
      if (g > 2) a.beam(joint, at(0.18, 0.18), at(0.56, 0.35), 0.012);
      if (enhanced) a.beam(amber, mix(B, C, 0.45), mix(B, C, 0.56), 0.064);
    }
    a.lamp(amber, [-0.2, 0.655, 0.075], [0.2, 0.03, 0.01], [0, 0, -0.31]);
    a.beam(steel, [-0.6, 0.29, 0], [-0.47, 0.64, 0], 0.014);
  } else if (v === 4) {
    // DRILL: tall lattice mast with an exposed tapering auger
    for (const s of sides) {
      for (const q of sides)
        a.beam(steel, [px + s * 0.1, -0.02, q * 0.12], [px + s * 0.1, 0.97, q * 0.12], 0.022);
      for (let i = 0; i < 5; i++) {
        const y = 0.02 + i * 0.19,
          d = i % 2 ? -1 : 1;
        a.beam(slate, [px - d * 0.1, y, s * 0.12], [px + d * 0.1, y + 0.19, s * 0.12], 0.012);
        a.beam(slate, [px + s * 0.1, y, -d * 0.12], [px + s * 0.1, y + 0.19, d * 0.12], 0.012);
        if (g > 1) a.beam(brass, [px - 0.1, y, s * 0.12], [px + 0.1, y, s * 0.12], 0.012);
        if (g > 2) a.beam(brass, [px + s * 0.1, y, -0.12], [px + s * 0.1, y, 0.12], 0.012);
      }
      a.beam(pearl, [px - 0.1, 0.8, s * 0.12], [-0.66, -0.12, s * 0.42], 0.03);
      a.beam(joint, [0.15, 0.97, s * 0.09], [0.15, 0.75, s * 0.09], 0.012);
      a.beam(steel, [0.3, -0.12, s * 0.42], [0.3, 0.02, s * 0.17], 0.026);
      a.box(cobalt, [0.13, 0.665, s * 0.145], [0.24, 0.11, 0.03]);
      const p = (k: number): V => {
        const t = k / 21,
          r = 0.255 - 0.2 * t,
          w = t * Math.PI * 4 + (s > 0 ? Math.PI : 0);
        return [0.3 + r * Math.cos(w), 0.47 - 0.77 * t, r * Math.sin(w)];
      };
      for (let k = 0; k < 20; k++) a.beam(s > 0 ? brass : frost, p(k), p(k + 1), 0.024);
    }
    a.drum(carbon, [0.3, 0.1, 0], 0.02, 0.8, 0.22, 24);
    a.drum(brass, [0.3, 0.53, 0], 0.24, 0.07);
    for (let i = 0; i < 12; i++) {
      const t = (i * Math.PI) / 6,
        u = t + Math.PI / 6;
      a.beam(
        ochre,
        [0.3 + 0.18 * Math.cos(t), 0.02, 0.18 * Math.sin(t)],
        [0.3 + 0.18 * Math.cos(u), 0.02, 0.18 * Math.sin(u)],
        0.022,
      );
    }
    a.box(pearl, [0.21, 0.665, 0], [0.44, 0.2, 0.26]);
    a.box(glass, [0.436, 0.69, 0], [0.014, 0.08, 0.18]);
    a.lamp(amber, [0.436, 0.61, 0], [0.012, 0.025, 0.18]);
    a.drum(cobalt, [0.32, 0.83, 0], 0.1, 0.14);
    a.drum(brass, [0.32, 0.905, 0], 0.07, 0.025);
    a.box(pearl, [0, 0.995, 0], [0.48, 0.07, 0.32]);
    dz(brass, -0.2, 0.96, 0, 0.07, 0.36);
    a.beam(joint, [-0.6, 0.29, 0], [-0.26, 0.95, 0], 0.014);
    if (enhanced) for (const s of sides) a.lamp(amber, [0, 0.995, s * 0.163], [0.36, 0.025, 0.01]);
  } else {
    // ELECTROMAGNET: single jib carrying a broad suspended disc
    const mx = 0.32;
    a.drum(carbon, [px, 0.03, 0], 0.13, 0.1);
    a.drum(pearl, [px, 0.46, 0], 0.08, 0.86, 0.07);
    a.box(pearl, [0.07, 0.94, 0], [0.84, 0.1, 0.16]);
    a.box(slate, [-0.36, 0.93, 0], [0.16, 0.2, 0.26]);
    a.box(brass, [0.07, 0.885, 0], [0.7, 0.02, 0.11]);
    dz(brass, mx, 0.89, 0, 0.075, 0.2);
    for (let i = 0; i < 3; i++) a.drum(brass, [px, 0.2 + i * 0.24, 0], 0.092, 0.03);
    for (const s of sides) {
      piston([px, 0.5, s * 0.09], [0.12, 0.89, s * 0.07], 0.032);
      a.beam(joint, [mx + s * 0.03, 0.86, 0], [mx + s * 0.03, 0.66, 0], 0.014);
      for (const q of sides) a.beam(frost, [mx, 0.6, 0], [mx + s * 0.22, 0.32, q * 0.22], 0.018);
    }
    a.box(ochre, [mx, 0.62, 0], [0.14, 0.12, 0.12]);
    dz(joint, mx, 0.62, 0, 0.04, 0.16);
    a.drum(carbon, [mx, 0.085, 0], 0.39, 0.05, 0.41, 32);
    a.drum(slate, [mx, 0.165, 0], 0.45, 0.12, 0.45, 32);
    a.drum(brass, [mx, 0.12, 0], 0.465, 0.03, 0.465, 32);
    a.drum(brass, [mx, 0.215, 0], 0.465, 0.03, 0.465, 32);
    a.drum(pearl, [mx, 0.275, 0], 0.45, 0.09, 0.27, 32);
    a.drum(carbon, [mx, 0.335, 0], 0.12, 0.05);
    a.drum(glass, [mx, 0.37, 0], 0.075, 0.03);
    const n = 8 + g * 2;
    for (let i = 0; i < n; i++) {
      const t = (i * Math.PI * 2) / n,
        c = Math.cos(t),
        z = Math.sin(t);
      a.lamp(blue, [mx + 0.452 * c, 0.168, 0.452 * z], [0.015, 0.04, 0.12], [0, -t, 0]);
      a.beam(steel, [mx + 0.13 * c, 0.33, 0.13 * z], [mx + 0.43 * c, 0.245, 0.43 * z], 0.016);
      if (g > 1 && i % 2 === 0)
        a.box(
          i % 4 ? terra : steel,
          [mx + 0.27 * c, 0.035, 0.27 * z],
          [0.13, 0.055, 0.035],
          [0.3 * z, t * 1.7, 0.35 * c],
        ); // clinging scrap
      if (enhanced && i % 2) a.ball(amber, [mx + 0.36 * c, 0.285, 0.36 * z], [0.022, 0.022, 0.022]);
    }
    a.beam(black, [-0.18, 0.78, 0.03], [0, 0.53, 0.12], 0.018);
    a.beam(black, [0, 0.53, 0.12], [0.2, 0.39, 0.09], 0.018);
    a.beam(black, [0.2, 0.39, 0.09], [mx, 0.35, 0.05], 0.018);
    a.lamp(amber, [0.1, 0.945, 0.082], [0.5, 0.03, 0.01]);
    a.lamp(amber, [0.492, 0.945, 0], [0.01, 0.045, 0.1]);
    a.beam(joint, [-0.6, 0.29, 0], [-0.39, 0.86, 0], 0.014);
  }
}
