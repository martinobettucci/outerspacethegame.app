/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(variant: number, grade: number, enhanced: boolean, a: Kit): void {
  const c = paint;
  const PI = Math.PI,
    O: V = [0, 0, 0],
    sides = [-1, 1];
  // Polar point about o; slab spans two (radius, height) points along heading q (local X = radial).
  const at = (o: V, q: number, r: number, y: number): V => [
    o[0] + r * Math.cos(q),
    o[1] + y,
    o[2] + r * Math.sin(q),
  ];
  const slab = (
    col: number,
    o: V,
    q: number,
    r0: number,
    y0: number,
    r1: number,
    y1: number,
    thick: number,
    w: number,
    lit = false,
  ) => {
    const m = at(o, q, (r0 + r1) / 2, (y0 + y1) / 2),
      s: V = [Math.hypot(r1 - r0, y1 - y0), thick, w],
      e: V = [0, -q, Math.atan2(y1 - y0, r1 - r0)];
    if (lit) a.lamp(col, m, s, e);
    else a.box(col, m, s, e);
  };
  const ring = (col: number, o: V, r: number, tube: number, n: number) => {
    for (let i = 0; i < n; i++)
      a.beam(col, at(o, (i * 2 * PI) / n, r, 0), at(o, ((i + 1) * 2 * PI) / n, r, 0), tube);
  };
  const pipe = (col: number, r: number, p0: V, p1: V, p2: V) => {
    a.beam(col, p0, p1, r);
    a.ball(col, p1, [r * 1.2, r * 1.2, r * 1.2]);
    a.beam(col, p1, p2, r);
  };

  // Common chassis: bolted feet on the sled, raked struts, rails, cross-members, slung accumulators.
  for (const x of sides)
    for (const z of sides) {
      a.drum(c.steel, [x * 0.64, -0.325, z * 0.42], 0.085, 0.05, 0.07, 12);
      a.drum(c.brass, [x * 0.64, -0.29, z * 0.42], 0.04, 0.03, 0.04, 6);
      a.beam(c.slate, [x * 0.64, -0.31, z * 0.42], [x * 0.5, -0.15, z * 0.36], 0.036);
      if (enhanced) a.lamp(c.amber, [x * 0.668, -0.15, z * 0.36], [0.02, 0.04, 0.04]);
    }
  for (const z of sides) a.beam(c.carbon, [-0.66, -0.15, z * 0.36], [0.66, -0.15, z * 0.36], 0.04);
  for (let i = -1; i <= 1; i++) a.box(c.slate, [i * 0.46, -0.15, 0], [0.08, 0.07, 0.72]);
  for (let i = 0; i < Math.min(3, grade); i++)
    a.beam(c.frost, [-0.3, -0.26, (i - 1) * 0.22], [0.3, -0.26, (i - 1) * 0.22], 0.075);

  if (variant === 0) {
    // Re-entry capsule with open bunk wing
    const o: V = [-0.3, 0, 0];
    a.drum(c.joint, [-0.3, -0.1, 0], 0.42, 0.1, 0.54, 32);
    a.drum(c.brass, [-0.3, -0.03, 0], 0.55, 0.04, 0.55, 32);
    a.drum(c.pearl, [-0.3, 0.175, 0], 0.53, 0.37, 0.36, 32);
    a.drum(c.carbon, [-0.3, 0.37, 0], 0.37, 0.03, 0.36, 32);
    a.drum(c.pearl, [-0.3, 0.52, 0], 0.35, 0.28, 0.23, 32);
    a.drum(c.steel, [-0.3, 0.7, 0], 0.2, 0.08, 0.2, 24);
    a.drum(c.brass, [-0.3, 0.76, 0], 0.22, 0.04, 0.22, 24);
    a.ball(c.glass, [-0.3, 0.78, 0], [0.16, 0.08, 0.16]);
    for (let i = 0; i < 8; i++) {
      const q = (i * PI) / 4,
        t = 0.43;
      slab(c.frost, o, q + PI / 8, 0.54, 0, 0.375, 0.355, 0.024, 0.035);
      if (i === 0) continue;
      a.beam(
        c.brass,
        at(o, q, 0.42, 0.194),
        at(o, q, 0.433 + 0.035 * Math.cos(t), 0.2 + 0.035 * Math.sin(t)),
        0.075,
      );
      a.lamp(
        c.amber,
        at(o, q, 0.433 + 0.04 * Math.cos(t), 0.2 + 0.04 * Math.sin(t)),
        [0.012, 0.09, 0.09],
        [0, -q, t],
      );
    }
    a.box(c.slate, [0.2, 0.18, 0], [0.26, 0.42, 0.3]);
    a.box(c.pearl, [0.3, 0.26, 0], [0.04, 0.72, 0.72]);
    a.box(c.pearl, [0.56, 0.26, -0.37], [0.54, 0.72, 0.03]);
    a.box(c.pearl, [0.56, 0.64, 0], [0.6, 0.05, 0.78]);
    for (const x of [0.32, 0.82])
      for (const z of sides) a.beam(c.brass, [x, -0.12, z * 0.36], [x, 0.63, z * 0.36], 0.02);
    for (const y of [-0.1, 0.14, 0.38]) {
      a.box(c.carbon, [0.56, y, 0], [0.54, 0.03, 0.72]);
      a.box(c.cobalt, [0.56, y + 0.045, 0.02], [0.42, 0.06, 0.6]);
      a.box(c.pearl, [0.56, y + 0.09, -0.22], [0.32, 0.04, 0.13]);
      a.lamp(c.amber, [0.326, y + 0.17, 0], [0.012, 0.03, 0.4]);
      a.beam(c.brass, [0.82, y + 0.09, -0.36], [0.82, y + 0.09, 0.1], 0.012);
    }
    if (grade > 1) {
      for (const x of [0.44, 0.66]) {
        a.beam(c.frost, [x, 0.73, -0.28], [x, 0.73, 0.28], 0.075);
        a.beam(c.brass, [x, 0.73, -0.02], [x, 0.73, 0.02], 0.082);
      }
      pipe(c.brass, 0.022, [0.44, 0.73, 0.2], [0.1, 0.73, 0.2], [-0.18, 0.7, 0.1]);
    }
    if (grade > 2) {
      a.beam(c.steel, [0.74, 0.64, -0.3], [0.74, 1.02, -0.3], 0.018, 0.008);
      a.drum(c.pearl, [0.74, 0.92, -0.3], 0.03, 0.05, 0.1, 16);
      for (let i = 0; i < 4; i++)
        slab(c.slate, o, PI / 4 + (i * PI) / 2, 0.2, 0.77, 0.27, 0.9, 0.025, 0.13);
    }
    if (enhanced)
      for (let i = 0; i < 8; i++)
        a.lamp(c.amber, at(o, (i * PI) / 4, 0.204, 0.7), [0.012, 0.035, 0.08], [0, (-i * PI) / 4, 0]);
  } else if (variant === 1) {
    // Seed vault arboretum
    a.drum(c.carbon, [0, -0.09, 0], 0.46, 0.1, 0.5, 8);
    a.drum(c.pearl, [0, 0.02, 0], 0.47, 0.12, 0.43, 8);
    a.drum(c.joint, [0, 0.09, 0], 0.4, 0.04, 0.4, 8);
    const tiers: V[] = [
        [0.43, 0.46, 0.37],
        [0.37, 0.66, 0.24],
        [0.24, 0.84, 0.08],
      ],
      rise = [0.2, 0.18, 0.08];
    ring(c.brass, [0, 0.46, 0], 0.43, 0.022, 8);
    for (let k = 0; k < 3; k++) {
      const [r0, y0, r1] = tiers[k] ?? O,
        h = rise[k] ?? 0.1;
      a.drum(c.glass, [0, y0 + h / 2, 0], r0, h, r1, 8);
      for (let i = 0; i < 8; i++)
        a.beam(c.brass, at(O, (i * PI) / 4, r0, y0), at(O, (i * PI) / 4, r1, y0 + h), 0.014);
    }
    a.drum(c.brass, [0, 0.935, 0], 0.1, 0.04, 0.07, 8);
    a.beam(c.frost, [0, 0.94, 0], [0, 1.04, 0], 0.025, 0.008);
    a.beam(c.brass, [0, 0.1, 0], [0, 0.5, 0], 0.035, 0.018);
    a.ball(c.mint, [0, 0.42, 0], [0.17, 0.1, 0.17]);
    for (let i = 0; i < 5; i++) {
      const q = 0.3 + (i * 2 * PI) / 5;
      a.beam(c.ochre, at(O, q, 0.27, 0.1), at(O, q, 0.27, 0.27), 0.015);
      a.ball(c.mint, at(O, q, 0.27, 0.28), [0.085, 0.08, 0.085]);
      a.ball(c.lime, at(O, q, 0.28, 0.35), [0.05, 0.04, 0.05]);
    }
    for (let i = 0; i < 8; i++) {
      const q = PI / 8 + (i * PI) / 4,
        wide = Math.abs(Math.cos(q)) > 0.5,
        r = wide ? 0.84 : 0.57,
        tip = wide ? 0.34 : 0.2,
        m = 0.46 + 0.55 * (r - 0.46);
      a.beam(c.brass, at(O, (i * PI) / 4, 0.42, 0.07), at(O, (i * PI) / 4, 0.42, 0.46), 0.018);
      a.lamp(c.amber, at(O, q, 0.422, 0.03), [0.014, 0.05, 0.12], [0, -q, 0.32]);
      slab(c.pearl, O, q, 0.44, -0.05, m, 0.05, 0.03, 0.25);
      slab(c.pearl, O, q, m, 0.05, r, tip, 0.024, 0.19);
      slab(c.glass, O, q, m - 0.012, 0.075, r - 0.025, tip - 0.01, 0.012, 0.13);
      a.beam(c.steel, at(O, q, 0.4, -0.12), at(O, q, m, 0.04), 0.026, 0.016);
      if (enhanced) slab(c.amber, O, q, r - 0.03, tip - 0.035, r - 0.008, tip + 0.005, 0.036, 0.14, true);
      if (grade > 2) a.drum(c.frost, at(O, (i * PI) / 4, 0.43, 0.5), 0.03, 0.08, 0.018, 8);
    }
    if (grade > 1) ring(c.steel, [0, 0.1, 0], 0.41, 0.016, 8);
  } else if (variant === 2) {
    // Stepped hydroponic tube rack
    for (const x of [-0.4, 0.6]) {
      a.beam(c.slate, [x, -0.15, 0.36], [x, 0.04, 0.43], 0.028);
      a.beam(c.slate, [x, 0.04, 0.43], [x, 0.79, -0.17], 0.026);
      a.beam(c.slate, [x, -0.15, -0.36], [x, 0.82, -0.2], 0.03);
      a.beam(c.brass, [x, 0.29, 0.23], [x, 0.29, -0.287], 0.018);
      a.beam(c.brass, [x, 0.54, 0.03], [x, 0.54, -0.246], 0.018);
    }
    for (let k = 0; k < 4; k++) {
      const y = 0.04 + 0.25 * k,
        z = 0.43 - 0.2 * k,
        e = k % 2 ? -0.46 : 0.8;
      a.beam(c.pearl, [-0.46, y, z], [0.8, y, z], 0.07);
      a.lamp(c.plasma, [0.16, y - 0.072, z + 0.02], [1.1, 0.014, 0.035]);
      for (const x of [-0.46, 0.8]) a.beam(c.brass, [x - 0.022, y, z], [x + 0.022, y, z], 0.08);
      if (k < 3) a.beam(c.glass, [e, y, z], [e, y + 0.25, z - 0.2], 0.035);
      for (let i = 0; i < 6; i++) {
        const x = -0.32 + 0.2 * i;
        a.drum(c.carbon, [x, y + 0.075, z], 0.036, 0.05, 0.046, 10);
        a.ball(c.mint, [x, y + 0.13, z], [0.062, 0.05, 0.062]);
        for (const s of sides)
          a.beam(
            s > 0 ? c.lime : c.mint,
            [x, y + 0.1, z],
            [x + s * 0.07, y + 0.2, z + s * 0.04],
            0.024,
            0.004,
          );
        if (enhanced) a.ball(c.ochre, [x + 0.035, y + 0.13, z + 0.05], [0.024, 0.024, 0.024]);
      }
    }
    a.box(c.slate, [-0.62, -0.15, -0.1], [0.4, 0.06, 0.36]);
    a.drum(c.pearl, [-0.66, 0.22, -0.1], 0.16, 0.7, 0.16, 24);
    a.ball(c.frost, [-0.66, 0.57, -0.1], [0.16, 0.08, 0.16]);
    for (const y of [-0.02, 0.46]) a.drum(c.brass, [-0.66, y, -0.1], 0.168, 0.035, 0.168, 24);
    a.lamp(c.blue, at([-0.66, 0.22, -0.1], PI / 4, 0.162, 0), [0.012, 0.36, 0.045], [0, -PI / 4, 0]);
    pipe(c.brass, 0.025, [-0.46, 0.79, -0.17], [-0.66, 0.79, -0.17], [-0.66, 0.6, -0.1]);
    a.drum(c.brass, [-0.62, -0.05, 0.34], 0.075, 0.14, 0.06, 16);
    pipe(c.steel, 0.025, [-0.62, 0.02, 0.34], [-0.62, 0.04, 0.43], [-0.46, 0.04, 0.43]);
    a.beam(c.steel, [-0.62, -0.05, 0.34], [-0.65, -0.05, 0.02], 0.025);
    if (grade > 1)
      for (const x of [-0.6, -0.22]) {
        a.drum(c.cobalt, [x, 0, -0.4], 0.07, 0.24, 0.07, 16);
        a.drum(c.brass, [x, 0.14, -0.4], 0.04, 0.05, 0.03, 12);
      }
    if (grade > 2) {
      a.beam(c.steel, [-0.74, 0.58, -0.1], [-0.74, 1, -0.1], 0.014, 0.008);
      a.ball(c.frost, [-0.74, 1, -0.1], [0.035, 0.035, 0.035]);
    }
  } else if (variant === 3) {
    // Gabled habitat glasshouse
    const t = Math.atan2(0.48, 0.42);
    a.box(c.carbon, [0, -0.1, 0], [1.4, 0.04, 0.84]);
    for (const s of sides) {
      a.box(c.pearl, [0, -0.06, s * 0.42], [1.44, 0.12, 0.08]);
      a.beam(c.brass, [-0.7, 0.42, s * 0.42], [0.7, 0.42, s * 0.42], 0.024);
      a.box(c.pearl, [s * 0.7, -0.06, 0], [0.06, 0.12, 0.84]);
      a.beam(c.brass, [s * 0.68, 0.42, -0.42], [s * 0.68, 0.42, 0.42], 0.018);
      a.beam(c.brass, [s * 0.68, 0.42, 0], [s * 0.68, 0.9, 0], 0.016);
      a.beam(c.brass, [0.68, 0, s * 0.14], [0.68, 0.74, s * 0.14], 0.016);
      for (let j = 0; j < 5; j++) {
        const x = -0.68 + 0.34 * j,
          open = s > 0 && j === 2;
        a.beam(c.brass, [x, -0.04, s * 0.42], [x, 0.42, s * 0.42], 0.02);
        a.beam(c.brass, [x, 0.42, s * 0.42], [x, 0.9, 0], 0.018);
        if (j === 4) continue;
        a.box(
          c.glass,
          open ? [x + 0.17, 0.814, 0.277] : [x + 0.17, 0.66, s * 0.21],
          [0.31, 0.014, 0.58],
          [s * (open ? 0.3 : t), 0, 0],
        );
        if (open) a.beam(c.steel, [x + 0.17, 0.42, 0.42], [x + 0.17, 0.75, 0.48], 0.014);
        if (s < 0) a.box(c.glass, [x + 0.17, 0.21, -0.42], [0.31, 0.4, 0.014]);
      }
      a.box(c.slate, [0.32, -0.03, s * 0.22], [0.62, 0.1, 0.22]);
      for (let i = 0; i < 3; i++) {
        const x = 0.12 + 0.2 * i,
          h = 0.16 + 0.06 * ((i + (s > 0 ? 0 : 1)) % 2);
        a.beam(c.ochre, [x, 0.01, s * 0.22], [x, 0.04 + h, s * 0.22], 0.014);
        a.ball(c.mint, [x, 0.06 + h, s * 0.22], [0.09, 0.08, 0.085]);
        a.ball(c.lime, [x + 0.02, 0.13 + h, s * 0.22], [0.05, 0.045, 0.05]);
      }
    }
    a.beam(c.pearl, [-0.72, 0.9, 0], [0.72, 0.9, 0], 0.035);
    a.box(c.pearl, [-0.36, 0.15, 0], [0.6, 0.42, 0.6]);
    a.box(c.carbon, [-0.36, 0.375, 0], [0.64, 0.03, 0.64]);
    for (const x of [-0.5, -0.22]) {
      a.box(c.brass, [x, 0.17, 0.302], [0.2, 0.19, 0.016]);
      a.lamp(c.amber, [x, 0.17, 0.312], [0.16, 0.15, 0.012]);
    }
    a.box(c.glass, [-0.055, 0.11, 0], [0.014, 0.32, 0.2]);
    a.box(c.pearl, [-0.69, 0.2, 0], [0.03, 0.42, 0.8]);
    a.beam(c.pearl, [-0.68, 0.14, 0], [-0.83, 0.14, 0], 0.2);
    a.beam(c.brass, [-0.8, 0.14, 0], [-0.84, 0.14, 0], 0.215);
    a.beam(c.carbon, [-0.83, 0.14, 0], [-0.855, 0.14, 0], 0.15);
    if (grade > 1)
      for (const x of [-0.51, -0.17]) {
        a.drum(c.steel, [x, 0.94, 0], 0.05, 0.06, 0.05, 12);
        a.drum(c.frost, [x, 0.99, 0], 0.08, 0.05, 0.04, 12);
      }
    if (grade > 2) {
      a.beam(c.frost, [-0.56, 0.02, 0.51], [-0.08, 0.02, 0.51], 0.062);
      a.beam(c.brass, [-0.34, 0.02, 0.51], [-0.3, 0.02, 0.51], 0.07);
      pipe(c.brass, 0.016, [-0.08, 0.02, 0.51], [0, 0.02, 0.51], [0, 0.42, 0.43]);
    }
    if (enhanced)
      for (const x of [0.1, 0.32, 0.54]) {
        a.beam(c.brass, [x, 0.88, 0], [x, 0.56, 0], 0.008);
        a.lamp(c.amber, [x, 0.55, 0], [0.13, 0.025, 0.2]);
      }
  } else if (variant === 4) {
    // Tilted suspended-animation pod on hydraulics
    const t = 0.36,
      C = Math.cos(t),
      S = Math.sin(t),
      e: V = [0, 0, -t];
    const q = (u: number, v: number, w: number): V => [u * C + v * S, 0.4 - u * S + v * C, w];
    const hull = (col: number, u0: number, u1: number, v: number, r0: number, r1 = r0) =>
      a.beam(col, q(u0, v, 0), q(u1, v, 0), r0, r1);
    hull(c.pearl, -0.5, 0.42, -0.08, 0.26);
    hull(c.pearl, -0.5, -0.68, -0.08, 0.26, 0.15);
    hull(c.pearl, 0.42, 0.66, -0.08, 0.26, 0.13);
    a.box(c.joint, q(-0.03, 0.04, 0), [1, 0.05, 0.5], e);
    hull(c.glass, -0.42, 0.34, 0.1, 0.22);
    hull(c.glass, -0.42, -0.6, 0.1, 0.22, 0.1);
    hull(c.glass, 0.34, 0.54, 0.1, 0.22, 0.08);
    for (const u of [-0.42, -0.04, 0.34]) hull(c.brass, u - 0.015, u + 0.015, 0.1, 0.232);
    hull(c.frost, -0.2, 0.1, 0.1, 0.1, 0.08);
    hull(c.frost, 0.1, 0.42, 0.08, 0.075, 0.05);
    a.ball(c.ochre, q(-0.31, 0.12, 0), [0.075, 0.075, 0.07]);
    a.box(c.carbon, q(-0.62, 0.03, 0), [0.12, 0.18, 0.26], e);
    a.lamp(c.blue, q(-0.23, 0.334, 0), [0.3, 0.012, 0.035], e);
    a.lamp(c.blue, q(0.15, 0.334, 0), [0.3, 0.012, 0.035], e);
    a.beam(c.brass, [0.328, 0.191, -0.35], [0.328, 0.191, 0.35], 0.045);
    a.beam(c.brass, [-0.384, 0.459, -0.31], [-0.384, 0.459, 0.31], 0.04);
    a.beam(c.steel, [0, -0.17, 0], [-0.09, 0.02, 0], 0.12);
    a.beam(c.frost, [-0.09, 0.02, 0], q(-0.06, -0.28, 0), 0.075);
    a.box(c.slate, [-0.6, -0.15, 0], [0.4, 0.06, 0.6]);
    for (const s of sides) {
      a.box(c.carbon, [-0.5, -0.1, s * 0.36], [0.14, 0.08, 0.1]);
      a.beam(c.slate, [-0.5, -0.1, s * 0.36], [-0.44, 0.2, s * 0.33], 0.055);
      a.beam(c.brass, [-0.446, 0.17, s * 0.333], [-0.438, 0.21, s * 0.329], 0.064);
      a.beam(c.ice, [-0.44, 0.2, s * 0.33], [-0.384, 0.459, s * 0.29], 0.03);
      a.beam(c.slate, [0.52, -0.14, s * 0.36], [0.328, 0.191, s * 0.32], 0.036);
      a.beam(c.slate, [0.14, -0.14, s * 0.36], [0.328, 0.191, s * 0.32], 0.036);
      a.beam(c.brass, q(-0.52, 0.055, s * 0.25), q(0.46, 0.055, s * 0.25), 0.018);
      a.drum(c.frost, [-0.72, 0.06, s * 0.2], 0.095, 0.38, 0.095, 20);
      a.ball(c.pearl, [-0.72, 0.25, s * 0.2], [0.095, 0.06, 0.095]);
      a.drum(c.brass, [-0.72, 0.1, s * 0.2], 0.102, 0.03, 0.102, 20);
      pipe(c.joint, 0.022, [-0.72, 0.28, s * 0.2], [-0.78, 0.5, s * 0.16], q(-0.66, -0.06, s * 0.08));
      for (let i = 0; i < 5; i++)
        a.lamp(i < 3 ? c.lime : c.amber, q(-0.32 + i * 0.16, 0.02, s * 0.252), [0.07, 0.022, 0.012], e);
      if (grade > 1)
        for (let i = 0; i < 4; i++)
          a.box(c.steel, q(-0.22 + i * 0.14, -0.14, s * 0.25), [0.035, 0.16, 0.05], e);
      if (enhanced) a.lamp(c.amber, q(-0.04, -0.03, s * 0.262), [0.7, 0.012, 0.012], e);
    }
    a.beam(c.steel, [0.64, -0.15, 0.36], [0.7, 0.14, 0.4], 0.03);
    slab(c.carbon, [0.7, 0, 0.4], PI / 4, -0.08, 0.2, 0.1, 0.1, 0.03, 0.2);
    slab(c.mint, [0.7, 0, 0.4], PI / 4, -0.05, 0.206, 0.085, 0.131, 0.012, 0.15, true);
    if (grade > 2)
      for (let i = 0; i < 8; i++) {
        const g0 = -PI / 2 + (i * PI) / 8,
          g1 = g0 + PI / 8;
        a.beam(
          c.pearl,
          q(0.15, 0.05 + 0.3 * Math.cos(g0), 0.3 * Math.sin(g0)),
          q(0.15, 0.05 + 0.3 * Math.cos(g1), 0.3 * Math.sin(g1)),
          0.026,
        );
      }
  } else {
    // Medical chemistry station
    a.box(c.pearl, [0, 0.02, -0.06], [1.24, 0.28, 0.62]);
    a.box(c.carbon, [0, 0.18, -0.06], [1.3, 0.04, 0.68]);
    const desks: V[] = [
      [-0.34, PI / 2, 0.28],
      [0.24, PI / 2, 0.28],
      [0, 0, 0.64],
    ];
    for (const [x, q, r] of desks) {
      const o: V = [x, 0, 0],
        end = q > 0 ? 0.52 : 0.84;
      slab(c.pearl, o, q, r, 0.22, end, 0.06, 0.05, 0.5);
      slab(c.black, o, q, r + 0.025, 0.235, end - 0.005, 0.096, 0.014, 0.44);
      slab(c.blue, o, q, r + 0.045, 0.234, end - 0.075, 0.155, 0.014, 0.36, true);
      slab(c.amber, o, q, end - 0.05, 0.138, end - 0.025, 0.121, 0.014, 0.3, true);
      a.beam(c.brass, at(o, q, r - 0.03, -0.09), at(o, q, end - 0.07, 0.08), 0.028);
    }
    const vials: V[] = [
      [-0.06, 0.56, c.lime],
      [0.26, 0.44, c.plasma],
      [0.54, 0.34, c.ochre],
    ];
    for (const [x, h, col] of vials) {
      const o: V = [x, 0, -0.08],
        top = 0.26 + h;
      a.drum(c.brass, [x, 0.23, -0.08], 0.11, 0.06, 0.09, 20);
      a.drum(col, [x, 0.26 + h * 0.25, -0.08], 0.074, h * 0.5, 0.074, 20);
      a.drum(c.glass, [x, 0.26 + h * 0.75, -0.08], 0.075, h * 0.5, 0.075, 20);
      a.drum(c.steel, [x, top + 0.02, -0.08], 0.085, 0.04, 0.05, 20);
      a.beam(c.steel, at(o, PI * 1.25, 0.125, 0.2), at(o, PI * 1.25, 0.125, top), 0.016);
      a.beam(c.steel, at(o, PI * 1.25, 0.125, top), [x, top + 0.015, -0.08], 0.014);
      for (let k = 0; k < (grade > 2 ? 3 : 2); k++)
        ring(k === 1 ? c.pearl : c.brass, [x, 0.26 + h * (0.35 + 0.25 * k), -0.08], 0.125, 0.014, 10);
      for (let i = 0; i < 4; i++)
        a.beam(
          c.frost,
          at(o, (i * PI) / 2, 0.125, 0.26 + h * 0.6),
          at(o, (i * PI) / 2, 0.07, 0.26 + h * 0.6),
          0.018,
          0.008,
        );
      if (enhanced) a.lamp(c.amber, [x, 0.215, 0.055], [0.16, 0.02, 0.02]);
    }
    const m: V = [-0.56, 0.8, -0.2],
      n = PI / 4;
    a.drum(c.steel, [-0.56, 0.22, -0.2], 0.1, 0.05, 0.07, 16);
    a.beam(c.slate, [-0.56, 0.2, -0.2], [-0.56, 0.8, -0.2], 0.045);
    a.beam(c.brass, at(m, n, -0.02, 0), at(m, n, 0.03, 0), 0.25);
    a.beam(c.carbon, at(m, n, 0.02, 0), at(m, n, 0.045, 0), 0.225);
    a.lamp(c.amber, at(m, n, 0.052, 0), [0.02, 0.35, 0.11], [0, -n, 0]);
    a.lamp(c.amber, at(m, n, 0.053, 0), [0.02, 0.11, 0.35], [0, -n, 0]);
    if (grade > 1) {
      pipe(c.brass, 0.02, [-0.56, 0.5, -0.2], [-0.3, 0.5, -0.32], [-0.3, 0.18, -0.32]);
      a.beam(c.brass, [-0.3, 0.3, -0.32], [0.56, 0.3, -0.32], 0.02);
      for (const [x] of vials) a.beam(c.brass, [x, 0.3, -0.32], [x, 0.235, -0.1], 0.016);
    }
    if (grade > 2) {
      a.drum(c.pearl, [0.54, 0.24, -0.3], 0.07, 0.08, 0.05, 16);
      pipe(c.pearl, 0.026, [0.54, 0.26, -0.3], [0.54, 0.8, -0.3], [0.3, 0.88, -0.14]);
      a.beam(c.steel, [0.3, 0.88, -0.14], [0.26, 0.75, -0.08], 0.024, 0.01);
    }
  }
}
